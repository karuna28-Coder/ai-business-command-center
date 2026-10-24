/**
 * STAGE 2.9 — RUNTIME ZOD SCHEMAS FOR RETRY, TIMEOUT & ERROR RECOVERY
 *
 * Enforces strict runtime validation on failure classifications, retry policies,
 * timeout policies, retry attempts, recovery decisions, circuit breaker states,
 * recovery history entries, and workspace recovery telemetry summaries.
 */

import { z } from 'zod';

const AgentIdEnum = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
]);

export const FailureClassificationCodeSchema = z.enum([
  'TRANSIENT_NETWORK_ERROR',
  'RATE_LIMIT',
  'SERVICE_UNAVAILABLE',
  'TIMEOUT',
  'INVALID_RESPONSE',
  'SCHEMA_VALIDATION_ERROR',
  'BUSINESS_VALIDATION_ERROR',
  'TOOL_PERMISSION_ERROR',
  'TOOL_ARGUMENT_ERROR',
  'TOOL_EXECUTION_ERROR',
  'RAG_RETRIEVAL_ERROR',
  'RAG_EMBEDDING_ERROR',
  'RAG_UNAVAILABLE',
  'MEMORY_STORE_ERROR',
  'MEMORY_PERMISSION_ERROR',
  'APPROVAL_REQUIRED',
  'INSUFFICIENT_DATA',
  'WORKSPACE_ACCESS_ERROR',
  'CIRCUIT_OPEN_ERROR',
  'NON_RECOVERABLE_ERROR',
]);

export const FailureRetryabilitySchema = z.enum(['RETRYABLE', 'NON_RETRYABLE']);

export const RecoveryOperationDomainSchema = z.enum([
  'GEMINI_REQUEST',
  'TOOL_EXECUTION',
  'RAG_EMBEDDING',
  'RAG_INGESTION',
  'RAG_RETRIEVAL',
  'MEMORY_READ',
  'MEMORY_WRITE',
  'WORKFLOW_EXECUTION',
  'EVALUATION_EXECUTION',
]);

export const RecoveryActionSchema = z.enum([
  'RETRY_CURRENT_OPERATION',
  'RETRY_AGENT',
  'USE_FALLBACK',
  'PAUSE_FOR_APPROVAL',
  'SKIP_OPTIONAL_CONTEXT',
  'ABORT_STAGE',
  'ABORT_WORKFLOW',
  'RECOVER_AND_CONTINUE',
]);

export const CircuitStateSchema = z.enum(['CLOSED', 'OPEN', 'HALF_OPEN']);

export const RetryDecisionTypeSchema = z.enum([
  'NONE',
  'RETRY',
  'EXHAUSTED',
  'NON_RETRYABLE',
  'CIRCUIT_OPEN',
]);

export const RecoveryFinalStatusSchema = z.enum([
  'SUCCESS',
  'RECOVERED_AFTER_RETRY',
  'RECOVERED_VIA_FALLBACK',
  'SKIPPED_OPTIONAL_CONTEXT',
  'PAUSED_FOR_APPROVAL',
  'BLOCKED',
  'FAILED',
]);

export const FailureClassificationSchema = z.object({
  code: FailureClassificationCodeSchema,
  retryability: FailureRetryabilitySchema,
  retryable: z.boolean(),
  severity: z.enum(['INFO', 'WARNING', 'ERROR', 'CRITICAL']),
  domain: RecoveryOperationDomainSchema,
  message: z.string().min(1),
  recommendedAction: RecoveryActionSchema,
  preserveState: z.boolean(),
  allowFallback: z.boolean(),
});

export const RetryPolicySchema = z.object({
  domain: RecoveryOperationDomainSchema,
  maxRetries: z.number().int().min(0).max(5),
  initialDelayMs: z.number().min(0).max(30000),
  maxDelayMs: z.number().min(0).max(60000),
  backoffMultiplier: z.number().min(1).max(10),
  jitterEnabled: z.boolean(),
  maxJitterMs: z.number().min(0).max(5000),
  retryableClassifications: z.array(FailureClassificationCodeSchema),
});

export const TimeoutPolicySchema = z.object({
  domain: RecoveryOperationDomainSchema,
  timeoutMs: z.number().int().min(10).max(120000),
  retryOnTimeout: z.boolean(),
});

export const RetryAttemptSchema = z.object({
  attemptNumber: z.number().int().min(1),
  startedAt: z.string().min(1),
  completedAt: z.string().min(1),
  durationMs: z.number().min(0),
  status: z.enum(['SUCCESS', 'FAILED', 'TIMED_OUT']),
  failureClassification: FailureClassificationCodeSchema.optional(),
  retryDecision: RetryDecisionTypeSchema,
  delayMs: z.number().min(0),
  timeoutMs: z.number().min(0).optional(),
  errorMessage: z.string().optional(),
});

export const RecoveryDecisionSchema = z.object({
  operationId: z.string().min(1),
  domain: RecoveryOperationDomainSchema,
  attemptNumber: z.number().int().min(1),
  maxRetries: z.number().int().min(0),
  classification: FailureClassificationSchema,
  shouldRetry: z.boolean(),
  delayMs: z.number().min(0),
  action: RecoveryActionSchema,
  circuitState: CircuitStateSchema,
  reason: z.string().min(1),
});

export const RecoveryHistoryEntrySchema = z.object({
  operationId: z.string().min(1),
  workspaceId: z.string().min(1),
  workflowId: z.string().optional(),
  agentId: AgentIdEnum.optional(),
  traceId: z.string().optional(),
  spanId: z.string().optional(),
  domain: RecoveryOperationDomainSchema,
  operationName: z.string().min(1),
  attemptCount: z.number().int().min(1),
  retryCount: z.number().int().min(0),
  attempts: z.array(RetryAttemptSchema).min(1),
  finalClassification: FailureClassificationCodeSchema.optional(),
  recoveryAction: RecoveryActionSchema,
  finalStatus: RecoveryFinalStatusSchema,
  circuitState: CircuitStateSchema,
  timedOut: z.boolean(),
  usedFallback: z.boolean(),
  duplicatePrevented: z.boolean(),
  startedAt: z.string().min(1),
  completedAt: z.string().min(1),
  totalDurationMs: z.number().min(0),
});

export const CircuitBreakerSnapshotSchema = z.object({
  circuitKey: z.string().min(1),
  workspaceId: z.string().min(1),
  domain: RecoveryOperationDomainSchema,
  state: CircuitStateSchema,
  consecutiveFailures: z.number().int().min(0),
  failureThreshold: z.number().int().min(1),
  cooldownMs: z.number().int().min(0),
  openedAt: z.string().optional(),
  lastFailureAt: z.string().optional(),
  lastSuccessAt: z.string().optional(),
  halfOpenProbeInFlight: z.boolean(),
});

export const WorkspaceRecoveryTelemetrySummarySchema = z.object({
  workspaceId: z.string().min(1),
  generatedAt: z.string().min(1),
  totalOperations: z.number().int().min(0),
  succeededFirstAttemptCount: z.number().int().min(0),
  recoveredAfterRetryCount: z.number().int().min(0),
  recoveredViaFallbackCount: z.number().int().min(0),
  skippedOptionalContextCount: z.number().int().min(0),
  pausedForApprovalCount: z.number().int().min(0),
  blockedOrFailedCount: z.number().int().min(0),
  totalRetriesExecuted: z.number().int().min(0),
  timeoutEventCount: z.number().int().min(0),
  fallbackEventCount: z.number().int().min(0),
  duplicatePreventedCount: z.number().int().min(0),
  circuitOpenRejections: z.number().int().min(0),
  circuits: z.array(CircuitBreakerSnapshotSchema),
  byClassification: z.record(z.string(), z.number()),
  byAction: z.record(z.string(), z.number()),
  recentHistory: z.array(RecoveryHistoryEntrySchema),
});
