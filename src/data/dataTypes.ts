/**
 * STAGE 2.12 — DATA & PERSISTENCE TYPES
 */

import type { BusinessPersistentState } from '../types';

export interface SaveBusinessStateInput {
  workspaceId: string;
  state: BusinessPersistentState;
  expectedVersion?: number;
  actorUserId?: string;
  actorRole?: string;
  operationId?: string;
  idempotencyKey?: string;
}

export interface PersistedBusinessStateRecord {
  workspaceId: string;
  state: BusinessPersistentState;
  version: number;
  checksum: string;
  updatedBy: string;
  updatedAt: string;
  duplicateIdempotentHit?: boolean;
}

export interface StateRevisionRecord {
  revisionId: string;
  workspaceId: string;
  version: number;
  checksum: string;
  actorUserId: string;
  summary: string;
  stateSnapshot: BusinessPersistentState;
  createdAt: string;
}

export interface IdempotentOperationRecord {
  idempotencyKey: string;
  workspaceId: string;
  operationType: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  responseSnapshot: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}
