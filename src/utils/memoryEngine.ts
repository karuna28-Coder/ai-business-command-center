/**
 * STAGE 2.7 — DURABLE AGENT MEMORY ENGINE
 *
 * Enforces:
 * - Workspace isolation
 * - Superseding conflicting or updated memories on the same `(workspaceId, category, key)`
 * - Guard against unapproved stage outputs polluting active durable memory
 */

import type { DatabaseProvider } from '../data/database';
import { getDefaultPersistenceService } from '../data/persistenceLayer';

export interface AgentMemoryRecord {
  memoryId: string;
  workspaceId: string;
  category:
    | 'strategic'
    | 'customer'
    | 'product'
    | 'operational'
    | 'constraint'
    | 'experiment_learning'
    | 'growth_pattern'
    | 'experiment_result'
    | 'strategy_outcome'
    | 'failed_assumption'
    | 'successful_action'
    | 'provider_constraint'
    | 'optimization_learning';
  key: string;
  content: string;
  confidence: number;
  status: 'ACTIVE' | 'SUPERSEDED';
  supersededBy: string | null;
  sourceAgent: string;
  createdAt: string;
  updatedAt: string;
}

export class MemoryEngine {
  private readonly db: DatabaseProvider;

  constructor(db?: DatabaseProvider) {
    this.db = db || getDefaultPersistenceService().getDatabaseProvider();
  }

  public writeMemory(params: {
    workspaceId?: string;
    category: AgentMemoryRecord['category'];
    key: string;
    content: string;
    confidence?: number;
    sourceAgent: string;
    stageApproved?: boolean;
  }): { written: AgentMemoryRecord; supersededMemoryIds: string[] } {
    if (params.stageApproved === false) {
      throw new Error(
        `Memory guard violation: unapproved stage output from '${params.sourceAgent}' cannot write durable active memory`
      );
    }

    const workspaceId = params.workspaceId || 'real';
    const nowIso = new Date().toISOString();
    const memoryId = `mem-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

    return this.db.transaction(() => {
      const activeConflicts = this.db.query<{ memory_id: string }>(
        `SELECT memory_id FROM agent_memories
         WHERE workspace_id = ? AND category = ? AND key = ? AND status = 'ACTIVE'`,
        [workspaceId, params.category, params.key]
      );
      const supersededMemoryIds = activeConflicts.map((r) => String(r.memory_id));

      if (supersededMemoryIds.length > 0) {
        this.db.execute(
          `UPDATE agent_memories
           SET status = 'SUPERSEDED', superseded_by = ?, updated_at = ?
           WHERE workspace_id = ? AND category = ? AND key = ? AND status = 'ACTIVE'`,
          [memoryId, nowIso, workspaceId, params.category, params.key]
        );
      }

      this.db.execute(
        `INSERT INTO agent_memories (
          memory_id, workspace_id, category, key, content, confidence,
          status, superseded_by, source_agent, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', NULL, ?, ?, ?)`,
        [
          memoryId,
          workspaceId,
          params.category,
          params.key,
          params.content,
          params.confidence ?? 0.92,
          params.sourceAgent,
          nowIso,
          nowIso,
        ]
      );

      const row = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM agent_memories WHERE memory_id = ?`,
        [memoryId]
      )!;
      return {
        written: this.mapMemoryRow(row),
        supersededMemoryIds,
      };
    });
  }

  public readActiveMemories(workspaceId: string = 'real'): AgentMemoryRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM agent_memories WHERE workspace_id = ? AND status = 'ACTIVE' ORDER BY updated_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapMemoryRow(r));
  }

  public listAllMemories(workspaceId: string = 'real'): AgentMemoryRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM agent_memories WHERE workspace_id = ? ORDER BY updated_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapMemoryRow(r));
  }

  public listMemories(workspaceId: string = 'real'): AgentMemoryRecord[] {
    return this.listAllMemories(workspaceId);
  }

  private mapMemoryRow(r: Record<string, any>): AgentMemoryRecord {
    return {
      memoryId: String(r.memory_id),
      workspaceId: String(r.workspace_id),
      category: r.category,
      key: String(r.key),
      content: String(r.content),
      confidence: Number(r.confidence),
      status: r.status,
      supersededBy: r.superseded_by ? String(r.superseded_by) : null,
      sourceAgent: String(r.source_agent),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }
}
