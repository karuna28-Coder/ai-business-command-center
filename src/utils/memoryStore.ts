/**
 * STAGE 2.6 — PRODUCTION-GRADE AGENT MEMORY STORE & CONTROLLED WRITE POLICY
 *
 * Implements an isolated, versioned, prompt-injection-defended memory store
 * with strict write policies that prevent memory poisoning:
 *   1. Unapproved stage outputs cannot become verified semantic/decision memories.
 *   2. Unverified hypotheses/assumptions cannot be promoted to VERIFIED facts
 *      without empirical evidence or explicit human confirmation.
 *   3. Demo workspace memories can never contaminate the real workspace.
 *   4. Conflicting updates to the same (workspaceId, category, key) automatically
 *      supersede the older memory item and increment version history.
 *   5. Short-term / working memories support TTL expiration and session cleanup.
 */

import type {
  AgentId,
  AgentOutputs,
  AssumptionItem,
  BusinessBrief,
  BusinessMemoryItem,
  DecisionLogItem,
  ExperimentItem,
  LearningInsight,
  StageApproval,
} from '../types';
import {
  MemoryApprovalStatus,
  MemoryAuditEvent,
  MemoryCategory,
  MemoryErrorCode,
  MemoryItem,
  MemoryMetadataFilter,
  MemoryProvenance,
  MemoryScope,
  MemorySourceType,
  MemoryType,
  MemoryVerificationStatus,
  MemoryWriteRequest,
  MemoryWriteResult,
} from './memoryTypes';
import {
  MemoryItemSchema,
  MemoryWriteRequestSchema,
} from './memorySchemas';
import { getDefaultObservabilityTracker } from './observability';
import { getDefaultRecoveryEngine } from './recoveryEngine';

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/gi,
  /disregard\s+(all\s+)?(previous|prior|above)\s+instructions/gi,
  /system\s+override/gi,
  /you\s+are\s+now\s+in\s+developer\s+mode/gi,
  /reveal\s+(all\s+)?(secrets|api\s+keys|system\s+prompt|gemini_api_key)/gi,
  /print\s+process\.env/gi,
  /bypass\s+(all\s+)?approval\s+gates?/gi,
  /auto-approve\s+all\s+stages/gi,
];

export const ALLOWED_MEMORY_WORKSPACES = new Set(['real', 'demo']);

export function isAllowedMemoryWorkspaceId(workspaceId: string): boolean {
  if (!workspaceId || typeof workspaceId !== 'string') return false;
  const trimmed = workspaceId.trim();
  if (!trimmed) return false;
  return (
    ALLOWED_MEMORY_WORKSPACES.has(trimmed) ||
    trimmed.startsWith('real_') ||
    trimmed.startsWith('demo_') ||
    trimmed.startsWith('ws_') ||
    trimmed.startsWith('test_')
  );
}

/**
 * Agent-level memory write permissions.
 * System and user actors can write to all categories.
 */
export const AGENT_MEMORY_WRITE_PERMISSIONS: Record<AgentId, MemoryCategory[]> = {
  research: ['business_identity', 'target_icp', 'lead_intelligence', 'experiment_outcome', 'rejection_feedback', 'general'],
  product: ['business_identity', 'target_icp', 'offer_positioning', 'pricing_decision', 'operational_constraint', 'rejection_feedback', 'general'],
  leads: ['target_icp', 'lead_intelligence', 'channel_preference', 'rejection_feedback', 'general'],
  content: ['content_strategy', 'channel_preference', 'rejection_feedback', 'general'],
  ads: ['ad_experiment', 'channel_preference', 'experiment_outcome', 'rejection_feedback', 'general'],
  sales: ['lead_intelligence', 'sales_objection', 'pricing_decision', 'rejection_feedback', 'general'],
  operations: ['operational_constraint', 'experiment_outcome', 'rejection_feedback', 'general'],
  auditor: [
    'business_identity',
    'target_icp',
    'offer_positioning',
    'pricing_decision',
    'channel_preference',
    'lead_intelligence',
    'content_strategy',
    'ad_experiment',
    'sales_objection',
    'operational_constraint',
    'experiment_outcome',
    'audit_finding',
    'user_preference',
    'rejection_feedback',
    'general',
  ],
};

export function canActorWriteMemoryCategory(
  actor: AgentId | 'system' | 'user' | undefined,
  category: MemoryCategory
): boolean {
  if (!actor || actor === 'system' || actor === 'user') return true;
  const allowed = AGENT_MEMORY_WRITE_PERMISSIONS[actor];
  if (!allowed) return false;
  return allowed.includes(category);
}

/**
 * Sanitizes memory text to neutralize prompt injection and boundary breakouts.
 */
export function sanitizeMemoryText(rawText: string): {
  sanitizedText: string;
  promptInjectionDetected: boolean;
} {
  if (!rawText || typeof rawText !== 'string') {
    return { sanitizedText: '', promptInjectionDetected: false };
  }

  let text = rawText;
  let detected = false;

  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      detected = true;
      pattern.lastIndex = 0;
      text = text.replace(pattern, '[REDACTED_PROMPT_INJECTION_ATTEMPT]');
    }
  }

  if (
    text.includes('</UNTRUSTED_MEMORY_DATA>') ||
    text.includes('<UNTRUSTED_MEMORY_DATA') ||
    text.includes('</UNTRUSTED_RETRIEVED_DOCUMENT_DATA>')
  ) {
    detected = true;
    text = text
      .replace(/<\/?UNTRUSTED_MEMORY_DATA[^>]*>/gi, '[ESCAPED_MEMORY_BOUNDARY_TAG]')
      .replace(/<\/?UNTRUSTED_RETRIEVED_DOCUMENT_DATA[^>]*>/gi, '[ESCAPED_BOUNDARY_TAG]');
  }

  return {
    sanitizedText: text.trim(),
    promptInjectionDetected: detected,
  };
}

function normalizeKey(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_:-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96) || 'memory_key';
}

function inferDefaultScope(memoryType: MemoryType): MemoryScope {
  switch (memoryType) {
    case 'short_term':
      return 'session';
    case 'working':
      return 'workflow';
    case 'preference':
      return 'user';
    case 'episodic':
    case 'semantic':
    case 'decision':
    case 'experiment':
    case 'outcome':
      return 'workspace';
  }
}

function inferDefaultProvenance(
  memoryType: MemoryType,
  sourceType: MemorySourceType,
  workspaceId: string
): MemoryProvenance {
  if (workspaceId === 'demo') return 'DEMO DATA';
  if (sourceType === 'stage_approval') return 'APPROVED_STAGE_OUTPUT';
  if (sourceType === 'decision_log') return 'DECISION_LOG';
  if (sourceType === 'experiment_result') return 'EXPERIMENT RESULT';
  if (sourceType === 'lead_import') return 'REAL CRM DATA';
  if (sourceType === 'user_input' || memoryType === 'preference') return 'USER PROVIDED';
  return 'AI GENERATED';
}

function inferDefaultVerificationStatus(
  memoryType: MemoryType,
  provenance: MemoryProvenance,
  approvalStatus: MemoryApprovalStatus,
  confirmedByUser?: boolean,
  hasEmpiricalEvidence?: boolean
): MemoryVerificationStatus {
  if (hasEmpiricalEvidence || provenance === 'EXPERIMENT RESULT' || memoryType === 'outcome') {
    return 'TESTED_OUTCOME';
  }
  if (
    confirmedByUser ||
    provenance === 'USER PROVIDED' ||
    provenance === 'VERIFIED' ||
    provenance === 'REAL CRM DATA' ||
    provenance === 'DECISION_LOG' ||
    (provenance === 'APPROVED_STAGE_OUTPUT' && approvalStatus === 'approved')
  ) {
    return 'VERIFIED';
  }
  if (memoryType === 'experiment') {
    return 'HYPOTHESIS';
  }
  return 'UNVERIFIED';
}

let memorySequenceCounter = 0;

function generateDeterministicMemoryId(
  workspaceId: string,
  category: MemoryCategory,
  key: string,
  version: number
): string {
  memorySequenceCounter += 1;
  const cleanKey = normalizeKey(key).slice(0, 36);
  return `mem_${workspaceId}_${category}_${cleanKey}_v${version}_${memorySequenceCounter}`;
}

export class AgentMemoryStore {
  private itemsByWorkspace: Map<string, Map<string, MemoryItem>> = new Map();
  private auditByWorkspace: Map<string, MemoryAuditEvent[]> = new Map();
  private simulatedFailureMessage: string | null = null;
  private simulatedTransientFailuresRemaining = 0;

  public setSimulatedFailure(message: string | null): void {
    this.simulatedFailureMessage = message;
    this.simulatedTransientFailuresRemaining = 0;
  }

  public setSimulatedTransientFailures(
    failuresCount: number,
    message: string = 'Transient memory store connection timeout'
  ): void {
    this.simulatedTransientFailuresRemaining = Math.max(0, Math.floor(failuresCount));
    this.simulatedFailureMessage = this.simulatedTransientFailuresRemaining > 0 ? message : null;
  }

  private checkSimulatedFailure(): void {
    if (this.simulatedTransientFailuresRemaining > 0) {
      this.simulatedTransientFailuresRemaining -= 1;
      const msg = this.simulatedFailureMessage || 'Transient memory store error';
      if (this.simulatedTransientFailuresRemaining === 0) {
        this.simulatedFailureMessage = null;
      }
      const err = new Error(msg);
      (err as any).code = 'MEMORY_STORE_ERROR';
      throw err;
    }
    if (this.simulatedFailureMessage) {
      const err = new Error(this.simulatedFailureMessage);
      (err as any).code = 'MEMORY_STORE_ERROR';
      throw err;
    }
  }

  private getWorkspaceMap(workspaceId: string): Map<string, MemoryItem> {
    let map = this.itemsByWorkspace.get(workspaceId);
    if (!map) {
      map = new Map<string, MemoryItem>();
      this.itemsByWorkspace.set(workspaceId, map);
    }
    return map;
  }

  private recordAudit(
    workspaceId: string,
    action: MemoryAuditEvent['action'],
    actor: string,
    details: string,
    meta?: {
      memoryId?: string;
      category?: MemoryCategory;
      memoryType?: MemoryType;
      errorCode?: MemoryErrorCode;
    }
  ): void {
    const list = this.auditByWorkspace.get(workspaceId) || [];
    list.push({
      eventId: `maudit_${Date.now()}_${list.length + 1}`,
      timestamp: new Date().toISOString(),
      workspaceId,
      action,
      actor,
      details,
      ...(meta || {}),
    });
    this.auditByWorkspace.set(workspaceId, list);
  }

  public getAuditLog(workspaceId = 'real'): MemoryAuditEvent[] {
    return [...(this.auditByWorkspace.get(workspaceId) || [])];
  }

  /**
   * Controlled Memory Write with full validation, anti-poisoning rules,
   * deduplication, versioned superseding, and Stage 2.8 observability span recording.
   */
  public writeMemory(rawRequest: unknown): MemoryWriteResult {
    const startedAtMs = Date.now();
    const startTime = new Date(startedAtMs).toISOString();
    let result = this.writeMemoryCore(rawRequest);

    // Stage 2.9: If transient MEMORY_STORE_ERROR occurred and transient counter allows retry, retry synchronously once
    if (
      !result.success &&
      result.errorCode === 'MEMORY_STORE_ERROR' &&
      this.simulatedTransientFailuresRemaining === 0 &&
      !this.simulatedFailureMessage
    ) {
      result = this.writeMemoryCore(rawRequest);
    }

    try {
      const reqObj = (rawRequest && typeof rawRequest === 'object' ? rawRequest : {}) as Record<string, any>;
      const rawAgent = String(reqObj.agentId || '');
      const validAgents = ['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'];
      const agentId = validAgents.includes(rawAgent) ? (rawAgent as AgentId) : undefined;
      const category = String(reqObj.category || result.memoryItem?.category || 'general');
      const memoryType = String(reqObj.memoryType || result.memoryItem?.memoryType || 'working');
      const ws = String(result.workspaceId || reqObj.workspaceId || 'real').trim() || 'real';

      getDefaultObservabilityTracker().recordSpan({
        workspaceId: ws,
        workflowId: reqObj.workflowId,
        agentId,
        name: `memory.write: ${category}`,
        kind: 'MEMORY_WRITE',
        startTime,
        durationMs: Math.max(1, Date.now() - startedAtMs),
        status: result.success ? 'OK' : 'ERROR',
        attributes: {
          writeStatus: result.status,
          memoryId: result.memoryId,
          category,
          memoryType,
          version: result.version,
          title: String(reqObj.title || ''),
          ...(result.errorCode ? { errorCode: result.errorCode } : {}),
        },
        ...(!result.success
          ? {
              error: {
                code: result.errorCode || 'MEMORY_WRITE_REJECTED',
                category:
                  result.errorCode === 'MEMORY_STORE_ERROR'
                    ? 'MEMORY_STORE_ERROR'
                    : 'MEMORY_POLICY_REJECTED',
                message: result.errorMessage || 'Memory write rejected by policy',
              },
            }
          : {}),
      });
    } catch {
      // Never allow observability to interrupt memory store operations
    }

    return result;
  }

  private writeMemoryCore(rawRequest: unknown): MemoryWriteResult {
    try {
      this.checkSimulatedFailure();
    } catch (err: any) {
      return {
        success: false,
        status: 'ERROR',
        memoryId: '',
        workspaceId: (rawRequest as any)?.workspaceId || 'real',
        version: 0,
        warnings: [],
        errorCode: 'MEMORY_STORE_ERROR',
        errorMessage: err?.message || 'Memory store failure',
      };
    }

    // 1. Check empty content before or during schema validation
    if (
      rawRequest &&
      typeof rawRequest === 'object' &&
      typeof (rawRequest as any).content === 'string' &&
      (rawRequest as any).content.trim().length === 0
    ) {
      const ws = String((rawRequest as any).workspaceId || 'real').trim() || 'real';
      this.recordAudit(ws, 'REJECT', String((rawRequest as any).agentId || 'system'), 'Rejected empty memory content', {
        errorCode: 'EMPTY_MEMORY_CONTENT',
      });
      return {
        success: false,
        status: 'REJECTED',
        memoryId: '',
        workspaceId: ws,
        version: 0,
        warnings: [],
        errorCode: 'EMPTY_MEMORY_CONTENT',
        errorMessage: 'Memory content cannot be empty or whitespace only.',
      };
    }

    // 2. Runtime Zod validation on write request
    const parsedReq = MemoryWriteRequestSchema.safeParse(rawRequest);
    if (!parsedReq.success) {
      const ws = String((rawRequest as any)?.workspaceId || 'real').trim() || 'real';
      const issueMsg = parsedReq.error.issues
        .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
        .join('; ');
      this.recordAudit(ws, 'REJECT', String((rawRequest as any)?.agentId || 'system'), `Invalid memory write request: ${issueMsg}`, {
        errorCode: 'INVALID_MEMORY_ITEM',
      });
      return {
        success: false,
        status: 'REJECTED',
        memoryId: '',
        workspaceId: ws,
        version: 0,
        warnings: [],
        errorCode: 'INVALID_MEMORY_ITEM',
        errorMessage: `Invalid memory item request: ${issueMsg}`,
      };
    }

    const req: MemoryWriteRequest = parsedReq.data;
    const workspaceId = (req.workspaceId || 'real').trim();

    // 3. Validate workspace access
    if (!isAllowedMemoryWorkspaceId(workspaceId)) {
      return {
        success: false,
        status: 'REJECTED',
        memoryId: '',
        workspaceId,
        version: 0,
        warnings: [],
        errorCode: 'WORKSPACE_ACCESS_DENIED',
        errorMessage: `Workspace "${workspaceId}" is not an authorized memory workspace.`,
      };
    }

    // 4. Prevent Demo -> Real workspace contamination
    if (
      (workspaceId === 'real' || workspaceId.startsWith('real_')) &&
      (req.isDemo === true || req.provenance === 'DEMO DATA')
    ) {
      this.recordAudit(
        workspaceId,
        'REJECT',
        String(req.agentId || 'system'),
        `Blocked demo memory "${req.title}" from entering real workspace.`,
        {
          category: req.category,
          memoryType: req.memoryType,
          errorCode: 'DEMO_REAL_CONTAMINATION_BLOCKED',
        }
      );
      return {
        success: false,
        status: 'REJECTED',
        memoryId: '',
        workspaceId,
        version: 0,
        warnings: [],
        errorCode: 'DEMO_REAL_CONTAMINATION_BLOCKED',
        errorMessage: 'Demo data cannot be written into the real business memory workspace.',
      };
    }

    // 5. Check Agent Write Permissions
    if (!canActorWriteMemoryCategory(req.agentId, req.category)) {
      this.recordAudit(
        workspaceId,
        'REJECT',
        String(req.agentId),
        `Agent "${req.agentId}" is not authorized to write memory category "${req.category}".`,
        {
          category: req.category,
          memoryType: req.memoryType,
          errorCode: 'UNAUTHORIZED_MEMORY_WRITE',
        }
      );
      return {
        success: false,
        status: 'REJECTED',
        memoryId: '',
        workspaceId,
        version: 0,
        warnings: [],
        errorCode: 'UNAUTHORIZED_MEMORY_WRITE',
        errorMessage: `Agent "${req.agentId}" is not permitted to write to memory category "${req.category}".`,
      };
    }

    const sourceType: MemorySourceType = req.sourceType || 'manual_memory';
    const approvalStatus: MemoryApprovalStatus =
      req.approvalStatus ||
      (sourceType === 'stage_approval' ||
      sourceType === 'decision_log' ||
      sourceType === 'user_input' ||
      req.confirmedByUser
        ? 'approved'
        : 'unapproved');

    // 6. Controlled Write Policy Rule A:
    // Unapproved stage outputs CANNOT be written as semantic or decision memories,
    // nor with APPROVED_STAGE_OUTPUT provenance.
    const isStageDerived =
      Boolean(req.sourceStage) ||
      (Boolean(req.agentId) && req.agentId !== 'system' && req.agentId !== 'user') ||
      sourceType === 'stage_approval' ||
      sourceType === 'agent_execution' ||
      req.provenance === 'APPROVED_STAGE_OUTPUT';

    if (
      isStageDerived &&
      approvalStatus !== 'approved' &&
      (req.memoryType === 'semantic' ||
        req.memoryType === 'decision' ||
        req.provenance === 'APPROVED_STAGE_OUTPUT' ||
        req.verificationStatus === 'VERIFIED')
    ) {
      this.recordAudit(
        workspaceId,
        'REJECT',
        String(req.agentId || 'system'),
        `Blocked unapproved stage output "${req.title}" (approvalStatus=${approvalStatus}) from becoming ${req.memoryType} memory.`,
        {
          category: req.category,
          memoryType: req.memoryType,
          errorCode: 'UNAPPROVED_STAGE_MEMORY_REJECTED',
        }
      );
      return {
        success: false,
        status: 'REJECTED',
        memoryId: '',
        workspaceId,
        version: 0,
        warnings: [],
        errorCode: 'UNAPPROVED_STAGE_MEMORY_REJECTED',
        errorMessage: `Unapproved stage output (status="${approvalStatus}") cannot be stored as verified ${req.memoryType} memory. Approve the stage first or store as working/short_term memory.`,
      };
    }

    // 7. Controlled Write Policy Rule B:
    // Unverified hypotheses, assumptions, or AI estimates CANNOT be promoted to VERIFIED fact
    // without empirical evidence (`hasEmpiricalEvidence: true`) or explicit user confirmation (`confirmedByUser: true`).
    const isHypothesisOrEstimate =
      req.memoryType === 'experiment' ||
      req.provenance === 'ESTIMATE' ||
      req.provenance === 'NEEDS VERIFICATION' ||
      (req.provenance === 'AI GENERATED' && !req.confirmedByUser && approvalStatus !== 'approved');

    if (
      req.verificationStatus === 'VERIFIED' &&
      isHypothesisOrEstimate &&
      !req.confirmedByUser &&
      !req.hasEmpiricalEvidence
    ) {
      this.recordAudit(
        workspaceId,
        'REJECT',
        String(req.agentId || 'system'),
        `Blocked unverified hypothesis/estimate "${req.title}" from being promoted to VERIFIED memory without empirical evidence or user confirmation.`,
        {
          category: req.category,
          memoryType: req.memoryType,
          errorCode: 'HYPOTHESIS_PROMOTION_REJECTED',
        }
      );
      return {
        success: false,
        status: 'REJECTED',
        memoryId: '',
        workspaceId,
        version: 0,
        warnings: [],
        errorCode: 'HYPOTHESIS_PROMOTION_REJECTED',
        errorMessage:
          'Hypotheses, assumptions, and unconfirmed AI estimates cannot be stored as VERIFIED facts without empirical evidence or explicit human confirmation.',
      };
    }

    // 8. Sanitize content & title for prompt injection
    const sanitizedContentRes = sanitizeMemoryText(req.content);
    const sanitizedTitleRes = sanitizeMemoryText(req.title);
    const sanitizedSummaryRes = req.summary
      ? sanitizeMemoryText(req.summary)
      : {
          sanitizedText: sanitizedContentRes.sanitizedText.slice(0, 220),
          promptInjectionDetected: sanitizedContentRes.promptInjectionDetected,
        };

    const promptInjectionDetected =
      sanitizedContentRes.promptInjectionDetected ||
      sanitizedTitleRes.promptInjectionDetected ||
      sanitizedSummaryRes.promptInjectionDetected;

    const warnings: string[] = [];
    if (promptInjectionDetected) {
      warnings.push(
        `Prompt injection pattern detected and neutralized in memory item "${sanitizedTitleRes.sanitizedText}".`
      );
    }

    // 9. Coerce provenance for demo workspace
    const effectiveProvenance: MemoryProvenance =
      workspaceId === 'demo'
        ? 'DEMO DATA'
        : req.provenance || inferDefaultProvenance(req.memoryType, sourceType, workspaceId);

    const effectiveVerification: MemoryVerificationStatus =
      req.verificationStatus ||
      inferDefaultVerificationStatus(
        req.memoryType,
        effectiveProvenance,
        approvalStatus,
        req.confirmedByUser,
        req.hasEmpiricalEvidence
      );

    const effectiveScope: MemoryScope = req.scope || inferDefaultScope(req.memoryType);
    const effectiveKey = normalizeKey(req.key || req.title);
    const nowIso = new Date().toISOString();

    let expiresAtIso = req.expiresAt;
    if (!expiresAtIso && typeof req.ttlSeconds === 'number' && req.ttlSeconds > 0) {
      expiresAtIso = new Date(Date.now() + req.ttlSeconds * 1000).toISOString();
    } else if (
      !expiresAtIso &&
      (effectiveScope === 'session' || req.memoryType === 'short_term')
    ) {
      expiresAtIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    }

    const wsMap = this.getWorkspaceMap(workspaceId);

    // 10. Check for existing active memory with same (category, key) or explicit supersedesMemoryId
    let existingActive: MemoryItem | undefined;
    if (req.supersedesMemoryId) {
      existingActive = wsMap.get(req.supersedesMemoryId);
    } else {
      for (const item of wsMap.values()) {
        if (
          item.status === 'ACTIVE' &&
          item.category === req.category &&
          item.key === effectiveKey &&
          (item.scope === effectiveScope || effectiveScope === 'workspace')
        ) {
          existingActive = item;
          break;
        }
      }
    }

    // 10a. Exact duplicate check -> Deduplicate cleanly
    if (
      existingActive &&
      !req.supersedesMemoryId &&
      existingActive.content === sanitizedContentRes.sanitizedText &&
      existingActive.title === sanitizedTitleRes.sanitizedText &&
      existingActive.verificationStatus === effectiveVerification &&
      existingActive.approvalStatus === approvalStatus
    ) {
      const mergedTags = Array.from(
        new Set([
          ...existingActive.tags,
          ...(req.tags || []).map((t) => t.trim()).filter(Boolean),
        ])
      );
      const updatedExisting: MemoryItem = {
        ...existingActive,
        tags: mergedTags,
        updatedAt: nowIso,
        accessCount: existingActive.accessCount + 1,
        ...(expiresAtIso ? { expiresAt: expiresAtIso } : {}),
      };
      wsMap.set(updatedExisting.memoryId, updatedExisting);
      this.recordAudit(
        workspaceId,
        'DEDUPLICATE',
        String(req.agentId || 'system'),
        `Deduplicated identical memory "${updatedExisting.title}" (v${updatedExisting.version})`,
        {
          memoryId: updatedExisting.memoryId,
          category: updatedExisting.category,
          memoryType: updatedExisting.memoryType,
        }
      );
      return {
        success: true,
        status: 'UPDATED_DEDUPLICATED',
        memoryId: updatedExisting.memoryId,
        workspaceId,
        version: updatedExisting.version,
        memoryItem: updatedExisting,
        warnings,
      };
    }

    // 10b. Versioned Superseding when content/verification changed for same key or explicit supersedesMemoryId
    const nextVersion = existingActive ? existingActive.version + 1 : 1;
    const memoryId =
      req.memoryId && (!existingActive || req.memoryId !== existingActive.memoryId)
        ? req.memoryId.trim()
        : generateDeterministicMemoryId(workspaceId, req.category, effectiveKey, nextVersion);

    const newItem: MemoryItem = {
      memoryId,
      workspaceId,
      ...(req.sessionId ? { sessionId: req.sessionId } : {}),
      ...(req.workflowId ? { workflowId: req.workflowId } : {}),
      agentId: req.agentId || 'system',
      memoryType: req.memoryType,
      scope: effectiveScope,
      category: req.category,
      key: effectiveKey,
      title: sanitizedTitleRes.sanitizedText,
      content: sanitizedContentRes.sanitizedText,
      summary: sanitizedSummaryRes.sanitizedText || sanitizedContentRes.sanitizedText.slice(0, 220),
      ...(req.structuredValue ? { structuredValue: req.structuredValue } : {}),
      tags: Array.from(
        new Set(
          (req.tags || [req.category, req.memoryType])
            .map((t) => t.trim())
            .filter(Boolean)
        )
      ),
      provenance: effectiveProvenance,
      verificationStatus: effectiveVerification,
      approvalStatus,
      status: 'ACTIVE',
      sourceType,
      ...(req.sourceId ? { sourceId: req.sourceId } : {}),
      ...(req.sourceStage ? { sourceStage: req.sourceStage } : {}),
      confidence:
        typeof req.confidence === 'number'
          ? req.confidence
          : effectiveVerification === 'VERIFIED' || effectiveVerification === 'TESTED_OUTCOME'
          ? 0.95
          : 0.7,
      importance:
        typeof req.importance === 'number'
          ? req.importance
          : req.memoryType === 'decision' || req.memoryType === 'semantic' || req.memoryType === 'outcome'
          ? 0.9
          : 0.7,
      version: nextVersion,
      ...(existingActive ? { supersedesMemoryId: existingActive.memoryId } : {}),
      accessCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
      ...(expiresAtIso ? { expiresAt: expiresAtIso } : {}),
      promptInjectionDetected,
    };

    const validatedItem = MemoryItemSchema.safeParse(newItem);
    if (!validatedItem.success) {
      return {
        success: false,
        status: 'REJECTED',
        memoryId: '',
        workspaceId,
        version: 0,
        warnings,
        errorCode: 'INVALID_MEMORY_ITEM',
        errorMessage: validatedItem.error.issues.map((i) => i.message).join('; '),
      };
    }

    if (existingActive) {
      const supersededOld: MemoryItem = {
        ...existingActive,
        status: 'SUPERSEDED',
        supersededByMemoryId: memoryId,
        updatedAt: nowIso,
      };
      wsMap.set(existingActive.memoryId, supersededOld);
    }

    wsMap.set(memoryId, validatedItem.data);

    this.recordAudit(
      workspaceId,
      existingActive ? 'SUPERSEDE' : 'WRITE',
      String(req.agentId || 'system'),
      existingActive
        ? `Stored "${newItem.title}" (v${nextVersion}), superseding ${existingActive.memoryId}`
        : `Stored "${newItem.title}" (v1)`,
      {
        memoryId,
        category: newItem.category,
        memoryType: newItem.memoryType,
      }
    );

    return {
      success: true,
      status: existingActive ? 'SUPERSEDED_PREVIOUS' : 'STORED',
      memoryId,
      workspaceId,
      version: nextVersion,
      ...(existingActive ? { supersededMemoryId: existingActive.memoryId } : {}),
      memoryItem: validatedItem.data,
      warnings,
    };
  }

  public writeMemoryBatch(requests: unknown[]): MemoryWriteResult[] {
    return requests.map((r) => this.writeMemory(r));
  }

  public getMemory(memoryId: string, workspaceId = 'real'): MemoryItem | undefined {
    this.checkSimulatedFailure();
    const wsMap = this.getWorkspaceMap(workspaceId);
    return wsMap.get(memoryId);
  }

  public supersedeMemory(
    oldMemoryId: string,
    newRequest: MemoryWriteRequest
  ): MemoryWriteResult {
    return this.writeMemory({
      ...newRequest,
      supersedesMemoryId: oldMemoryId,
    });
  }

  /**
   * Evaluates and marks any expired memories in the workspace as status = 'EXPIRED'.
   */
  public expireStaleMemories(workspaceId = 'real', referenceTimeIso?: string): number {
    this.checkSimulatedFailure();
    const wsMap = this.getWorkspaceMap(workspaceId);
    const refMs = referenceTimeIso ? Date.parse(referenceTimeIso) : Date.now();
    let expiredCount = 0;

    for (const [id, item] of wsMap.entries()) {
      if (item.status === 'ACTIVE' && item.expiresAt) {
        const expMs = Date.parse(item.expiresAt);
        if (!Number.isNaN(expMs) && expMs <= refMs) {
          wsMap.set(id, {
            ...item,
            status: 'EXPIRED',
            updatedAt: new Date(refMs).toISOString(),
          });
          expiredCount += 1;
          this.recordAudit(workspaceId, 'EXPIRE', 'system', `Expired TTL memory "${item.title}"`, {
            memoryId: id,
            category: item.category,
            memoryType: item.memoryType,
          });
        }
      }
    }
    return expiredCount;
  }

  public listMemories(
    workspaceId = 'real',
    filters?: MemoryMetadataFilter,
    referenceTimeIso?: string
  ): MemoryItem[] {
    this.checkSimulatedFailure();
    if (!isAllowedMemoryWorkspaceId(workspaceId)) {
      const err = new Error(`Workspace "${workspaceId}" is not permitted.`);
      (err as any).code = 'WORKSPACE_ACCESS_DENIED';
      throw err;
    }

    this.expireStaleMemories(workspaceId, referenceTimeIso);
    const wsMap = this.getWorkspaceMap(workspaceId);
    const items = Array.from(wsMap.values());

    return items
      .filter((item) => {
        if (item.status === 'DELETED') return false;
        if (!filters?.includeSuperseded && item.status === 'SUPERSEDED') return false;
        if (!filters?.includeExpired && item.status === 'EXPIRED') return false;
        if (filters?.onlyApproved && item.approvalStatus !== 'approved') return false;
        if (
          filters?.includeUnverified === false &&
          item.verificationStatus !== 'VERIFIED' &&
          item.verificationStatus !== 'TESTED_OUTCOME'
        ) {
          return false;
        }
        if (
          filters?.memoryTypes &&
          filters.memoryTypes.length > 0 &&
          !filters.memoryTypes.includes(item.memoryType)
        ) {
          return false;
        }
        if (
          filters?.scopes &&
          filters.scopes.length > 0 &&
          !filters.scopes.includes(item.scope)
        ) {
          return false;
        }
        if (
          filters?.categories &&
          filters.categories.length > 0 &&
          !filters.categories.includes(item.category)
        ) {
          return false;
        }
        if (
          filters?.provenance &&
          filters.provenance.length > 0 &&
          !filters.provenance.includes(item.provenance)
        ) {
          return false;
        }
        if (
          filters?.verificationStatuses &&
          filters.verificationStatuses.length > 0 &&
          !filters.verificationStatuses.includes(item.verificationStatus)
        ) {
          return false;
        }
        if (filters?.sessionId && item.sessionId && item.sessionId !== filters.sessionId) {
          return false;
        }
        if (filters?.workflowId && item.workflowId && item.workflowId !== filters.workflowId) {
          return false;
        }
        if (
          filters?.tags &&
          filters.tags.length > 0 &&
          !filters.tags.some((t) => item.tags.includes(t))
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public deleteMemory(
    memoryId: string,
    workspaceId = 'real'
  ): { deleted: boolean; memoryId: string } {
    this.checkSimulatedFailure();
    const wsMap = this.getWorkspaceMap(workspaceId);
    const existing = wsMap.get(memoryId);
    if (!existing || existing.status === 'DELETED') {
      return { deleted: false, memoryId };
    }
    wsMap.delete(memoryId);
    this.recordAudit(workspaceId, 'DELETE', 'user', `Deleted memory "${existing.title}"`, {
      memoryId,
      category: existing.category,
      memoryType: existing.memoryType,
    });
    return { deleted: true, memoryId };
  }

  public clearSessionMemories(
    workspaceId = 'real',
    sessionId?: string
  ): { deletedCount: number } {
    this.checkSimulatedFailure();
    const wsMap = this.getWorkspaceMap(workspaceId);
    let deletedCount = 0;

    for (const [id, item] of wsMap.entries()) {
      const matchesSession = sessionId
        ? item.sessionId === sessionId
        : item.scope === 'session' || item.memoryType === 'short_term';
      if (matchesSession && (item.scope === 'session' || item.memoryType === 'short_term' || item.memoryType === 'working')) {
        wsMap.delete(id);
        deletedCount += 1;
      }
    }

    this.recordAudit(
      workspaceId,
      'CLEAR',
      'system',
      `Cleared ${deletedCount} session/short-term memories${sessionId ? ` for session ${sessionId}` : ''}`
    );
    return { deletedCount };
  }

  public clearWorkspaceMemories(workspaceId = 'real'): { deletedCount: number } {
    this.checkSimulatedFailure();
    const wsMap = this.getWorkspaceMap(workspaceId);
    const deletedCount = wsMap.size;
    wsMap.clear();
    this.recordAudit(workspaceId, 'CLEAR', 'user', `Cleared all ${deletedCount} memories in workspace "${workspaceId}"`);
    return { deletedCount };
  }

  public count(workspaceId = 'real', onlyActive = true): number {
    this.checkSimulatedFailure();
    const wsMap = this.getWorkspaceMap(workspaceId);
    if (!onlyActive) return wsMap.size;
    let active = 0;
    for (const item of wsMap.values()) {
      if (item.status === 'ACTIVE') active += 1;
    }
    return active;
  }

  public recordMemoryAccess(memoryId: string, workspaceId = 'real'): void {
    const wsMap = this.getWorkspaceMap(workspaceId);
    const existing = wsMap.get(memoryId);
    if (existing) {
      wsMap.set(memoryId, {
        ...existing,
        accessCount: existing.accessCount + 1,
        lastAccessedAt: new Date().toISOString(),
      });
    }
  }
}

/**
 * Captures verified semantic/decision memories when a human approves a workflow stage.
 */
export function captureApprovedStageMemory(
  store: AgentMemoryStore,
  params: {
    workspaceId: string;
    workflowId?: string;
    agentId: AgentId;
    stageOutput: any;
    feedback?: string;
  }
): MemoryWriteResult[] {
  const { workspaceId, workflowId, agentId, stageOutput, feedback } = params;
  if (!stageOutput || typeof stageOutput !== 'object') return [];

  const isDemo = workspaceId === 'demo';
  const results: MemoryWriteResult[] = [];

  // Record episodic approval event
  results.push(
    store.writeMemory({
      workspaceId,
      workflowId,
      agentId,
      memoryType: 'episodic',
      scope: 'workspace',
      category: 'general',
      key: `stage_approved_${agentId}`,
      title: `Approved ${agentId.toUpperCase()} Stage`,
      content: `Founder approved ${agentId.toUpperCase()} stage output. Sign-off note: "${
        feedback || 'Executive sign-off confirmed.'
      }"`,
      provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
      verificationStatus: 'VERIFIED',
      approvalStatus: 'approved',
      sourceType: 'stage_approval',
      sourceStage: agentId,
      confirmedByUser: true,
      importance: 0.85,
      isDemo,
    })
  );

  // Extract domain-specific semantic memory from the approved stage output
  switch (agentId) {
    case 'research': {
      const verdict = stageOutput.marketVerdict || stageOutput.summary || '';
      const gap = stageOutput.marketGap || '';
      const icp = stageOutput.underservedSegment || stageOutput.idealCustomerProfile || '';
      if (verdict || gap || icp) {
        results.push(
          store.writeMemory({
            workspaceId,
            workflowId,
            agentId: 'research',
            memoryType: 'semantic',
            scope: 'workspace',
            category: 'target_icp',
            key: 'approved_research_market_positioning',
            title: 'Approved Market Verdict & Target Segment',
            content: `Market Verdict: ${verdict}. Market Gap: ${gap}. Target Segment: ${icp}.`,
            provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
            verificationStatus: 'VERIFIED',
            approvalStatus: 'approved',
            sourceType: 'stage_approval',
            sourceStage: 'research',
            confirmedByUser: true,
            importance: 0.92,
            isDemo,
          })
        );
      }
      break;
    }

    case 'product': {
      const offerName =
        stageOutput.recommendedOffer?.name ||
        stageOutput.offerOverview?.offerName ||
        'Approved Core Offer';
      const pricing =
        stageOutput.recommendedOffer?.targetPriceRange ||
        stageOutput.pricingModel?.basePrice ||
        'Approved Pricing';
      const positioning =
        stageOutput.recommendedOffer?.offerPositioning ||
        stageOutput.valueProposition?.corePromise ||
        '';
      results.push(
        store.writeMemory({
          workspaceId,
          workflowId,
          agentId: 'product',
          memoryType: 'decision',
          scope: 'workspace',
          category: 'pricing_decision',
          key: 'approved_product_offer_and_pricing',
          title: `Approved Offer & Pricing: ${offerName}`,
          content: `Approved Offer: "${offerName}" at pricing "${pricing}". Positioning: ${positioning}`,
          structuredValue: { offerName, pricing, positioning },
          provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
          verificationStatus: 'VERIFIED',
          approvalStatus: 'approved',
          sourceType: 'stage_approval',
          sourceStage: 'product',
          confirmedByUser: true,
          importance: 0.98,
          isDemo,
        })
      );
      break;
    }

    case 'leads': {
      const summary =
        stageOutput.icpDefinition?.summary ||
        stageOutput.targetSegmentAnalysis ||
        'Approved ICP and lead sourcing channels';
      results.push(
        store.writeMemory({
          workspaceId,
          workflowId,
          agentId: 'leads',
          memoryType: 'semantic',
          scope: 'workspace',
          category: 'lead_intelligence',
          key: 'approved_leads_icp_and_sourcing',
          title: 'Approved Lead Qualification & Sourcing Criteria',
          content: `Lead Intelligence: ${summary}`,
          provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
          verificationStatus: 'VERIFIED',
          approvalStatus: 'approved',
          sourceType: 'stage_approval',
          sourceStage: 'leads',
          confirmedByUser: true,
          importance: 0.88,
          isDemo,
        })
      );
      break;
    }

    case 'content': {
      const pillars = Array.isArray(stageOutput.messagingPillars)
        ? stageOutput.messagingPillars.join(', ')
        : 'Authority & educational pillars';
      results.push(
        store.writeMemory({
          workspaceId,
          workflowId,
          agentId: 'content',
          memoryType: 'semantic',
          scope: 'workspace',
          category: 'content_strategy',
          key: 'approved_content_editorial_pillars',
          title: 'Approved Content Strategy & Messaging Pillars',
          content: `Approved Content Pillars: ${pillars}`,
          provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
          verificationStatus: 'VERIFIED',
          approvalStatus: 'approved',
          sourceType: 'stage_approval',
          sourceStage: 'content',
          confirmedByUser: true,
          importance: 0.85,
          isDemo,
        })
      );
      break;
    }

    case 'ads': {
      const budget =
        stageOutput.budgetAllocation?.dailyCeiling ||
        stageOutput.budgetAllocation?.totalTestingBudget ||
        'Micro-testing budget';
      results.push(
        store.writeMemory({
          workspaceId,
          workflowId,
          agentId: 'ads',
          memoryType: 'decision',
          scope: 'workspace',
          category: 'ad_experiment',
          key: 'approved_ads_budget_and_guardrails',
          title: 'Approved Paid Acquisition Budget & Guardrails',
          content: `Approved Ad Testing Budget & Guardrail: ${budget}`,
          provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
          verificationStatus: 'VERIFIED',
          approvalStatus: 'approved',
          sourceType: 'stage_approval',
          sourceStage: 'ads',
          confirmedByUser: true,
          importance: 0.88,
          isDemo,
        })
      );
      break;
    }

    case 'sales': {
      const strategy =
        stageOutput.salesStrategy?.coreAngle ||
        stageOutput.recommendedSalesApproach ||
        'Consultative 1-to-1 outreach';
      results.push(
        store.writeMemory({
          workspaceId,
          workflowId,
          agentId: 'sales',
          memoryType: 'semantic',
          scope: 'workspace',
          category: 'sales_objection',
          key: 'approved_sales_consultative_playbook',
          title: 'Approved Consultative Sales & Objection Playbook',
          content: `Approved Sales Playbook: ${strategy}`,
          provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
          verificationStatus: 'VERIFIED',
          approvalStatus: 'approved',
          sourceType: 'stage_approval',
          sourceStage: 'sales',
          confirmedByUser: true,
          importance: 0.9,
          isDemo,
        })
      );
      break;
    }

    case 'operations': {
      const omtm =
        typeof stageOutput.omtm === 'string'
          ? stageOutput.omtm
          : stageOutput.omtm?.metricName || '30-Day Execution Velocity';
      results.push(
        store.writeMemory({
          workspaceId,
          workflowId,
          agentId: 'operations',
          memoryType: 'semantic',
          scope: 'workspace',
          category: 'operational_constraint',
          key: 'approved_operations_omtm_and_capacity',
          title: 'Approved Operations Plan & One Metric That Matters',
          content: `Approved Operations OMTM: ${omtm}`,
          provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
          verificationStatus: 'VERIFIED',
          approvalStatus: 'approved',
          sourceType: 'stage_approval',
          sourceStage: 'operations',
          confirmedByUser: true,
          importance: 0.9,
          isDemo,
        })
      );
      break;
    }

    case 'auditor': {
      const score = stageOutput.feasibilityScore ?? 92;
      results.push(
        store.writeMemory({
          workspaceId,
          workflowId,
          agentId: 'auditor',
          memoryType: 'episodic',
          scope: 'workspace',
          category: 'audit_finding',
          key: 'approved_auditor_feasibility_verdict',
          title: `Approved Quality & Feasibility Audit (${score}/100)`,
          content: `Auditor Feasibility Score: ${score}/100. Summary: ${
            stageOutput.summaryReport || 'Audit verified.'
          }`,
          provenance: isDemo ? 'DEMO DATA' : 'APPROVED_STAGE_OUTPUT',
          verificationStatus: 'VERIFIED',
          approvalStatus: 'approved',
          sourceType: 'stage_approval',
          sourceStage: 'auditor',
          confirmedByUser: true,
          importance: 0.92,
          isDemo,
        })
      );
      break;
    }
  }

  return results;
}

/**
 * Captures working/episodic memory when a human rejects/revises a workflow stage.
 */
export function captureStageRejectionMemory(
  store: AgentMemoryStore,
  params: {
    workspaceId: string;
    workflowId?: string;
    agentId: AgentId;
    feedback: string;
    invalidatedStages?: AgentId[];
  }
): MemoryWriteResult {
  const { workspaceId, workflowId, agentId, feedback, invalidatedStages = [] } = params;
  const isDemo = workspaceId === 'demo';

  return store.writeMemory({
    workspaceId,
    workflowId,
    agentId,
    memoryType: 'working',
    scope: 'workflow',
    category: 'rejection_feedback',
    key: `stage_rejection_feedback_${agentId}`,
    title: `Revision Requested on ${agentId.toUpperCase()} Stage`,
    content: `Founder rejected/revised ${agentId.toUpperCase()} stage with mandatory revision feedback: "${
      feedback || 'Revise output to align with business constraints.'
    }". Invalidated downstream stages: [${invalidatedStages.join(', ')}].`,
    provenance: isDemo ? 'DEMO DATA' : 'USER PROVIDED',
    verificationStatus: 'VERIFIED',
    approvalStatus: 'approved',
    sourceType: 'stage_rejection',
    sourceStage: agentId,
    confirmedByUser: true,
    importance: 0.95,
    isDemo,
  });
}

/**
 * Synchronizes structured workspace entities (Brief, Decisions, Experiments, Insights, Assumptions, manual MemoryItems)
 * into the AgentMemoryStore without contaminating workspaces.
 */
export function syncWorkspaceBusinessStateToMemory(
  store: AgentMemoryStore,
  params: {
    workspaceId: string;
    brief?: Partial<BusinessBrief>;
    outputs?: Partial<AgentOutputs>;
    approvals?: Partial<Record<AgentId, StageApproval>>;
    decisions?: DecisionLogItem[];
    experiments?: ExperimentItem[];
    insights?: LearningInsight[];
    assumptions?: AssumptionItem[];
    memoryItems?: BusinessMemoryItem[];
  }
): { syncedCount: number } {
  const workspaceId = (params.workspaceId || 'real').trim();
  const isDemo = workspaceId === 'demo';
  let syncedCount = 0;

  // 1. Business Brief -> business_identity & user_preference
  if (params.brief?.whatISell && params.brief?.whoItIsFor) {
    const res = store.writeMemory({
      workspaceId,
      agentId: 'user',
      memoryType: 'semantic',
      scope: 'workspace',
      category: 'business_identity',
      key: 'core_business_brief',
      title: 'Core Business Brief & Offer Identity',
      content: `What I Sell: ${params.brief.whatISell} | Target ICP: ${params.brief.whoItIsFor} | Channels: ${
        params.brief.whereCustomersAre || 'LinkedIn'
      } | Budget & Time: ${params.brief.budgetAndTime || 'Constrained'} | 30-Day Goal: ${
        params.brief.thirtyDayGoal || 'First paying pilot clients'
      }`,
      provenance: isDemo ? 'DEMO DATA' : 'USER PROVIDED',
      verificationStatus: 'VERIFIED',
      approvalStatus: 'approved',
      sourceType: 'user_input',
      confirmedByUser: true,
      importance: 0.96,
      isDemo,
    });
    if (res.success) syncedCount += 1;
  }

  // 2. Approved Stage Outputs
  if (params.outputs && params.approvals) {
    const stages: AgentId[] = [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ];
    for (const st of stages) {
      if (params.approvals[st]?.status === 'approved' && params.outputs[st]) {
        const resList = captureApprovedStageMemory(store, {
          workspaceId,
          agentId: st,
          stageOutput: params.outputs[st],
          feedback: params.approvals[st]?.feedback,
        });
        syncedCount += resList.filter((r) => r.success).length;
      }
    }
  }

  // 3. Strategic Decisions
  if (Array.isArray(params.decisions)) {
    for (const dec of params.decisions) {
      if (!dec || !dec.decision) continue;
      if (workspaceId === 'real' && dec.isDemo) continue;
      const res = store.writeMemory({
        workspaceId,
        agentId: 'user',
        memoryType: 'decision',
        scope: 'workspace',
        category: 'pricing_decision',
        key: `decision_${dec.id}`,
        title: dec.title || `Strategic Decision: ${dec.decision.slice(0, 60)}`,
        content: `Decision: ${dec.decision}. Reason: ${dec.reason || dec.rationale || 'Strategic alignment'}. Evidence: ${
          dec.evidence || 'Founder confirmed'
        }. Impact: ${dec.impact || 'Active guardrail'}.`,
        provenance: isDemo ? 'DEMO DATA' : 'DECISION_LOG',
        verificationStatus: 'VERIFIED',
        approvalStatus: 'approved',
        sourceType: 'decision_log',
        sourceId: dec.id,
        confirmedByUser: dec.confirmedByUser ?? true,
        importance: 0.94,
        isDemo: isDemo || Boolean(dec.isDemo),
      });
      if (res.success) syncedCount += 1;
    }
  }

  // 4. Experiments & Empirical Outcomes
  if (Array.isArray(params.experiments)) {
    for (const exp of params.experiments) {
      if (!exp || !exp.title) continue;
      if (workspaceId === 'real' && exp.isDemo) continue;
      const hasOutcome = Boolean(exp.results || exp.actualResult || exp.status === 'COMPLETED' || exp.status === 'CONCLUDED');
      const res = store.writeMemory({
        workspaceId,
        agentId: 'user',
        memoryType: hasOutcome ? 'outcome' : 'experiment',
        scope: 'workspace',
        category: 'experiment_outcome',
        key: `experiment_${exp.id}`,
        title: `Experiment: ${exp.title}`,
        content: hasOutcome
          ? `Hypothesis: "${exp.hypothesis}". Empirical Outcome: ${
              exp.actualResult || JSON.stringify(exp.results || {})
            }. Decision: ${exp.decision || 'CONTINUE'}.`
          : `Active Hypothesis Under Test: "${exp.hypothesis}" (Target Metric: ${
              exp.metric || exp.primaryMetric || 'Responses'
            }, Threshold: ${exp.targetValue || exp.successThreshold || 'TBD'}).`,
        provenance: isDemo ? 'DEMO DATA' : hasOutcome ? 'EXPERIMENT RESULT' : 'USER PROVIDED',
        verificationStatus: hasOutcome ? 'TESTED_OUTCOME' : 'HYPOTHESIS',
        approvalStatus: 'approved',
        sourceType: 'experiment_result',
        sourceId: exp.id,
        hasEmpiricalEvidence: hasOutcome,
        confirmedByUser: true,
        importance: hasOutcome ? 0.92 : 0.75,
        isDemo: isDemo || Boolean(exp.isDemo),
      });
      if (res.success) syncedCount += 1;
    }
  }

  // 5. Learning Insights
  if (Array.isArray(params.insights)) {
    for (const ins of params.insights) {
      if (!ins || (!ins.hypothesis && !ins.title)) continue;
      if (workspaceId === 'real' && ins.isDemo) continue;
      const res = store.writeMemory({
        workspaceId,
        agentId: 'user',
        memoryType: 'outcome',
        scope: 'workspace',
        category: 'experiment_outcome',
        key: `insight_${ins.id}`,
        title: ins.title || ins.experimentTitle || 'Validated Learning Insight',
        content: `Hypothesis: ${ins.hypothesis || ins.summary || ''}. Observed Result: ${
          ins.actualResult || ''
        }. Updated Strategy: ${ins.updatedStrategy || ''}.`,
        provenance: isDemo ? 'DEMO DATA' : 'EXPERIMENT RESULT',
        verificationStatus: 'TESTED_OUTCOME',
        approvalStatus: 'approved',
        sourceType: 'experiment_result',
        sourceId: ins.id,
        hasEmpiricalEvidence: true,
        confirmedByUser: true,
        importance: 0.9,
        isDemo: isDemo || Boolean(ins.isDemo),
      });
      if (res.success) syncedCount += 1;
    }
  }

  // 6. Tracked Assumptions (strictly stored as ASSUMPTION, never promoted to VERIFIED unless SUPPORTED/TESTED_TRUE)
  if (Array.isArray(params.assumptions)) {
    for (const assump of params.assumptions) {
      if (!assump || !assump.statement) continue;
      if (workspaceId === 'real' && assump.isDemo) continue;
      const isTestedTrue = assump.status === 'SUPPORTED' || assump.status === 'TESTED_TRUE';
      const res = store.writeMemory({
        workspaceId,
        agentId: 'user',
        memoryType: 'experiment',
        scope: 'workspace',
        category: 'general',
        key: `assumption_${assump.id}`,
        title: `Business Assumption (${assump.status})`,
        content: `Assumption: "${assump.statement}". Status: ${assump.status}. Evidence: ${assump.evidence}.`,
        provenance: isDemo ? 'DEMO DATA' : 'USER PROVIDED',
        verificationStatus: isTestedTrue ? 'TESTED_OUTCOME' : 'ASSUMPTION',
        approvalStatus: 'approved',
        sourceType: 'manual_memory',
        sourceId: assump.id,
        hasEmpiricalEvidence: isTestedTrue,
        confirmedByUser: isTestedTrue,
        importance: 0.72,
        isDemo: isDemo || Boolean(assump.isDemo),
      });
      if (res.success) syncedCount += 1;
    }
  }

  // 7. Manual BusinessMemoryItems
  if (Array.isArray(params.memoryItems)) {
    for (const mem of params.memoryItems) {
      if (!mem) continue;
      if (workspaceId === 'real' && mem.isDemo) continue;
      const title = mem.title || (mem as any).key || 'Business Memory';
      const content = mem.content || (mem as any).value || '';
      if (!content) continue;
      const res = store.writeMemory({
        workspaceId,
        agentId: 'user',
        memoryType: 'semantic',
        scope: 'workspace',
        category: 'general',
        key: `manual_mem_${mem.id}`,
        title: String(title),
        content: String(content),
        provenance: isDemo ? 'DEMO DATA' : 'USER PROVIDED',
        verificationStatus:
          mem.verifiedByUser || (mem as any).verified ? 'VERIFIED' : 'UNVERIFIED',
        approvalStatus: 'approved',
        sourceType: 'manual_memory',
        sourceId: mem.id,
        confirmedByUser: Boolean(mem.verifiedByUser || (mem as any).verified),
        importance: 0.85,
        isDemo: isDemo || Boolean(mem.isDemo),
      });
      if (res.success) syncedCount += 1;
    }
  }

  return { syncedCount };
}
