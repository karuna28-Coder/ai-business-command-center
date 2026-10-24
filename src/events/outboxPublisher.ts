/**
 * STAGE 2.16 — BOUNDED OUTBOX PUBLISHER
 *
 * Claims unpublished events from `TransactionalOutbox`, publishes them to `EventBus`,
 * marks them published with fencing token validation, retries transient failures with
 * bounded exponential backoff + jitter, and dead-letters permanently failing events.
 */

import type { DistributedClusterCoordinator } from '../distributed/clusterCoordinator';
import type { DatabaseEventBus } from './eventBus';
import type { EventId } from './eventTypes';
import type { TransactionalOutbox } from './outbox';

export interface OutboxPublisherOptions {
  outbox: TransactionalOutbox;
  eventBus: DatabaseEventBus;
  coordinator?: DistributedClusterCoordinator;
  workerNodeId?: string;
  batchSize?: number;
  leaseDurationMs?: number;
  baseRetryDelayMs?: number;
  maxRetryDelayMs?: number;
}

export interface OutboxFlushReport {
  readonly claimedCount: number;
  readonly publishedCount: number;
  readonly retriedCount: number;
  readonly deadLetteredCount: number;
  readonly publishedEventIds: EventId[];
  readonly deadLetterIds: string[];
  readonly fencingToken: number;
  readonly durationMs: number;
}

export class OutboxPublisher {
  private readonly outbox: TransactionalOutbox;
  private readonly eventBus: DatabaseEventBus;
  private readonly coordinator?: DistributedClusterCoordinator;
  private readonly workerNodeId: string;
  private readonly batchSize: number;
  private readonly leaseDurationMs: number;
  private readonly baseRetryDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private localFencingCounter = 500;
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options: OutboxPublisherOptions) {
    this.outbox = options.outbox;
    this.eventBus = options.eventBus;
    this.coordinator = options.coordinator;
    this.workerNodeId = options.workerNodeId || 'node-primary-1';
    this.batchSize = Math.max(1, options.batchSize ?? 25);
    this.leaseDurationMs = Math.max(1_000, options.leaseDurationMs ?? 30_000);
    this.baseRetryDelayMs = Math.max(10, options.baseRetryDelayMs ?? 25);
    this.maxRetryDelayMs = Math.max(50, options.maxRetryDelayMs ?? 2_000);
  }

  /**
   * Flushes a single bounded batch of pending/retryable outbox events.
   */
  public async flushBatch(workspaceId?: string): Promise<OutboxFlushReport> {
    const startMs = Date.now();
    this.localFencingCounter += 1;
    let fencingToken = this.localFencingCounter;

    // Acquire a distributed lock for outbox publishing if coordinator is present
    const lockResourceKey = `outbox_publisher:${workspaceId || 'global'}`;
    let lockAcquired = true;
    if (this.coordinator) {
      const lockRes = this.coordinator.acquireLock({
        resourceType: 'MAINTENANCE_OPERATION',
        resourceKey: lockResourceKey,
        workspaceId: workspaceId || 'real',
        ownerNodeId: this.workerNodeId,
        ownerId: `outbox-pub-${this.workerNodeId}`,
        leaseDurationMs: this.leaseDurationMs,
        metadata: { component: 'OutboxPublisher' },
      });
      if (lockRes.acquired && lockRes.lock) {
        fencingToken = lockRes.lock.fencingToken;
      } else {
        lockAcquired = false;
      }
    }

    if (!lockAcquired) {
      return {
        claimedCount: 0,
        publishedCount: 0,
        retriedCount: 0,
        deadLetteredCount: 0,
        publishedEventIds: [],
        deadLetterIds: [],
        fencingToken,
        durationMs: Math.max(1, Date.now() - startMs),
      };
    }

    try {
      const claimed = this.outbox.claimPendingBatch({
        workerNodeId: this.workerNodeId,
        batchSize: this.batchSize,
        leaseDurationMs: this.leaseDurationMs,
        fencingToken,
        workspaceId,
      });

      let publishedCount = 0;
      let retriedCount = 0;
      let deadLetteredCount = 0;
      const publishedEventIds: EventId[] = [];
      const deadLetterIds: string[] = [];

      for (const record of claimed) {
        try {
          if (record.attempts > 1) {
            this.eventBus.recordPublishRetry();
          }
          await this.eventBus.publish(record.envelope);
          this.outbox.markPublished(record.outboxId, record.fencingToken);
          publishedCount += 1;
          publishedEventIds.push(record.eventId);
        } catch (err: any) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          const failureOutcome = this.outbox.markPublishFailure({
            outboxId: record.outboxId,
            errorMessage,
            baseDelayMs: this.baseRetryDelayMs,
            maxDelayMs: this.maxRetryDelayMs,
          });

          if (failureOutcome.deadLettered) {
            deadLetteredCount += 1;
            const dlq = this.eventBus.deadLetter({
              envelope: record.envelope,
              consumerId: 'outbox_publisher',
              failureStage: 'OUTBOX_PUBLISH',
              attemptsMade: failureOutcome.record.attempts,
              reason: `Outbox publish exhausted maxAttempts (${failureOutcome.record.maxAttempts})`,
              lastError: errorMessage,
            });
            deadLetterIds.push(dlq.deadLetterId);
          } else {
            retriedCount += 1;
          }
        }
      }

      return {
        claimedCount: claimed.length,
        publishedCount,
        retriedCount,
        deadLetteredCount,
        publishedEventIds,
        deadLetterIds,
        fencingToken,
        durationMs: Math.max(1, Date.now() - startMs),
      };
    } finally {
      if (this.coordinator) {
        try {
          this.coordinator.releaseLock({
            resourceType: 'MAINTENANCE_OPERATION',
            resourceKey: lockResourceKey,
            ownerNodeId: this.workerNodeId,
            ownerId: `outbox-pub-${this.workerNodeId}`,
            fencingToken,
          });
        } catch {
          // Best-effort lock release
        }
      }
    }
  }

  /**
   * Drains all immediately ready outbox events up to a bounded number of passes.
   */
  public async flushUntilEmpty(
    workspaceId?: string,
    maxPasses: number = 6
  ): Promise<OutboxFlushReport> {
    const startMs = Date.now();
    let totalClaimed = 0;
    let totalPublished = 0;
    let totalRetried = 0;
    let totalDeadLettered = 0;
    const publishedEventIds: EventId[] = [];
    const deadLetterIds: string[] = [];
    let lastFencingToken = this.localFencingCounter;

    for (let pass = 0; pass < maxPasses; pass++) {
      const report = await this.flushBatch(workspaceId);
      lastFencingToken = report.fencingToken;
      totalClaimed += report.claimedCount;
      totalPublished += report.publishedCount;
      totalRetried += report.retriedCount;
      totalDeadLettered += report.deadLetteredCount;
      publishedEventIds.push(...report.publishedEventIds);
      deadLetterIds.push(...report.deadLetterIds);

      if (report.claimedCount === 0) {
        break;
      }
    }

    return {
      claimedCount: totalClaimed,
      publishedCount: totalPublished,
      retriedCount: totalRetried,
      deadLetteredCount: totalDeadLettered,
      publishedEventIds,
      deadLetterIds,
      fencingToken: lastFencingToken,
      durationMs: Math.max(1, Date.now() - startMs),
    };
  }

  public startBackgroundLoop(intervalMs: number = 5_000): void {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => {
      void this.flushBatch().catch(() => {});
    }, Math.max(500, intervalMs));
  }

  public stopBackgroundLoop(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
}
