/**
 * STAGE 2.12, 2.13 & 2.14 — DOMAIN REPOSITORIES WITH RBAC, WORKSPACE ISOLATION & PAGINATION
 */

import type { DatabaseProvider } from '../database';
import { DataLayerError } from '../database';
import type {
  ApprovalStatus,
  AuthenticatedPrincipal,
  BusinessStateEntity,
  PaginatedResult,
  PaginationParams,
  PersistedDecisionEntity,
  PersistedEvaluationCaseEntity,
  PersistedEvaluationRunEntity,
  PersistedExperimentEntity,
  PersistedLeadEntity,
  PersistedMemoryEntity,
  PersistedObservabilityTraceEntity,
  PersistedRagChunkEntity,
  PersistedRagDocumentEntity,
  PersistedRecoveryEventEntity,
  PersistedSecurityAuditEventEntity,
  PersistedTaskEntity,
  UserEntity,
  WorkflowApprovalEntity,
  WorkflowExecutionEntity,
  WorkspaceEntity,
  WorkspaceMemberEntity,
  WorkspaceRole,
  WorkspaceType,
} from '../dataTypes';
import type { BusinessPersistentState } from '../../services/persistence';
import { redactSensitiveData, redactSensitiveString } from '../../utils/observability';
import { sanitizeMemoryText } from '../../utils/memoryStore';
import type { AgentId } from '../../types';

function sanitizeAndValidateState(rawState: any): BusinessPersistentState {
  const s = structuredClone(rawState || {});
  s.leadsList = Array.isArray(s.leadsList) ? s.leadsList : Array.isArray(s.crmLeads) ? s.crmLeads : [];
  s.tasks = Array.isArray(s.tasks) ? s.tasks : Array.isArray(s.commandTasks) ? s.commandTasks : [];
  s.contentItems = Array.isArray(s.contentItems) ? s.contentItems : [];
  s.campaigns = Array.isArray(s.campaigns) ? s.campaigns : [];
  s.experiments = Array.isArray(s.experiments) ? s.experiments : [];
  s.experimentResults = Array.isArray(s.experimentResults) ? s.experimentResults : [];
  s.metrics = Array.isArray(s.metrics) ? s.metrics : [];
  s.insights = Array.isArray(s.insights) ? s.insights : [];
  s.memoryItems = Array.isArray(s.memoryItems) ? s.memoryItems : [];
  s.assumptions = Array.isArray(s.assumptions) ? s.assumptions : [];
  s.decisions = Array.isArray(s.decisions) ? s.decisions : Array.isArray(s.decisionLog) ? s.decisionLog : [];
  s.snapshots = Array.isArray(s.snapshots) ? s.snapshots : [];
  s.auditLog = Array.isArray(s.auditLog) ? s.auditLog : [];
  s.outputs = s.outputs && typeof s.outputs === 'object' ? s.outputs : {};
  s.approvals = s.approvals && typeof s.approvals === 'object' ? s.approvals : {};
  return s as BusinessPersistentState;
}

function evaluateMemoryPoisoningRisk(content: string, title: string): { flagged: boolean; reasons: string[] } {
  const cCheck = sanitizeMemoryText(content || '');
  const tCheck = sanitizeMemoryText(title || '');
  const reasons: string[] = [];
  if (cCheck.promptInjectionDetected) reasons.push('Prompt injection pattern detected in memory content');
  if (tCheck.promptInjectionDetected) reasons.push('Prompt injection pattern detected in memory title');
  return { flagged: reasons.length > 0, reasons };
}

const ROLE_WEIGHT: Record<WorkspaceRole, number> = {
  viewer: 1,
  operator: 2,
  admin: 3,
  owner: 4,
};

function nowIso(): string {
  return new Date().toISOString();
}

export function requireWorkspaceAccess(
  principal: AuthenticatedPrincipal | null | undefined,
  targetWorkspaceId: string,
  minimumRole: WorkspaceRole = 'viewer'
): WorkspaceRole {
  if (!principal || !principal.userId || !principal.workspaceId) {
    throw new DataLayerError(
      'AUTHENTICATION_REQUIRED',
      'Authenticated principal is required for repository operations.'
    );
  }

  const effectiveRole =
    principal.rolesByWorkspace?.[targetWorkspaceId] ||
    (principal.workspaceId === targetWorkspaceId ? principal.role : undefined);

  if (!effectiveRole) {
    throw new DataLayerError(
      'WORKSPACE_ACCESS_DENIED',
      `User "${principal.userId}" is not authorized to access workspace "${targetWorkspaceId}".`
    );
  }

  if (
    (targetWorkspaceId === 'real' && principal.isDemoMode && !principal.rolesByWorkspace?.['real']) ||
    (targetWorkspaceId === 'demo' &&
      !principal.isDemoMode &&
      principal.workspaceId === 'real' &&
      !principal.rolesByWorkspace?.['demo'])
  ) {
    throw new DataLayerError(
      'WORKSPACE_ISOLATION_VIOLATION',
      `Cross-mode access between real and demo workspaces is prohibited (requested="${targetWorkspaceId}").`
    );
  }

  if (
    targetWorkspaceId === 'demo_eval_sandbox' &&
    !principal.isEvaluationSandbox &&
    !principal.rolesByWorkspace?.['demo_eval_sandbox']
  ) {
    throw new DataLayerError(
      'EVALUATION_SANDBOX_VIOLATION',
      'Evaluation sandbox records cannot be accessed from a non-evaluation context.'
    );
  }

  if (ROLE_WEIGHT[effectiveRole] < ROLE_WEIGHT[minimumRole]) {
    throw new DataLayerError(
      'INSUFFICIENT_ROLE_PERMISSION',
      `Role "${effectiveRole}" does not meet minimum required role "${minimumRole}" in workspace "${targetWorkspaceId}".`
    );
  }

  return effectiveRole;
}

export function buildPaginatedResult<T>(
  allItems: T[],
  params?: PaginationParams
): PaginatedResult<T> {
  const limit = Math.max(1, Math.min(200, params?.limit ?? 50));
  let offset = Math.max(0, params?.offset ?? 0);

  if (params?.cursor) {
    try {
      const decoded = Buffer.from(params.cursor, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (typeof parsed.offset === 'number' && parsed.offset >= 0) {
        offset = parsed.offset;
      }
    } catch {
      // Ignore malformed cursor and use offset
    }
  }

  const total = allItems.length;
  const items = allItems.slice(offset, offset + limit);
  const nextOffset = offset + items.length;
  const hasMore = nextOffset < total;
  const nextCursor = hasMore
    ? Buffer.from(JSON.stringify({ offset: nextOffset }), 'utf8').toString('base64')
    : null;

  return {
    items,
    total,
    limit,
    offset,
    hasMore,
    nextCursor,
  };
}

// ============================================================================
// 1. USER REPOSITORY
// ============================================================================

export class UserRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public upsertUser(input: {
    id: string;
    email: string;
    displayName: string;
    status?: 'active' | 'disabled';
  }): UserEntity {
    const now = nowIso();
    const status = input.status || 'active';
    this.db.execute(
      `INSERT INTO users (id, email, display_name, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         email = excluded.email,
         display_name = excluded.display_name,
         status = excluded.status,
         updated_at = excluded.updated_at`,
      [input.id, input.email, input.displayName, status, now, now]
    );
    return this.getById(input.id)!;
  }

  public getById(id: string): UserEntity | null {
    const row = this.db.queryOne<any>(
      `SELECT id, email, display_name, status, created_at, updated_at FROM users WHERE id = ?`,
      [id]
    );
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

// ============================================================================
// 2. WORKSPACE REPOSITORY
// ============================================================================

export class WorkspaceRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public upsertWorkspace(input: {
    id: string;
    name: string;
    workspaceType: WorkspaceType;
    ownerUserId: string;
    isDemo: boolean;
  }): WorkspaceEntity {
    const now = nowIso();
    this.db.execute(
      `INSERT INTO workspaces (id, name, workspace_type, owner_user_id, is_demo, version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         workspace_type = excluded.workspace_type,
         owner_user_id = excluded.owner_user_id,
         is_demo = excluded.is_demo,
         version = workspaces.version + 1,
         updated_at = excluded.updated_at`,
      [
        input.id,
        input.name,
        input.workspaceType,
        input.ownerUserId,
        input.isDemo ? 1 : 0,
        now,
        now,
      ]
    );
    return this.getById(input.id)!;
  }

  public getById(id: string): WorkspaceEntity | null {
    const row = this.db.queryOne<any>(
      `SELECT id, name, workspace_type, owner_user_id, is_demo, version, created_at, updated_at
       FROM workspaces WHERE id = ?`,
      [id]
    );
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      workspaceType: row.workspace_type,
      ownerUserId: row.owner_user_id,
      isDemo: Number(row.is_demo) === 1,
      version: Number(row.version),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public deleteWorkspace(principal: AuthenticatedPrincipal, workspaceId: string): boolean {
    requireWorkspaceAccess(principal, workspaceId, 'owner');
    const res = this.db.execute(`DELETE FROM workspaces WHERE id = ?`, [workspaceId]);
    return res.changes > 0;
  }
}

// ============================================================================
// 3. WORKSPACE MEMBER REPOSITORY
// ============================================================================

export class WorkspaceMemberRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public assignMember(input: {
    id?: string;
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }): WorkspaceMemberEntity {
    const now = nowIso();
    const id = input.id || `wm_${input.workspaceId}_${input.userId}`;
    this.db.execute(
      `INSERT INTO workspace_members (id, workspace_id, user_id, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(workspace_id, user_id) DO UPDATE SET
         role = excluded.role,
         updated_at = excluded.updated_at`,
      [id, input.workspaceId, input.userId, input.role, now, now]
    );
    return this.getMember(input.workspaceId, input.userId)!;
  }

  public getMember(workspaceId: string, userId: string): WorkspaceMemberEntity | null {
    const row = this.db.queryOne<any>(
      `SELECT id, workspace_id, user_id, role, created_at, updated_at
       FROM workspace_members WHERE workspace_id = ? AND user_id = ?`,
      [workspaceId, userId]
    );
    if (!row) return null;
    return {
      id: row.id,
      workspaceId: row.workspace_id,
      userId: row.user_id,
      role: row.role,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public listMembers(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): WorkspaceMemberEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT id, workspace_id, user_id, role, created_at, updated_at
       FROM workspace_members WHERE workspace_id = ? ORDER BY created_at ASC`,
      [workspaceId]
    );
    return rows.map((row) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      userId: row.user_id,
      role: row.role,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }
}

// ============================================================================
// 4. BUSINESS STATE REPOSITORY
// ============================================================================

export class BusinessStateRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public upsert(
    principal: AuthenticatedPrincipal,
    input: {
      workspaceId: string;
      state: any;
      schemaVersion?: number;
      expectedVersion?: number;
    }
  ): BusinessStateEntity {
    requireWorkspaceAccess(principal, input.workspaceId, 'operator');

    const wsExists = this.db.queryOne<{ id: string }>(
      `SELECT id FROM workspaces WHERE id = ?`,
      [input.workspaceId]
    );
    if (!wsExists) {
      throw new DataLayerError(
        'WORKSPACE_NOT_FOUND',
        `Workspace "${input.workspaceId}" does not exist.`
      );
    }

    if (
      !input.state ||
      typeof input.state !== 'object' ||
      !input.state.brief ||
      typeof input.state.brief !== 'object' ||
      typeof input.state.brief.whatISell !== 'string'
    ) {
      throw new DataLayerError(
        'VALIDATION_ERROR',
        'Business state payload failed schema validation: brief.whatISell is required.'
      );
    }

    const normalizedState = sanitizeAndValidateState(input.state);
    const now = nowIso();
    const existing = this.db.queryOne<{ version: number; created_at: string }>(
      `SELECT version, created_at FROM business_states WHERE workspace_id = ?`,
      [input.workspaceId]
    );

    if (
      input.expectedVersion !== undefined &&
      existing &&
      Number(existing.version) !== input.expectedVersion
    ) {
      throw new DataLayerError(
        'OPTIMISTIC_CONCURRENCY_CONFLICT',
        `Business state version conflict in workspace "${input.workspaceId}": expected v${input.expectedVersion}, found v${existing.version}.`,
        true
      );
    }

    const nextVersion = existing ? Number(existing.version) + 1 : 1;
    const createdAt = existing ? existing.created_at : now;

    this.db.execute(
      `INSERT INTO business_states (workspace_id, version, schema_version, is_demo_mode, state_json, updated_by_user_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(workspace_id) DO UPDATE SET
         version = excluded.version,
         schema_version = excluded.schema_version,
         is_demo_mode = excluded.is_demo_mode,
         state_json = excluded.state_json,
         updated_by_user_id = excluded.updated_by_user_id,
         updated_at = excluded.updated_at`,
      [
        input.workspaceId,
        nextVersion,
        input.schemaVersion ?? 6,
        normalizedState.isDemoMode ? 1 : 0,
        JSON.stringify(normalizedState),
        principal.userId,
        createdAt,
        now,
      ]
    );

    return {
      workspaceId: input.workspaceId,
      version: nextVersion,
      schemaVersion: input.schemaVersion ?? 6,
      isDemoMode: Boolean(normalizedState.isDemoMode),
      state: normalizedState,
      updatedByUserId: principal.userId,
      createdAt,
      updatedAt: now,
    };
  }

  public getByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): BusinessStateEntity | null {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const row = this.db.queryOne<any>(
      `SELECT workspace_id, version, schema_version, is_demo_mode, state_json, updated_by_user_id, created_at, updated_at
       FROM business_states WHERE workspace_id = ?`,
      [workspaceId]
    );
    if (!row) return null;
    return {
      workspaceId: row.workspace_id,
      version: Number(row.version),
      schemaVersion: Number(row.schema_version),
      isDemoMode: Number(row.is_demo_mode) === 1,
      state: JSON.parse(row.state_json),
      updatedByUserId: row.updated_by_user_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

// ============================================================================
// 5. WORKFLOW & APPROVAL REPOSITORY
// ============================================================================

export class WorkflowRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public saveWorkflowExecution(
    principal: AuthenticatedPrincipal,
    input: Omit<WorkflowExecutionEntity, 'version' | 'updatedAt'> & {
      expectedVersion?: number;
    }
  ): WorkflowExecutionEntity {
    requireWorkspaceAccess(principal, input.workspaceId, 'operator');
    const now = nowIso();
    const existing = this.db.queryOne<{ version: number }>(
      `SELECT version FROM workflow_executions WHERE workflow_id = ?`,
      [input.workflowId]
    );

    if (
      input.expectedVersion !== undefined &&
      existing &&
      Number(existing.version) !== input.expectedVersion
    ) {
      throw new DataLayerError(
        'OPTIMISTIC_CONCURRENCY_CONFLICT',
        `Workflow "${input.workflowId}" version mismatch: expected v${input.expectedVersion}, found v${existing.version}`,
        true
      );
    }

    const nextVersion = existing ? Number(existing.version) + 1 : 1;

    this.db.execute(
      `INSERT INTO workflow_executions (
         workflow_id, workspace_id, current_stage, status, version,
         execution_history_json, failure_classification, fallback_status,
         approval_status_json, invalidation_info_json, tool_execution_refs_json,
         validation_metadata_json, recovery_refs_json, started_at, updated_at, completed_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(workflow_id) DO UPDATE SET
         current_stage = excluded.current_stage,
         status = excluded.status,
         version = excluded.version,
         execution_history_json = excluded.execution_history_json,
         failure_classification = excluded.failure_classification,
         fallback_status = excluded.fallback_status,
         approval_status_json = excluded.approval_status_json,
         invalidation_info_json = excluded.invalidation_info_json,
         tool_execution_refs_json = excluded.tool_execution_refs_json,
         validation_metadata_json = excluded.validation_metadata_json,
         recovery_refs_json = excluded.recovery_refs_json,
         updated_at = excluded.updated_at,
         completed_at = excluded.completed_at`,
      [
        input.workflowId,
        input.workspaceId,
        input.currentStage,
        input.status,
        nextVersion,
        JSON.stringify(input.executionHistory || []),
        input.failureClassification,
        input.fallbackStatus ? 1 : 0,
        JSON.stringify(input.approvalStatus || {}),
        JSON.stringify(input.invalidationInfo || []),
        JSON.stringify(input.toolExecutionRefs || []),
        JSON.stringify(input.validationMetadata || {}),
        JSON.stringify(input.recoveryRefs || []),
        input.startedAt || now,
        now,
        input.completedAt,
      ]
    );

    return this.getWorkflowById(principal, input.workspaceId, input.workflowId)!;
  }

  public getWorkflowById(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    workflowId: string
  ): WorkflowExecutionEntity | null {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const row = this.db.queryOne<any>(
      `SELECT * FROM workflow_executions WHERE workflow_id = ? AND workspace_id = ?`,
      [workflowId, workspaceId]
    );
    if (!row) return null;
    return this.mapWorkflowRow(row);
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): WorkflowExecutionEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT * FROM workflow_executions WHERE workspace_id = ? ORDER BY updated_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapWorkflowRow(r));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<WorkflowExecutionEntity> {
    const items = this.listByWorkspace(principal, workspaceId);
    return buildPaginatedResult(items, params);
  }

  private mapWorkflowRow(row: any): WorkflowExecutionEntity {
    return {
      workflowId: row.workflow_id,
      workspaceId: row.workspace_id,
      currentStage: row.current_stage,
      status: row.status,
      version: Number(row.version),
      executionHistory: JSON.parse(row.execution_history_json || '[]'),
      failureClassification: row.failure_classification,
      fallbackStatus: Number(row.fallback_status) === 1,
      approvalStatus: JSON.parse(row.approval_status_json || '{}'),
      invalidationInfo: JSON.parse(row.invalidation_info_json || '[]'),
      toolExecutionRefs: JSON.parse(row.tool_execution_refs_json || '[]'),
      validationMetadata: JSON.parse(row.validation_metadata_json || '{}'),
      recoveryRefs: JSON.parse(row.recovery_refs_json || '[]'),
      startedAt: row.started_at,
      updatedAt: row.updated_at,
      completedAt: row.completed_at,
    };
  }

  public upsertApproval(
    principal: AuthenticatedPrincipal,
    input: {
      workspaceId: string;
      workflowId?: string | null;
      stage: AgentId;
      status: ApprovalStatus;
      notes?: string | null;
      invalidatedDownstreamStages?: AgentId[];
      expectedVersion?: number;
    }
  ): WorkflowApprovalEntity {
    requireWorkspaceAccess(principal, input.workspaceId, 'operator');
    const now = nowIso();
    const existing = this.db.queryOne<any>(
      `SELECT id, version, created_at FROM workflow_approvals WHERE workspace_id = ? AND stage = ?`,
      [input.workspaceId, input.stage]
    );

    if (
      input.expectedVersion !== undefined &&
      existing &&
      Number(existing.version) !== input.expectedVersion
    ) {
      throw new DataLayerError(
        'OPTIMISTIC_CONCURRENCY_CONFLICT',
        `Approval stage "${input.stage}" in workspace "${input.workspaceId}" was already modified (expected v${input.expectedVersion}, found v${existing.version}).`,
        true
      );
    }

    const id = existing ? existing.id : `appr_${input.workspaceId}_${input.stage}`;
    const nextVersion = existing ? Number(existing.version) + 1 : 1;
    const createdAt = existing ? existing.created_at : now;

    this.db.execute(
      `INSERT INTO workflow_approvals (
         id, workspace_id, workflow_id, stage, status, version,
         approved_by_user_id, notes, invalidated_downstream_json, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(workspace_id, stage) DO UPDATE SET
         workflow_id = excluded.workflow_id,
         status = excluded.status,
         version = excluded.version,
         approved_by_user_id = excluded.approved_by_user_id,
         notes = excluded.notes,
         invalidated_downstream_json = excluded.invalidated_downstream_json,
         updated_at = excluded.updated_at`,
      [
        id,
        input.workspaceId,
        input.workflowId ?? null,
        input.stage,
        input.status,
        nextVersion,
        principal.userId,
        input.notes ?? null,
        JSON.stringify(input.invalidatedDownstreamStages || []),
        createdAt,
        now,
      ]
    );

    return this.getApprovalByStage(principal, input.workspaceId, input.stage)!;
  }

  public getApprovalByStage(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    stage: AgentId
  ): WorkflowApprovalEntity | null {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const row = this.db.queryOne<any>(
      `SELECT * FROM workflow_approvals WHERE workspace_id = ? AND stage = ?`,
      [workspaceId, stage]
    );
    if (!row) return null;
    return {
      id: row.id,
      workspaceId: row.workspace_id,
      workflowId: row.workflow_id,
      stage: row.stage,
      status: row.status,
      version: Number(row.version),
      approvedByUserId: row.approved_by_user_id,
      notes: row.notes,
      invalidatedDownstreamStages: JSON.parse(row.invalidated_downstream_json || '[]'),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public listApprovals(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): WorkflowApprovalEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT * FROM workflow_approvals WHERE workspace_id = ? ORDER BY created_at ASC`,
      [workspaceId]
    );
    return rows.map((row) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      workflowId: row.workflow_id,
      stage: row.stage,
      status: row.status,
      version: Number(row.version),
      approvedByUserId: row.approved_by_user_id,
      notes: row.notes,
      invalidatedDownstreamStages: JSON.parse(row.invalidated_downstream_json || '[]'),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }
}

// ============================================================================
// 6. LEAD, TASK, EXPERIMENT & DECISION REPOSITORIES
// ============================================================================

export class LeadRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public upsertLead(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    lead: any,
    expectedVersion?: number
  ): PersistedLeadEntity {
    requireWorkspaceAccess(principal, workspaceId, 'operator');
    const now = nowIso();
    const existing = this.db.queryOne<{ version: number; created_at: string }>(
      `SELECT version, created_at FROM leads WHERE workspace_id = ? AND id = ?`,
      [workspaceId, lead.id]
    );
    if (
      expectedVersion !== undefined &&
      existing &&
      Number(existing.version) !== expectedVersion
    ) {
      throw new DataLayerError(
        'OPTIMISTIC_CONCURRENCY_CONFLICT',
        `Lead "${lead.id}" version conflict: expected v${expectedVersion}, found v${existing.version}`,
        true
      );
    }
    const nextVersion = existing ? Number(existing.version) + 1 : 1;
    const createdAt = existing ? existing.created_at : lead.createdAt || now;
    const isDemo = workspaceId === 'demo' || Boolean(lead.isDemo);
    const provenance = lead.provenance || (isDemo ? 'DEMO SAMPLE' : 'USER ENTERED');

    this.db.execute(
      `INSERT INTO leads (id, workspace_id, company_name, status, provenance, is_demo, version, lead_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(workspace_id, id) DO UPDATE SET
         company_name = excluded.company_name,
         status = excluded.status,
         provenance = excluded.provenance,
         is_demo = excluded.is_demo,
         version = excluded.version,
         lead_json = excluded.lead_json,
         updated_at = excluded.updated_at`,
      [
        lead.id,
        workspaceId,
        lead.companyName || 'Unnamed Lead',
        lead.status || 'New',
        provenance,
        isDemo ? 1 : 0,
        nextVersion,
        JSON.stringify({ ...lead, provenance, isDemo }),
        createdAt,
        now,
      ]
    );

    return {
      ...lead,
      provenance,
      isDemo,
      workspaceId,
      version: nextVersion,
      createdAt,
      updatedAt: now,
    };
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): PersistedLeadEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT workspace_id, version, lead_json, created_at, updated_at
       FROM leads WHERE workspace_id = ? ORDER BY created_at DESC, id ASC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      ...JSON.parse(r.lead_json),
      workspaceId: r.workspace_id,
      version: Number(r.version),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<PersistedLeadEntity> {
    return buildPaginatedResult(this.listByWorkspace(principal, workspaceId), params);
  }
}

export class TaskRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public upsertTask(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    task: any,
    expectedVersion?: number
  ): PersistedTaskEntity {
    requireWorkspaceAccess(principal, workspaceId, 'operator');
    const now = nowIso();
    const existing = this.db.queryOne<{ version: number; created_at: string }>(
      `SELECT version, created_at FROM tasks WHERE workspace_id = ? AND id = ?`,
      [workspaceId, task.id]
    );
    if (
      expectedVersion !== undefined &&
      existing &&
      Number(existing.version) !== expectedVersion
    ) {
      throw new DataLayerError(
        'OPTIMISTIC_CONCURRENCY_CONFLICT',
        `Task "${task.id}" version conflict: expected v${expectedVersion}, found v${existing.version}`,
        true
      );
    }
    const nextVersion = existing ? Number(existing.version) + 1 : 1;
    const createdAt = existing ? existing.created_at : now;

    this.db.execute(
      `INSERT INTO tasks (id, workspace_id, title, status, priority, agent_id, version, task_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(workspace_id, id) DO UPDATE SET
         title = excluded.title,
         status = excluded.status,
         priority = excluded.priority,
         agent_id = excluded.agent_id,
         version = excluded.version,
         task_json = excluded.task_json,
         updated_at = excluded.updated_at`,
      [
        task.id,
        workspaceId,
        task.title,
        task.status || 'todo',
        task.priority || 'Medium',
        task.agentId || 'operations',
        nextVersion,
        JSON.stringify(task),
        createdAt,
        now,
      ]
    );

    return {
      ...task,
      workspaceId,
      version: nextVersion,
      createdAt,
      updatedAt: now,
    };
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): PersistedTaskEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT workspace_id, version, task_json, created_at, updated_at
       FROM tasks WHERE workspace_id = ? ORDER BY created_at DESC, id ASC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      ...JSON.parse(r.task_json),
      workspaceId: r.workspace_id,
      version: Number(r.version),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<PersistedTaskEntity> {
    return buildPaginatedResult(this.listByWorkspace(principal, workspaceId), params);
  }
}

export class ExperimentRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public upsertExperiment(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    exp: any
  ): PersistedExperimentEntity {
    requireWorkspaceAccess(principal, workspaceId, 'operator');
    const now = nowIso();
    const existing = this.db.queryOne<{ version: number; created_at: string }>(
      `SELECT version, created_at FROM experiments WHERE workspace_id = ? AND id = ?`,
      [workspaceId, exp.id]
    );
    const nextVersion = existing ? Number(existing.version) + 1 : 1;
    const createdAt = existing ? existing.created_at : exp.createdAt || now;

    this.db.execute(
      `INSERT INTO experiments (id, workspace_id, title, status, decision, version, experiment_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(workspace_id, id) DO UPDATE SET
         title = excluded.title,
         status = excluded.status,
         decision = excluded.decision,
         version = excluded.version,
         experiment_json = excluded.experiment_json,
         updated_at = excluded.updated_at`,
      [
        exp.id,
        workspaceId,
        exp.title,
        exp.status || 'Planned',
        exp.decision ?? null,
        nextVersion,
        JSON.stringify(exp),
        createdAt,
        now,
      ]
    );

    return {
      ...exp,
      workspaceId,
      version: nextVersion,
      createdAt,
      updatedAt: now,
    };
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): PersistedExperimentEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT workspace_id, version, experiment_json, created_at, updated_at
       FROM experiments WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      ...JSON.parse(r.experiment_json),
      workspaceId: r.workspace_id,
      version: Number(r.version),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<PersistedExperimentEntity> {
    return buildPaginatedResult(this.listByWorkspace(principal, workspaceId), params);
  }
}

export class DecisionRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public upsertDecision(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    dec: any
  ): PersistedDecisionEntity {
    requireWorkspaceAccess(principal, workspaceId, 'operator');
    const now = nowIso();
    const existing = this.db.queryOne<{ version: number; created_at: string }>(
      `SELECT version, created_at FROM decisions WHERE workspace_id = ? AND id = ?`,
      [workspaceId, dec.id]
    );
    const nextVersion = existing ? Number(existing.version) + 1 : 1;
    const createdAt = existing ? existing.created_at : dec.createdAt || now;

    this.db.execute(
      `INSERT INTO decisions (id, workspace_id, decision, status, confirmed_by_user, version, decision_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(workspace_id, id) DO UPDATE SET
         decision = excluded.decision,
         status = excluded.status,
         confirmed_by_user = excluded.confirmed_by_user,
         version = excluded.version,
         decision_json = excluded.decision_json,
         updated_at = excluded.updated_at`,
      [
        dec.id,
        workspaceId,
        dec.decision,
        dec.status || 'Active',
        dec.confirmedByUser ? 1 : 0,
        nextVersion,
        JSON.stringify(dec),
        createdAt,
        now,
      ]
    );

    return {
      ...dec,
      workspaceId,
      version: nextVersion,
      createdAt,
      updatedAt: now,
    };
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): PersistedDecisionEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT workspace_id, version, decision_json, created_at, updated_at
       FROM decisions WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      ...JSON.parse(r.decision_json),
      workspaceId: r.workspace_id,
      version: Number(r.version),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<PersistedDecisionEntity> {
    return buildPaginatedResult(this.listByWorkspace(principal, workspaceId), params);
  }
}

// ============================================================================
// 7. MEMORY REPOSITORY (STAGE 2.6 ANTI-POISONING & PROVENANCE ENFORCEMENT)
// ============================================================================

export class MemoryRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public writeMemory(
    principal: AuthenticatedPrincipal,
    input: Omit<PersistedMemoryEntity, 'version' | 'createdAt' | 'updatedAt'> & {
      confirmedByUser?: boolean;
    }
  ): PersistedMemoryEntity {
    requireWorkspaceAccess(principal, input.workspaceId, 'operator');

    // Enforce anti-poisoning check
    const risk = evaluateMemoryPoisoningRisk(input.content, input.title);
    if (risk.flagged) {
      throw new DataLayerError(
        'MEMORY_POISONING_BLOCKED',
        `Memory write rejected by anti-poisoning filter: ${risk.reasons.join('; ')}`
      );
    }

    // Do not automatically promote unconfirmed AI output to VERIFIED
    if (
      input.verificationStatus === 'VERIFIED' &&
      (input.provenance === 'AI GENERATED' || (input.provenance as string) === 'AI_GENERATED') &&
      !input.confirmedByUser
    ) {
      throw new DataLayerError(
        'MEMORY_VERIFICATION_VIOLATION',
        'AI_GENERATED memory items cannot be marked VERIFIED without explicit user confirmation.'
      );
    }

    const now = nowIso();
    const existing = this.db.queryOne<{ version: number; created_at: string }>(
      `SELECT version, created_at FROM memory_items WHERE memory_id = ?`,
      [input.memoryId]
    );
    const nextVersion = existing ? Number(existing.version) + 1 : 1;
    const createdAt = existing ? existing.created_at : now;

    if (input.supersedesMemoryId) {
      this.db.execute(
        `UPDATE memory_items
         SET verification_status = 'SUPERSEDED',
             superseded_by_memory_id = ?,
             is_active = 0,
             updated_at = ?
         WHERE memory_id = ? AND workspace_id = ?`,
        [input.memoryId, now, input.supersedesMemoryId, input.workspaceId]
      );
    }

    this.db.execute(
      `INSERT INTO memory_items (
         memory_id, workspace_id, version, memory_type, scope, category,
         provenance, verification_status, title, content, summary,
         confidence_score, source_agent_id, supersedes_memory_id,
         superseded_by_memory_id, is_active, expires_at, metadata_json,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(memory_id) DO UPDATE SET
         version = excluded.version,
         verification_status = excluded.verification_status,
         title = excluded.title,
         content = excluded.content,
         summary = excluded.summary,
         confidence_score = excluded.confidence_score,
         superseded_by_memory_id = excluded.superseded_by_memory_id,
         is_active = excluded.is_active,
         expires_at = excluded.expires_at,
         metadata_json = excluded.metadata_json,
         updated_at = excluded.updated_at`,
      [
        input.memoryId,
        input.workspaceId,
        nextVersion,
        input.memoryType,
        input.scope,
        input.category,
        input.provenance,
        input.verificationStatus,
        redactSensitiveString(input.title),
        redactSensitiveString(input.content),
        redactSensitiveString(input.summary),
        input.confidenceScore,
        input.sourceAgentId,
        input.supersedesMemoryId,
        input.supersededByMemoryId,
        input.isActive ? 1 : 0,
        input.expiresAt,
        JSON.stringify(redactSensitiveData(input.metadata || {})),
        createdAt,
        now,
      ]
    );

    return this.getById(principal, input.workspaceId, input.memoryId)!;
  }

  public getById(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    memoryId: string
  ): PersistedMemoryEntity | null {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const row = this.db.queryOne<any>(
      `SELECT * FROM memory_items WHERE memory_id = ? AND workspace_id = ?`,
      [memoryId, workspaceId]
    );
    if (!row) return null;
    return this.mapRow(row);
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    options?: { activeOnly?: boolean; category?: string; scope?: string; limit?: number }
  ): PersistedMemoryEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const clauses = ['workspace_id = ?'];
    const params: unknown[] = [workspaceId];

    if (options?.activeOnly) {
      clauses.push('is_active = 1');
      clauses.push(`(expires_at IS NULL OR expires_at > ?)`);
      params.push(nowIso());
    }
    if (options?.category) {
      clauses.push('category = ?');
      params.push(options.category);
    }
    if (options?.scope) {
      clauses.push('scope = ?');
      params.push(options.scope);
    }

    const limitClause = options?.limit ? `LIMIT ${Math.max(1, Math.min(500, options.limit))}` : '';
    const rows = this.db.query<any>(
      `SELECT * FROM memory_items WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC ${limitClause}`,
      params
    );
    return rows.map((r) => this.mapRow(r));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams & { activeOnly?: boolean }
  ): PaginatedResult<PersistedMemoryEntity> {
    const items = this.listByWorkspace(principal, workspaceId, {
      activeOnly: params?.activeOnly,
    });
    return buildPaginatedResult(items, params);
  }

  private mapRow(row: any): PersistedMemoryEntity {
    return {
      memoryId: row.memory_id,
      workspaceId: row.workspace_id,
      version: Number(row.version),
      memoryType: row.memory_type,
      scope: row.scope,
      category: row.category,
      provenance: row.provenance,
      verificationStatus: row.verification_status,
      title: row.title,
      content: row.content,
      summary: row.summary,
      confidenceScore: Number(row.confidence_score),
      sourceAgentId: row.source_agent_id,
      supersedesMemoryId: row.supersedes_memory_id,
      supersededByMemoryId: row.superseded_by_memory_id,
      isActive: Number(row.is_active) === 1,
      expiresAt: row.expires_at,
      metadata: JSON.parse(row.metadata_json || '{}'),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

// ============================================================================
// 8. RAG METADATA REPOSITORY (STAGE 2.5)
// ============================================================================

export class RAGRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public findByContentHash(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    contentHash: string
  ): PersistedRagDocumentEntity | null {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const row = this.db.queryOne<any>(
      `SELECT * FROM rag_documents WHERE workspace_id = ? AND content_hash = ? LIMIT 1`,
      [workspaceId, contentHash]
    );
    return row ? this.mapDocRow(row) : null;
  }

  public upsertDocumentMetadata(
    principal: AuthenticatedPrincipal,
    doc: Omit<PersistedRagDocumentEntity, 'createdAt' | 'updatedAt'>,
    chunks: Array<Omit<PersistedRagChunkEntity, 'createdAt'>> = []
  ): PersistedRagDocumentEntity {
    requireWorkspaceAccess(principal, doc.workspaceId, 'operator');
    const now = nowIso();

    this.db.execute(
      `INSERT INTO rag_documents (
         document_id, workspace_id, title, source_type, status,
         ingestion_status, indexing_state, chunk_count, content_hash,
         provenance, is_verified, metadata_json, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(document_id) DO UPDATE SET
         title = excluded.title,
         status = excluded.status,
         ingestion_status = excluded.ingestion_status,
         indexing_state = excluded.indexing_state,
         chunk_count = excluded.chunk_count,
         content_hash = excluded.content_hash,
         is_verified = excluded.is_verified,
         metadata_json = excluded.metadata_json,
         updated_at = excluded.updated_at`,
      [
        doc.documentId,
        doc.workspaceId,
        doc.title,
        doc.sourceType,
        doc.status,
        doc.ingestionStatus,
        doc.indexingState,
        doc.chunkCount,
        doc.contentHash,
        doc.provenance,
        doc.isVerified ? 1 : 0,
        JSON.stringify(doc.metadata || {}),
        now,
        now,
      ]
    );

    for (const chunk of chunks) {
      this.db.execute(
        `INSERT INTO rag_chunks (
           chunk_id, document_id, workspace_id, chunk_index, content_preview,
           token_estimate, sanitized, injection_flagged, metadata_json, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(chunk_id) DO UPDATE SET
           content_preview = excluded.content_preview,
           token_estimate = excluded.token_estimate,
           sanitized = excluded.sanitized,
           injection_flagged = excluded.injection_flagged`,
        [
          chunk.chunkId,
          doc.documentId,
          doc.workspaceId,
          chunk.chunkIndex,
          chunk.contentPreview.slice(0, 500),
          chunk.tokenEstimate,
          chunk.sanitized ? 1 : 0,
          chunk.injectionFlagged ? 1 : 0,
          JSON.stringify(chunk.metadata || {}),
          now,
        ]
      );
    }

    return this.getDocumentById(principal, doc.workspaceId, doc.documentId)!;
  }

  public getDocumentById(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    documentId: string
  ): PersistedRagDocumentEntity | null {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const row = this.db.queryOne<any>(
      `SELECT * FROM rag_documents WHERE document_id = ? AND workspace_id = ?`,
      [documentId, workspaceId]
    );
    if (!row) return null;
    return this.mapDocRow(row);
  }

  public listDocuments(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): PersistedRagDocumentEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT * FROM rag_documents WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapDocRow(r));
  }

  public paginateDocuments(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<PersistedRagDocumentEntity> {
    return buildPaginatedResult(this.listDocuments(principal, workspaceId), params);
  }

  public listChunksByDocument(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    documentId: string
  ): PersistedRagChunkEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT * FROM rag_chunks WHERE workspace_id = ? AND document_id = ? ORDER BY chunk_index ASC`,
      [workspaceId, documentId]
    );
    return rows.map((r) => ({
      chunkId: r.chunk_id,
      documentId: r.document_id,
      workspaceId: r.workspace_id,
      chunkIndex: Number(r.chunk_index),
      contentPreview: r.content_preview,
      tokenEstimate: Number(r.token_estimate),
      sanitized: Number(r.sanitized) === 1,
      injectionFlagged: Number(r.injection_flagged) === 1,
      metadata: JSON.parse(r.metadata_json || '{}'),
      createdAt: r.created_at,
    }));
  }

  private mapDocRow(row: any): PersistedRagDocumentEntity {
    return {
      documentId: row.document_id,
      workspaceId: row.workspace_id,
      title: row.title,
      sourceType: row.source_type,
      status: row.status,
      ingestionStatus: row.ingestion_status,
      indexingState: row.indexing_state,
      chunkCount: Number(row.chunk_count),
      contentHash: row.content_hash,
      provenance: row.provenance,
      isVerified: Number(row.is_verified) === 1,
      metadata: JSON.parse(row.metadata_json || '{}'),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

// ============================================================================
// 9. EVALUATION, OBSERVABILITY, AUDIT & RECOVERY REPOSITORIES
// ============================================================================

export class EvaluationRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public recordEvaluationRun(
    principal: AuthenticatedPrincipal,
    run: Omit<PersistedEvaluationRunEntity, 'createdAt'>,
    cases: Array<Omit<PersistedEvaluationCaseEntity, 'createdAt'>> = []
  ): PersistedEvaluationRunEntity {
    if (run.workspaceId !== 'demo_eval_sandbox') {
      throw new DataLayerError(
        'EVALUATION_SANDBOX_VIOLATION',
        'Evaluation runs can only be persisted in workspace "demo_eval_sandbox".'
      );
    }
    requireWorkspaceAccess(principal, 'demo_eval_sandbox', 'operator');
    const now = nowIso();

    this.db.execute(
      `INSERT INTO evaluation_runs (
         evaluation_id, workspace_id, dataset_version, agent_id, overall_score,
         passed, deterministic_metrics_json, llm_judge_result_json,
         regression_comparison_json, security_result_json, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        run.evaluationId,
        'demo_eval_sandbox',
        run.datasetVersion,
        run.agentId,
        run.overallScore,
        run.passed ? 1 : 0,
        JSON.stringify(run.deterministicMetrics || {}),
        run.llmJudgeResult ? JSON.stringify(run.llmJudgeResult) : null,
        run.regressionComparison ? JSON.stringify(run.regressionComparison) : null,
        JSON.stringify(run.securityResult || {}),
        now,
      ]
    );

    for (const c of cases) {
      this.db.execute(
        `INSERT INTO evaluation_cases (
           case_record_id, evaluation_id, workspace_id, case_id, agent_id,
           score, passed, details_json, created_at
         ) VALUES (?, ?, 'demo_eval_sandbox', ?, ?, ?, ?, ?, ?)`,
        [
          c.caseRecordId,
          run.evaluationId,
          c.caseId,
          c.agentId,
          c.score,
          c.passed ? 1 : 0,
          JSON.stringify(c.details || {}),
          now,
        ]
      );
    }

    return {
      ...run,
      createdAt: now,
    };
  }

  public listRuns(principal: AuthenticatedPrincipal): PersistedEvaluationRunEntity[] {
    requireWorkspaceAccess(principal, 'demo_eval_sandbox', 'viewer');
    const rows = this.db.query<any>(
      `SELECT * FROM evaluation_runs WHERE workspace_id = 'demo_eval_sandbox' ORDER BY created_at DESC`
    );
    return rows.map((r) => ({
      evaluationId: r.evaluation_id,
      workspaceId: 'demo_eval_sandbox',
      datasetVersion: r.dataset_version,
      agentId: r.agent_id,
      overallScore: Number(r.overall_score),
      passed: Number(r.passed) === 1,
      deterministicMetrics: JSON.parse(r.deterministic_metrics_json || '{}'),
      llmJudgeResult: r.llm_judge_result_json ? JSON.parse(r.llm_judge_result_json) : null,
      regressionComparison: r.regression_comparison_json
        ? JSON.parse(r.regression_comparison_json)
        : null,
      securityResult: JSON.parse(r.security_result_json || '{}'),
      createdAt: r.created_at,
    }));
  }

  public paginateRuns(
    principal: AuthenticatedPrincipal,
    params?: PaginationParams
  ): PaginatedResult<PersistedEvaluationRunEntity> {
    return buildPaginatedResult(this.listRuns(principal), params);
  }
}

export class ObservabilityRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public recordTrace(
    principal: AuthenticatedPrincipal,
    trace: PersistedObservabilityTraceEntity
  ): PersistedObservabilityTraceEntity {
    requireWorkspaceAccess(principal, trace.workspaceId, 'operator');
    const sanitizedError = trace.errorMessage ? redactSensitiveString(trace.errorMessage) : null;
    const sanitizedSpans = redactSensitiveData(trace.spansSummary || []) as Array<
      Record<string, unknown>
    >;

    this.db.execute(
      `INSERT INTO observability_traces (
         trace_id, workspace_id, agent_id, operation_name, status,
         duration_ms, provenance, is_fallback, error_message,
         spans_summary_json, started_at, ended_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(trace_id) DO UPDATE SET
         status = excluded.status,
         duration_ms = excluded.duration_ms,
         error_message = excluded.error_message,
         spans_summary_json = excluded.spans_summary_json,
         ended_at = excluded.ended_at`,
      [
        trace.traceId,
        trace.workspaceId,
        trace.agentId,
        redactSensitiveString(trace.operationName),
        trace.status,
        trace.durationMs,
        trace.provenance,
        trace.isFallback ? 1 : 0,
        sanitizedError,
        JSON.stringify(sanitizedSpans),
        trace.startedAt,
        trace.endedAt,
      ]
    );

    return {
      ...trace,
      operationName: redactSensitiveString(trace.operationName),
      errorMessage: sanitizedError,
      spansSummary: sanitizedSpans,
    };
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): PersistedObservabilityTraceEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT * FROM observability_traces WHERE workspace_id = ? ORDER BY started_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      traceId: r.trace_id,
      workspaceId: r.workspace_id,
      agentId: r.agent_id,
      operationName: r.operation_name,
      status: r.status,
      durationMs: Number(r.duration_ms),
      provenance: r.provenance,
      isFallback: Number(r.is_fallback) === 1,
      errorMessage: r.error_message,
      spansSummary: JSON.parse(r.spans_summary_json || '[]'),
      startedAt: r.started_at,
      endedAt: r.ended_at,
    }));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<PersistedObservabilityTraceEntity> {
    return buildPaginatedResult(this.listByWorkspace(principal, workspaceId), params);
  }
}

export class AuditRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public recordAuditEvent(
    event: Omit<PersistedSecurityAuditEventEntity, 'createdAt'> & { createdAt?: string }
  ): PersistedSecurityAuditEventEntity {
    const now = event.createdAt || nowIso();
    const sanitizedReason = redactSensitiveString(event.reason);
    const sanitizedMeta = redactSensitiveData(event.metadata || {}) as Record<string, unknown>;

    this.db.execute(
      `INSERT INTO security_audit_events (
         event_id, workspace_id, user_id, role, action,
         resource_type, resource_id, outcome, reason, metadata_json, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        event.eventId,
        event.workspaceId,
        event.userId,
        event.role,
        event.action,
        event.resourceType,
        event.resourceId,
        event.outcome,
        sanitizedReason,
        JSON.stringify(sanitizedMeta),
        now,
      ]
    );

    return {
      ...event,
      reason: sanitizedReason,
      metadata: sanitizedMeta,
      createdAt: now,
    };
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): PersistedSecurityAuditEventEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT * FROM security_audit_events WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      eventId: r.event_id,
      workspaceId: r.workspace_id,
      userId: r.user_id,
      role: r.role,
      action: r.action,
      resourceType: r.resource_type,
      resourceId: r.resource_id,
      outcome: r.outcome,
      reason: r.reason,
      metadata: JSON.parse(r.metadata_json || '{}'),
      createdAt: r.created_at,
    }));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<PersistedSecurityAuditEventEntity> {
    return buildPaginatedResult(this.listByWorkspace(principal, workspaceId), params);
  }
}

export class RecoveryRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public recordRecoveryEvent(
    principal: AuthenticatedPrincipal,
    event: Omit<PersistedRecoveryEventEntity, 'createdAt'> & { createdAt?: string }
  ): PersistedRecoveryEventEntity {
    requireWorkspaceAccess(principal, event.workspaceId, 'operator');
    const now = event.createdAt || nowIso();
    const sanitizedError = event.errorSummary ? redactSensitiveString(event.errorSummary) : null;

    this.db.execute(
      `INSERT INTO recovery_events (
         operation_id, workspace_id, agent_id, domain, operation_name,
         attempt_count, retry_count, failure_classification, recovery_action,
         final_status, duration_ms, circuit_state_after, error_summary, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(operation_id) DO UPDATE SET
         attempt_count = excluded.attempt_count,
         retry_count = excluded.retry_count,
         final_status = excluded.final_status,
         duration_ms = excluded.duration_ms,
         circuit_state_after = excluded.circuit_state_after,
         error_summary = excluded.error_summary`,
      [
        event.operationId,
        event.workspaceId,
        event.agentId,
        event.domain,
        event.operationName,
        event.attemptCount,
        event.retryCount,
        event.failureClassification,
        event.recoveryAction,
        event.finalStatus,
        event.durationMs,
        event.circuitStateAfter,
        sanitizedError,
        now,
      ]
    );

    return {
      ...event,
      errorSummary: sanitizedError,
      createdAt: now,
    };
  }

  public listByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string
  ): PersistedRecoveryEventEntity[] {
    requireWorkspaceAccess(principal, workspaceId, 'viewer');
    const rows = this.db.query<any>(
      `SELECT * FROM recovery_events WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      operationId: r.operation_id,
      workspaceId: r.workspace_id,
      agentId: r.agent_id,
      domain: r.domain,
      operationName: r.operation_name,
      attemptCount: Number(r.attempt_count),
      retryCount: Number(r.retry_count),
      failureClassification: r.failure_classification,
      recoveryAction: r.recovery_action,
      finalStatus: r.final_status,
      durationMs: Number(r.duration_ms),
      circuitStateAfter: r.circuit_state_after,
      errorSummary: r.error_summary,
      createdAt: r.created_at,
    }));
  }

  public paginateByWorkspace(
    principal: AuthenticatedPrincipal,
    workspaceId: string,
    params?: PaginationParams
  ): PaginatedResult<PersistedRecoveryEventEntity> {
    return buildPaginatedResult(this.listByWorkspace(principal, workspaceId), params);
  }
}

export interface RepositoryRegistry {
  users: UserRepository;
  workspaces: WorkspaceRepository;
  workspaceMembers: WorkspaceMemberRepository;
  businessStates: BusinessStateRepository;
  workflows: WorkflowRepository;
  leads: LeadRepository;
  tasks: TaskRepository;
  experiments: ExperimentRepository;
  decisions: DecisionRepository;
  memories: MemoryRepository;
  rag: RAGRepository;
  evaluations: EvaluationRepository;
  observability: ObservabilityRepository;
  audit: AuditRepository;
  recovery: RecoveryRepository;
}

export function createRepositoryRegistry(db: DatabaseProvider): RepositoryRegistry {
  return {
    users: new UserRepository(db),
    workspaces: new WorkspaceRepository(db),
    workspaceMembers: new WorkspaceMemberRepository(db),
    businessStates: new BusinessStateRepository(db),
    workflows: new WorkflowRepository(db),
    leads: new LeadRepository(db),
    tasks: new TaskRepository(db),
    experiments: new ExperimentRepository(db),
    decisions: new DecisionRepository(db),
    memories: new MemoryRepository(db),
    rag: new RAGRepository(db),
    evaluations: new EvaluationRepository(db),
    observability: new ObservabilityRepository(db),
    audit: new AuditRepository(db),
    recovery: new RecoveryRepository(db),
  };
}
