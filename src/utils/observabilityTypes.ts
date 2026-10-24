/**
 * STAGE 2.8 — PRODUCTION-GRADE OBSERVABILITY & DISTRIBUTED TRACING TYPES
 *
 * Defines strict TypeScript contracts for end-to-end distributed tracing,
 * hierarchical spans, structured telemetry events, error classification,
 * latency percentiles, and workspace-isolated operational metrics across all
 * 8 specialized AI agents and deterministic subsystems.
 */

import type { AgentId } from '../types';

export type TraceId = string;
export type SpanId = string;

export type SpanStatus =
  | 'RUNNING'
  | 'OK'
  | 'ERROR'
  | 'FALLBACK'
  | 'BLOCKED'
  | 'WAITING_FOR_APPROVAL';

export type SpanKind =
  | 'USER_REQUEST'
  | 'WORKFLOW'
  | 'ORCHESTRATOR'
  | 'PREREQUISITE_CHECK'
  | 'AGENT'
  | 'TOOL'
  | 'RAG_INGEST'
  | 'RAG_RETRIEVE'
  | 'MEMORY_READ'
  | 'MEMORY_WRITE'
  | 'GEMINI_REQUEST'
  | 'VALIDATION'
  | 'FALLBACK'
  | 'APPROVAL_GATE'
  | 'PERSISTENCE'
  | 'EVALUATION';

export type ObservabilityErrorSeverity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';

export type ObservabilityErrorCategory =
  | 'PREREQUISITE_BLOCKED'
  | 'APPROVAL_REQUIRED'
  | 'TOOL_PERMISSION_DENIED'
  | 'TOOL_VALIDATION_ERROR'
  | 'TOOL_EXECUTION_ERROR'
  | 'RAG_RETRIEVAL_ERROR'
  | 'RAG_INGESTION_ERROR'
  | 'MEMORY_POLICY_REJECTED'
  | 'MEMORY_STORE_ERROR'
  | 'LLM_QUOTA_OR_RATE_LIMIT'
  | 'LLM_PROVIDER_ERROR'
  | 'SCHEMA_VALIDATION_FAILURE'
  | 'ANTI_FABRICATION_VIOLATION'
  | 'ORCHESTRATOR_ERROR'
  | 'UNKNOWN_ERROR';

export interface ObservabilityError {
  errorId: string;
  code: string;
  category: ObservabilityErrorCategory;
  severity: ObservabilityErrorSeverity;
  message: string;
  agentId?: AgentId;
  spanId?: SpanId;
  traceId?: TraceId;
  recoverable: boolean;
  recoveredViaFallback: boolean;
  timestamp: string;
  details?: Record<string, unknown>;
}

export interface TraceEvent {
  eventId: string;
  traceId: TraceId;
  spanId?: SpanId;
  name: string;
  timestamp: string;
  severity: ObservabilityErrorSeverity;
  attributes: Record<string, unknown>;
}

export interface Span {
  spanId: SpanId;
  parentSpanId: SpanId | null;
  traceId: TraceId;
  workspaceId: string;
  workflowId?: string;
  agentId?: AgentId;
  name: string;
  kind: SpanKind;
  startTime: string;
  endTime?: string;
  durationMs: number;
  status: SpanStatus;
  attributes: Record<string, unknown>;
  events: TraceEvent[];
  error?: ObservabilityError;
}

export interface SpanTreeNode extends Span {
  children: SpanTreeNode[];
  depth: number;
}

export interface TraceMetadata {
  isFallback: boolean;
  isDemo: boolean;
  provenance: string;
  modelUsed?: string;
  validationStatus?: 'PASSED' | 'FAILED' | 'NOT_RUN';
  toolCallCount: number;
  failedToolCallCount: number;
  ragStatus?: string;
  ragChunkCount: number;
  memoryReadCount: number;
  memoryWriteCount: number;
  memoryConflictCount: number;
  invalidatedStages?: AgentId[];
  tags: string[];
  custom?: Record<string, unknown>;
}

export interface Trace {
  traceId: TraceId;
  workspaceId: string;
  workflowId?: string;
  agentId?: AgentId;
  operationName: string;
  startTime: string;
  endTime?: string;
  durationMs: number;
  status: SpanStatus;
  rootSpanId: SpanId | null;
  spans: Span[];
  events: TraceEvent[];
  error?: ObservabilityError;
  metadata: TraceMetadata;
}

export interface TraceSummary {
  traceId: TraceId;
  workspaceId: string;
  workflowId?: string;
  agentId?: AgentId;
  operationName: string;
  startTime: string;
  endTime?: string;
  durationMs: number;
  status: SpanStatus;
  spanCount: number;
  eventCount: number;
  hasError: boolean;
  errorCode?: string;
  errorMessage?: string;
  isFallback: boolean;
  provenance: string;
  modelUsed?: string;
  toolCallCount: number;
  ragChunkCount: number;
  memoryReadCount: number;
}

export interface ExecutionMetric {
  metricId: string;
  name: string;
  workspaceId: string;
  agentId?: AgentId;
  unit: 'ms' | 'count' | 'percent' | 'ratio';
  value: number;
  timestamp: string;
  tags: Record<string, string>;
}

export interface AgentTelemetryBreakdown {
  agentId: AgentId;
  totalRuns: number;
  okCount: number;
  fallbackCount: number;
  blockedCount: number;
  errorCount: number;
  avgDurationMs: number;
  p95DurationMs: number;
  toolCallCount: number;
  ragHitCount: number;
  memoryHitCount: number;
  validationFailureCount: number;
}

export interface ObservabilityQueryFilter {
  workspaceId?: string;
  workflowId?: string;
  agentId?: AgentId;
  status?: SpanStatus;
  kind?: SpanKind;
  hasError?: boolean;
  isFallback?: boolean;
  limit?: number;
}

export interface ObservabilityTelemetrySummary {
  workspaceId: string;
  generatedAt: string;
  totalTraces: number;
  totalSpans: number;
  totalEvents: number;
  okTracesCount: number;
  fallbackTracesCount: number;
  blockedTracesCount: number;
  errorTracesCount: number;
  waitingApprovalTracesCount: number;
  successRatePercent: number;
  fallbackRatePercent: number;
  errorRatePercent: number;
  blockedRatePercent: number;
  latency: {
    avgDurationMs: number;
    p50DurationMs: number;
    p95DurationMs: number;
    maxDurationMs: number;
  };
  tools: {
    totalCalls: number;
    successCount: number;
    errorCount: number;
    unauthorizedCount: number;
    invalidArgumentCount: number;
    avgDurationMs: number;
  };
  rag: {
    totalRetrievals: number;
    totalIngestions: number;
    retrievedWithEvidenceCount: number;
    insufficientEvidenceCount: number;
    errorCount: number;
    totalChunksRetrieved: number;
  };
  memory: {
    totalReads: number;
    totalWrites: number;
    rejectedWrites: number;
    totalMemoriesRetrieved: number;
    conflictsDetected: number;
  };
  validation: {
    totalChecks: number;
    passedCount: number;
    failedCount: number;
    passRatePercent: number;
    antiFabricationTriggers: number;
  };
  errorsByCategory: Record<string, number>;
  errorsByCode: Record<string, number>;
  perAgent: Record<AgentId, AgentTelemetryBreakdown>;
  recentTraces: TraceSummary[];
}
