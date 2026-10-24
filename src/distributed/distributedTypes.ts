/**
 * STAGE 2.15 — DISTRIBUTED CLUSTER COORDINATION, LOCKS, FENCING TOKENS & LEASED JOBS
 */

export type TopologyExecutionMode =
  | 'LOCAL_SINGLE_NODE'
  | 'DISTRIBUTED_DB_COORDINATED'
  | 'DEGRADED_READ_ONLY';

export type ClusterNodeRole = 'LEADER' | 'FOLLOWER' | 'DRAINING';
export type ClusterNodeStatus = 'HEALTHY' | 'STALE' | 'DRAINING' | 'OFFLINE';

export type DistributedResourceType =
  | 'WORKFLOW_STAGE'
  | 'BUSINESS_STATE_WRITE'
  | 'RAG_INDEXING'
  | 'MEMORY_MUTATION'
  | 'MAINTENANCE_OPERATION';

export interface ClusterNodeRecord {
  nodeId: string;
  hostname: string;
  role: ClusterNodeRole;
  status: ClusterNodeStatus;
  executionMode: TopologyExecutionMode;
  version: string;
  startedAt: string;
  lastHeartbeatAt: string;
  activeLeases: number;
  activeJobs: number;
  metadata?: Record<string, unknown>;
}

export interface DistributedLockRecord {
  lockId: string;
  resourceType: DistributedResourceType;
  resourceKey: string;
  workspaceId: string;
  ownerNodeId: string;
  ownerId: string;
  fencingToken: number;
  status: 'HELD' | 'RELEASED' | 'EXPIRED';
  acquiredAt: string;
  expiresAt: string;
  releasedAt: string | null;
  metadata?: Record<string, unknown>;
}

export type DistributedJobType =
  | 'ASYNC_AGENT_WORKFLOW'
  | 'RAG_INDEX_DOCUMENT'
  | 'OUTBOX_FLUSH'
  | 'CACHE_REVALIDATION'
  | 'EVALUATION_SUITE';

export type DistributedJobStatus =
  | 'QUEUED'
  | 'CLAIMED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'DEAD_LETTERED';

export interface DistributedJobRecord {
  jobId: string;
  workspaceId: string;
  jobType: DistributedJobType;
  status: DistributedJobStatus;
  priority: number;
  idempotencyKey: string | null;
  orderingKey: string | null;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  errorMessage: string | null;
  attempts: number;
  maxAttempts: number;
  claimedByNodeId: string | null;
  fencingToken: number;
  leaseExpiresAt: string | null;
  nextRetryAt: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}
