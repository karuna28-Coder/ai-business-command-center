/**
 * PHASE 3.16 — FINAL AI BUSINESS OPERATING SYSTEM REPOSITORY
 * SQLite persistence layer for operating cycles, unified state snapshots,
 * and cross-system unified audit trails.
 */

import type { DatabaseProvider } from '../data/database';
import type {
  OperatingSystemAuditEntry,
  OperatingSystemCycleRecord,
  OperatingSystemStage,
  UnifiedBusinessOperatingState,
} from './operatingSystemTypes';

export class OperatingSystemRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public saveCycle(cycle: OperatingSystemCycleRecord): void {
    this.db.execute(
      `INSERT INTO operating_system_cycles (
        cycle_id, workspace_id, stage, status, stage_reports_json,
        recovery_attempted, recovery_summary, total_duration_ms, created_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(cycle_id) DO UPDATE SET
        stage = excluded.stage,
        status = excluded.status,
        stage_reports_json = excluded.stage_reports_json,
        recovery_attempted = excluded.recovery_attempted,
        recovery_summary = excluded.recovery_summary,
        total_duration_ms = excluded.total_duration_ms,
        completed_at = excluded.completed_at`,
      [
        cycle.cycleId,
        cycle.workspaceId,
        cycle.stage,
        cycle.status,
        JSON.stringify(cycle.stageReports),
        cycle.recoveryAttempted ? 1 : 0,
        cycle.recoverySummary || null,
        cycle.totalDurationMs,
        cycle.createdAt,
        cycle.completedAt || null,
      ]
    );
  }

  public getCycle(cycleId: string): OperatingSystemCycleRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM operating_system_cycles WHERE cycle_id = ?`,
      [cycleId]
    );
    if (!row) return null;
    return this.mapCycleRow(row);
  }

  public listCycles(workspaceId: string, limit = 20): OperatingSystemCycleRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM operating_system_cycles WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapCycleRow(r));
  }

  public saveUnifiedStateSnapshot(state: UnifiedBusinessOperatingState): void {
    this.db.execute(
      `INSERT INTO operating_system_unified_state (
        snapshot_id, workspace_id, overall_health_score, system_readiness_status,
        autonomy_level, cross_domain_metrics_json, executive_summary, provenance_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        state.snapshotId,
        state.workspaceId,
        state.overallHealthScore,
        state.systemReadiness.status,
        state.crossDomainMetrics.governance.currentAutonomyLevel,
        JSON.stringify(state.crossDomainMetrics),
        state.executiveSummary,
        JSON.stringify(state.provenance),
        state.timestamp,
      ]
    );
  }

  public getLatestUnifiedState(workspaceId: string): Record<string, any> | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM operating_system_unified_state WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 1`,
      [workspaceId]
    );
    if (!row) return null;
    return {
      snapshotId: String(row.snapshot_id),
      workspaceId: String(row.workspace_id),
      overallHealthScore: Number(row.overall_health_score),
      systemReadinessStatus: String(row.system_readiness_status),
      autonomyLevel: Number(row.autonomy_level),
      crossDomainMetrics: JSON.parse(String(row.cross_domain_metrics_json)),
      executiveSummary: String(row.executive_summary),
      provenance: JSON.parse(String(row.provenance_json)),
      createdAt: String(row.created_at),
    };
  }

  public recordAuditEntry(entry: OperatingSystemAuditEntry): void {
    this.db.execute(
      `INSERT INTO operating_system_audit_trail (
        entry_id, workspace_id, cycle_id, subsystem, event_type, actor_user_id,
        actor_role, classification, outcome, risk_score, cost_usd, description, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.entryId,
        entry.workspaceId,
        entry.cycleId || null,
        entry.subsystem,
        entry.eventType,
        entry.actorUserId,
        entry.actorRole,
        entry.classification || null,
        entry.outcome,
        entry.riskScore,
        entry.costUsd,
        entry.description,
        entry.metadata ? JSON.stringify(entry.metadata) : null,
        entry.createdAt,
      ]
    );
  }

  public listAuditTrail(
    workspaceId: string,
    limit = 50,
    subsystem?: string
  ): OperatingSystemAuditEntry[] {
    const rows = subsystem
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM operating_system_audit_trail WHERE workspace_id = ? AND subsystem = ? ORDER BY created_at DESC LIMIT ?`,
          [workspaceId, subsystem, limit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM operating_system_audit_trail WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
          [workspaceId, limit]
        );

    return rows.map((r) => ({
      entryId: String(r.entry_id),
      workspaceId: String(r.workspace_id),
      cycleId: r.cycle_id ? String(r.cycle_id) : undefined,
      subsystem: String(r.subsystem),
      eventType: String(r.event_type),
      actorUserId: String(r.actor_user_id),
      actorRole: String(r.actor_role),
      classification: r.classification ? String(r.classification) : undefined,
      outcome: r.outcome as OperatingSystemAuditEntry['outcome'],
      riskScore: Number(r.risk_score),
      costUsd: Number(r.cost_usd),
      description: String(r.description),
      metadata: r.metadata_json ? JSON.parse(String(r.metadata_json)) : undefined,
      createdAt: String(r.created_at),
    }));
  }

  private mapCycleRow(row: Record<string, any>): OperatingSystemCycleRecord {
    return {
      cycleId: String(row.cycle_id),
      workspaceId: String(row.workspace_id),
      stage: row.stage as OperatingSystemStage,
      status: row.status as any,
      stageReports: JSON.parse(String(row.stage_reports_json)),
      recoveryAttempted: Boolean(row.recovery_attempted),
      recoverySummary: row.recovery_summary ? String(row.recovery_summary) : undefined,
      totalDurationMs: Number(row.total_duration_ms),
      createdAt: String(row.created_at),
      completedAt: row.completed_at ? String(row.completed_at) : undefined,
    };
  }
}
