/**
 * STAGE 2.16 — EVENT SCHEMA VALIDATION (ZOD)
 *
 * Enforces strict runtime validation for:
 * - Controlled event catalog (rejects arbitrary client event names)
 * - Event envelopes, metadata, correlation context, and provenance
 * - Event versioning compatibility (v1 & v2)
 * - Subscriptions, retry policies, dead-letter records, and consumer states
 */

import { z } from 'zod';
import {
  CONTROLLED_EVENT_CATALOG,
  type EventEnvelope,
  type EventMetadata,
  type EventPayload,
  type EventPriority,
  type EventProvenance,
  type EventRetryPolicy,
  type EventType,
} from './eventTypes';
import {
  CURRENT_EVENT_VERSION,
  normalizeAndMigrateEventVersion,
} from './eventVersioning';
import type { TopologyExecutionMode } from '../distributed/distributedTypes';

export const ControlledEventTypeSchema = z.enum(CONTROLLED_EVENT_CATALOG);

export const EventPrioritySchema = z.enum(['LOW', 'NORMAL', 'HIGH', 'CRITICAL']);

export const EventStatusSchema = z.enum([
  'PENDING',
  'LEASED',
  'PUBLISHED',
  'RETRY_WAIT',
  'DEAD_LETTERED',
]);

export const EventDeliveryStatusSchema = z.enum([
  'PENDING',
  'IN_FLIGHT',
  'ACKNOWLEDGED',
  'RETRYING',
  'REJECTED',
  'DEAD_LETTERED',
]);

export const ConsumerStateSchema = z.enum(['ACTIVE', 'PAUSED', 'DRAINING', 'FAILED']);

export const TopologyExecutionModeSchema = z.enum([
  'LOCAL_SINGLE_NODE',
  'DISTRIBUTED_DB_COORDINATED',
  'DEGRADED_READ_ONLY',
]);

export const EventCorrelationContextSchema = z.object({
  operationId: z.string().min(1).max(128),
  traceId: z.string().min(1).max(128),
  parentSpanId: z.string().min(1).max(128).optional(),
  causationEventId: z.string().min(1).max(128).optional(),
  workflowRunId: z.string().min(1).max(128).optional(),
  actorUserId: z.string().min(1).max(128).optional(),
  actorRole: z.string().min(1).max(64).optional(),
});

export const EventProvenanceSchema = z.object({
  dataClassification: z.enum(['OBSERVED', 'DERIVED', 'SIMULATED', 'DEMO', 'NO_DATA']),
  emittedByComponent: z.string().min(1).max(128),
  executionMode: TopologyExecutionModeSchema,
  schemaCompatibilityNote: z.string().max(256).optional(),
});

export const EventMetadataSchema = z.object({
  orderingKey: z.string().min(1).max(256),
  partitionKey: z.string().min(1).max(128),
  priority: EventPrioritySchema,
  correlation: EventCorrelationContextSchema,
  provenance: EventProvenanceSchema,
  idempotencyKey: z.string().min(1).max(256).optional(),
  tags: z.array(z.string().min(1).max(64)).max(20).optional(),
});

export const EventRetryPolicySchema = z.object({
  maxAttempts: z.number().int().min(1).max(10),
  baseDelayMs: z.number().int().min(10).max(60_000),
  maxDelayMs: z.number().int().min(50).max(300_000),
  backoffMultiplier: z.number().min(1).max(10),
  jitterFactor: z.number().min(0).max(1),
  timeoutMs: z.number().int().min(100).max(120_000),
});

export const EventSubscriptionSchema = z.object({
  subscriptionId: z.string().min(1).max(128),
  consumerId: z.string().min(1).max(128),
  eventTypes: z
    .array(z.union([ControlledEventTypeSchema, z.literal('*')]))
    .min(1),
  workspaceId: z.string().min(1).max(64).optional(),
  orderingScoped: z.boolean(),
  concurrencyLimit: z.number().int().min(1).max(64),
  retryPolicy: EventRetryPolicySchema,
  state: ConsumerStateSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const EventEnvelopeSchema = z.object({
  eventId: z.string().min(3).max(128),
  eventType: ControlledEventTypeSchema,
  eventVersion: z.number().int(),
  schemaVersion: z.string().min(1).max(128),
  timestamp: z.string().min(1),
  source: z.string().min(1).max(128),
  operationId: z.string().min(1).max(128),
  traceId: z.string().min(1).max(128),
  workspaceId: z.string().min(1).max(64),
  producerNodeId: z.string().min(1).max(128),
  payload: z.record(z.string(), z.unknown()),
  provenance: EventProvenanceSchema,
  metadata: EventMetadataSchema,
});

export const DeadLetterEventSchema = z.object({
  deadLetterId: z.string().min(1).max(128),
  eventId: z.string().min(1).max(128),
  workspaceId: z.string().min(1).max(64),
  consumerId: z.string().min(1).max(128),
  eventType: ControlledEventTypeSchema,
  eventVersion: z.number().int(),
  orderingKey: z.string().min(1).max(256),
  failureStage: z.enum(['OUTBOX_PUBLISH', 'CONSUMER_EXECUTION', 'SCHEMA_VALIDATION']),
  attemptsMade: z.number().int().min(0),
  reason: z.string().min(1),
  lastError: z.string(),
  status: z.enum(['QUARANTINED', 'REPLAYED', 'DISCARDED']),
  envelope: EventEnvelopeSchema,
  failedAt: z.string().min(1),
  replayedAt: z.string().nullable(),
  discardedAt: z.string().nullable(),
  resolvedByUserId: z.string().nullable(),
});

export const EnqueueAsyncWorkflowJobSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  agentId: z.enum([
    'research',
    'product',
    'leads',
    'content',
    'ads',
    'sales',
    'operations',
    'auditor',
  ]),
  executionMode: z.enum(['SYNC', 'QUEUED', 'BACKGROUND']).default('QUEUED'),
  priority: z.number().int().min(1).max(100).default(50),
  idempotencyKey: z.string().min(1).max(256).optional(),
  forceRefresh: z.boolean().optional(),
  customInstruction: z.string().max(2000).optional(),
  simulateFailureCount: z.number().int().min(0).max(5).optional(),
});

export const AsyncAgentExecutionRequestSchema = EnqueueAsyncWorkflowJobSchema;

export const PublishEventRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  eventType: ControlledEventTypeSchema,
  eventVersion: z.number().int().optional(),
  orderingKey: z.string().min(1).max(256).optional(),
  partitionKey: z.string().min(1).max(128).optional(),
  priority: EventPrioritySchema.optional(),
  operationId: z.string().min(1).max(128).optional(),
  traceId: z.string().min(1).max(128).optional(),
  payload: z.record(z.string(), z.unknown()),
  useOutbox: z.boolean().optional().default(true),
});

export const ReplayDeadLetterRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  deadLetterId: z.string().min(1).max(128),
  overridePayload: z.record(z.string(), z.unknown()).optional(),
});

export const DEFAULT_EVENT_RETRY_POLICY: EventRetryPolicy = Object.freeze({
  maxAttempts: 3,
  baseDelayMs: 50,
  maxDelayMs: 2_000,
  backoffMultiplier: 2,
  jitterFactor: 0.15,
  timeoutMs: 10_000,
});

/**
 * Validates and freezes an event envelope, applying v1 -> v2 migration if needed.
 * Rejects unknown event types, malformed envelopes, or unsupported versions.
 */
export function validateEventEnvelope<TPayload extends EventPayload = EventPayload>(
  candidate: unknown
): {
  valid: boolean;
  envelope?: EventEnvelope<TPayload>;
  migrated?: boolean;
  error?: string;
} {
  const parsed = EventEnvelopeSchema.safeParse(candidate);
  if (!parsed.success) {
    const issueMsg = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('; ');
    return {
      valid: false,
      error: `Invalid EventEnvelope: ${issueMsg}`,
    };
  }

  const versionResult = normalizeAndMigrateEventVersion(
    parsed.data as unknown as EventEnvelope<TPayload>
  );
  if (!versionResult.compatible || !versionResult.envelope) {
    return {
      valid: false,
      error: versionResult.rejectionReason || 'Incompatible event version',
    };
  }

  return {
    valid: true,
    envelope: versionResult.envelope as EventEnvelope<TPayload>,
    migrated: versionResult.migrated,
  };
}

/**
 * Factory helper to construct a canonical, frozen, validated EventEnvelope.
 */
export function createImmutableEventEnvelope<TPayload extends EventPayload = EventPayload>(params: {
  eventId?: string;
  eventType: EventType;
  eventVersion?: number;
  source: string;
  operationId: string;
  traceId: string;
  workspaceId: string;
  producerNodeId: string;
  orderingKey?: string;
  partitionKey?: string;
  priority?: EventPriority;
  payload: TPayload;
  executionMode?: TopologyExecutionMode;
  dataClassification?: EventProvenance['dataClassification'];
  actorUserId?: string;
  actorRole?: string;
  causationEventId?: string;
  workflowRunId?: string;
  idempotencyKey?: string;
  tags?: ReadonlyArray<string>;
}): EventEnvelope<TPayload> {
  const eventId =
    params.eventId ||
    `evt-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
  const eventVersion = params.eventVersion ?? CURRENT_EVENT_VERSION;
  const executionMode = params.executionMode ?? 'LOCAL_SINGLE_NODE';
  const dataClassification =
    params.dataClassification ?? (params.workspaceId === 'demo' ? 'DEMO' : 'OBSERVED');
  const orderingKey = params.orderingKey || `${params.workspaceId}:default`;
  const partitionKey = params.partitionKey || params.workspaceId;

  const provenance: EventProvenance = Object.freeze({
    dataClassification,
    emittedByComponent: params.source,
    executionMode,
  });

  const metadata: EventMetadata = Object.freeze({
    orderingKey,
    partitionKey,
    priority: params.priority ?? 'NORMAL',
    correlation: Object.freeze({
      operationId: params.operationId,
      traceId: params.traceId,
      causationEventId: params.causationEventId,
      workflowRunId: params.workflowRunId,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
    }),
    provenance,
    idempotencyKey: params.idempotencyKey,
    tags: params.tags ? Object.freeze([...params.tags]) : undefined,
  });

  const rawEnvelope: EventEnvelope<TPayload> = Object.freeze({
    eventId,
    eventType: params.eventType,
    eventVersion,
    schemaVersion: `${params.eventType}@v${eventVersion}`,
    timestamp: new Date().toISOString(),
    source: params.source,
    operationId: params.operationId,
    traceId: params.traceId,
    workspaceId: params.workspaceId,
    producerNodeId: params.producerNodeId,
    payload: Object.freeze({ ...params.payload }),
    provenance,
    metadata,
  });

  const validation = validateEventEnvelope<TPayload>(rawEnvelope);
  if (validation.valid === false || !validation.envelope) {
    throw new Error(validation.error);
  }

  return validation.envelope;
}
