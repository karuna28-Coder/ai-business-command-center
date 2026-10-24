/**
 * STAGE 2.16 — EVENT SYSTEM TYPES & CONTRACTS
 *
 * Defines strict, immutable contracts for the transactional Event-Driven Architecture
 * and Asynchronous Workflow runtime.
 */

import type { TopologyExecutionMode } from '../distributed/distributedTypes';

export type EventId = string;
export type EventVersion = number;
export type EventPartition = string;
export type EventOffset = number;

/**
 * Controlled Event Catalog — arbitrary event names from client input are rejected.
 */
export const CONTROLLED_EVENT_CATALOG = [
  // WORKFLOW
  'workflow.started',
  'workflow.stage.started',
  'workflow.stage.completed',
  'workflow.stage.failed',
  'workflow.stage.approval_required',
  'workflow.stage.approved',
  'workflow.stage.rejected',
  'workflow.invalidated',
  'workflow.completed',

  // AGENTS
  'agent.execution.started',
  'agent.execution.completed',
  'agent.execution.failed',
  'agent.fallback.activated',

  // TOOLS
  'tool.execution.started',
  'tool.execution.completed',
  'tool.execution.failed',

  // RAG
  'rag.document.ingested',
  'rag.document.indexed',
  'rag.document.failed',
  'rag.document.deleted',

  // MEMORY
  'memory.read',
  'memory.written',
  'memory.superseded',

  // DATA
  'business.state.updated',
  'lead.updated',
  'task.updated',
  'experiment.updated',
  'decision.created',

  // DISTRIBUTED
  'node.registered',
  'node.heartbeat',
  'node.draining',
  'node.removed',
  'leader.changed',
  'job.enqueued',
  'job.claimed',
  'job.completed',
  'job.failed',
  'job.dead_lettered',

  // SRE
  'alert.fired',
  'alert.resolved',
  'incident.created',
  'incident.resolved',
  'maintenance.started',
  'maintenance.ended',

  // SECURITY
  'authentication.failed',
  'authorization.denied',
  'security.violation',

  // INTEGRATIONS & EXTERNAL DATA (PHASE 3.1 & PHASE 3.4)
  'integration.connecting',
  'integration.connected',
  'integration.disconnected',
  'integration.health_checked',
  'integration.auth_failed',
  'integration.rate_limited',
  'integration.sync.started',
  'integration.sync.completed',
  'integration.sync.failed',
  'integration.cursor.updated',
  'integration.webhook.received',
  'integration.write.proposed',
  'integration.write.approved',
  'integration.write.executed',
  'integration.write.rejected',
  'external_data.imported',
  'external_data.updated',

  // AI BUSINESS EXECUTION & EXPERIMENT LOOP (PHASE 3.2)
  'opportunity.detected',
  'recommendation.created',
  'recommendation.approval_requested',
  'recommendation.approved',
  'recommendation.rejected',
  'execution.plan.created',
  'execution.approval.requested',
  'execution.approved',
  'execution.rejected',
  'execution.plan.approved',
  'execution.plan.rejected',
  'execution.started',
  'execution.paused',
  'execution.resumed',
  'execution.step.completed',
  'execution.step.failed',
  'execution.completed',
  'execution.failed',
  'execution.cancelled',
  'experiment.created',
  'experiment.started',
  'experiment.measured',
  'experiment.evaluated',
  'experiment.completed',

  // AI BUSINESS INTELLIGENCE & DECISION INTELLIGENCE (PHASE 3.3)
  'signal.detected',
  'signal.acknowledged',
  'signal.dismissed',
  'insight.generated',
  'insight.promoted',
  'decision.proposed',
  'decision.updated',
  'decision.approved',
  'decision.rejected',
  'decision.deferred',
  'decision.converted_to_execution',
  'decision.outcome.recorded',
  'decision.learning.promoted',

  // REAL-TIME AI BUSINESS OPERATIONS CONTROL PLANE (PHASE 3.5)
  'control_plane.event.ingested',
  'control_plane.event.stale_detected',
  'control_plane.event.replayed',
  'control_plane.event.dead_lettered',
  'control_plane.signal.detected',
  'control_plane.rule.triggered',
  'control_plane.rule.updated',
  'control_plane.monitoring.completed',
  'control_plane.opportunity.detected',
  'control_plane.recommendation.classified',
  'control_plane.approval.requested',
  'control_plane.approval.approved',
  'control_plane.approval.rejected',
  'control_plane.approval.expired',
  'control_plane.approval.cancelled',
  'control_plane.execution.started',
  'control_plane.execution.completed',
  'control_plane.execution.failed',
  'control_plane.execution.rolled_back',
  'control_plane.experiment.measured',
  'control_plane.learning.recorded',
  'control_plane.rag.refreshed',
  'control_plane.alert.fired',

  // AUTONOMOUS BUSINESS PLANNING & MULTI-AGENT STRATEGY ENGINE (PHASE 3.6)
  'objective.created',
  'objective.updated',
  'strategy.created',
  'strategy.approved',
  'strategy.rejected',
  'strategy.version_created',
  'strategy.task_created',
  'strategy.task_started',
  'strategy.task_completed',
  'strategy.task_failed',
  'strategy.blocked',
  'strategy.replan_requested',
  'strategy.replanned',
  'strategy.completed',
  'strategy.learning_recorded',

  // BUSINESS AUTONOMY, SELF-OPTIMIZATION & CONTINUOUS GROWTH ENGINE (PHASE 3.7)
  'growth.objective_created',
  'growth.opportunity_detected',
  'growth.optimization_proposed',
  'growth.experiment_created',
  'growth.experiment_started',
  'growth.experiment_measured',
  'growth.experiment_completed',
  'growth.guardrail_triggered',
  'growth.action_blocked',
  'growth.learning_created',
  'growth.strategy_revision_requested',
  'growth.strategy_revision_approved',
  'growth.autonomy_policy_changed',
  'revenue.metric.updated',
  'revenue.signal.detected',
  'revenue.forecast.created',
  'revenue.opportunity.detected',
  'revenue.scenario.created',
  'revenue.anomaly.detected',
  'revenue.learning.created',
  'customer.metric.updated',
  'customer.segment.updated',
  'customer.risk.detected',
  'customer.opportunity.detected',
  'customer.lifecycle.changed',
  'customer.cohort.updated',
  'customer.journey.analyzed',
  'customer.learning.created',
  'customer.created',
  'customer.updated',
  'growth.learning.created',
  // AI MARKETING & SALES INTELLIGENCE ENGINE (PHASE 3.10)
  'marketing.metric.updated',
  'marketing.campaign.analyzed',
  'marketing.channel.analyzed',
  'marketing.attribution.updated',
  'marketing.funnel.analyzed',
  'marketing.opportunity.detected',
  'sales.pipeline.updated',
  'sales.opportunity.detected',
  'sales.conversion.updated',
  'marketing.learning.created',
  // BUSINESS KNOWLEDGE GRAPH & UNIFIED CONTEXT (PHASE 3.11)
  'graph.node.upserted',
  'graph.edge.created',
  'graph.snapshot.created',
  // BUSINESS SIMULATION & WHAT-IF INTELLIGENCE ENGINE (PHASE 3.12)
  'simulation.created',
  'simulation.started',
  'simulation.completed',
  'simulation.failed',
  'simulation.compared',
  'simulation.risk.detected',
  'simulation.learning.created',
  // AI BUSINESS AUTOPILOT (PHASE 3.13)
  'autopilot.triggered',
  'autopilot.analysis.completed',
  'autopilot.action.proposed',
  'autopilot.approval.required',
  'autopilot.approved',
  'autopilot.rejected',
  'autopilot.execution.started',
  'autopilot.execution.completed',
  'autopilot.execution.failed',
  'autopilot.measurement.completed',
  'autopilot.learning.created',
  'autopilot.circuit_breaker.opened',
  // EXECUTIVE AI (PHASE 3.14)
  'executive.snapshot.created',
  'executive.insight.created',
  'executive.risk.detected',
  'executive.opportunity.detected',
  'executive.alert.created',
  'executive.briefing.generated',
  'executive.question.answered',
  // BUSINESS AUTONOMY GOVERNANCE (PHASE 3.15)
  'governance.action.evaluated',
  'governance.action.allowed',
  'governance.action.blocked',
  'governance.action.escalated',
  'governance.approval.requested',
  'governance.approval.granted',
  'governance.approval.rejected',
  'governance.override.executed',
  'governance.emergency_stop.engaged',
  'governance.emergency_stop.cleared',
  'governance.circuit_breaker.tripped',
  'governance.circuit_breaker.reset',
  'governance.policy.updated',
  'governance.policy.rollback',
  // FINAL AI BUSINESS OPERATING SYSTEM (PHASE 3.16)
  'os.cycle.started',
  'os.cycle.stage_completed',
  'os.cycle.completed',
  'os.cycle.failed',
  'os.recovery.executed',
  'os.state.updated',
  // ADVANCED AI INTELLIGENCE FOUNDATION (PHASE 4.0)
  'intelligence.task.decomposed',
  'intelligence.agent.coordinated',
  'intelligence.context.updated',
  'intelligence.cross_domain.reasoned',
  'intelligence.self_improvement.recorded',
  'intelligence.recovery.executed',
  // PREDICTIVE BUSINESS INTELLIGENCE (PHASE 4.1)
  'predictive.forecast.generated',
  'predictive.early_warning.detected',
  'predictive.backtest.evaluated',
  'predictive.risk.assessed',
  'predictive.decision.integrated',
  // ADVANCED MULTI-AGENT COLLABORATION (PHASE 4.2)
  'collaboration.session.created',
  'collaboration.task.executed',
  'collaboration.handoff.transferred',
  'collaboration.conflict.resolved',
  'collaboration.auditor.validated',
  'collaboration.session.completed',
] as const;

export type EventType = (typeof CONTROLLED_EVENT_CATALOG)[number];

export type EventStatus =
  | 'PENDING'
  | 'LEASED'
  | 'PUBLISHED'
  | 'RETRY_WAIT'
  | 'DEAD_LETTERED';

export type EventDeliveryStatus =
  | 'PENDING'
  | 'IN_FLIGHT'
  | 'ACKNOWLEDGED'
  | 'RETRYING'
  | 'REJECTED'
  | 'DEAD_LETTERED';

export type EventPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';

export type ConsumerState = 'ACTIVE' | 'PAUSED' | 'DRAINING' | 'FAILED';

export type EventHealthLevel = 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'NO_DATA';

export interface EventCorrelationContext {
  readonly operationId: string;
  readonly traceId: string;
  readonly parentSpanId?: string;
  readonly causationEventId?: EventId;
  readonly workflowRunId?: string;
  readonly actorUserId?: string;
  readonly actorRole?: string;
}

export interface EventProvenance {
  readonly dataClassification: 'OBSERVED' | 'DERIVED' | 'SIMULATED' | 'DEMO' | 'NO_DATA';
  readonly emittedByComponent: string;
  readonly executionMode: TopologyExecutionMode;
  readonly schemaCompatibilityNote?: string;
}

export interface EventMetadata {
  readonly orderingKey: string;
  readonly partitionKey: EventPartition;
  readonly priority: EventPriority;
  readonly correlation: EventCorrelationContext;
  readonly provenance: EventProvenance;
  readonly idempotencyKey?: string;
  readonly tags?: ReadonlyArray<string>;
}

export type EventPayload = Readonly<Record<string, unknown>>;

/**
 * Immutable Event Envelope required for all events in Stage 2.16.
 */
export interface EventEnvelope<TPayload extends EventPayload = EventPayload> {
  readonly eventId: EventId;
  readonly eventType: EventType;
  readonly eventVersion: EventVersion;
  readonly schemaVersion: string;
  readonly timestamp: string;
  readonly source: string;
  readonly operationId: string;
  readonly traceId: string;
  readonly workspaceId: string;
  readonly producerNodeId: string;
  readonly payload: TPayload;
  readonly provenance: EventProvenance;
  readonly metadata: EventMetadata;
}

export interface EventRetryPolicy {
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly backoffMultiplier: number;
  readonly jitterFactor: number;
  readonly timeoutMs: number;
}

export interface EventHandlerContext {
  readonly consumerId: string;
  readonly subscriptionId: string;
  readonly attemptNumber: number;
  readonly maxAttempts: number;
  readonly processingKey: string;
  readonly workerNodeId: string;
  readonly fencingToken: number;
  readonly partitionOffset: EventOffset;
}

export interface EventHandlerResult {
  readonly status: 'ACK' | 'RETRY' | 'DEAD_LETTER';
  readonly output?: Record<string, unknown>;
  readonly errorMessage?: string;
  readonly retryable?: boolean;
  readonly durationMs?: number;
}

export type EventHandler<TPayload extends EventPayload = EventPayload> = (
  event: EventEnvelope<TPayload>,
  context: EventHandlerContext
) => Promise<EventHandlerResult> | EventHandlerResult;

export interface EventSubscription {
  readonly subscriptionId: string;
  readonly consumerId: string;
  readonly eventTypes: ReadonlyArray<EventType | '*'>;
  readonly workspaceId?: string;
  readonly orderingScoped: boolean;
  readonly concurrencyLimit: number;
  readonly retryPolicy: EventRetryPolicy;
  readonly state: ConsumerState;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface EventConsumer {
  readonly consumerId: string;
  readonly name: string;
  readonly description: string;
  readonly subscription: EventSubscription;
  readonly handler: EventHandler;
  state: ConsumerState;
  activeInFlightCount: number;
  processedCount: number;
  failedCount: number;
  deadLetteredCount: number;
  lastProcessedAt: string | null;
  lastError: string | null;
}

export interface EventProcessingAttempt {
  readonly processingKey: string;
  readonly eventId: EventId;
  readonly consumerId: string;
  readonly workspaceId: string;
  readonly eventType: EventType;
  readonly eventVersion: EventVersion;
  readonly orderingKey: string;
  readonly status: 'LEASED' | 'COMPLETED' | 'RETRY_WAIT' | 'DEAD_LETTERED';
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly workerNodeId: string;
  readonly fencingToken: number;
  readonly leaseExpiresAt: string | null;
  readonly processingLatencyMs: number | null;
  readonly result: Record<string, unknown> | null;
  readonly lastError: string | null;
  readonly startedAt: string;
  readonly updatedAt: string;
  readonly completedAt: string | null;
}

export interface OutboxEventRecord {
  readonly outboxId: string;
  readonly eventId: EventId;
  readonly workspaceId: string;
  readonly eventType: EventType;
  readonly eventVersion: EventVersion;
  readonly orderingKey: string;
  readonly partitionKey: EventPartition;
  readonly priority: EventPriority;
  readonly status: EventStatus;
  readonly attempts: number;
  readonly maxAttempts: number;
  readonly nextRetryAt: string | null;
  readonly lastError: string | null;
  readonly leaseOwnerNodeId: string | null;
  readonly leaseExpiresAt: string | null;
  readonly fencingToken: number;
  readonly envelope: EventEnvelope;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly publishedAt: string | null;
}

export interface DeadLetterEvent {
  readonly deadLetterId: string;
  readonly eventId: EventId;
  readonly workspaceId: string;
  readonly consumerId: string;
  readonly eventType: EventType;
  readonly eventVersion: EventVersion;
  readonly orderingKey: string;
  readonly failureStage: 'OUTBOX_PUBLISH' | 'CONSUMER_EXECUTION' | 'SCHEMA_VALIDATION';
  readonly attemptsMade: number;
  readonly reason: string;
  readonly lastError: string;
  readonly status: 'QUARANTINED' | 'REPLAYED' | 'DISCARDED';
  readonly envelope: EventEnvelope;
  readonly failedAt: string;
  readonly replayedAt: string | null;
  readonly discardedAt: string | null;
  readonly resolvedByUserId: string | null;
}

export interface EventProducer {
  publish<TPayload extends EventPayload>(
    event: EventEnvelope<TPayload>
  ): Promise<{ published: boolean; eventId: EventId; duplicate: boolean; latencyMs: number }>;
  publishBatch(
    events: ReadonlyArray<EventEnvelope>
  ): Promise<{
    publishedCount: number;
    duplicateCount: number;
    eventIds: EventId[];
    latencyMs: number;
  }>;
}

export interface EventSystemMetrics {
  readonly outboxDepth: number;
  readonly outboxLeasedCount: number;
  readonly outboxRetryWaitCount: number;
  readonly totalPublishedCount: number;
  readonly totalPublishFailures: number;
  readonly totalPublishRetries: number;
  readonly publishSuccessRatePercent: number | null;
  readonly publishRetryRatePercent: number | null;
  readonly avgPublishLatencyMs: number | null;
  readonly p95PublishLatencyMs: number | null;
  readonly consumerLagCount: number;
  readonly totalProcessedCount: number;
  readonly totalProcessingFailures: number;
  readonly processingFailureRatePercent: number | null;
  readonly avgProcessingLatencyMs: number | null;
  readonly p95ProcessingLatencyMs: number | null;
  readonly deadLetterCount: number;
  readonly activeConsumersCount: number;
  readonly pausedConsumersCount: number;
  readonly drainingConsumersCount: number;
  readonly failedConsumersCount: number;
  readonly asyncQueueDepth: number;
  readonly oldestUnprocessedEventAgeMs: number | null;
  readonly hasObservations: boolean;
  readonly dataClassification: 'OBSERVED' | 'DEMO' | 'NO_DATA';
  readonly executionMode: TopologyExecutionMode;
  readonly providerType: 'in_process' | 'database_durable';
  readonly externalBrokerConfigured: boolean;
  readonly generatedAt: string;
}

export interface EventSystemHealth {
  readonly status: EventHealthLevel;
  readonly summary: string;
  readonly workspaceId: string;
  readonly executionMode: TopologyExecutionMode;
  readonly providerType: 'in_process' | 'database_durable';
  readonly externalBrokerIntegrated: boolean;
  readonly externalBrokerConfigured?: boolean;
  readonly externalBrokerType?: string;
  readonly brokerDisclosure: string;
  readonly metrics: EventSystemMetrics;
  readonly checks: ReadonlyArray<{
    readonly checkId: string;
    readonly name: string;
    readonly passed: boolean;
    readonly detail: string;
  }>;
  readonly checkedAt: string;
}

export interface EventBus extends EventProducer {
  readonly providerType: 'in_process' | 'database_durable';
  subscribe(
    consumer:
      | EventConsumer
      | {
          consumerId: string;
          name: string;
          description?: string;
          eventTypes: ReadonlyArray<EventType | '*'>;
          workspaceId?: string;
          concurrencyLimit?: number;
          retryPolicy?: Partial<EventRetryPolicy> & { jitter?: boolean };
          handler: EventHandler;
        }
  ): EventSubscription;
  unsubscribe(subscriptionId: string): boolean;
  acknowledge(eventId: EventId, consumerId: string, output?: Record<string, unknown>): void;
  reject(eventId: EventId, consumerId: string, reason: string, retryable: boolean): void;
  retry(
    deadLetterId: string,
    actorUserId: string
  ): Promise<{ retried: boolean; eventId: EventId | null; reason: string }>;
  deadLetter(params: {
    envelope: EventEnvelope;
    consumerId: string;
    failureStage: DeadLetterEvent['failureStage'];
    attemptsMade: number;
    reason: string;
    lastError: string;
  }): DeadLetterEvent;
  getHealth(workspaceId?: string): EventSystemHealth;
  getMetrics(workspaceId?: string): EventSystemMetrics;
}
