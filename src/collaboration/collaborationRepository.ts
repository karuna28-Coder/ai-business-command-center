/**
 * PHASE 4.2 — ADVANCED MULTI-AGENT COLLABORATION REPOSITORY
 * SQLite persistence layer for collaboration sessions, DAG subtasks,
 * structured agent handoffs, conflict records, and Auditor validations.
 */

import type { DatabaseProvider } from '../data/database';
import type {
  CollaborationSession,
  AgentHandoffContract,
  AgentConflictRecord,
  AuditorValidationRecord,
  CollaborationSessionStatus,
} from './collaborationTypes';

export class CollaborationRepository {
  constructor(private readonly db: DatabaseProvider) {}

  // =========================================================================
  // 1. COLLABORATION SESSIONS
  // =========================================================================
  public saveSession(session: CollaborationSession): void {
    this.db.execute(
      `INSERT OR REPLACE INTO collaboration_sessions (
        session_id, workspace_id, goal, protocol, status, participating_agents_json,
        dag_tasks_json, shared_context_id, aggregated_confidence, composite_uncertainty,
        autonomy_level, governance_status, auditor_verdict, deliverable_json,
        provenance_json, created_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        session.sessionId,
        session.workspaceId,
        session.goal,
        session.protocol,
        session.status,
        JSON.stringify(session.participatingAgents || []),
        JSON.stringify(session.dagTasks || []),
        session.sharedContextId,
        session.aggregatedConfidence,
        session.compositeUncertainty,
        session.autonomyLevel,
        session.governanceStatus,
        session.auditorVerdict,
        JSON.stringify(session.deliverable || {}),
        JSON.stringify(session.provenance),
        session.createdAt,
        session.completedAt || null,
      ]
    );
  }

  public getSession(sessionId: string): CollaborationSession | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM collaboration_sessions WHERE session_id = ?`,
      [sessionId]
    );
    if (!row) return null;
    return this.mapSessionRow(row);
  }

  public listSessions(
    workspaceId: string,
    options?: { status?: CollaborationSessionStatus; limit?: number }
  ): CollaborationSession[] {
    const ws = workspaceId || 'real';
    const limit = options?.limit ?? 20;
    let sql = `SELECT * FROM collaboration_sessions WHERE workspace_id = ?`;
    const params: unknown[] = [ws];
    if (options?.status) {
      sql += ` AND status = ?`;
      params.push(options.status);
    }
    sql += ` ORDER BY created_at DESC LIMIT ?`;
    params.push(limit);
    const rows = this.db.query<any>(sql, params);
    return rows.map((r) => this.mapSessionRow(r));
  }

  private mapSessionRow(row: any): CollaborationSession {
    return {
      sessionId: row.session_id,
      workspaceId: row.workspace_id,
      goal: row.goal,
      protocol: row.protocol,
      status: row.status,
      participatingAgents: JSON.parse(row.participating_agents_json || '[]'),
      dagTasks: JSON.parse(row.dag_tasks_json || '[]'),
      sharedContextId: row.shared_context_id,
      aggregatedConfidence: Number(row.aggregated_confidence),
      compositeUncertainty: Number(row.composite_uncertainty),
      autonomyLevel: Number(row.autonomy_level),
      governanceStatus: row.governance_status,
      auditorVerdict: row.auditor_verdict,
      deliverable: JSON.parse(row.deliverable_json || '{}'),
      provenance: JSON.parse(row.provenance_json || '{}'),
      createdAt: row.created_at,
      completedAt: row.completed_at || undefined,
    };
  }

  // =========================================================================
  // 2. AGENT HANDOFFS
  // =========================================================================
  public saveHandoff(handoff: AgentHandoffContract): void {
    this.db.execute(
      `INSERT OR REPLACE INTO collaboration_handoffs (
        handoff_id, session_id, workspace_id, from_agent, to_agent, subtask_id,
        acceptance_criteria_json, payload_json, status, verified_by_auditor,
        checksum, transferred_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        handoff.handoffId,
        handoff.sessionId,
        handoff.workspaceId,
        handoff.fromAgent,
        handoff.toAgent,
        handoff.subtaskId,
        JSON.stringify(handoff.acceptanceCriteria || []),
        JSON.stringify(handoff.payload || {}),
        handoff.status,
        handoff.verifiedByAuditor ? 1 : 0,
        handoff.checksum,
        handoff.transferredAt,
      ]
    );
  }

  public getHandoff(handoffId: string): AgentHandoffContract | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM collaboration_handoffs WHERE handoff_id = ?`,
      [handoffId]
    );
    if (!row) return null;
    return this.mapHandoffRow(row);
  }

  public listHandoffs(sessionId: string): AgentHandoffContract[] {
    const rows = this.db.query<any>(
      `SELECT * FROM collaboration_handoffs WHERE session_id = ? ORDER BY transferred_at ASC`,
      [sessionId]
    );
    return rows.map((r) => this.mapHandoffRow(r));
  }

  private mapHandoffRow(row: any): AgentHandoffContract {
    return {
      handoffId: row.handoff_id,
      sessionId: row.session_id,
      workspaceId: row.workspace_id,
      fromAgent: row.from_agent,
      toAgent: row.to_agent,
      subtaskId: row.subtask_id,
      acceptanceCriteria: JSON.parse(row.acceptance_criteria_json || '[]'),
      payload: JSON.parse(row.payload_json || '{}'),
      status: row.status,
      verifiedByAuditor: Boolean(row.verified_by_auditor),
      checksum: row.checksum,
      transferredAt: row.transferred_at,
    };
  }

  // =========================================================================
  // 3. CONFLICT RECORDS
  // =========================================================================
  public saveConflict(conflict: AgentConflictRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO collaboration_conflicts (
        conflict_id, session_id, workspace_id, topic, agent_a, claim_a, confidence_a,
        agent_b, claim_b, confidence_b, resolution_strategy, resolution_outcome,
        resolved_by, resolved_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        conflict.conflictId,
        conflict.sessionId,
        conflict.workspaceId,
        conflict.topic,
        conflict.agentA,
        conflict.claimA,
        conflict.confidenceA,
        conflict.agentB,
        conflict.claimB,
        conflict.confidenceB,
        conflict.resolutionStrategy,
        conflict.resolutionOutcome,
        conflict.resolvedBy,
        conflict.resolvedAt,
      ]
    );
  }

  public listConflicts(sessionId: string): AgentConflictRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM collaboration_conflicts WHERE session_id = ? ORDER BY resolved_at ASC`,
      [sessionId]
    );
    return rows.map((r) => ({
      conflictId: r.conflict_id,
      sessionId: r.session_id,
      workspaceId: r.workspace_id,
      topic: r.topic,
      agentA: r.agent_a,
      claimA: r.claim_a,
      confidenceA: Number(r.confidence_a),
      agentB: r.agent_b,
      claimB: r.claim_b,
      confidenceB: Number(r.confidence_b),
      resolutionStrategy: r.resolution_strategy,
      resolutionOutcome: r.resolution_outcome,
      resolvedBy: r.resolved_by,
      resolvedAt: r.resolved_at,
    }));
  }

  // =========================================================================
  // 4. AUDITOR VALIDATIONS
  // =========================================================================
  public saveAuditRecord(record: AuditorValidationRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO collaboration_audits (
        audit_id, session_id, workspace_id, auditor_agent, invariants_checked_json,
        all_invariants_passed, verdict, notes, audited_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.auditId,
        record.sessionId,
        record.workspaceId,
        record.auditorAgent,
        JSON.stringify(record.invariantsChecked || []),
        record.allInvariantsPassed ? 1 : 0,
        record.verdict,
        record.notes,
        record.auditedAt,
      ]
    );
  }

  public getLatestAuditForSession(sessionId: string): AuditorValidationRecord | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM collaboration_audits WHERE session_id = ? ORDER BY audited_at DESC LIMIT 1`,
      [sessionId]
    );
    if (!row) return null;
    return {
      auditId: row.audit_id,
      sessionId: row.session_id,
      workspaceId: row.workspace_id,
      auditorAgent: row.auditor_agent,
      invariantsChecked: JSON.parse(row.invariants_checked_json || '[]'),
      allInvariantsPassed: Boolean(row.all_invariants_passed),
      verdict: row.verdict,
      notes: row.notes,
      auditedAt: row.audited_at,
    };
  }
}
