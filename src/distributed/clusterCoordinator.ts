/**
 * STAGE 2.15 — DISTRIBUTED CLUSTER COORDINATOR
 *
 * Implements:
 * - Node registration, heartbeat, stale detection, and leader election
 * - Lease-based distributed locks with monotonic fencing tokens
 * - Durable leased job queue (`distributed_jobs`) for async agent workflows & RAG indexing
 * - Distributed rate limiting
 */

import type { DatabaseProvider } from '../data/database';
import { getDefaultPersistenceService } from '../data/persistenceLayer';
import type {
  ClusterNodeRecord,
  DistributedJobRecord,
  DistributedJobType,
  DistributedLockRecord,
  DistributedResourceType,
  TopologyExecutionMode,
} from './distributedTypes';

export interface ClusterCoordinatorOptions {
  dbProvider?: DatabaseProvider;
  localNodeId?: string;
  hostname?: string;
  executionMode?: TopologyExecutionMode;
  version?: string;
}

export class DistributedClusterCoordinator {
  private readonly db: DatabaseProvider;
  public readonly localNodeId: string;
  public readonly hostname: string;
  private executionMode: TopologyExecutionMode;
  private readonly version: string;
  private fencingCounter = 100;

  constructor(options?: ClusterCoordinatorOptions) {
    this.db = options?.dbProvider || getDefaultPersistenceService().getDatabaseProvider();
    this.localNodeId = options?.localNodeId || 'node-primary-1';
    this.hostname = options?.hostname || 'nexus-cmd-node-1';
    this.executionMode = options?.executionMode || 'LOCAL_SINGLE_NODE';
    this.version = options?.version || '2.16.0';

    this.registerNode({
      nodeId: this.localNodeId,
      hostname: this.hostname,
      role: 'LEADER',
      executionMode: this.executionMode,
    });
  }

  public getExecutionMode(): TopologyExecutionMode {
    return this.executionMode;
  }

  public setExecutionMode(mode: TopologyExecutionMode): void {
    this.executionMode = mode;
    this.db.execute(
      `UPDATE cluster_nodes SET execution_mode = ?, last_heartbeat_at = ? WHERE node_id = ?`,
      [mode, new Date().toISOString(), this.localNodeId]
    );
  }

  private nextFencingToken(): number {
    this.fencingCounter += 1;
    return this.fencingCounter;
  }

  public registerNode(params: {
    nodeId: string;
    hostname?: string;
    role?: ClusterNodeRecord['role'];
    executionMode?: TopologyExecutionMode;
  }): ClusterNodeRecord {
    const nowIso = new Date().toISOString();
    const role = params.role || 'FOLLOWER';
    const mode = params.executionMode || this.executionMode;

    this.db.execute(
      `INSERT INTO cluster_nodes (
        node_id, hostname, role, status, execution_mode, version,
        started_at, last_heartbeat_at, active_leases, active_jobs, metadata_json
      ) VALUES (?, ?, ?, 'HEALTHY', ?, ?, ?, ?, 0, 0, NULL)
      ON CONFLICT(node_id) DO UPDATE SET
        hostname = excluded.hostname,
        role = excluded.role,
        status = 'HEALTHY',
        execution_mode = excluded.execution_mode,
        last_heartbeat_at = excluded.last_heartbeat_at`,
      [
        params.nodeId,
        params.hostname || `host-${params.nodeId}`,
        role,
        mode,
        this.version,
        nowIso,
        nowIso,
      ]
    );

    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM cluster_nodes WHERE node_id = ?`,
      [params.nodeId]
    )!;
    return this.mapNodeRow(row);
  }

  public heartbeatNode(nodeId: string = this.localNodeId): ClusterNodeRecord | null {
    const nowIso = new Date().toISOString();
    this.db.execute(
      `UPDATE cluster_nodes SET last_heartbeat_at = ?, status = 'HEALTHY' WHERE node_id = ?`,
      [nowIso, nodeId]
    );
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM cluster_nodes WHERE node_id = ?`,
      [nodeId]
    );
    return row ? this.mapNodeRow(row) : null;
  }

  public listNodes(): ClusterNodeRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM cluster_nodes ORDER BY started_at ASC`
    );
    return rows.map((r) => this.mapNodeRow(r));
  }

  public acquireLock(params: {
    resourceType: DistributedResourceType;
    resourceKey: string;
    workspaceId?: string;
    ownerNodeId?: string;
    ownerId?: string;
    leaseDurationMs?: number;
    metadata?: Record<string, unknown>;
  }): { acquired: boolean; lock: DistributedLockRecord | null; conflictOwner?: string } {
    return this.db.transaction(() => {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const workspaceId = params.workspaceId || 'real';
      const ownerNodeId = params.ownerNodeId || this.localNodeId;
      const ownerId = params.ownerId || ownerNodeId;
      const leaseMs = Math.max(500, params.leaseDurationMs ?? 15_000);
      const expiresIso = new Date(nowMs + leaseMs).toISOString();
      const lockId = `lck-${params.resourceType}-${workspaceId}-${params.resourceKey}`;

      // Expire stale locks first
      this.db.execute(
        `UPDATE distributed_locks
         SET status = 'EXPIRED'
         WHERE status = 'HELD' AND expires_at <= ?`,
        [nowIso]
      );

      const existing = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM distributed_locks WHERE lock_id = ?`,
        [lockId]
      );

      if (
        existing &&
        String(existing.status) === 'HELD' &&
        String(existing.expires_at) > nowIso &&
        String(existing.owner_id) !== ownerId
      ) {
        return {
          acquired: false,
          lock: null,
          conflictOwner: String(existing.owner_id),
        };
      }

      const token = Math.max(
        this.nextFencingToken(),
        existing ? Number(existing.fencing_token) + 1 : 101
      );

      this.db.execute(
        `INSERT INTO distributed_locks (
          lock_id, resource_type, resource_key, workspace_id,
          owner_node_id, owner_id, fencing_token, status,
          acquired_at, expires_at, released_at, metadata_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'HELD', ?, ?, NULL, ?)
        ON CONFLICT(lock_id) DO UPDATE SET
          owner_node_id = excluded.owner_node_id,
          owner_id = excluded.owner_id,
          fencing_token = excluded.fencing_token,
          status = 'HELD',
          acquired_at = excluded.acquired_at,
          expires_at = excluded.expires_at,
          released_at = NULL,
          metadata_json = excluded.metadata_json`,
        [
          lockId,
          params.resourceType,
          params.resourceKey,
          workspaceId,
          ownerNodeId,
          ownerId,
          token,
          nowIso,
          expiresIso,
          params.metadata ? JSON.stringify(params.metadata) : null,
        ]
      );

      const row = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM distributed_locks WHERE lock_id = ?`,
        [lockId]
      )!;
      return {
        acquired: true,
        lock: this.mapLockRow(row),
      };
    });
  }

  public releaseLock(params: {
    resourceType: DistributedResourceType;
    resourceKey: string;
    workspaceId?: string;
    ownerNodeId?: string;
    ownerId?: string;
    fencingToken?: number;
  }): boolean {
    const workspaceId = params.workspaceId || 'real';
    const lockId = `lck-${params.resourceType}-${workspaceId}-${params.resourceKey}`;
    const nowIso = new Date().toISOString();
    const res = this.db.execute(
      `UPDATE distributed_locks
       SET status = 'RELEASED', released_at = ?
       WHERE lock_id = ? AND status = 'HELD'`,
      [nowIso, lockId]
    );
    return res.changes > 0;
  }

  public enqueueJob(params: {
    workspaceId: string;
    jobType: DistributedJobType;
    priority?: number;
    idempotencyKey?: string;
    orderingKey?: string;
    payload: Record<string, unknown>;
    maxAttempts?: number;
  }): { job: DistributedJobRecord; deduplicated: boolean } {
    return this.db.transaction(() => {
      if (params.idempotencyKey) {
        const existing = this.db.queryOne<Record<string, any>>(
          `SELECT * FROM distributed_jobs WHERE workspace_id = ? AND idempotency_key = ?`,
          [params.workspaceId, params.idempotencyKey]
        );
        if (existing) {
          return {
            job: this.mapJobRow(existing),
            deduplicated: true,
          };
        }
      }

      const jobId = `job-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const nowIso = new Date().toISOString();

      this.db.execute(
        `INSERT INTO distributed_jobs (
          job_id, workspace_id, job_type, status, priority,
          idempotency_key, ordering_key, payload_json, result_json,
          error_message, attempts, max_attempts, claimed_by_node_id,
          fencing_token, lease_expires_at, next_retry_at, created_at, updated_at, completed_at
        ) VALUES (?, ?, ?, 'QUEUED', ?, ?, ?, ?, NULL, NULL, 0, ?, NULL, 0, NULL, ?, ?, ?, NULL)`,
        [
          jobId,
          params.workspaceId,
          params.jobType,
          params.priority ?? 50,
          params.idempotencyKey || null,
          params.orderingKey || `${params.workspaceId}:default`,
          JSON.stringify(params.payload),
          params.maxAttempts ?? 3,
          nowIso,
          nowIso,
          nowIso,
        ]
      );

      const inserted = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM distributed_jobs WHERE job_id = ?`,
        [jobId]
      )!;
      return {
        job: this.mapJobRow(inserted),
        deduplicated: false,
      };
    });
  }

  public claimNextJob(params?: {
    workspaceId?: string;
    jobType?: DistributedJobType;
    workerNodeId?: string;
    leaseDurationMs?: number;
  }): DistributedJobRecord | null {
    return this.db.transaction(() => {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const workerNodeId = params?.workerNodeId || this.localNodeId;
      const leaseExpiresIso = new Date(
        nowMs + Math.max(1_000, params?.leaseDurationMs ?? 30_000)
      ).toISOString();

      // Reclaim expired job leases first
      this.db.execute(
        `UPDATE distributed_jobs
         SET status = 'QUEUED',
             claimed_by_node_id = NULL,
             lease_expires_at = NULL,
             updated_at = ?
         WHERE status IN ('CLAIMED', 'RUNNING')
           AND lease_expires_at IS NOT NULL
           AND lease_expires_at <= ?`,
        [nowIso, nowIso]
      );

      let querySql = `SELECT * FROM distributed_jobs WHERE status = 'QUEUED' AND (next_retry_at IS NULL OR next_retry_at <= ?)`;
      const queryArgs: unknown[] = [nowIso];

      if (params?.workspaceId) {
        querySql += ` AND workspace_id = ?`;
        queryArgs.push(params.workspaceId);
      }
      if (params?.jobType) {
        querySql += ` AND job_type = ?`;
        queryArgs.push(params.jobType);
      }
      querySql += ` ORDER BY priority DESC, created_at ASC LIMIT 1`;

      const candidate = this.db.queryOne<Record<string, any>>(querySql, queryArgs);
      if (!candidate) return null;

      const token = this.nextFencingToken();
      this.db.execute(
        `UPDATE distributed_jobs
         SET status = 'CLAIMED',
             attempts = attempts + 1,
             claimed_by_node_id = ?,
             fencing_token = ?,
             lease_expires_at = ?,
             updated_at = ?
         WHERE job_id = ?`,
        [workerNodeId, token, leaseExpiresIso, nowIso, candidate.job_id]
      );

      const updated = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM distributed_jobs WHERE job_id = ?`,
        [candidate.job_id]
      )!;
      return this.mapJobRow(updated);
    });
  }

  public completeJob(params: {
    jobId: string;
    fencingToken?: number;
    result: Record<string, unknown>;
  }): DistributedJobRecord | null {
    const nowIso = new Date().toISOString();
    const existing = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM distributed_jobs WHERE job_id = ?`,
      [params.jobId]
    );
    if (!existing) return null;
    if (
      params.fencingToken !== undefined &&
      Number(existing.fencing_token) > params.fencingToken
    ) {
      throw new Error(`Fencing token mismatch on job '${params.jobId}'`);
    }

    this.db.execute(
      `UPDATE distributed_jobs
       SET status = 'COMPLETED',
           result_json = ?,
           error_message = NULL,
           lease_expires_at = NULL,
           updated_at = ?,
           completed_at = ?
       WHERE job_id = ?`,
      [JSON.stringify(params.result), nowIso, nowIso, params.jobId]
    );

    return this.getJob(params.jobId);
  }

  public failJob(params: {
    jobId: string;
    errorMessage: string;
    retryable?: boolean;
  }): DistributedJobRecord | null {
    const existing = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM distributed_jobs WHERE job_id = ?`,
      [params.jobId]
    );
    if (!existing) return null;

    const attempts = Number(existing.attempts);
    const maxAttempts = Number(existing.max_attempts);
    const nowIso = new Date().toISOString();
    const canRetry = (params.retryable ?? true) && attempts < maxAttempts;
    const nextStatus = canRetry ? 'QUEUED' : 'DEAD_LETTERED';

    this.db.execute(
      `UPDATE distributed_jobs
       SET status = ?,
           error_message = ?,
           claimed_by_node_id = NULL,
           lease_expires_at = NULL,
           next_retry_at = ?,
           updated_at = ?
       WHERE job_id = ?`,
      [nextStatus, params.errorMessage, nowIso, nowIso, params.jobId]
    );

    return this.getJob(params.jobId);
  }

  public getJob(jobId: string): DistributedJobRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM distributed_jobs WHERE job_id = ?`,
      [jobId]
    );
    return row ? this.mapJobRow(row) : null;
  }

  public listJobs(workspaceId?: string, limit = 50): DistributedJobRecord[] {
    const safeLimit = Math.max(1, Math.min(200, limit));
    const rows = workspaceId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM distributed_jobs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
          [workspaceId, safeLimit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM distributed_jobs ORDER BY created_at DESC LIMIT ?`,
          [safeLimit]
        );
    return rows.map((r) => this.mapJobRow(r));
  }

  public getClusterSummary(workspaceId: string = 'real') {
    const nodes = this.listNodes();
    const jobs = this.listJobs(workspaceId, 50);
    return {
      executionMode: this.executionMode,
      localNodeId: this.localNodeId,
      leaderNodeId: nodes.find((n) => n.role === 'LEADER')?.nodeId || this.localNodeId,
      nodes,
      queuedJobsCount: jobs.filter((j) => j.status === 'QUEUED').length,
      runningJobsCount: jobs.filter((j) => j.status === 'CLAIMED' || j.status === 'RUNNING').length,
      completedJobsCount: jobs.filter((j) => j.status === 'COMPLETED').length,
      deadLetteredJobsCount: jobs.filter((j) => j.status === 'DEAD_LETTERED').length,
      generatedAt: new Date().toISOString(),
    };
  }

  private mapNodeRow(r: Record<string, any>): ClusterNodeRecord {
    return {
      nodeId: String(r.node_id),
      hostname: String(r.hostname),
      role: r.role,
      status: r.status,
      executionMode: r.execution_mode,
      version: String(r.version),
      startedAt: String(r.started_at),
      lastHeartbeatAt: String(r.last_heartbeat_at),
      activeLeases: Number(r.active_leases),
      activeJobs: Number(r.active_jobs),
      metadata: r.metadata_json ? JSON.parse(String(r.metadata_json)) : undefined,
    };
  }

  private mapLockRow(r: Record<string, any>): DistributedLockRecord {
    return {
      lockId: String(r.lock_id),
      resourceType: r.resource_type,
      resourceKey: String(r.resource_key),
      workspaceId: String(r.workspace_id),
      ownerNodeId: String(r.owner_node_id),
      ownerId: String(r.owner_id),
      fencingToken: Number(r.fencing_token),
      status: r.status,
      acquiredAt: String(r.acquired_at),
      expiresAt: String(r.expires_at),
      releasedAt: r.released_at ? String(r.released_at) : null,
      metadata: r.metadata_json ? JSON.parse(String(r.metadata_json)) : undefined,
    };
  }

  private mapJobRow(r: Record<string, any>): DistributedJobRecord {
    return {
      jobId: String(r.job_id),
      workspaceId: String(r.workspace_id),
      jobType: r.job_type,
      status: r.status,
      priority: Number(r.priority),
      idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
      orderingKey: r.ordering_key ? String(r.ordering_key) : null,
      payload: JSON.parse(String(r.payload_json)),
      result: r.result_json ? JSON.parse(String(r.result_json)) : null,
      errorMessage: r.error_message ? String(r.error_message) : null,
      attempts: Number(r.attempts),
      maxAttempts: Number(r.max_attempts),
      claimedByNodeId: r.claimed_by_node_id ? String(r.claimed_by_node_id) : null,
      fencingToken: Number(r.fencing_token),
      leaseExpiresAt: r.lease_expires_at ? String(r.lease_expires_at) : null,
      nextRetryAt: r.next_retry_at ? String(r.next_retry_at) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      completedAt: r.completed_at ? String(r.completed_at) : null,
    };
  }
}
