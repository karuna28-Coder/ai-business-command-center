/**
 * STAGE 2.9 — PRODUCTION-GRADE RETRY, TIMEOUT & ERROR RECOVERY TYPES
 *
 * Defines strict TypeScript contracts for deterministic failure classification,
 * bounded retry policies, exponential backoff, timeout policies, circuit breaker
 * state machines, idempotency / duplicate protection, and recovery history.
 */

import type { AgentId } from '../types';

export type FailureClassificationCode =
  | 'TRANSIENT_NETWORK_ERROR'
  | 'RATE_LIMIT'
  | 'SERVICE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'SCHEMA_VALIDATION_ERROR'
  | 'BUSINESS_VALIDATION_ERROR'
  | 'TOOL_PERMISSION_ERROR'
  | 'TOOL_ARGUMENT_ERROR'
  | 'TOOL_EXECUTION_ERROR'
  | 'RAG_RETRIEVAL_ERROR'
  | 'RAG_EMBEDDING_ERROR'
  | 'RAG_UNAVAILABLE'
  | 'MEMORY_STORE_ERROR'
  | 'MEMORY_PERMISSION_ERROR'
  | 'APPROVAL_REQUIRED'
  | 'INSUFFICIENT_DATA'
  | 'WORKSPACE_ACCESS_ERROR'
  | 'CIRCUIT_OPEN_ERROR'
  | 'NON_RECOVERABLE_ERROR';

export type FailureRetryability = 'RETRYABLE' | 'NON_RETRYABLE';

export type RecoveryOperationDomain =
  | 'GEMINI_REQUEST'
  | 'TOOL_EXECUTION'
  | 'RAG_EMBEDDING'
  | 'RAG_INGESTION'
  | 'RAG_RETRIEVAL'
  | 'MEMORY_READ'
  | 'MEMORY_WRITE'
  | 'WORKFLOW_EXECUTION'
  | 'EVALUATION_EXECUTION';

export type RecoveryAction =
  | 'RETRY_CURRENT_OPERATION'
  | 'RETRY_AGENT'
  | 'USE_FALLBACK'
  | 'PAUSE_FOR_APPROVAL'
  | 'SKIP_OPTIONAL_CONTEXT'
  | 'ABORT_STAGE'
  | 'ABORT_WORKFLOW'
  | 'RECOVER_AND_CONTINUE';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type RetryDecisionType =
  | 'NONE'
  | 'RETRY'
  | 'EXHAUSTED'
  | 'NON_RETRYABLE'
  | 'CIRCUIT_OPEN';

export type RecoveryFinalStatus =
  | 'SUCCESS'
  | 'RECOVERED_AFTER_RETRY'
  | 'RECOVERED_VIA_FALLBACK'
  | 'SKIPPED_OPTIONAL_CONTEXT'
  | 'PAUSED_FOR_APPROVAL'
  | 'BLOCKED'
  | 'FAILED';

export interface FailureClassification {
  code: FailureClassificationCode;
  retryability: FailureRetryability;
  retryable: boolean;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
  domain: RecoveryOperationDomain;
  message: string;
  recommendedAction: RecoveryAction;
  preserveState: boolean;
  allowFallback: boolean;
}

export interface RetryPolicy {
  domain: RecoveryOperationDomain;
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
  jitterEnabled: boolean;
  maxJitterMs: number;
  retryableClassifications: FailureClassificationCode[];
}

export interface TimeoutPolicy {
  domain: RecoveryOperationDomain;
  timeoutMs: number;
  retryOnTimeout: boolean;
}

export interface RetryAttempt {
  attemptNumber: number;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  status: 'SUCCESS' | 'FAILED' | 'TIMED_OUT';
  failureClassification?: FailureClassificationCode;
  retryDecision: RetryDecisionType;
  delayMs: number;
  timeoutMs?: number;
  errorMessage?: string;
}

export interface RecoveryDecision {
  operationId: string;
  domain: RecoveryOperationDomain;
  attemptNumber: number;
  maxRetries: number;
  classification: FailureClassification;
  shouldRetry: boolean;
  delayMs: number;
  action: RecoveryAction;
  circuitState: CircuitState;
  reason: string;
}

export interface RecoveryHistoryEntry {
  operationId: string;
  workspaceId: string;
  workflowId?: string;
  agentId?: AgentId;
  traceId?: string;
  spanId?: string;
  domain: RecoveryOperationDomain;
  operationName: string;
  attemptCount: number;
  retryCount: number;
  attempts: RetryAttempt[];
  finalClassification?: FailureClassificationCode;
  recoveryAction: RecoveryAction;
  finalStatus: RecoveryFinalStatus;
  circuitState: CircuitState;
  timedOut: boolean;
  usedFallback: boolean;
  duplicatePrevented: boolean;
  startedAt: string;
  completedAt: string;
  totalDurationMs: number;
}

export type RecoveryHistory = RecoveryHistoryEntry[];

export interface RecoveryResult<T = unknown> {
  success: boolean;
  operationId: string;
  data?: T;
  attempts: RetryAttempt[];
  attemptCount: number;
  retryCount: number;
  finalStatus: RecoveryFinalStatus;
  recoveryAction: RecoveryAction;
  classification?: FailureClassification;
  usedFallback: boolean;
  timedOut: boolean;
  duplicatePrevented: boolean;
  circuitState: CircuitState;
  historyEntry: RecoveryHistoryEntry;
  error?: string;
}

export interface CircuitBreakerConfig {
  failureThreshold: number;
  cooldownMs: number;
}

export interface CircuitBreakerSnapshot {
  circuitKey: string;
  workspaceId: string;
  domain: RecoveryOperationDomain;
  state: CircuitState;
  consecutiveFailures: number;
  failureThreshold: number;
  cooldownMs: number;
  openedAt?: string;
  lastFailureAt?: string;
  lastSuccessAt?: string;
  halfOpenProbeInFlight: boolean;
}

export interface WorkspaceRecoveryTelemetrySummary {
  workspaceId: string;
  generatedAt: string;
  totalOperations: number;
  succeededFirstAttemptCount: number;
  recoveredAfterRetryCount: number;
  recoveredViaFallbackCount: number;
  skippedOptionalContextCount: number;
  pausedForApprovalCount: number;
  blockedOrFailedCount: number;
  totalRetriesExecuted: number;
  timeoutEventCount: number;
  fallbackEventCount: number;
  duplicatePreventedCount: number;
  circuitOpenRejections: number;
  circuits: CircuitBreakerSnapshot[];
  byClassification: Partial<Record<FailureClassificationCode, number>>;
  byAction: Partial<Record<RecoveryAction, number>>;
  recentHistory: RecoveryHistoryEntry[];
}
