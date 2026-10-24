/**
 * PHASE 3.14 — EXECUTIVE AI PERSISTENCE REPOSITORY
 *
 * Implements SQLite storage for executive snapshots, briefings, alerts,
 * copilot questions/evidence chains, and grounded insights.
 * Reuses existing DatabaseProvider architecture and schema migration 21.
 */

import type { DatabaseProvider } from '../data/database';
import type {
  ExecutiveAlert,
  ExecutiveBriefing,
  ExecutiveInsight,
  ExecutiveQuestionAnswer,
  ExecutiveSnapshot,
} from './executiveTypes';

export class ExecutiveRepository {
  private readonly db: DatabaseProvider;

  constructor(db: DatabaseProvider) {
    this.db = db;
  }

  // ==========================================================================
  // Snapshots
  // ==========================================================================

  public saveSnapshot(snapshot: ExecutiveSnapshot): void {
    const sql = `
      INSERT OR REPLACE INTO executive_snapshots
      (snapshot_id, workspace_id, health_score, snapshot_json, created_at)
      VALUES (?, ?, ?, ?, ?)
    `;
    this.db.execute(sql, [
      snapshot.snapshotId,
      snapshot.workspaceId,
      snapshot.overallBusinessHealthScore,
      JSON.stringify(snapshot),
      snapshot.timestamp,
    ]);
  }

  public getLatestSnapshot(workspaceId: string): ExecutiveSnapshot | null {
    const sql = `
      SELECT snapshot_json FROM executive_snapshots
      WHERE workspace_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `;
    const row = this.db.queryOne<{ snapshot_json: string }>(sql, [workspaceId]);
    if (!row) return null;
    try {
      return JSON.parse(row.snapshot_json) as ExecutiveSnapshot;
    } catch {
      return null;
    }
  }

  // ==========================================================================
  // Briefings
  // ==========================================================================

  public saveBriefing(briefing: ExecutiveBriefing): void {
    const sql = `
      INSERT OR REPLACE INTO executive_briefings
      (briefing_id, workspace_id, title, briefing_json, created_at)
      VALUES (?, ?, ?, ?, ?)
    `;
    this.db.execute(sql, [
      briefing.briefingId,
      briefing.workspaceId,
      'Executive Briefing',
      JSON.stringify(briefing),
      briefing.generatedAt,
    ]);
  }

  public getLatestBriefing(workspaceId: string): ExecutiveBriefing | null {
    const sql = `
      SELECT briefing_json FROM executive_briefings
      WHERE workspace_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `;
    const row = this.db.queryOne<{ briefing_json: string }>(sql, [workspaceId]);
    if (!row) return null;
    try {
      return JSON.parse(row.briefing_json) as ExecutiveBriefing;
    } catch {
      return null;
    }
  }

  // ==========================================================================
  // Alerts
  // ==========================================================================

  public createAlert(alert: ExecutiveAlert): void {
    const sql = `
      INSERT OR REPLACE INTO executive_alerts
      (alert_id, workspace_id, dedup_key, category, severity, title, message,
       affected_subsystem, evidence_json, action_required, status, suppressed_count,
       created_at, acknowledged_at, resolved_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    this.db.execute(sql, [
      alert.alertId,
      alert.workspaceId,
      alert.dedupKey,
      alert.category,
      alert.severity,
      alert.title,
      alert.message,
      alert.affectedSubsystem,
      JSON.stringify({
        evidence: alert.evidence,
        provenance: alert.provenance,
        confidence: alert.confidence,
        freshness: alert.freshness,
        isEstimate: alert.isEstimate,
        triggerMetric: alert.triggerMetric,
      }),
      alert.actionRequired || null,
      alert.status,
      alert.suppressedCount,
      alert.createdAt,
      alert.acknowledgedAt || null,
      alert.resolvedAt || null,
    ]);
  }

  public getActiveAlertByDedupKey(
    workspaceId: string,
    dedupKey: string
  ): ExecutiveAlert | null {
    const sql = `
      SELECT * FROM executive_alerts
      WHERE workspace_id = ? AND dedup_key = ? AND status = 'ACTIVE'
      LIMIT 1
    `;
    const row = this.db.queryOne<any>(sql, [workspaceId, dedupKey]);
    if (!row) return null;
    return this.mapAlertRow(row);
  }

  public incrementAlertSuppression(alertId: string): void {
    const sql = `
      UPDATE executive_alerts
      SET suppressed_count = suppressed_count + 1
      WHERE alert_id = ?
    `;
    this.db.execute(sql, [alertId]);
  }

  public getAlert(alertId: string, workspaceId: string): ExecutiveAlert | null {
    const sql = `
      SELECT * FROM executive_alerts
      WHERE alert_id = ? AND workspace_id = ?
      LIMIT 1
    `;
    const row = this.db.queryOne<any>(sql, [alertId, workspaceId]);
    if (!row) return null;
    return this.mapAlertRow(row);
  }

  public listAlerts(workspaceId: string, statusFilter?: string): ExecutiveAlert[] {
    let sql = `
      SELECT * FROM executive_alerts
      WHERE workspace_id = ?
    `;
    const params: any[] = [workspaceId];
    if (statusFilter) {
      sql += ` AND status = ?`;
      params.push(statusFilter);
    }
    sql += ` ORDER BY created_at DESC LIMIT 50`;
    const rows = this.db.query<any>(sql, params);
    return rows.map((r) => this.mapAlertRow(r));
  }

  public updateAlertStatus(
    alertId: string,
    workspaceId: string,
    status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED',
    timestampCol?: 'acknowledgedAt' | 'resolvedAt'
  ): void {
    const nowIso = new Date().toISOString();
    let sql = `
      UPDATE executive_alerts
      SET status = ?
    `;
    const params: any[] = [status];

    if (timestampCol === 'acknowledgedAt') {
      sql += `, acknowledged_at = ?`;
      params.push(nowIso);
    } else if (timestampCol === 'resolvedAt') {
      sql += `, resolved_at = ?`;
      params.push(nowIso);
    }
    sql += ` WHERE alert_id = ? AND workspace_id = ?`;
    params.push(alertId, workspaceId);

    this.db.execute(sql, params);
  }

  private mapAlertRow(row: any): ExecutiveAlert {
    let evidenceMeta: any = {};
    try {
      evidenceMeta = JSON.parse(row.evidence_json);
    } catch {
      evidenceMeta = {};
    }

    return {
      alertId: row.alert_id,
      workspaceId: row.workspace_id,
      dedupKey: row.dedup_key,
      category: row.category,
      severity: row.severity,
      title: row.title,
      message: row.message,
      affectedSubsystem: row.affected_subsystem,
      triggerMetric: evidenceMeta.triggerMetric,
      evidence: evidenceMeta.evidence || '',
      actionRequired: row.action_required || undefined,
      status: row.status,
      suppressedCount: row.suppressed_count || 0,
      createdAt: row.created_at,
      acknowledgedAt: row.acknowledged_at || undefined,
      resolvedAt: row.resolved_at || undefined,
      provenance: evidenceMeta.provenance || {
        sourceType: 'AGENT_DERIVED',
        provider: 'executive_alert_engine',
        integrationId: 'executive_alerts',
        workspaceId: row.workspace_id,
        ingestedAt: row.created_at,
        schemaVersion: '3.14.0',
        checksum: `ck-${row.alert_id}`,
        isSimulatedOrDemo: row.workspace_id !== 'real',
      },
      confidence: evidenceMeta.confidence ?? 0.95,
      freshness: evidenceMeta.freshness || row.created_at,
      isEstimate: evidenceMeta.isEstimate ?? false,
    };
  }

  // ==========================================================================
  // Copilot Interactions
  // ==========================================================================

  public saveCopilotInteraction(interaction: ExecutiveQuestionAnswer): void {
    const sql = `
      INSERT OR REPLACE INTO executive_copilot_interactions
      (interaction_id, workspace_id, question, answer, evidence_chain_json, confidence, asked_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    this.db.execute(sql, [
      interaction.questionId,
      interaction.workspaceId,
      interaction.question,
      interaction.answer,
      JSON.stringify({
        evidenceChain: interaction.evidenceChain,
        suggestedFollowUps: interaction.suggestedFollowUps,
        provenance: interaction.provenance,
        freshness: interaction.freshness,
      }),
      interaction.confidence,
      interaction.provenance.integrationId,
      interaction.answeredAt,
    ]);
  }

  public getCopilotInteraction(
    interactionId: string,
    workspaceId: string
  ): ExecutiveQuestionAnswer | null {
    const sql = `
      SELECT * FROM executive_copilot_interactions
      WHERE interaction_id = ? AND workspace_id = ?
      LIMIT 1
    `;
    const row = this.db.queryOne<any>(sql, [interactionId, workspaceId]);
    if (!row) return null;
    try {
      const payload = JSON.parse(row.evidence_chain_json);
      return {
        questionId: row.interaction_id,
        workspaceId: row.workspace_id,
        question: row.question,
        answer: row.answer,
        evidenceChain: payload.evidenceChain,
        suggestedFollowUps: payload.suggestedFollowUps || [],
        confidence: row.confidence,
        freshness: payload.freshness || row.created_at,
        provenance: payload.provenance,
        answeredAt: row.created_at,
      };
    } catch {
      return null;
    }
  }

  // ==========================================================================
  // Insights
  // ==========================================================================

  public saveInsight(insight: ExecutiveInsight): void {
    const sql = `
      INSERT OR REPLACE INTO executive_insights
      (insight_id, workspace_id, category, fact_text, inference_text, estimate_text, assumption_text, confidence, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    this.db.execute(sql, [
      insight.insightId,
      insight.workspaceId,
      insight.category,
      JSON.stringify(insight.observedFacts),
      JSON.stringify(insight.inferences),
      JSON.stringify(insight.estimates),
      JSON.stringify(insight.assumptions),
      insight.observedFacts[0]?.confidence ?? 0.95,
      insight.createdAt,
    ]);
  }

  public listInsights(workspaceId: string): ExecutiveInsight[] {
    const sql = `
      SELECT * FROM executive_insights
      WHERE workspace_id = ?
      ORDER BY created_at DESC
      LIMIT 20
    `;
    const rows = this.db.query<any>(sql, [workspaceId]);
    return rows.map((r) => {
      let facts = [];
      let inferences = [];
      let estimates = [];
      let assumptions = [];
      try {
        facts = JSON.parse(r.fact_text);
      } catch {}
      try {
        inferences = JSON.parse(r.inference_text);
      } catch {}
      try {
        estimates = JSON.parse(r.estimate_text);
      } catch {}
      try {
        assumptions = JSON.parse(r.assumption_text);
      } catch {}

      return {
        insightId: r.insight_id,
        workspaceId: r.workspace_id,
        title: `Grounded Insight: ${r.category}`,
        category: r.category,
        summary: facts[0]?.statement || 'Executive insight',
        observedFacts: facts,
        inferences,
        estimates,
        assumptions,
        uncertaintyDescription: 'Observed variance within acceptable bounds.',
        recommendedNextStep: 'Review action item in DecisionEngine.',
        provenance: {
          sourceType: 'AGENT_DERIVED',
          provider: 'executive_insight_engine',
          integrationId: 'executive_insights',
          workspaceId: r.workspace_id,
          ingestedAt: r.created_at,
          schemaVersion: '3.14.0',
          checksum: `ck-${r.insight_id}`,
          isSimulatedOrDemo: r.workspace_id !== 'real',
        },
        createdAt: r.created_at,
      };
    });
  }
}
