/**
 * STAGE 2.16 — EVENT CONSUMER SYSTEM & DURABLE IDEMPOTENCY LEDGER
 *
 * Implements:
 * - Consumer lifecycle states: ACTIVE, PAUSED, DRAINING, FAILED
 * - Workspace isolation & concurrency limits
 * - Ordered processing within configured `orderingKey`
 * - Durable idempotency ledger (`event_processing` table) keyed by `eventId + consumerId + eventVersion`
 * - Bounded retry with exponential backoff + timeout + dead-letter quarantine
 */

import type { DatabaseProvider } from '../data/database';
import { DEFAULT_EVENT_RETRY_POLICY } from './eventSchemas';
import type {
  ConsumerState,
  EventConsumer,
  EventEnvelope,
  EventHandler,
  EventHandlerResult,
  EventId,
  EventOffset,
  EventProcessingAttempt,
  EventRetryPolicy,
  EventSubscription,
  EventType,
} from './eventTypes';

export function buildDeterministicProcessingKey(
  eventId: EventId,
  consumerId: string,
  eventVersion?: number
): string {
  return eventVersion !== undefined
    ? `${eventId}::${consumerId}::v${eventVersion}`
    : `${eventId}::${consumerId}`;
}

export interface RegisterConsumerOptions {
  consumerId: string;
  name: string;
  description?: string;
  eventTypes: ReadonlyArray<EventType | '*'>;
  workspaceId?: string;
  orderingScoped?: boolean;
  concurrencyLimit?: number;
  retryPolicy?: Partial<EventRetryPolicy>;
  handler: EventHandler;
}

export class DurableEventConsumerManager {
  private readonly db: DatabaseProvider;
  private readonly consumers = new Map<string, EventConsumer>();
  private readonly orderingChains = new Map<string, Promise<void>>();
  private readonly onDeadLetter?: (params: {
    envelope: EventEnvelope;
    consumerId: string;
    attemptsMade: number;
    reason: string;
    lastError: string;
  }) => void;

  constructor(
    db: DatabaseProvider,
    options?: {
      onDeadLetter?: (params: {
        envelope: EventEnvelope;
        consumerId: string;
        attemptsMade: number;
        reason: string;
        lastError: string;
      }) => void;
    }
  ) {
    this.db = db;
    this.onDeadLetter = options?.onDeadLetter;
  }

  public registerConsumer(options: RegisterConsumerOptions): EventConsumer {
    const nowIso = new Date().toISOString();
    const retryPolicy: EventRetryPolicy = Object.freeze({
      ...DEFAULT_EVENT_RETRY_POLICY,
      ...(options.retryPolicy || {}),
    });

    const subscriptionId = `sub-${options.consumerId}`;
    const subscription: EventSubscription = Object.freeze({
      subscriptionId,
      consumerId: options.consumerId,
      eventTypes: Object.freeze([...options.eventTypes]),
      workspaceId: options.workspaceId,
      orderingScoped: options.orderingScoped ?? true,
      concurrencyLimit: Math.max(1, options.concurrencyLimit ?? 4),
      retryPolicy,
      state: 'ACTIVE',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    // Persist subscription metadata durably
    this.db.execute(
      `INSERT INTO event_subscriptions (
        subscription_id, consumer_id, name, description, event_types_json,
        workspace_id, ordering_scoped, concurrency_limit, retry_policy_json,
        state, processed_count, failed_count, dead_lettered_count,
        last_processed_at, last_error, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 0, 0, 0, NULL, NULL, ?, ?)
      ON CONFLICT(subscription_id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        event_types_json = excluded.event_types_json,
        workspace_id = excluded.workspace_id,
        concurrency_limit = excluded.concurrency_limit,
        retry_policy_json = excluded.retry_policy_json,
        updated_at = excluded.updated_at`,
      [
        subscriptionId,
        options.consumerId,
        options.name,
        options.description || options.name,
        JSON.stringify(options.eventTypes),
        options.workspaceId || null,
        subscription.orderingScoped ? 1 : 0,
        subscription.concurrencyLimit,
        JSON.stringify(retryPolicy),
        nowIso,
        nowIso,
      ]
    );

    const existingRow = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_subscriptions WHERE subscription_id = ?`,
      [subscriptionId]
    );

    const consumer: EventConsumer = {
      consumerId: options.consumerId,
      name: options.name,
      description: options.description || options.name,
      subscription,
      handler: options.handler,
      state: existingRow ? (existingRow.state as ConsumerState) : 'ACTIVE',
      activeInFlightCount: 0,
      processedCount: existingRow ? Number(existingRow.processed_count) : 0,
      failedCount: existingRow ? Number(existingRow.failed_count) : 0,
      deadLetteredCount: existingRow ? Number(existingRow.dead_lettered_count) : 0,
      lastProcessedAt: existingRow?.last_processed_at
        ? String(existingRow.last_processed_at)
        : null,
      lastError: existingRow?.last_error ? String(existingRow.last_error) : null,
    };

    this.consumers.set(options.consumerId, consumer);
    return consumer;
  }

  public unsubscribe(subscriptionIdOrConsumerId: string): boolean {
    for (const [cid, consumer] of this.consumers.entries()) {
      if (
        cid === subscriptionIdOrConsumerId ||
        consumer.subscription.subscriptionId === subscriptionIdOrConsumerId
      ) {
        this.consumers.delete(cid);
        this.db.execute(
          `UPDATE event_subscriptions SET state = 'PAUSED', updated_at = ? WHERE consumer_id = ?`,
          [new Date().toISOString(), cid]
        );
        return true;
      }
    }
    return false;
  }

  public setConsumerState(
    consumerId: string,
    state: ConsumerState,
    reason?: string
  ): EventConsumer | null {
    const consumer = this.consumers.get(consumerId);
    if (!consumer) {
      throw new Error(`Consumer '${consumerId}' not found`);
    }
    consumer.state = state;
    if (reason) {
      consumer.lastError = reason;
    }
    this.db.execute(
      `UPDATE event_subscriptions SET state = ?, last_error = COALESCE(?, last_error), updated_at = ? WHERE consumer_id = ?`,
      [state, reason || null, new Date().toISOString(), consumerId]
    );
    return consumer;
  }

  public getConsumer(consumerId: string): EventConsumer | null {
    return this.consumers.get(consumerId) || null;
  }

  public listConsumers(): EventConsumer[] {
    return Array.from(this.consumers.values());
  }

  /**
   * Reclaims expired consumer processing leases so crashed consumer workers never permanently lock an event.
   */
  public sweepExpiredProcessingLeases(): number {
    const nowIso = new Date().toISOString();
    const res = this.db.execute(
      `UPDATE event_processing
       SET status = 'RETRY_WAIT',
           lease_expires_at = NULL,
           updated_at = ?
       WHERE status = 'LEASED' AND lease_expires_at IS NOT NULL AND lease_expires_at <= ?`,
      [nowIso, nowIso]
    );
    return res.changes;
  }

  /**
   * Returns all registered consumers matching the event's type and workspace scope.
   */
  public matchingConsumersForEvent(envelope: EventEnvelope): EventConsumer[] {
    const matches: EventConsumer[] = [];
    for (const consumer of this.consumers.values()) {
      if (
        consumer.subscription.workspaceId &&
        consumer.subscription.workspaceId !== envelope.workspaceId
      ) {
        continue;
      }
      const subscribesToType =
        consumer.subscription.eventTypes.includes('*') ||
        consumer.subscription.eventTypes.includes(envelope.eventType);
      if (subscribesToType) {
        matches.push(consumer);
      }
    }
    return matches;
  }

  public async processEventForConsumer(
    consumerId: string,
    envelope: EventEnvelope,
    options?: {
      workerNodeId?: string;
      fencingToken?: number;
      partitionOffset?: EventOffset;
    }
  ): Promise<{
    processingKey: string;
    status: 'COMPLETED' | 'DUPLICATE_SKIPPED' | 'LEASED_SKIPPED' | 'PAUSED_SKIPPED' | 'DEAD_LETTERED';
    attemptCount: number;
    output?: Record<string, unknown>;
    errorMessage?: string;
    durationMs: number;
  }> {
    const consumer = this.consumers.get(consumerId);
    if (!consumer) {
      throw new Error(`Consumer '${consumerId}' is not registered`);
    }
    return this.dispatchToConsumer(consumer, envelope, {
      workerNodeId: options?.workerNodeId || 'node-local',
      fencingToken: options?.fencingToken ?? 101,
      partitionOffset: options?.partitionOffset ?? 1,
    });
  }

  /**
   * Dispatches an event to a specific consumer with:
   * - Ordering guarantee per `(consumerId, orderingKey)`
   * - Durable idempotency check in `event_processing`
   * - Concurrency limit enforcement
   * - Bounded retries with timeout + dead-lettering
   */
  public async dispatchToConsumer(
    consumer: EventConsumer,
    envelope: EventEnvelope,
    options: {
      workerNodeId: string;
      fencingToken: number;
      partitionOffset: EventOffset;
    }
  ): Promise<{
    processingKey: string;
    status: 'COMPLETED' | 'DUPLICATE_SKIPPED' | 'LEASED_SKIPPED' | 'PAUSED_SKIPPED' | 'DEAD_LETTERED';
    attemptCount: number;
    output?: Record<string, unknown>;
    errorMessage?: string;
    durationMs: number;
  }> {
    const chainKey = consumer.subscription.orderingScoped
      ? `${consumer.consumerId}::${envelope.metadata.orderingKey}`
      : `${consumer.consumerId}::${envelope.eventId}`;

    const previous = this.orderingChains.get(chainKey) || Promise.resolve();
    let releaseChain!: () => void;
    const currentChain = new Promise<void>((resolve) => {
      releaseChain = resolve;
    });
    this.orderingChains.set(
      chainKey,
      previous.then(() => currentChain)
    );

    await previous;
    try {
      return await this.executeConsumerWithIdempotency(consumer, envelope, options);
    } finally {
      releaseChain();
      if (this.orderingChains.get(chainKey) === currentChain) {
        this.orderingChains.delete(chainKey);
      }
    }
  }

  private async executeConsumerWithIdempotency(
    consumer: EventConsumer,
    envelope: EventEnvelope,
    options: {
      workerNodeId: string;
      fencingToken: number;
      partitionOffset: EventOffset;
    }
  ): Promise<{
    processingKey: string;
    status: 'COMPLETED' | 'DUPLICATE_SKIPPED' | 'LEASED_SKIPPED' | 'PAUSED_SKIPPED' | 'DEAD_LETTERED';
    attemptCount: number;
    output?: Record<string, unknown>;
    errorMessage?: string;
    durationMs: number;
  }> {
    const startMs = Date.now();
    const processingKey = buildDeterministicProcessingKey(
      envelope.eventId,
      consumer.consumerId,
      envelope.eventVersion
    );

    if (consumer.state !== 'ACTIVE') {
      return {
        processingKey,
        status: 'PAUSED_SKIPPED',
        attemptCount: 0,
        errorMessage: `Consumer '${consumer.consumerId}' is in state '${consumer.state}'`,
        durationMs: 0,
      };
    }

    // Wait briefly if consumer is at concurrency limit
    while (consumer.activeInFlightCount >= consumer.subscription.concurrencyLimit) {
      await new Promise((r) => setTimeout(r, 5));
    }

    this.sweepExpiredProcessingLeases();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // Check durable idempotency ledger
    const existingRow = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_processing WHERE processing_key = ?`,
      [processingKey]
    );

    if (existingRow) {
      const existingStatus = String(existingRow.status);
      if (existingStatus === 'COMPLETED') {
        const cachedOutput = existingRow.result_json
          ? JSON.parse(String(existingRow.result_json))
          : undefined;
        return {
          processingKey,
          status: 'DUPLICATE_SKIPPED',
          attemptCount: Number(existingRow.attempt_count),
          output: cachedOutput,
          durationMs: Math.max(1, Date.now() - startMs),
        };
      }

      if (
        existingStatus === 'LEASED' &&
        existingRow.lease_expires_at &&
        String(existingRow.lease_expires_at) > nowIso
      ) {
        return {
          processingKey,
          status: 'LEASED_SKIPPED',
          attemptCount: Number(existingRow.attempt_count),
          durationMs: Math.max(1, Date.now() - startMs),
        };
      }

      if (existingStatus === 'DEAD_LETTERED') {
        return {
          processingKey,
          status: 'DEAD_LETTERED',
          attemptCount: Number(existingRow.attempt_count),
          errorMessage: existingRow.last_error ? String(existingRow.last_error) : 'Previously dead-lettered',
          durationMs: Math.max(1, Date.now() - startMs),
        };
      }
    }

    const maxAttempts = consumer.subscription.retryPolicy.maxAttempts;
    let attemptNumber = existingRow ? Number(existingRow.attempt_count) : 0;
    let lastError = '';

    consumer.activeInFlightCount += 1;
    try {
      while (attemptNumber < maxAttempts) {
        attemptNumber += 1;
        const attemptStartMs = Date.now();
        const leaseExpiresIso = new Date(
          attemptStartMs + consumer.subscription.retryPolicy.timeoutMs
        ).toISOString();

        // Write or update LEASED state in durable ledger before invoking handler
        this.db.execute(
          `INSERT INTO event_processing (
            processing_key, event_id, consumer_id, workspace_id, event_type,
            event_version, ordering_key, status, attempt_count, max_attempts,
            worker_node_id, fencing_token, lease_expires_at, processing_latency_ms,
            result_json, last_error, started_at, updated_at, completed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'LEASED', ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, NULL)
          ON CONFLICT(processing_key) DO UPDATE SET
            status = 'LEASED',
            attempt_count = excluded.attempt_count,
            worker_node_id = excluded.worker_node_id,
            fencing_token = excluded.fencing_token,
            lease_expires_at = excluded.lease_expires_at,
            updated_at = excluded.updated_at`,
          [
            processingKey,
            envelope.eventId,
            consumer.consumerId,
            envelope.workspaceId,
            envelope.eventType,
            envelope.eventVersion,
            envelope.metadata.orderingKey,
            attemptNumber,
            maxAttempts,
            options.workerNodeId,
            options.fencingToken,
            leaseExpiresIso,
            nowIso,
            new Date().toISOString(),
          ]
        );

        try {
          const handlerResult = await this.invokeWithTimeout(
            consumer,
            envelope,
            {
              consumerId: consumer.consumerId,
              subscriptionId: consumer.subscription.subscriptionId,
              attemptNumber,
              maxAttempts,
              processingKey,
              workerNodeId: options.workerNodeId,
              fencingToken: options.fencingToken,
              partitionOffset: options.partitionOffset,
            },
            consumer.subscription.retryPolicy.timeoutMs
          );

          if (handlerResult.status === 'ACK') {
            const completedIso = new Date().toISOString();
            const durationMs = Math.max(1, Date.now() - startMs);
            this.db.execute(
              `UPDATE event_processing
               SET status = 'COMPLETED',
                   lease_expires_at = NULL,
                   processing_latency_ms = ?,
                   result_json = ?,
                   last_error = NULL,
                   updated_at = ?,
                   completed_at = ?
               WHERE processing_key = ?`,
              [
                durationMs,
                JSON.stringify(handlerResult.output || {}),
                completedIso,
                completedIso,
                processingKey,
              ]
            );

            // Advance consumer offset
            this.advanceConsumerOffset({
              consumerId: consumer.consumerId,
              workspaceId: envelope.workspaceId,
              partitionKey: envelope.metadata.partitionKey,
              offset: options.partitionOffset,
              eventId: envelope.eventId,
            });

            consumer.processedCount += 1;
            consumer.lastProcessedAt = completedIso;
            this.db.execute(
              `UPDATE event_subscriptions
               SET processed_count = processed_count + 1,
                   last_processed_at = ?,
                   updated_at = ?
               WHERE consumer_id = ?`,
              [completedIso, completedIso, consumer.consumerId]
            );

            return {
              processingKey,
              status: 'COMPLETED',
              attemptCount: attemptNumber,
              output: handlerResult.output,
              durationMs,
            };
          }

          lastError = handlerResult.errorMessage || `Handler returned ${handlerResult.status}`;
          if (handlerResult.status === 'DEAD_LETTER' || handlerResult.retryable === false) {
            break;
          }
        } catch (err: any) {
          lastError = err instanceof Error ? err.message : String(err);
        }

        // If more attempts remain, record RETRY_WAIT and sleep with bounded backoff
        if (attemptNumber < maxAttempts) {
          this.db.execute(
            `UPDATE event_processing
             SET status = 'RETRY_WAIT',
                 lease_expires_at = NULL,
                 last_error = ?,
                 updated_at = ?
             WHERE processing_key = ?`,
            [lastError, new Date().toISOString(), processingKey]
          );

          const delay = Math.min(
            consumer.subscription.retryPolicy.maxDelayMs,
            consumer.subscription.retryPolicy.baseDelayMs *
              Math.pow(consumer.subscription.retryPolicy.backoffMultiplier, attemptNumber - 1)
          );
          await new Promise((r) => setTimeout(r, Math.min(100, delay)));
        }
      }

      // Permanently failed -> mark DEAD_LETTERED
      const failedIso = new Date().toISOString();
      const durationMs = Math.max(1, Date.now() - startMs);
      this.db.execute(
        `UPDATE event_processing
         SET status = 'DEAD_LETTERED',
             lease_expires_at = NULL,
             processing_latency_ms = ?,
             last_error = ?,
             updated_at = ?
         WHERE processing_key = ?`,
        [durationMs, lastError, failedIso, processingKey]
      );

      consumer.failedCount += 1;
      consumer.deadLetteredCount += 1;
      consumer.lastError = lastError;
      this.db.execute(
        `UPDATE event_subscriptions
         SET failed_count = failed_count + 1,
             dead_lettered_count = dead_lettered_count + 1,
             last_error = ?,
             updated_at = ?
         WHERE consumer_id = ?`,
        [lastError, failedIso, consumer.consumerId]
      );

      if (this.onDeadLetter) {
        this.onDeadLetter({
          envelope,
          consumerId: consumer.consumerId,
          attemptsMade: attemptNumber,
          reason: `Consumer '${consumer.consumerId}' exhausted ${attemptNumber} attempt(s)`,
          lastError,
        });
      }

      return {
        processingKey,
        status: 'DEAD_LETTERED',
        attemptCount: attemptNumber,
        errorMessage: lastError,
        durationMs,
      };
    } finally {
      consumer.activeInFlightCount = Math.max(0, consumer.activeInFlightCount - 1);
    }
  }

  private async invokeWithTimeout(
    consumer: EventConsumer,
    envelope: EventEnvelope,
    context: Parameters<EventHandler>[1],
    timeoutMs: number
  ): Promise<EventHandlerResult> {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeoutPromise = new Promise<EventHandlerResult>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `Consumer '${consumer.consumerId}' timed out after ${timeoutMs}ms on event '${envelope.eventId}'`
            )
          );
        }, timeoutMs);
      });
      return await Promise.race([Promise.resolve(consumer.handler(envelope, context)), timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private advanceConsumerOffset(params: {
    consumerId: string;
    workspaceId: string;
    partitionKey: string;
    offset: EventOffset;
    eventId: EventId;
  }): void {
    const nowIso = new Date().toISOString();
    this.db.execute(
      `INSERT INTO event_offsets (
        consumer_id, workspace_id, partition_key, last_offset, last_event_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(consumer_id, workspace_id, partition_key) DO UPDATE SET
        last_offset = CASE WHEN excluded.last_offset > event_offsets.last_offset THEN excluded.last_offset ELSE event_offsets.last_offset END,
        last_event_id = excluded.last_event_id,
        updated_at = excluded.updated_at`,
      [
        params.consumerId,
        params.workspaceId,
        params.partitionKey,
        params.offset,
        params.eventId,
        nowIso,
      ]
    );
  }

  public getProcessingRecord(
    eventId: EventId,
    consumerId: string,
    eventVersion?: number
  ): EventProcessingAttempt | null {
    const key = buildDeterministicProcessingKey(eventId, consumerId, eventVersion);
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_processing WHERE processing_key = ?`,
      [key]
    );
    if (!row) {
      const fallback = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM event_processing WHERE event_id = ? AND consumer_id = ? ORDER BY updated_at DESC LIMIT 1`,
        [eventId, consumerId]
      );
      return fallback ? this.mapProcessingRow(fallback) : null;
    }
    return this.mapProcessingRow(row);
  }

  public listProcessingRecords(workspaceId?: string, limit = 50): EventProcessingAttempt[] {
    const safeLimit = Math.max(1, Math.min(200, limit));
    const rows = workspaceId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM event_processing WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT ?`,
          [workspaceId, safeLimit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM event_processing ORDER BY updated_at DESC LIMIT ?`,
          [safeLimit]
        );
    return rows.map((r) => this.mapProcessingRow(r));
  }

  private mapProcessingRow(row: Record<string, any>): EventProcessingAttempt {
    return {
      processingKey: String(row.processing_key),
      eventId: String(row.event_id),
      consumerId: String(row.consumer_id),
      workspaceId: String(row.workspace_id),
      eventType: row.event_type,
      eventVersion: Number(row.event_version),
      orderingKey: String(row.ordering_key),
      status: row.status,
      attemptCount: Number(row.attempt_count),
      maxAttempts: Number(row.max_attempts),
      workerNodeId: String(row.worker_node_id),
      fencingToken: Number(row.fencing_token),
      leaseExpiresAt: row.lease_expires_at ? String(row.lease_expires_at) : null,
      processingLatencyMs:
        row.processing_latency_ms !== null && row.processing_latency_ms !== undefined
          ? Number(row.processing_latency_ms)
          : null,
      result: row.result_json ? JSON.parse(String(row.result_json)) : null,
      lastError: row.last_error ? String(row.last_error) : null,
      startedAt: String(row.started_at),
      updatedAt: String(row.updated_at),
      completedAt: row.completed_at ? String(row.completed_at) : null,
    };
  }
}
