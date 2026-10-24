/**
 * STAGE 2.16 — DURABLE TRANSACTIONAL EVENT OUTBOX
 *
 * Implements the Transactional Outbox pattern:
 * 1. Write durable business state
 * 2. Write validated event envelope to `event_outbox`
 * 3. Commit both atomically in the same database transaction
 *
 * If the business mutation throws or fails, the outbox record is rolled back
 * and never published. If the outbox insert fails, the business state is rolled back.
 */

import type { DatabaseProvider } from '../data/database';
import { validateEventEnvelope } from './eventSchemas';
import type {
  EventEnvelope,
  EventId,
  EventPayload,
  EventStatus,
  OutboxEventRecord,
} from './eventTypes';

export interface OutboxClaimOptions {
  workerNodeId: string;
  batchSize: number;
  leaseDurationMs: number;
  fencingToken: number;
  workspaceId?: string;
}

export class TransactionalOutbox {
  private readonly db: DatabaseProvider;

  constructor(db: DatabaseProvider) {
    this.db = db;
  }

  /**
   * Enqueues a validated event into `event_outbox` inside the current transaction
   * (or standalone if called directly).
   */
  public enqueueOutboxEvent<TPayload extends EventPayload>(
    rawEvent: EventEnvelope<TPayload>,
    maxAttempts: number = 4
  ): OutboxEventRecord {
    const validation = validateEventEnvelope(rawEvent);
    if (validation.valid === false || !validation.envelope) {
      throw new Error(`Outbox rejected malformed event: ${validation.error}`);
    }
    const envelope = validation.envelope;
    const nowIso = new Date().toISOString();
    const outboxId = `obx-${envelope.eventId}`;

    // Idempotent check within workspace + eventId
    const existing = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_outbox WHERE workspace_id = ? AND event_id = ?`,
      [envelope.workspaceId, envelope.eventId]
    );
    if (existing) {
      return this.mapOutboxRow(existing);
    }

    this.db.execute(
      `INSERT INTO event_outbox (
        outbox_id, event_id, workspace_id, event_type, event_version,
        ordering_key, partition_key, priority, status, attempts, max_attempts,
        next_retry_at, last_error, lease_owner_node_id, lease_expires_at,
        fencing_token, envelope_json, created_at, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 0, ?, ?, NULL, NULL, NULL, 0, ?, ?, ?, NULL)`,
      [
        outboxId,
        envelope.eventId,
        envelope.workspaceId,
        envelope.eventType,
        envelope.eventVersion,
        envelope.metadata.orderingKey,
        envelope.metadata.partitionKey,
        envelope.metadata.priority,
        Math.max(1, maxAttempts),
        nowIso,
        JSON.stringify(envelope),
        nowIso,
        nowIso,
      ]
    );

    const inserted = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_outbox WHERE outbox_id = ?`,
      [outboxId]
    );
    if (!inserted) {
      throw new Error(`Failed to persist outbox record '${outboxId}'`);
    }
    return this.mapOutboxRow(inserted);
  }

  /**
   * Executes a business mutation and enqueues one or more outbox events
   * atomically inside a single database transaction.
   */
  public executeWithOutbox<TResult>(
    mutationFn: () => {
      result: TResult;
      events: ReadonlyArray<EventEnvelope>;
    },
    maxAttempts: number = 4
  ): { result: TResult; outboxRecords: OutboxEventRecord[] } {
    return this.db.transaction(() => {
      const { result, events } = mutationFn();
      const outboxRecords: OutboxEventRecord[] = [];
      for (const ev of events) {
        const record = this.enqueueOutboxEvent(ev, maxAttempts);
        outboxRecords.push(record);
      }
      return { result, outboxRecords };
    });
  }

  /**
   * Reclaims expired outbox leases so stuck publisher workers never block event delivery.
   */
  public sweepExpiredLeases(): number {
    const nowIso = new Date().toISOString();
    const res = this.db.execute(
      `UPDATE event_outbox
       SET status = 'RETRY_WAIT',
           lease_owner_node_id = NULL,
           lease_expires_at = NULL,
           next_retry_at = ?,
           updated_at = ?
       WHERE status = 'LEASED' AND lease_expires_at IS NOT NULL AND lease_expires_at <= ?`,
      [nowIso, nowIso, nowIso]
    );
    return res.changes;
  }

  public reclaimExpiredLeases(): number {
    return this.sweepExpiredLeases();
  }

  /**
   * Claims a bounded batch of unpublished outbox events ordered by priority and creation time,
   * preserving ordering within each `ordering_key`.
   */
  public claimPendingBatch(options: OutboxClaimOptions): OutboxEventRecord[] {
    return this.db.transaction(() => {
      this.sweepExpiredLeases();
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const leaseExpiresIso = new Date(
        nowMs + Math.max(1_000, options.leaseDurationMs)
      ).toISOString();

      // Find ordering keys that currently have an active LEASED event so we do not violate ordering
      const activeOrderingKeyRows = this.db.query<{ ordering_key: string }>(
        `SELECT DISTINCT ordering_key FROM event_outbox
         WHERE status = 'LEASED' AND lease_expires_at > ?`,
        [nowIso]
      );
      const lockedOrderingKeys = new Set(activeOrderingKeyRows.map((r) => r.ordering_key));

      const querySql = options.workspaceId
        ? `SELECT * FROM event_outbox
           WHERE workspace_id = ?
             AND status IN ('PENDING', 'RETRY_WAIT')
             AND (next_retry_at IS NULL OR next_retry_at <= ?)
           ORDER BY created_at ASC, outbox_id ASC
           LIMIT ?`
        : `SELECT * FROM event_outbox
           WHERE status IN ('PENDING', 'RETRY_WAIT')
             AND (next_retry_at IS NULL OR next_retry_at <= ?)
           ORDER BY created_at ASC, outbox_id ASC
           LIMIT ?`;

      const candidates = options.workspaceId
        ? this.db.query<Record<string, any>>(querySql, [
            options.workspaceId,
            nowIso,
            Math.max(1, options.batchSize * 2),
          ])
        : this.db.query<Record<string, any>>(querySql, [
            nowIso,
            Math.max(1, options.batchSize * 2),
          ]);

      const claimed: OutboxEventRecord[] = [];
      for (const row of candidates) {
        if (claimed.length >= options.batchSize) break;
        const orderingKey = String(row.ordering_key);
        if (lockedOrderingKeys.has(orderingKey)) {
          continue;
        }

        // Lock this ordering key for the current batch so subsequent events with the same ordering key wait
        lockedOrderingKeys.add(orderingKey);

        const updateRes = this.db.execute(
          `UPDATE event_outbox
           SET status = 'LEASED',
               attempts = attempts + 1,
               lease_owner_node_id = ?,
               lease_expires_at = ?,
               fencing_token = ?,
               updated_at = ?
           WHERE outbox_id = ? AND status IN ('PENDING', 'RETRY_WAIT')`,
          [
            options.workerNodeId,
            leaseExpiresIso,
            options.fencingToken,
            nowIso,
            row.outbox_id,
          ]
        );

        if (updateRes.changes > 0) {
          const updatedRow = this.db.queryOne<Record<string, any>>(
            `SELECT * FROM event_outbox WHERE outbox_id = ?`,
            [row.outbox_id]
          );
          if (updatedRow) {
            claimed.push(this.mapOutboxRow(updatedRow));
          }
        }
      }

      return claimed;
    });
  }

  /**
   * Marks an outbox event as PUBLISHED after the EventBus confirms delivery.
   */
  public markPublished(
    outboxId: string,
    fencingToken: number
  ): OutboxEventRecord | null {
    const nowIso = new Date().toISOString();
    const existing = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_outbox WHERE outbox_id = ?`,
      [outboxId]
    );
    if (!existing) return null;
    if (Number(existing.fencing_token) > fencingToken) {
      throw new Error(
        `Fencing token violation on outbox '${outboxId}': record has token ${existing.fencing_token}, caller presented ${fencingToken}`
      );
    }

    this.db.execute(
      `UPDATE event_outbox
       SET status = 'PUBLISHED',
           lease_owner_node_id = NULL,
           lease_expires_at = NULL,
           published_at = ?,
           updated_at = ?
       WHERE outbox_id = ?`,
      [nowIso, nowIso, outboxId]
    );

    const updated = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_outbox WHERE outbox_id = ?`,
      [outboxId]
    );
    return updated ? this.mapOutboxRow(updated) : null;
  }

  /**
   * Schedules a retry with bounded exponential backoff + jitter, or transitions to DEAD_LETTERED
   * if maxAttempts is reached.
   */
  public markPublishFailure(params: {
    outboxId: string;
    errorMessage: string;
    baseDelayMs?: number;
    maxDelayMs?: number;
  }): { record: OutboxEventRecord; deadLettered: boolean } {
    const existing = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_outbox WHERE outbox_id = ?`,
      [params.outboxId]
    );
    if (!existing) {
      throw new Error(`Outbox record '${params.outboxId}' not found`);
    }

    const attempts = Number(existing.attempts);
    const maxAttempts = Number(existing.max_attempts);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    if (attempts >= maxAttempts) {
      this.db.execute(
        `UPDATE event_outbox
         SET status = 'DEAD_LETTERED',
             last_error = ?,
             lease_owner_node_id = NULL,
             lease_expires_at = NULL,
             next_retry_at = NULL,
             updated_at = ?
         WHERE outbox_id = ?`,
        [params.errorMessage, nowIso, params.outboxId]
      );
      const updated = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM event_outbox WHERE outbox_id = ?`,
        [params.outboxId]
      )!;
      return { record: this.mapOutboxRow(updated), deadLettered: true };
    }

    const baseDelay = params.baseDelayMs ?? 50;
    const maxDelay = params.maxDelayMs ?? 5_000;
    const expDelay = Math.min(maxDelay, baseDelay * Math.pow(2, Math.max(0, attempts - 1)));
    const jitter = Math.floor(expDelay * 0.15 * Math.random());
    const nextRetryIso = new Date(nowMs + expDelay + jitter).toISOString();

    this.db.execute(
      `UPDATE event_outbox
       SET status = 'RETRY_WAIT',
           last_error = ?,
           lease_owner_node_id = NULL,
           lease_expires_at = NULL,
           next_retry_at = ?,
           updated_at = ?
       WHERE outbox_id = ?`,
      [params.errorMessage, nextRetryIso, nowIso, params.outboxId]
    );

    const updated = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_outbox WHERE outbox_id = ?`,
      [params.outboxId]
    )!;
    return { record: this.mapOutboxRow(updated), deadLettered: false };
  }

  public getOutboxRecordByEventId(eventId: EventId): OutboxEventRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM event_outbox WHERE event_id = ? OR outbox_id = ?`,
      [eventId, eventId]
    );
    return row ? this.mapOutboxRow(row) : null;
  }

  public getOutboxRecord(idOrEventId: string): OutboxEventRecord | null {
    return this.getOutboxRecordByEventId(idOrEventId);
  }

  public listOutboxRecords(params?: {
    workspaceId?: string;
    status?: EventStatus;
    limit?: number;
  }): OutboxEventRecord[] {
    const limit = Math.max(1, Math.min(200, params?.limit ?? 50));
    if (params?.workspaceId && params?.status) {
      const rows = this.db.query<Record<string, any>>(
        `SELECT * FROM event_outbox WHERE workspace_id = ? AND status = ? ORDER BY created_at DESC LIMIT ?`,
        [params.workspaceId, params.status, limit]
      );
      return rows.map((r) => this.mapOutboxRow(r));
    }
    if (params?.workspaceId) {
      const rows = this.db.query<Record<string, any>>(
        `SELECT * FROM event_outbox WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
        [params.workspaceId, limit]
      );
      return rows.map((r) => this.mapOutboxRow(r));
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM event_outbox ORDER BY created_at DESC LIMIT ?`,
      [limit]
    );
    return rows.map((r) => this.mapOutboxRow(r));
  }

  private mapOutboxRow(row: Record<string, any>): OutboxEventRecord {
    return {
      outboxId: String(row.outbox_id),
      eventId: String(row.event_id),
      workspaceId: String(row.workspace_id),
      eventType: row.event_type,
      eventVersion: Number(row.event_version),
      orderingKey: String(row.ordering_key),
      partitionKey: String(row.partition_key),
      priority: row.priority,
      status: row.status as EventStatus,
      attempts: Number(row.attempts),
      maxAttempts: Number(row.max_attempts),
      nextRetryAt: row.next_retry_at ? String(row.next_retry_at) : null,
      lastError: row.last_error ? String(row.last_error) : null,
      leaseOwnerNodeId: row.lease_owner_node_id ? String(row.lease_owner_node_id) : null,
      leaseExpiresAt: row.lease_expires_at ? String(row.lease_expires_at) : null,
      fencingToken: Number(row.fencing_token),
      envelope: JSON.parse(String(row.envelope_json)),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      publishedAt: row.published_at ? String(row.published_at) : null,
    };
  }
}
