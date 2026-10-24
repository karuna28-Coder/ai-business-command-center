/**
 * STAGE 2.12 & 2.13 — ATOMIC TRANSACTIONS & IDEMPOTENCY LEDGER
 */

import crypto from 'crypto';
import type { DatabaseProvider } from './database';
import { DataLayerError } from './database';

export class TransactionManager {
  private readonly db: DatabaseProvider;
  private savepointCounter = 0;

  constructor(db: DatabaseProvider) {
    this.db = db;
  }

  /**
   * Executes `work` inside an atomic database transaction.
   * Supports nested invocations via SQL SAVEPOINTs.
   * Automatically rolls back on any uncaught exception.
   */
  public runInTransaction<T>(work: () => T): T {
    const isNested = this.db.isInTransaction();
    if (!isNested) {
      this.db.beginTransaction();
      try {
        const result = work();
        this.db.commitTransaction();
        return result;
      } catch (err) {
        this.db.rollbackTransaction();
        throw err;
      }
    } else {
      this.savepointCounter += 1;
      const spName = `sp_nested_${this.savepointCounter}`;
      this.db.createSavepoint(spName);
      try {
        const result = work();
        this.db.releaseSavepoint(spName);
        return result;
      } catch (err) {
        this.db.rollbackToSavepoint(spName);
        throw err;
      }
    }
  }
}

export class IdempotencyLedger {
  private readonly db: DatabaseProvider;

  constructor(db: DatabaseProvider) {
    this.db = db;
  }

  public static computeRequestHash(payload: unknown): string {
    const serialized = JSON.stringify(payload ?? {});
    return crypto.createHash('sha256').update(serialized).digest('hex');
  }

  public executeIdempotent<T>(params: {
    idempotencyKey?: string;
    workspaceId: string;
    operation: string;
    requestPayload: unknown;
    ttlSeconds?: number;
    work: () => T;
  }): { result: T; deduplicated: boolean } {
    const rawKey = params.idempotencyKey?.trim();
    if (!rawKey) {
      return { result: params.work(), deduplicated: false };
    }

    // Reject timestamp-only keys (e.g. pure 10-13 digit numbers) per Stage 2.12 §16
    if (/^\d{10,14}$/.test(rawKey)) {
      throw new DataLayerError(
        'INVALID_IDEMPOTENCY_KEY',
        'Timestamp-only strings are not permitted as idempotency keys.'
      );
    }

    const requestHash = IdempotencyLedger.computeRequestHash(params.requestPayload);
    const nowIso = new Date().toISOString();

    const existing = this.db.queryOne<{
      request_hash: string;
      response_json: string;
      expires_at: string;
    }>(
      `SELECT request_hash, response_json, expires_at
       FROM idempotency_keys
       WHERE idempotency_key = ? AND workspace_id = ? AND operation = ?`,
      [rawKey, params.workspaceId, params.operation]
    );

    if (existing && existing.expires_at > nowIso) {
      if (existing.request_hash !== requestHash) {
        throw new DataLayerError(
          'IDEMPOTENCY_KEY_CONFLICT',
          `Idempotency key "${rawKey}" was already used with a different request payload for operation "${params.operation}".`
        );
      }
      return {
        result: JSON.parse(existing.response_json) as T,
        deduplicated: true,
      };
    }

    const result = params.work();
    const ttlSec = Math.max(60, params.ttlSeconds ?? 86400);
    const expiresAt = new Date(Date.now() + ttlSec * 1000).toISOString();

    this.db.execute(
      `INSERT INTO idempotency_keys (idempotency_key, workspace_id, operation, request_hash, response_json, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(idempotency_key, workspace_id, operation) DO UPDATE SET
         request_hash = excluded.request_hash,
         response_json = excluded.response_json,
         created_at = excluded.created_at,
         expires_at = excluded.expires_at`,
      [
        rawKey,
        params.workspaceId,
        params.operation,
        requestHash,
        JSON.stringify(result),
        nowIso,
        expiresAt,
      ]
    );

    return { result, deduplicated: false };
  }
}
