/**
 * STAGE 2.10 — RUNTIME API REQUEST VALIDATION & SECURITY BOUNDARIES
 *
 * Enforces strict Zod validation across request bodies, query parameters,
 * path parameters, agent IDs, tool names, and workspace IDs.
 *
 * Prevents:
 * - Arbitrary unknown agent execution
 * - Arbitrary unknown tool execution
 * - Cross-workspace contamination (real vs demo vs demo_eval_sandbox)
 * - Path traversal in URLs or resource identifiers
 */

import { z } from 'zod';
import type { AgentId } from '../types';
import { isValidAgentId, TOOL_REGISTRY } from './agentTools';
import {
  ALLOWED_PERSISTENCE_NAMESPACES,
  ALLOWED_WORKSPACE_IDS,
  type IsolatedWorkspaceId,
  type PersistenceNamespace,
} from './persistenceProvider';
import { RecoveryOperationDomainSchema } from './recoverySchemas';

export const CANONICAL_AGENT_IDS: readonly AgentId[] = [
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
] as const;

export const ApiAgentIdSchema = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
]);

export const ApiWorkspaceIdSchema = z.enum(ALLOWED_WORKSPACE_IDS);

export interface ValidationOutcome<T> {
  valid: boolean;
  data?: T;
  errorCode?: string;
  errorMessage?: string;
  retryable?: boolean;
}

/**
 * Checks whether a URL or identifier contains raw or encoded path traversal sequences.
 */
export function hasPathTraversalSequence(input: string): boolean {
  if (!input) return false;
  const rawLower = input.toLowerCase();
  if (
    rawLower.includes('..') ||
    rawLower.includes('%2e%2e') ||
    rawLower.includes('%252e') ||
    rawLower.includes('\0') ||
    rawLower.includes('%00') ||
    rawLower.includes('\\') ||
    rawLower.includes('%5c')
  ) {
    return true;
  }
  try {
    const decoded = decodeURIComponent(input).toLowerCase();
    if (decoded.includes('..') || decoded.includes('\0') || decoded.includes('\\')) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

/**
 * Validates workspaceId against the 3 isolated workspaces: real, demo, demo_eval_sandbox.
 */
export function validateWorkspaceParam(
  rawWorkspaceId: unknown,
  defaultWorkspace: IsolatedWorkspaceId = 'real'
): ValidationOutcome<IsolatedWorkspaceId> {
  if (rawWorkspaceId === undefined || rawWorkspaceId === null || rawWorkspaceId === '') {
    return { valid: true, data: defaultWorkspace };
  }
  if (typeof rawWorkspaceId !== 'string') {
    return {
      valid: false,
      errorCode: 'INVALID_WORKSPACE_ID',
      errorMessage: 'workspaceId must be a string ("real", "demo", or "demo_eval_sandbox").',
      retryable: false,
    };
  }
  const trimmed = rawWorkspaceId.trim();
  if (hasPathTraversalSequence(trimmed) || trimmed.includes('/')) {
    return {
      valid: false,
      errorCode: 'PATH_TRAVERSAL_BLOCKED',
      errorMessage: 'workspaceId contains illegal path traversal characters.',
      retryable: false,
    };
  }
  const parsed = ApiWorkspaceIdSchema.safeParse(trimmed);
  if (!parsed.success) {
    return {
      valid: false,
      errorCode: 'INVALID_WORKSPACE_ID',
      errorMessage: `Invalid workspaceId "${trimmed}". Allowed workspaces: ${ALLOWED_WORKSPACE_IDS.join(', ')}.`,
      retryable: false,
    };
  }
  return { valid: true, data: parsed.data };
}

/**
 * Validates that a request does not attempt to mix demo/real flags with a conflicting workspaceId.
 */
export function validateWorkspaceIsolationConsistency(params: {
  workspaceId: IsolatedWorkspaceId;
  isDemoMode?: boolean;
  payloadWorkspaceId?: unknown;
}): ValidationOutcome<IsolatedWorkspaceId> {
  if (
    params.payloadWorkspaceId !== undefined &&
    params.payloadWorkspaceId !== null &&
    params.payloadWorkspaceId !== ''
  ) {
    const innerCheck = validateWorkspaceParam(params.payloadWorkspaceId, params.workspaceId);
    if (!innerCheck.valid) {
      return innerCheck;
    }
    if (innerCheck.data !== params.workspaceId) {
      return {
        valid: false,
        errorCode: 'WORKSPACE_ISOLATION_VIOLATION',
        errorMessage: `Conflicting workspaceId values detected ("${params.workspaceId}" vs "${innerCheck.data}"). Cross-workspace operations are prohibited.`,
        retryable: false,
      };
    }
  }
  if (params.isDemoMode === true && params.workspaceId === 'real') {
    // When client explicitly signals isDemoMode=true without an explicit workspace override, route to 'demo'
    return { valid: true, data: 'demo' };
  }
  return { valid: true, data: params.workspaceId };
}

/**
 * Validates an agentId against the 8 canonical agents.
 */
export function validateAgentIdParam(rawAgentId: unknown): ValidationOutcome<AgentId> {
  if (typeof rawAgentId !== 'string' || !rawAgentId.trim()) {
    return {
      valid: false,
      errorCode: 'MISSING_AGENT_ID',
      errorMessage: 'Missing required agentId.',
      retryable: false,
    };
  }
  const trimmed = rawAgentId.trim();
  if (!isValidAgentId(trimmed)) {
    return {
      valid: false,
      errorCode: 'INVALID_AGENT_ID',
      errorMessage: `Unknown or unauthorized agentId "${trimmed}". Allowed agents: ${CANONICAL_AGENT_IDS.join(', ')}.`,
      retryable: false,
    };
  }
  return { valid: true, data: trimmed };
}

/**
 * Validates a toolName against the canonical TOOL_REGISTRY.
 */
export function validateToolNameParam(rawToolName: unknown): ValidationOutcome<string> {
  if (typeof rawToolName !== 'string' || !rawToolName.trim()) {
    return {
      valid: false,
      errorCode: 'MISSING_TOOL_NAME',
      errorMessage: 'Missing required toolName.',
      retryable: false,
    };
  }
  const trimmed = rawToolName.trim();
  if (!(trimmed in TOOL_REGISTRY)) {
    return {
      valid: false,
      errorCode: 'INVALID_TOOL_NAME',
      errorMessage: `Unknown or unregistered tool "${trimmed}". Arbitrary tool execution is prohibited.`,
      retryable: false,
    };
  }
  return { valid: true, data: trimmed };
}

/**
 * Validates a path parameter ID (such as documentId, memoryId, traceId).
 */
export function validateResourceIdParam(
  rawId: unknown,
  fieldName = 'id'
): ValidationOutcome<string> {
  if (typeof rawId !== 'string' || !rawId.trim()) {
    return {
      valid: false,
      errorCode: 'INVALID_PARAMETER',
      errorMessage: `Missing required path parameter "${fieldName}".`,
      retryable: false,
    };
  }
  const trimmed = rawId.trim();
  if (trimmed.length > 256 || hasPathTraversalSequence(trimmed) || trimmed.includes('/')) {
    return {
      valid: false,
      errorCode: 'PATH_TRAVERSAL_BLOCKED',
      errorMessage: `Parameter "${fieldName}" contains invalid or path-traversal characters.`,
      retryable: false,
    };
  }
  return { valid: true, data: trimmed };
}

// ============================================================================
// ZOD REQUEST SCHEMAS FOR API ENDPOINTS
// ============================================================================

export const AgentRunRequestSchema = z.object({
  agentId: ApiAgentIdSchema,
  workspaceId: ApiWorkspaceIdSchema.optional(),
  isTeamRun: z.boolean().optional(),
  brief: z.record(z.string(), z.unknown()).optional(),
  outputs: z.record(z.string(), z.unknown()).optional(),
  currentOutputs: z.record(z.string(), z.unknown()).optional(),
  approvals: z.record(z.string(), z.unknown()).optional(),
  approvedContext: z.record(z.string(), z.unknown()).optional(),
  leadItem: z.record(z.string(), z.unknown()).nullable().optional(),
  leadsList: z.array(z.record(z.string(), z.unknown())).optional(),
  userFeedback: z.string().max(5000).optional(),
  customInputs: z.record(z.string(), z.unknown()).optional(),
  context: z.record(z.string(), z.unknown()).optional(),
});

export const ToolExecuteRequestSchema = z.object({
  agentId: ApiAgentIdSchema,
  toolName: z
    .string()
    .min(1)
    .refine((name) => name in TOOL_REGISTRY, {
      message: 'Tool is not registered in TOOL_REGISTRY',
    }),
  arguments: z.unknown().optional(),
  reason: z.string().max(1000).optional(),
  workspaceId: ApiWorkspaceIdSchema.optional(),
  humanApprovalGranted: z.boolean().optional(),
});

export const EvaluationRunRequestSchema = z.object({
  agentId: ApiAgentIdSchema.optional(),
  useLlmJudge: z.boolean().optional(),
});

export const ObservabilityQueryRequestSchema = z.object({
  workspaceId: ApiWorkspaceIdSchema.default('real'),
  agentId: ApiAgentIdSchema.optional(),
  status: z.enum(['OK', 'ERROR', 'FALLBACK', 'BLOCKED']).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});

export const RecoveryHistoryQuerySchema = z.object({
  workspaceId: ApiWorkspaceIdSchema.default('real'),
  agentId: ApiAgentIdSchema.optional(),
  domain: RecoveryOperationDomainSchema.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export const CircuitResetRequestSchema = z.object({
  workspaceId: ApiWorkspaceIdSchema.default('real'),
  domain: RecoveryOperationDomainSchema.optional(),
});

export const AssistantChatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(4000),
  workspaceId: ApiWorkspaceIdSchema.optional(),
  brief: z.record(z.string(), z.unknown()).optional(),
  outputs: z.record(z.string(), z.unknown()).optional(),
  leadsList: z.array(z.record(z.string(), z.unknown())).optional(),
  tasks: z.array(z.record(z.string(), z.unknown())).optional(),
  metrics: z.array(z.record(z.string(), z.unknown())).optional(),
  experiments: z.array(z.record(z.string(), z.unknown())).optional(),
  assumptions: z.array(z.record(z.string(), z.unknown())).optional(),
  decisions: z.array(z.record(z.string(), z.unknown())).optional(),
});

export const QualityCheckRequestSchema = z.object({
  brief: z.record(z.string(), z.unknown()),
  outputs: z.record(z.string(), z.unknown()),
  workspaceId: ApiWorkspaceIdSchema.optional(),
});

export const PersistenceWriteRequestSchema = z.object({
  workspaceId: ApiWorkspaceIdSchema.default('real'),
  namespace: z.enum(ALLOWED_PERSISTENCE_NAMESPACES).default('business_state'),
  data: z.record(z.string(), z.unknown()),
});

export function validatePersistenceNamespaceParam(
  rawNamespace: unknown,
  defaultNamespace: PersistenceNamespace = 'business_state'
): ValidationOutcome<PersistenceNamespace> {
  if (rawNamespace === undefined || rawNamespace === null || rawNamespace === '') {
    return { valid: true, data: defaultNamespace };
  }
  if (typeof rawNamespace !== 'string') {
    return {
      valid: false,
      errorCode: 'INVALID_NAMESPACE',
      errorMessage: 'namespace must be a string.',
      retryable: false,
    };
  }
  const trimmed = rawNamespace.trim();
  if (hasPathTraversalSequence(trimmed) || trimmed.includes('/')) {
    return {
      valid: false,
      errorCode: 'PATH_TRAVERSAL_BLOCKED',
      errorMessage: 'namespace contains illegal path traversal characters.',
      retryable: false,
    };
  }
  if (!ALLOWED_PERSISTENCE_NAMESPACES.includes(trimmed as PersistenceNamespace)) {
    return {
      valid: false,
      errorCode: 'INVALID_NAMESPACE',
      errorMessage: `Invalid namespace "${trimmed}". Allowed: ${ALLOWED_PERSISTENCE_NAMESPACES.join(', ')}.`,
      retryable: false,
    };
  }
  return { valid: true, data: trimmed as PersistenceNamespace };
}
