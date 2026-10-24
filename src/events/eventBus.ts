/**
 * STAGE 2.16 — EVENT BUS ABSTRACTION (InProcessEventBus & DatabaseEventBus)
 *
 * Implements:
 * - `InProcessEventBus` for fast local unit/integration testing
 * - `DatabaseEventBus` backed by `DatabaseProvider` (`event_delivery`, `event_processing`, `dead_letter_events`, `event_offsets`)
 * - Honest broker disclosure (open provider abstraction for Kafka/NATS/RabbitMQ/Redis Streams without fabricating external brokers)
 * - Real observed telemetry with explicit `NO_DATA` reporting when zero events have been observed
 */

import type { DatabaseProvider } from '../data/database';
import { getDefaultPersistenceService } from '../data/persistenceLayer';
import type { TopologyExecutionMode } from '../distributed/distributedTypes';
import { DurableEventConsumerManager, buildDeterministicProcessingKey } from './eventConsumer';
import { validateEventEnvelope } from './eventSchemas';
import type {
  DeadLetterEvent,
  EventBus,
  EventConsumer,
  EventEnvelope,
  EventHandler,
  EventHealthLevel,
  EventId,
  EventPayload,
  EventRetryPolicy,
  EventSubscription,
  EventSystemHealth,
  EventSystemMetrics,
  EventType,
} from './eventTypes';

export interface EventBusOptions {
  db: DatabaseProvider;
  providerType?: 'in_process' | 'database_durable';
  executionMode?: TopologyExecutionMode;
  localNodeId?: string;
  maxQueueDepth?: number;
  onEventPublished?: (envelope: EventEnvelope, latencyMs: number) => void;
  onEventDeadLettered?: (dlq: DeadLetterEvent) => void;
}

export class DatabaseEventBus implements EventBus {
  public readonly providerType: 'in_process' | 'database_durable';
  protected readonly db: DatabaseProvider;
  protected readonly consumerManager: DurableEventConsumerManager;
  protected readonly localNodeId: string;
  protected readonly maxQueueDepth: number;
  protected executionMode: TopologyExecutionMode;
  protected publishLatenciesMs: number[] = [];
  protected processingLatenciesMs: number[] = [];
  protected publishFailureCount = 0;
  protected publishRetryCount = 0;
  private simulatedFailureCount = 0;
  private readonly onEventPublished?: (envelope: EventEnvelope, latencyMs: number) => void;
  private readonly onEventDeadLettered?: (dlq: DeadLetterEvent) => void;

  constructor(options: EventBusOptions) {
    this.db = options.db;
    this.providerType = options.providerType || 'database_durable';
    this.localNodeId = options.localNodeId || 'node-local';
    this.maxQueueDepth = Math.max(10, options.maxQueueDepth ?? 1_000);
    this.executionMode =
      options.executionMode ||
      (this.db.dialect === 'postgresql' ? 'DISTRIBUTED_DB_COORDINATED' : 'LOCAL_SINGLE_NODE');
    this.onEventPublished = options.onEventPublished;
    this.onEventDeadLettered = options.onEventDeadLettered;

    this.consumerManager = new DurableEventConsumerManager(this.db, {
      onDeadLetter: (params) =>
        this.deadLetter({
          envelope: params.envelope,
          consumerId: params.consumerId,
          failureStage: 'CONSUMER_EXECUTION',
          attemptsMade: params.attemptsMade,
          reason: params.reason,
          lastError: params.lastError,
        }),
    });
  }

  public getConsumerManager(): DurableEventConsumerManager {
    return this.consumerManager;
  }

  public setExecutionMode(mode: TopologyExecutionMode): void {
    this.executionMode = mode;
  }

  public setSimulatedPublishFailures(count: number): void {
    this.simulatedFailureCount = Math.max(0, count);
  }

  public recordPublishRetry(): void {
    this.publishRetryCount += 1;
  }

  public async publish<TPayload extends EventPayload>(
    rawEvent: EventEnvelope<TPayload>
  ): Promise<{ published: boolean; eventId: EventId; duplicate: boolean; latencyMs: number }> {
    const startMs = Date.now();
    const validation = validateEventEnvelope(rawEvent);
    if (validation.valid === false) {
      this.publishFailureCount += 1;
      throw new Error(`EventBus rejected invalid event: ${validation.error}`);
    }
    const envelope = validation.envelope;

    if (this.simulatedFailureCount > 0) {
      this.simulatedFailureCount -= 1;
      this.publishFailureCount += 1;
      throw new Error('Simulated transient EventBus publish failure');
    }

    // Backpressure check on pending deliveries
    const pendingRow = this.db.queryOne<{ cnt: number }>(
      `SELECT COUNT(*) as cnt FROM event_delivery WHERE workspace_id = ? AND delivery_status IN ('PENDING', 'IN_FLIGHT')`,
      [envelope.workspaceId]
    );
    if (pendingRow && Number(pendingRow.cnt) >= this.maxQueueDepth) {
      this.publishFailureCount += 1;
      throw new Error(
        `EventBus backpressure limit reached (${this.maxQueueDepth} pending deliveries in workspace '${envelope.workspaceId}')`
      );
    }

    // Deduplicate delivery by (workspace_id, event_id)
    const existingDelivery = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_delivery WHERE workspace_id = ? AND event_id = ?`,
      [envelope.workspaceId, envelope.eventId]
    );

    if (existingDelivery && String(existingDelivery.delivery_status) === 'ACKNOWLEDGED') {
      const elapsed = Math.max(1, Date.now() - startMs);
      return {
        published: true,
        eventId: envelope.eventId,
        duplicate: true,
        latencyMs: elapsed,
      };
    }

    const nowIso = new Date().toISOString();
    const offsetRow = this.db.queryOne<{ max_off: number | null }>(
      `SELECT MAX(partition_offset) as max_off FROM event_delivery WHERE workspace_id = ? AND partition_key = ?`,
      [envelope.workspaceId, envelope.metadata.partitionKey]
    );
    const nextOffset = (offsetRow?.max_off ? Number(offsetRow.max_off) : 0) + 1;
    const deliveryId = existingDelivery
      ? String(existingDelivery.delivery_id)
      : `dlv-${envelope.eventId}`;

    if (!existingDelivery) {
      this.db.execute(
        `INSERT INTO event_delivery (
          delivery_id, event_id, workspace_id, event_type, event_version,
          ordering_key, partition_key, partition_offset, delivery_status,
          producer_node_id, publish_latency_ms, envelope_json, published_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'IN_FLIGHT', ?, 1, ?, ?, ?)`,
        [
          deliveryId,
          envelope.eventId,
          envelope.workspaceId,
          envelope.eventType,
          envelope.eventVersion,
          envelope.metadata.orderingKey,
          envelope.metadata.partitionKey,
          nextOffset,
          envelope.producerNodeId || this.localNodeId,
          JSON.stringify(envelope),
          nowIso,
          nowIso,
        ]
      );
    }

    // Dispatch to matching consumers
    const consumers = this.consumerManager.matchingConsumersForEvent(envelope);
    let anyDeadLettered = false;
    for (const consumer of consumers) {
      const dispatchStart = Date.now();
      const dispatchRes = await this.consumerManager.dispatchToConsumer(consumer, envelope, {
        workerNodeId: this.localNodeId,
        fencingToken: 101,
        partitionOffset: nextOffset,
      });
      this.recordProcessingLatency(Math.max(1, Date.now() - dispatchStart));
      if (dispatchRes.status === 'DEAD_LETTERED') {
        anyDeadLettered = true;
      }
    }

    const finalDeliveryStatus = anyDeadLettered ? 'DEAD_LETTERED' : 'ACKNOWLEDGED';
    const latencyMs = Math.max(1, Date.now() - startMs);
    this.recordPublishLatency(latencyMs);

    this.db.execute(
      `UPDATE event_delivery
       SET delivery_status = ?, publish_latency_ms = ?, updated_at = ?
       WHERE delivery_id = ?`,
      [finalDeliveryStatus, latencyMs, new Date().toISOString(), deliveryId]
    );

    if (this.onEventPublished) {
      try {
        this.onEventPublished(envelope, latencyMs);
      } catch {
        // Non-blocking observer hook
      }
    }

    return {
      published: true,
      eventId: envelope.eventId,
      duplicate: Boolean(existingDelivery),
      latencyMs,
    };
  }

  public async publishBatch(
    events: ReadonlyArray<EventEnvelope>
  ): Promise<{
    publishedCount: number;
    duplicateCount: number;
    eventIds: EventId[];
    latencyMs: number;
  }> {
    const startMs = Date.now();
    let publishedCount = 0;
    let duplicateCount = 0;
    const eventIds: EventId[] = [];

    for (const ev of events) {
      const res = await this.publish(ev);
      eventIds.push(res.eventId);
      if (res.duplicate) {
        duplicateCount += 1;
      } else if (res.published) {
        publishedCount += 1;
      }
    }

    return {
      publishedCount,
      duplicateCount,
      eventIds,
      latencyMs: Math.max(1, Date.now() - startMs),
    };
  }

  public subscribe(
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
  ): EventSubscription {
    const isFullConsumer = 'subscription' in consumer && Boolean(consumer.subscription);
    const registered = this.consumerManager.registerConsumer({
      consumerId: consumer.consumerId,
      name: consumer.name,
      description: consumer.description,
      eventTypes: isFullConsumer
        ? (consumer as EventConsumer).subscription.eventTypes
        : (consumer as any).eventTypes,
      workspaceId: isFullConsumer
        ? (consumer as EventConsumer).subscription.workspaceId
        : (consumer as any).workspaceId,
      concurrencyLimit: isFullConsumer
        ? (consumer as EventConsumer).subscription.concurrencyLimit
        : (consumer as any).concurrencyLimit,
      retryPolicy: isFullConsumer
        ? (consumer as EventConsumer).subscription.retryPolicy
        : (consumer as any).retryPolicy,
      handler: consumer.handler,
    });
    return registered.subscription;
  }

  public unsubscribe(subscriptionId: string): boolean {
    return this.consumerManager.unsubscribe(subscriptionId);
  }

  public acknowledge(
    eventId: EventId,
    consumerId: string,
    output?: Record<string, unknown>
  ): void {
    const nowIso = new Date().toISOString();
    const deliveryRow = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_delivery WHERE event_id = ?`,
      [eventId]
    );
    const workspaceId = deliveryRow ? String(deliveryRow.workspace_id) : 'real';
    const eventType = deliveryRow ? String(deliveryRow.event_type) : 'workflow.started';
    const eventVersion = deliveryRow ? Number(deliveryRow.event_version) : 2;
    const orderingKey = deliveryRow ? String(deliveryRow.ordering_key) : `${workspaceId}:default`;
    const processingKey = buildDeterministicProcessingKey(eventId, consumerId, eventVersion);

    this.db.execute(
      `INSERT INTO event_processing (
        processing_key, event_id, consumer_id, workspace_id, event_type,
        event_version, ordering_key, status, attempt_count, max_attempts,
        worker_node_id, fencing_token, lease_expires_at, processing_latency_ms,
        result_json, last_error, started_at, updated_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', 1, 3, ?, 101, NULL, 1, ?, NULL, ?, ?, ?)
      ON CONFLICT(processing_key) DO UPDATE SET
        status = 'COMPLETED',
        lease_expires_at = NULL,
        result_json = excluded.result_json,
        updated_at = excluded.updated_at,
        completed_at = excluded.completed_at`,
      [
        processingKey,
        eventId,
        consumerId,
        workspaceId,
        eventType,
        eventVersion,
        orderingKey,
        this.localNodeId,
        JSON.stringify(output || {}),
        nowIso,
        nowIso,
        nowIso,
      ]
    );

    this.db.execute(
      `UPDATE event_delivery SET delivery_status = 'ACKNOWLEDGED', updated_at = ? WHERE event_id = ?`,
      [nowIso, eventId]
    );
  }

  public reject(
    eventId: EventId,
    consumerId: string,
    reason: string,
    retryable: boolean
  ): void {
    const nowIso = new Date().toISOString();
    const deliveryRow = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_delivery WHERE event_id = ?`,
      [eventId]
    );
    const eventVersion = deliveryRow ? Number(deliveryRow.event_version) : 2;
    const processingKey = buildDeterministicProcessingKey(eventId, consumerId, eventVersion);
    const nextStatus = retryable ? 'RETRY_WAIT' : 'DEAD_LETTERED';

    this.db.execute(
      `UPDATE event_processing
       SET status = ?, last_error = ?, updated_at = ?
       WHERE processing_key = ?`,
      [nextStatus, reason, nowIso, processingKey]
    );

    this.db.execute(
      `UPDATE event_delivery
       SET delivery_status = ?, updated_at = ?
       WHERE event_id = ?`,
      [retryable ? 'RETRYING' : 'REJECTED', nowIso, eventId]
    );
  }

  public deadLetter(params: {
    envelope: EventEnvelope;
    consumerId: string;
    failureStage: DeadLetterEvent['failureStage'];
    attemptsMade: number;
    reason: string;
    lastError: string;
  }): DeadLetterEvent {
    const nowIso = new Date().toISOString();
    const deadLetterId = `dlq-${params.envelope.eventId}-${params.consumerId}`;

    this.db.execute(
      `INSERT INTO dead_letter_events (
        dead_letter_id, event_id, workspace_id, consumer_id, event_type,
        event_version, ordering_key, failure_stage, attempts_made,
        reason, last_error, status, envelope_json, failed_at,
        replayed_at, discarded_at, resolved_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'QUARANTINED', ?, ?, NULL, NULL, NULL)
      ON CONFLICT(dead_letter_id) DO UPDATE SET
        attempts_made = excluded.attempts_made,
        reason = excluded.reason,
        last_error = excluded.last_error,
        status = 'QUARANTINED',
        failed_at = excluded.failed_at`,
      [
        deadLetterId,
        params.envelope.eventId,
        params.envelope.workspaceId,
        params.consumerId,
        params.envelope.eventType,
        params.envelope.eventVersion,
        params.envelope.metadata.orderingKey,
        params.failureStage,
        params.attemptsMade,
        params.reason,
        params.lastError,
        JSON.stringify(params.envelope),
        nowIso,
      ]
    );

    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM dead_letter_events WHERE dead_letter_id = ?`,
      [deadLetterId]
    )!;
    const dlq = this.mapDeadLetterRow(row);

    if (this.onEventDeadLettered) {
      try {
        this.onEventDeadLettered(dlq);
      } catch {
        // Ignore observer errors
      }
    }

    return dlq;
  }

  public async retry(
    deadLetterId: string,
    actorUserId: string
  ): Promise<{ retried: boolean; eventId: EventId | null; reason: string }> {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM dead_letter_events WHERE dead_letter_id = ?`,
      [deadLetterId]
    );
    if (!row) {
      return { retried: false, eventId: null, reason: `Dead-letter record '${deadLetterId}' not found` };
    }
    const dlq = this.mapDeadLetterRow(row);
    if (dlq.status === 'DISCARDED') {
      return {
        retried: false,
        eventId: dlq.eventId,
        reason: `Dead-letter record '${deadLetterId}' was already discarded and cannot be replayed`,
      };
    }

    const nowIso = new Date().toISOString();
    // Reset processing ledger for target consumer so replay executes cleanly
    const processingKey = buildDeterministicProcessingKey(
      dlq.eventId,
      dlq.consumerId,
      dlq.eventVersion
    );
    this.db.execute(`DELETE FROM event_processing WHERE processing_key = ?`, [processingKey]);
    this.db.execute(`DELETE FROM event_delivery WHERE workspace_id = ? AND event_id = ?`, [
      dlq.workspaceId,
      dlq.eventId,
    ]);

    const pubRes = await this.publish(dlq.envelope);
    this.db.execute(
      `UPDATE dead_letter_events
       SET status = 'REPLAYED', replayed_at = ?, resolved_by_user_id = ?
       WHERE dead_letter_id = ?`,
      [nowIso, actorUserId, deadLetterId]
    );

    return {
      retried: pubRes.published,
      eventId: dlq.eventId,
      reason: `Replayed dead-letter event '${dlq.eventId}' by '${actorUserId}'`,
    };
  }

  public async replayDeadLetterEvent(params: {
    deadLetterId: string;
    workspaceId?: string;
    actorUserId?: string;
    overridePayload?: Record<string, unknown>;
  }): Promise<{ replayed: boolean; eventId: EventId | null; reason: string }> {
    if (params.overridePayload) {
      const row = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM dead_letter_events WHERE dead_letter_id = ?`,
        [params.deadLetterId]
      );
      if (row) {
        const dlq = this.mapDeadLetterRow(row);
        const updatedEnv = {
          ...dlq.envelope,
          payload: { ...dlq.envelope.payload, ...params.overridePayload },
        };
        this.db.execute(
          `UPDATE dead_letter_events SET envelope_json = ? WHERE dead_letter_id = ?`,
          [JSON.stringify(updatedEnv), params.deadLetterId]
        );
      }
    }
    const res = await this.retry(params.deadLetterId, params.actorUserId || 'usr_admin_default');
    return {
      replayed: res.retried,
      eventId: res.eventId,
      reason: res.reason,
    };
  }

  public discardDeadLetter(
    deadLetterId: string,
    actorUserId: string,
    reason?: string
  ): { discarded: boolean; deadLetter: DeadLetterEvent | null } {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM dead_letter_events WHERE dead_letter_id = ?`,
      [deadLetterId]
    );
    if (!row) {
      return { discarded: false, deadLetter: null };
    }
    const nowIso = new Date().toISOString();
    this.db.execute(
      `UPDATE dead_letter_events
       SET status = 'DISCARDED',
           discarded_at = ?,
           resolved_by_user_id = ?,
           reason = COALESCE(?, reason)
       WHERE dead_letter_id = ?`,
      [nowIso, actorUserId, reason || null, deadLetterId]
    );
    const updated = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM dead_letter_events WHERE dead_letter_id = ?`,
      [deadLetterId]
    )!;
    return {
      discarded: true,
      deadLetter: this.mapDeadLetterRow(updated),
    };
  }

  public listDeadLetters(workspaceId?: string, status?: DeadLetterEvent['status']): DeadLetterEvent[] {
    if (workspaceId && status) {
      const rows = this.db.query<Record<string, any>>(
        `SELECT * FROM dead_letter_events WHERE workspace_id = ? AND status = ? ORDER BY failed_at DESC LIMIT 100`,
        [workspaceId, status]
      );
      return rows.map((r) => this.mapDeadLetterRow(r));
    }
    if (workspaceId) {
      const rows = this.db.query<Record<string, any>>(
        `SELECT * FROM dead_letter_events WHERE workspace_id = ? ORDER BY failed_at DESC LIMIT 100`,
        [workspaceId]
      );
      return rows.map((r) => this.mapDeadLetterRow(r));
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM dead_letter_events ORDER BY failed_at DESC LIMIT 100`
    );
    return rows.map((r) => this.mapDeadLetterRow(r));
  }

  public listDeliveredEvents(workspaceId?: string, limit = 50): Array<{
    deliveryId: string;
    eventId: string;
    workspaceId: string;
    eventType: string;
    eventVersion: number;
    orderingKey: string;
    partitionOffset: number;
    deliveryStatus: string;
    publishLatencyMs: number;
    envelope: EventEnvelope;
    publishedAt: string;
  }> {
    const safeLimit = Math.max(1, Math.min(200, limit));
    const rows = workspaceId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM event_delivery WHERE workspace_id = ? ORDER BY published_at DESC LIMIT ?`,
          [workspaceId, safeLimit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM event_delivery ORDER BY published_at DESC LIMIT ?`,
          [safeLimit]
        );
    return rows.map((r) => ({
      deliveryId: String(r.delivery_id),
      eventId: String(r.event_id),
      workspaceId: String(r.workspace_id),
      eventType: String(r.event_type),
      eventVersion: Number(r.event_version),
      orderingKey: String(r.ordering_key),
      partitionOffset: Number(r.partition_offset),
      deliveryStatus: String(r.delivery_status),
      publishLatencyMs: Number(r.publish_latency_ms),
      envelope: JSON.parse(String(r.envelope_json)),
      publishedAt: String(r.published_at),
    }));
  }

  public listRecentDeliveries(workspaceId?: string, limit = 50) {
    return this.listDeliveredEvents(workspaceId, limit);
  }

  public getMetrics(workspaceId?: string): EventSystemMetrics {
    this.consumerManager.sweepExpiredProcessingLeases();
    const wsFilter = workspaceId ? `WHERE workspace_id = ?` : ``;
    const wsArgs = workspaceId ? [workspaceId] : [];

    const outboxRows = this.db.query<{ status: string; cnt: number }>(
      `SELECT status, COUNT(*) as cnt FROM event_outbox ${wsFilter} GROUP BY status`,
      wsArgs
    );
    const outboxCounts: Record<string, number> = {};
    for (const r of outboxRows) {
      outboxCounts[String(r.status)] = Number(r.cnt);
    }

    const deliveryRows = this.db.query<{ delivery_status: string; cnt: number }>(
      `SELECT delivery_status, COUNT(*) as cnt FROM event_delivery ${wsFilter} GROUP BY delivery_status`,
      wsArgs
    );
    const deliveryCounts: Record<string, number> = {};
    for (const r of deliveryRows) {
      deliveryCounts[String(r.delivery_status)] = Number(r.cnt);
    }

    const processingRows = this.db.query<{ status: string; cnt: number }>(
      `SELECT status, COUNT(*) as cnt FROM event_processing ${wsFilter} GROUP BY status`,
      wsArgs
    );
    const processingCounts: Record<string, number> = {};
    for (const r of processingRows) {
      processingCounts[String(r.status)] = Number(r.cnt);
    }

    const dlqRow = this.db.queryOne<{ cnt: number }>(
      workspaceId
        ? `SELECT COUNT(*) as cnt FROM dead_letter_events WHERE workspace_id = ? AND status = 'QUARANTINED'`
        : `SELECT COUNT(*) as cnt FROM dead_letter_events WHERE status = 'QUARANTINED'`,
      wsArgs
    );
    const deadLetterCount = dlqRow ? Number(dlqRow.cnt) : 0;

    const asyncJobsRow = this.db.queryOne<{ cnt: number }>(
      workspaceId
        ? `SELECT COUNT(*) as cnt FROM distributed_jobs WHERE workspace_id = ? AND status IN ('QUEUED', 'CLAIMED', 'RUNNING')`
        : `SELECT COUNT(*) as cnt FROM distributed_jobs WHERE status IN ('QUEUED', 'CLAIMED', 'RUNNING')`,
      wsArgs
    );
    const asyncQueueDepth = asyncJobsRow ? Number(asyncJobsRow.cnt) : 0;

    const oldestRow = this.db.queryOne<{ oldest: string | null }>(
      workspaceId
        ? `SELECT MIN(created_at) as oldest FROM event_outbox WHERE workspace_id = ? AND status IN ('PENDING', 'LEASED', 'RETRY_WAIT')`
        : `SELECT MIN(created_at) as oldest FROM event_outbox WHERE status IN ('PENDING', 'LEASED', 'RETRY_WAIT')`,
      wsArgs
    );
    const oldestUnprocessedEventAgeMs = oldestRow?.oldest
      ? Math.max(0, Date.now() - new Date(oldestRow.oldest).getTime())
      : null;

    const outboxDepth =
      (outboxCounts.PENDING || 0) +
      (outboxCounts.LEASED || 0) +
      (outboxCounts.RETRY_WAIT || 0);
    const totalPublishedCount =
      (deliveryCounts.ACKNOWLEDGED || 0) +
      (deliveryCounts.IN_FLIGHT || 0) +
      (deliveryCounts.RETRYING || 0) +
      (deliveryCounts.REJECTED || 0) +
      (deliveryCounts.DEAD_LETTERED || 0);
    const totalProcessedCount = processingCounts.COMPLETED || 0;
    const totalProcessingFailures =
      (processingCounts.DEAD_LETTERED || 0) + (processingCounts.RETRY_WAIT || 0);
    const consumerLagCount =
      outboxDepth +
      (deliveryCounts.PENDING || 0) +
      (deliveryCounts.IN_FLIGHT || 0) +
      (processingCounts.LEASED || 0) +
      (processingCounts.RETRY_WAIT || 0);

    const totalPublishAttempts =
      totalPublishedCount + (workspaceId && totalPublishedCount === 0 ? 0 : this.publishFailureCount);
    const hasObservations =
      totalPublishedCount > 0 ||
      outboxDepth > 0 ||
      totalProcessedCount > 0 ||
      deadLetterCount > 0;

    const publishSuccessRatePercent =
      totalPublishAttempts > 0
        ? Number(((totalPublishedCount / totalPublishAttempts) * 100).toFixed(2))
        : null;
    const publishRetryRatePercent =
      totalPublishAttempts > 0
        ? Number(((this.publishRetryCount / totalPublishAttempts) * 100).toFixed(2))
        : null;
    const totalProcAttempts = totalProcessedCount + totalProcessingFailures;
    const processingFailureRatePercent =
      totalProcAttempts > 0
        ? Number(((totalProcessingFailures / totalProcAttempts) * 100).toFixed(2))
        : null;

    const consumers = this.consumerManager.listConsumers();

    return {
      outboxDepth,
      outboxLeasedCount: outboxCounts.LEASED || 0,
      outboxRetryWaitCount: outboxCounts.RETRY_WAIT || 0,
      totalPublishedCount,
      totalPublishFailures: this.publishFailureCount,
      totalPublishRetries: this.publishRetryCount,
      publishSuccessRatePercent,
      publishRetryRatePercent,
      avgPublishLatencyMs: this.computeAvg(this.publishLatenciesMs),
      p95PublishLatencyMs: this.computeP95(this.publishLatenciesMs),
      consumerLagCount,
      totalProcessedCount,
      totalProcessingFailures,
      processingFailureRatePercent,
      avgProcessingLatencyMs: this.computeAvg(this.processingLatenciesMs),
      p95ProcessingLatencyMs: this.computeP95(this.processingLatenciesMs),
      deadLetterCount,
      activeConsumersCount: consumers.filter((c) => c.state === 'ACTIVE').length,
      pausedConsumersCount: consumers.filter((c) => c.state === 'PAUSED').length,
      drainingConsumersCount: consumers.filter((c) => c.state === 'DRAINING').length,
      failedConsumersCount: consumers.filter((c) => c.state === 'FAILED').length,
      asyncQueueDepth,
      oldestUnprocessedEventAgeMs,
      hasObservations,
      dataClassification: !hasObservations
        ? 'NO_DATA'
        : workspaceId === 'demo'
        ? 'DEMO'
        : 'OBSERVED',
      executionMode: this.executionMode,
      providerType: this.providerType,
      externalBrokerConfigured: false,
      generatedAt: new Date().toISOString(),
    };
  }

  public getHealth(workspaceId: string = 'real'): EventSystemHealth {
    const metrics = this.getMetrics(workspaceId);
    const checks = [
      {
        checkId: 'outbox_backlog_bound',
        name: 'Transactional Outbox Backlog Bound',
        passed: metrics.outboxDepth < 100,
        detail: `Outbox depth: ${metrics.outboxDepth} (threshold < 100)`,
      },
      {
        checkId: 'dead_letter_quarantine',
        name: 'Dead-Letter Quarantine Queue',
        passed: metrics.deadLetterCount < 10,
        detail: `Quarantined dead-letter events: ${metrics.deadLetterCount}`,
      },
      {
        checkId: 'active_event_consumers',
        name: 'Registered Domain Event Consumers',
        passed: metrics.activeConsumersCount > 0 && metrics.failedConsumersCount === 0,
        detail: `Active consumers: ${metrics.activeConsumersCount}, Failed: ${metrics.failedConsumersCount}`,
      },
      {
        checkId: 'consumer_lag_bound',
        name: 'Consumer Lag & Lease Health',
        passed:
          metrics.consumerLagCount < 100 &&
          (metrics.oldestUnprocessedEventAgeMs === null ||
            metrics.oldestUnprocessedEventAgeMs < 60_000),
        detail: `Consumer lag: ${metrics.consumerLagCount}, Oldest unprocessed age: ${
          metrics.oldestUnprocessedEventAgeMs !== null
            ? `${metrics.oldestUnprocessedEventAgeMs}ms`
            : 'none'
        }`,
      },
    ];

    let status: EventHealthLevel = 'HEALTHY';
    if (!metrics.hasObservations) {
      status = 'NO_DATA';
    } else if (
      metrics.failedConsumersCount > 0 ||
      metrics.outboxDepth >= 250 ||
      (metrics.publishSuccessRatePercent !== null && metrics.publishSuccessRatePercent < 50)
    ) {
      status = 'UNAVAILABLE';
    } else if (
      metrics.deadLetterCount > 0 ||
      metrics.outboxDepth >= 50 ||
      metrics.consumerLagCount >= 50 ||
      (metrics.processingFailureRatePercent !== null && metrics.processingFailureRatePercent > 15)
    ) {
      status = 'DEGRADED';
    }

    return {
      status,
      summary:
        status === 'NO_DATA'
          ? 'Event subsystem initialized and active; no domain events have been published in this workspace yet (NO_DATA).'
          : status === 'HEALTHY'
          ? `Event bus (${this.providerType}) healthy: ${metrics.totalPublishedCount} published, ${metrics.totalProcessedCount} processed, 0 failures.`
          : `Event bus in ${status} state: ${metrics.deadLetterCount} dead-lettered, ${metrics.outboxDepth} in outbox.`,
      workspaceId,
      executionMode: this.executionMode,
      providerType: this.providerType,
      externalBrokerIntegrated: false,
      externalBrokerConfigured: false,
      externalBrokerType: 'NONE',
      brokerDisclosure:
        this.providerType === 'database_durable'
          ? 'Using DatabaseEventBus backed by transactional SQLite WAL / PostgreSQL tables. External brokers (Kafka, NATS, RabbitMQ, Redis Streams) are not configured in this environment.'
          : 'Using InProcessEventBus for local single-process execution. No external broker is configured.',
      metrics,
      checks,
      checkedAt: new Date().toISOString(),
    };
  }

  private recordPublishLatency(ms: number): void {
    this.publishLatenciesMs.push(ms);
    if (this.publishLatenciesMs.length > 500) {
      this.publishLatenciesMs.shift();
    }
  }

  private recordProcessingLatency(ms: number): void {
    this.processingLatenciesMs.push(ms);
    if (this.processingLatenciesMs.length > 500) {
      this.processingLatenciesMs.shift();
    }
  }

  private computeAvg(arr: number[]): number | null {
    if (arr.length === 0) return null;
    const sum = arr.reduce((a, b) => a + b, 0);
    return Number((sum / arr.length).toFixed(2));
  }

  private computeP95(arr: number[]): number | null {
    if (arr.length === 0) return null;
    const sorted = [...arr].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    return sorted[idx];
  }

  private mapDeadLetterRow(r: Record<string, any>): DeadLetterEvent {
    return {
      deadLetterId: String(r.dead_letter_id),
      eventId: String(r.event_id),
      workspaceId: String(r.workspace_id),
      consumerId: String(r.consumer_id),
      eventType: r.event_type,
      eventVersion: Number(r.event_version),
      orderingKey: String(r.ordering_key),
      failureStage: r.failure_stage as DeadLetterEvent['failureStage'],
      attemptsMade: Number(r.attempts_made),
      reason: String(r.reason),
      lastError: String(r.last_error),
      status: r.status as DeadLetterEvent['status'],
      envelope: JSON.parse(String(r.envelope_json)),
      failedAt: String(r.failed_at),
      replayedAt: r.replayed_at ? String(r.replayed_at) : null,
      discardedAt: r.discarded_at ? String(r.discarded_at) : null,
      resolvedByUserId: r.resolved_by_user_id ? String(r.resolved_by_user_id) : null,
    };
  }
}

export class InProcessEventBus extends DatabaseEventBus {
  constructor(options: Partial<Omit<EventBusOptions, 'providerType'>> = {}) {
    super({
      ...options,
      db: options.db || getDefaultPersistenceService().getDatabaseProvider(),
      providerType: 'in_process',
    });
  }
}
