/**
 * STAGE 2.8 — RUNTIME ZOD SCHEMAS FOR OBSERVABILITY & DISTRIBUTED TRACING
 *
 * Enforces strict runtime validation on traces, hierarchical spans, trace events,
 * structured observability errors, execution metrics, trace summaries, and
 * workspace-isolated telemetry aggregations.
 */

import { z } from 'zod';

export const AgentIdObservabilitySchema = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
]);

export const SpanStatusSchema = z.enum([
  'RUNNING',
  'OK',
  'ERROR',
  'FALLBACK',
  'BLOCKED',
  'WAITING_FOR_APPROVAL',
]);

export const SpanKindSchema = z.enum([
  'USER_REQUEST',
  'WORKFLOW',
  'ORCHESTRATOR',
  'PREREQUISITE_CHECK',
  'AGENT',
  'TOOL',
  'RAG_INGEST',
  'RAG_RETRIEVE',
  'MEMORY_READ',
  'MEMORY_WRITE',
  'GEMINI_REQUEST',
  'VALIDATION',
  'FALLBACK',
  'APPROVAL_GATE',
  'PERSISTENCE',
  'EVALUATION',
]);

export const ObservabilityErrorSeveritySchema = z.enum([
  'INFO',
  'WARNING',
  'ERROR',
  'CRITICAL',
]);

export const ObservabilityErrorCategorySchema = z.enum([
  'PREREQUISITE_BLOCKED',
  'APPROVAL_REQUIRED',
  'TOOL_PERMISSION_DENIED',
  'TOOL_VALIDATION_ERROR',
  'TOOL_EXECUTION_ERROR',
  'RAG_RETRIEVAL_ERROR',
  'RAG_INGESTION_ERROR',
  'MEMORY_POLICY_REJECTED',
  'MEMORY_STORE_ERROR',
  'LLM_QUOTA_OR_RATE_LIMIT',
  'LLM_PROVIDER_ERROR',
  'SCHEMA_VALIDATION_FAILURE',
  'ANTI_FABRICATION_VIOLATION',
  'ORCHESTRATOR_ERROR',
  'UNKNOWN_ERROR',
]);

export const ObservabilityErrorSchema = z.object({
  errorId: z.string().min(1),
  code: z.string().min(1),
  category: ObservabilityErrorCategorySchema,
  severity: ObservabilityErrorSeveritySchema,
  message: z.string().min(1),
  agentId: AgentIdObservabilitySchema.optional(),
  spanId: z.string().optional(),
  traceId: z.string().optional(),
  recoverable: z.boolean(),
  recoveredViaFallback: z.boolean(),
  timestamp: z.string().min(1),
  details: z.record(z.string(), z.unknown()).optional(),
});

export const TraceEventSchema = z.object({
  eventId: z.string().min(1),
  traceId: z.string().min(1),
  spanId: z.string().optional(),
  name: z.string().min(1),
  timestamp: z.string().min(1),
  severity: ObservabilityErrorSeveritySchema,
  attributes: z.record(z.string(), z.unknown()),
});

export const SpanSchema = z.object({
  spanId: z.string().min(1),
  parentSpanId: z.string().nullable(),
  traceId: z.string().min(1),
  workspaceId: z.string().min(1),
  workflowId: z.string().optional(),
  agentId: AgentIdObservabilitySchema.optional(),
  name: z.string().min(1),
  kind: SpanKindSchema,
  startTime: z.string().min(1),
  endTime: z.string().optional(),
  durationMs: z.number().min(0),
  status: SpanStatusSchema,
  attributes: z.record(z.string(), z.unknown()),
  events: z.array(TraceEventSchema),
  error: ObservabilityErrorSchema.optional(),
});

export const TraceMetadataSchema = z.object({
  isFallback: z.boolean(),
  isDemo: z.boolean(),
  provenance: z.string().min(1),
  modelUsed: z.string().optional(),
  validationStatus: z.enum(['PASSED', 'FAILED', 'NOT_RUN']).optional(),
  toolCallCount: z.number().int().min(0),
  failedToolCallCount: z.number().int().min(0),
  ragStatus: z.string().optional(),
  ragChunkCount: z.number().int().min(0),
  memoryReadCount: z.number().int().min(0),
  memoryWriteCount: z.number().int().min(0),
  memoryConflictCount: z.number().int().min(0),
  invalidatedStages: z.array(AgentIdObservabilitySchema).optional(),
  tags: z.array(z.string()),
  custom: z.record(z.string(), z.unknown()).optional(),
});

export const TraceSchema = z.object({
  traceId: z.string().min(1),
  workspaceId: z.string().min(1),
  workflowId: z.string().optional(),
  agentId: AgentIdObservabilitySchema.optional(),
  operationName: z.string().min(1),
  startTime: z.string().min(1),
  endTime: z.string().optional(),
  durationMs: z.number().min(0),
  status: SpanStatusSchema,
  rootSpanId: z.string().nullable(),
  spans: z.array(SpanSchema),
  events: z.array(TraceEventSchema),
  error: ObservabilityErrorSchema.optional(),
  metadata: TraceMetadataSchema,
});

export const TraceSummarySchema = z.object({
  traceId: z.string().min(1),
  workspaceId: z.string().min(1),
  workflowId: z.string().optional(),
  agentId: AgentIdObservabilitySchema.optional(),
  operationName: z.string().min(1),
  startTime: z.string().min(1),
  endTime: z.string().optional(),
  durationMs: z.number().min(0),
  status: SpanStatusSchema,
  spanCount: z.number().int().min(0),
  eventCount: z.number().int().min(0),
  hasError: z.boolean(),
  errorCode: z.string().optional(),
  errorMessage: z.string().optional(),
  isFallback: z.boolean(),
  provenance: z.string().min(1),
  modelUsed: z.string().optional(),
  toolCallCount: z.number().int().min(0),
  ragChunkCount: z.number().int().min(0),
  memoryReadCount: z.number().int().min(0),
});

export const ExecutionMetricSchema = z.object({
  metricId: z.string().min(1),
  name: z.string().min(1),
  workspaceId: z.string().min(1),
  agentId: AgentIdObservabilitySchema.optional(),
  unit: z.enum(['ms', 'count', 'percent', 'ratio']),
  value: z.number(),
  timestamp: z.string().min(1),
  tags: z.record(z.string(), z.string()),
});

export const AgentTelemetryBreakdownSchema = z.object({
  agentId: AgentIdObservabilitySchema,
  totalRuns: z.number().int().min(0),
  okCount: z.number().int().min(0),
  fallbackCount: z.number().int().min(0),
  blockedCount: z.number().int().min(0),
  errorCount: z.number().int().min(0),
  avgDurationMs: z.number().min(0),
  p95DurationMs: z.number().min(0),
  toolCallCount: z.number().int().min(0),
  ragHitCount: z.number().int().min(0),
  memoryHitCount: z.number().int().min(0),
  validationFailureCount: z.number().int().min(0),
});

export const ObservabilityTelemetrySummarySchema = z.object({
  workspaceId: z.string().min(1),
  generatedAt: z.string().min(1),
  totalTraces: z.number().int().min(0),
  totalSpans: z.number().int().min(0),
  totalEvents: z.number().int().min(0),
  okTracesCount: z.number().int().min(0),
  fallbackTracesCount: z.number().int().min(0),
  blockedTracesCount: z.number().int().min(0),
  errorTracesCount: z.number().int().min(0),
  waitingApprovalTracesCount: z.number().int().min(0),
  successRatePercent: z.number().min(0).max(100),
  fallbackRatePercent: z.number().min(0).max(100),
  errorRatePercent: z.number().min(0).max(100),
  blockedRatePercent: z.number().min(0).max(100),
  latency: z.object({
    avgDurationMs: z.number().min(0),
    p50DurationMs: z.number().min(0),
    p95DurationMs: z.number().min(0),
    maxDurationMs: z.number().min(0),
  }),
  tools: z.object({
    totalCalls: z.number().int().min(0),
    successCount: z.number().int().min(0),
    errorCount: z.number().int().min(0),
    unauthorizedCount: z.number().int().min(0),
    invalidArgumentCount: z.number().int().min(0),
    avgDurationMs: z.number().min(0),
  }),
  rag: z.object({
    totalRetrievals: z.number().int().min(0),
    totalIngestions: z.number().int().min(0),
    retrievedWithEvidenceCount: z.number().int().min(0),
    insufficientEvidenceCount: z.number().int().min(0),
    errorCount: z.number().int().min(0),
    totalChunksRetrieved: z.number().int().min(0),
  }),
  memory: z.object({
    totalReads: z.number().int().min(0),
    totalWrites: z.number().int().min(0),
    rejectedWrites: z.number().int().min(0),
    totalMemoriesRetrieved: z.number().int().min(0),
    conflictsDetected: z.number().int().min(0),
  }),
  validation: z.object({
    totalChecks: z.number().int().min(0),
    passedCount: z.number().int().min(0),
    failedCount: z.number().int().min(0),
    passRatePercent: z.number().min(0).max(100),
    antiFabricationTriggers: z.number().int().min(0),
  }),
  errorsByCategory: z.record(z.string(), z.number().int().min(0)),
  errorsByCode: z.record(z.string(), z.number().int().min(0)),
  perAgent: z.record(z.string(), AgentTelemetryBreakdownSchema),
  recentTraces: z.array(TraceSummarySchema),
});
