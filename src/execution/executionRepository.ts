/**
 * PHASE 3.2 — EXECUTION & EXPERIMENT REPOSITORY
 *
 * Workspace-isolated SQLite persistence for Opportunities, Recommendations,
 * ApprovalRequests, ExecutionPlans, ExecutionRuns, Experiments, and ExecutionOutcomes.
 */

import type { DatabaseProvider } from '../data/database';
import type {
  ApprovalRequest,
  ExecutionOutcome,
  ExecutionPlan,
  ExecutionRun,
  Experiment,
  Opportunity,
  Recommendation,
} from './executionTypes';

export class ExecutionRepository {
  private readonly db: DatabaseProvider;

  constructor(db: DatabaseProvider) {
    this.db = db;
  }

  // ---------------------------------------------------------------------------
  // Opportunities
  // ---------------------------------------------------------------------------
  public saveOpportunity(opp: Opportunity): Opportunity {
    const provWithMeta = {
      ...opp.provenance,
      _ownerAgent: opp.ownerAgent || 'leads',
    };
    this.db.execute(
      `INSERT INTO execution_opportunities (
        opportunity_id, workspace_id, title, description, category, source,
        evidence_json, provenance_json, confidence, status, detected_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(opportunity_id) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        category = excluded.category,
        source = excluded.source,
        evidence_json = excluded.evidence_json,
        provenance_json = excluded.provenance_json,
        confidence = excluded.confidence,
        status = excluded.status,
        updated_at = excluded.updated_at`,
      [
        opp.opportunityId,
        opp.workspaceId,
        opp.title,
        opp.description,
        opp.category,
        opp.source,
        JSON.stringify(opp.evidence),
        JSON.stringify(provWithMeta),
        opp.confidence,
        opp.status,
        opp.detectedAt,
        opp.updatedAt,
      ]
    );
    return opp;
  }

  public getOpportunity(workspaceId: string, opportunityId: string): Opportunity | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM execution_opportunities WHERE workspace_id = ? AND opportunity_id = ?`,
      [workspaceId, opportunityId]
    );
    return row ? this.mapOpportunityRow(row) : null;
  }

  public listOpportunities(workspaceId: string, limit = 100): Opportunity[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM execution_opportunities WHERE workspace_id = ? ORDER BY detected_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapOpportunityRow(r));
  }

  private mapOpportunityRow(row: Record<string, any>): Opportunity {
    const rawProv = JSON.parse(String(row.provenance_json || '{}'));
    const ownerAgent = rawProv._ownerAgent;
    const { _ownerAgent, ...cleanProv } = rawProv;
    return {
      opportunityId: String(row.opportunity_id),
      workspaceId: String(row.workspace_id),
      title: String(row.title),
      description: String(row.description),
      category: row.category as Opportunity['category'],
      source: row.source as Opportunity['source'],
      evidence: JSON.parse(String(row.evidence_json || '[]')),
      provenance: cleanProv,
      confidence: Number(row.confidence),
      status: row.status as Opportunity['status'],
      detectedAt: String(row.detected_at),
      updatedAt: String(row.updated_at),
      ownerAgent: ownerAgent || undefined,
    };
  }

  // ---------------------------------------------------------------------------
  // Recommendations
  // ---------------------------------------------------------------------------
  public saveRecommendation(rec: Recommendation): Recommendation {
    const extendedProv = {
      ...rec.provenance,
      _meta: {
        reasoningSummary: rec.reasoningSummary,
        supportingEvidence: rec.supportingEvidence,
        requiredActions: rec.requiredActions,
        assumptions: rec.assumptions,
        version: rec.version ?? 1,
        ownerAgent: rec.ownerAgent,
        ragContextUsed: rec.ragContextUsed || [],
      },
    };
    this.db.execute(
      `INSERT INTO execution_recommendations (
        recommendation_id, opportunity_id, workspace_id, title, hypothesis,
        proposed_actions_json, expected_impact_json, required_resources_json,
        risks_json, confidence, provenance_json, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(recommendation_id) DO UPDATE SET
        title = excluded.title,
        hypothesis = excluded.hypothesis,
        proposed_actions_json = excluded.proposed_actions_json,
        expected_impact_json = excluded.expected_impact_json,
        required_resources_json = excluded.required_resources_json,
        risks_json = excluded.risks_json,
        confidence = excluded.confidence,
        provenance_json = excluded.provenance_json,
        status = excluded.status,
        updated_at = excluded.updated_at`,
      [
        rec.recommendationId,
        rec.opportunityId,
        rec.workspaceId,
        rec.title,
        rec.hypothesis,
        JSON.stringify(rec.proposedActions),
        JSON.stringify(rec.expectedImpactRange),
        JSON.stringify(rec.requiredResources),
        JSON.stringify(rec.risks),
        rec.confidence,
        JSON.stringify(extendedProv),
        rec.status,
        rec.createdAt,
        rec.updatedAt,
      ]
    );
    return rec;
  }

  public getRecommendation(workspaceId: string, recommendationId: string): Recommendation | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM execution_recommendations WHERE workspace_id = ? AND recommendation_id = ?`,
      [workspaceId, recommendationId]
    );
    return row ? this.mapRecommendationRow(row) : null;
  }

  public listRecommendations(workspaceId: string, opportunityId?: string): Recommendation[] {
    const rows = opportunityId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM execution_recommendations WHERE workspace_id = ? AND opportunity_id = ? ORDER BY created_at DESC`,
          [workspaceId, opportunityId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM execution_recommendations WHERE workspace_id = ? ORDER BY created_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => this.mapRecommendationRow(r));
  }

  private mapRecommendationRow(row: Record<string, any>): Recommendation {
    const rawProv = JSON.parse(String(row.provenance_json || '{}'));
    const meta = rawProv._meta || {};
    const { _meta, ...cleanProv } = rawProv;
    const proposedActions: string[] = JSON.parse(String(row.proposed_actions_json || '[]'));
    return {
      recommendationId: String(row.recommendation_id),
      opportunityId: String(row.opportunity_id),
      workspaceId: String(row.workspace_id),
      title: String(row.title),
      reasoningSummary: String(meta.reasoningSummary || row.hypothesis),
      hypothesis: String(row.hypothesis),
      supportingEvidence: Array.isArray(meta.supportingEvidence) ? meta.supportingEvidence : [],
      proposedActions,
      requiredActions: Array.isArray(meta.requiredActions) ? meta.requiredActions : proposedActions,
      assumptions: Array.isArray(meta.assumptions)
        ? meta.assumptions
        : ['Baseline telemetry remains stable during intervention window'],
      expectedImpactRange: JSON.parse(String(row.expected_impact_json || '{}')),
      requiredResources: JSON.parse(String(row.required_resources_json || '[]')),
      risks: JSON.parse(String(row.risks_json || '[]')),
      confidence: Number(row.confidence),
      provenance: cleanProv,
      status: row.status as Recommendation['status'],
      version: Number(meta.version ?? 1),
      ownerAgent: meta.ownerAgent || undefined,
      ragContextUsed: Array.isArray(meta.ragContextUsed) ? meta.ragContextUsed : [],
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  // ---------------------------------------------------------------------------
  // Approvals
  // ---------------------------------------------------------------------------
  public saveApprovalRequest(req: ApprovalRequest): ApprovalRequest {
    const encodedNotes = JSON.stringify({
      notes: req.decisionNotes,
      targetVersion: req.targetVersion ?? 1,
      idempotencyKey: req.idempotencyKey ?? null,
    });
    this.db.execute(
      `INSERT INTO execution_approvals (
        approval_id, workspace_id, target_type, target_id, opportunity_id,
        recommendation_id, plan_id, experiment_id, requested_by_user_id,
        status, decision_by_user_id, decision_role, decision_notes,
        requested_at, decided_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(approval_id) DO UPDATE SET
        status = excluded.status,
        decision_by_user_id = excluded.decision_by_user_id,
        decision_role = excluded.decision_role,
        decision_notes = excluded.decision_notes,
        decided_at = excluded.decided_at`,
      [
        req.approvalId,
        req.workspaceId,
        req.targetType,
        req.targetId,
        req.opportunityId,
        req.recommendationId || null,
        req.planId || null,
        req.experimentId || null,
        req.requestedByUserId,
        req.status,
        req.decisionByUserId,
        req.decisionRole,
        encodedNotes,
        req.requestedAt,
        req.decidedAt,
      ]
    );
    return req;
  }

  public getApprovalRequest(workspaceId: string, approvalId: string): ApprovalRequest | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM execution_approvals WHERE workspace_id = ? AND approval_id = ?`,
      [workspaceId, approvalId]
    );
    return row ? this.mapApprovalRow(row) : null;
  }

  public findApprovalByTarget(
    workspaceId: string,
    targetType: ApprovalRequest['targetType'],
    targetId: string
  ): ApprovalRequest | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM execution_approvals WHERE workspace_id = ? AND target_type = ? AND target_id = ? ORDER BY requested_at DESC LIMIT 1`,
      [workspaceId, targetType, targetId]
    );
    return row ? this.mapApprovalRow(row) : null;
  }

  public listApprovals(workspaceId: string): ApprovalRequest[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM execution_approvals WHERE workspace_id = ? ORDER BY requested_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapApprovalRow(r));
  }

  private mapApprovalRow(row: Record<string, any>): ApprovalRequest {
    let notes: string | null = row.decision_notes ? String(row.decision_notes) : null;
    let targetVersion = 1;
    let idempotencyKey: string | null = null;
    if (notes && notes.startsWith('{')) {
      try {
        const parsed = JSON.parse(notes);
        notes = parsed.notes ?? null;
        targetVersion = Number(parsed.targetVersion ?? 1);
        idempotencyKey = parsed.idempotencyKey ?? null;
      } catch {
        // Fallback to raw string
      }
    }
    return {
      approvalId: String(row.approval_id),
      workspaceId: String(row.workspace_id),
      targetType: row.target_type as ApprovalRequest['targetType'],
      targetId: String(row.target_id),
      targetVersion,
      opportunityId: String(row.opportunity_id),
      recommendationId: row.recommendation_id ? String(row.recommendation_id) : undefined,
      planId: row.plan_id ? String(row.plan_id) : undefined,
      experimentId: row.experiment_id ? String(row.experiment_id) : undefined,
      requestedByUserId: String(row.requested_by_user_id),
      status: row.status as ApprovalRequest['status'],
      decisionByUserId: row.decision_by_user_id ? String(row.decision_by_user_id) : null,
      decisionRole: row.decision_role ? String(row.decision_role) : null,
      decisionNotes: notes,
      idempotencyKey,
      requestedAt: String(row.requested_at),
      decidedAt: row.decided_at ? String(row.decided_at) : null,
    };
  }

  // ---------------------------------------------------------------------------
  // Execution Plans
  // ---------------------------------------------------------------------------
  public saveExecutionPlan(plan: ExecutionPlan): ExecutionPlan {
    const extendedProv = {
      ...plan.provenance,
      _planMeta: {
        executionMode: plan.executionMode || 'INTERNAL',
        version: plan.version ?? 1,
        dependencies: plan.dependencies || [],
        estimatedDuration: plan.estimatedDuration || '14 days',
        requiredApprovals: plan.requiredApprovals || ['execution:approve'],
        rollbackPlan: plan.rollbackPlan || 'Revert cohort configuration to baseline',
        successCriteria: plan.successCriteria || [],
        ragContextCitations: plan.ragContextCitations || [],
        approvedVersion: plan.approvedVersion ?? 1,
      },
    };
    this.db.execute(
      `INSERT INTO execution_plans (
        plan_id, workspace_id, opportunity_id, recommendation_id, title, summary,
        status, steps_json, approval_id, approved_by_user_id, created_by_user_id,
        provenance_json, created_at, updated_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(plan_id) DO UPDATE SET
        title = excluded.title,
        summary = excluded.summary,
        status = excluded.status,
        steps_json = excluded.steps_json,
        approval_id = excluded.approval_id,
        approved_by_user_id = excluded.approved_by_user_id,
        provenance_json = excluded.provenance_json,
        updated_at = excluded.updated_at,
        completed_at = excluded.completed_at`,
      [
        plan.planId,
        plan.workspaceId,
        plan.opportunityId,
        plan.recommendationId,
        plan.title,
        plan.summary,
        plan.status,
        JSON.stringify(plan.steps),
        plan.approvalId,
        plan.approvedByUserId,
        plan.createdByUserId,
        JSON.stringify(extendedProv),
        plan.createdAt,
        plan.updatedAt,
        plan.completedAt,
      ]
    );
    return plan;
  }

  public getExecutionPlan(workspaceId: string, planId: string): ExecutionPlan | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM execution_plans WHERE workspace_id = ? AND plan_id = ?`,
      [workspaceId, planId]
    );
    return row ? this.mapPlanRow(row) : null;
  }

  public listExecutionPlans(workspaceId: string): ExecutionPlan[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM execution_plans WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapPlanRow(r));
  }

  private mapPlanRow(row: Record<string, any>): ExecutionPlan {
    const rawProv = JSON.parse(String(row.provenance_json || '{}'));
    const meta = rawProv._planMeta || {};
    const { _planMeta, ...cleanProv } = rawProv;
    return {
      planId: String(row.plan_id),
      workspaceId: String(row.workspace_id),
      opportunityId: String(row.opportunity_id),
      recommendationId: String(row.recommendation_id),
      title: String(row.title),
      summary: String(row.summary),
      executionMode: (meta.executionMode || 'INTERNAL') as ExecutionPlan['executionMode'],
      status: row.status as ExecutionPlan['status'],
      version: Number(meta.version ?? 1),
      steps: JSON.parse(String(row.steps_json || '[]')),
      dependencies: Array.isArray(meta.dependencies) ? meta.dependencies : [],
      estimatedDuration: String(meta.estimatedDuration || '14 days'),
      requiredApprovals: Array.isArray(meta.requiredApprovals)
        ? meta.requiredApprovals
        : ['execution:approve'],
      rollbackPlan: String(meta.rollbackPlan || 'Revert cohort configuration to baseline'),
      successCriteria: Array.isArray(meta.successCriteria) ? meta.successCriteria : [],
      ragContextCitations: Array.isArray(meta.ragContextCitations)
        ? meta.ragContextCitations
        : [],
      approvalId: row.approval_id ? String(row.approval_id) : null,
      approvedByUserId: row.approved_by_user_id ? String(row.approved_by_user_id) : null,
      approvedVersion:
        meta.approvedVersion !== undefined ? Number(meta.approvedVersion) : 1,
      createdByUserId: String(row.created_by_user_id),
      provenance: cleanProv,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      completedAt: row.completed_at ? String(row.completed_at) : null,
    };
  }

  // ---------------------------------------------------------------------------
  // Execution Runs
  // ---------------------------------------------------------------------------
  public saveExecutionRun(run: ExecutionRun): ExecutionRun {
    this.db.execute(
      `INSERT INTO execution_runs (
        run_id, workspace_id, plan_id, opportunity_id, recommendation_id,
        execution_mode, status, idempotency_key, auditor_verdict, auditor_reason,
        external_classification, triggered_by_user_id, started_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(run_id) DO UPDATE SET
        status = excluded.status,
        auditor_verdict = excluded.auditor_verdict,
        auditor_reason = excluded.auditor_reason,
        external_classification = excluded.external_classification,
        completed_at = excluded.completed_at`,
      [
        run.runId,
        run.workspaceId,
        run.planId,
        run.opportunityId,
        run.recommendationId,
        run.executionMode,
        run.status,
        run.idempotencyKey,
        run.auditorVerdict,
        run.auditorReason || null,
        run.externalExecutionClassification,
        run.triggeredByUserId,
        run.startedAt,
        run.completedAt,
      ]
    );
    return run;
  }

  public findExecutionRunByIdempotencyKey(
    workspaceId: string,
    planId: string,
    idempotencyKey: string
  ): ExecutionRun | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM execution_runs WHERE workspace_id = ? AND plan_id = ? AND idempotency_key = ? LIMIT 1`,
      [workspaceId, planId, idempotencyKey]
    );
    return row ? this.mapExecutionRunRow(row) : null;
  }

  public listExecutionRuns(workspaceId: string, planId?: string): ExecutionRun[] {
    const rows = planId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM execution_runs WHERE workspace_id = ? AND plan_id = ? ORDER BY started_at DESC`,
          [workspaceId, planId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM execution_runs WHERE workspace_id = ? ORDER BY started_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => this.mapExecutionRunRow(r));
  }

  private mapExecutionRunRow(row: Record<string, any>): ExecutionRun {
    return {
      runId: String(row.run_id),
      workspaceId: String(row.workspace_id),
      planId: String(row.plan_id),
      opportunityId: String(row.opportunity_id),
      recommendationId: String(row.recommendation_id),
      executionMode: row.execution_mode as ExecutionRun['executionMode'],
      status: row.status as ExecutionRun['status'],
      idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : null,
      auditorVerdict: row.auditor_verdict as ExecutionRun['auditorVerdict'],
      auditorReason: row.auditor_reason ? String(row.auditor_reason) : null,
      externalExecutionClassification:
        row.external_classification as ExecutionRun['externalExecutionClassification'],
      triggeredByUserId: String(row.triggered_by_user_id),
      startedAt: String(row.started_at),
      completedAt: row.completed_at ? String(row.completed_at) : null,
    };
  }

  // ---------------------------------------------------------------------------
  // Experiments
  // ---------------------------------------------------------------------------
  public saveExperiment(exp: Experiment): Experiment {
    this.db.execute(
      `INSERT INTO execution_experiments (
        experiment_id, workspace_id, opportunity_id, recommendation_id, plan_id,
        name, hypothesis, control_summary, variant_summary, status,
        primary_metric_name, minimum_sample_size, metrics_json,
        approved_by_user_id, started_at, completed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(experiment_id) DO UPDATE SET
        status = excluded.status,
        metrics_json = excluded.metrics_json,
        approved_by_user_id = excluded.approved_by_user_id,
        started_at = excluded.started_at,
        completed_at = excluded.completed_at,
        updated_at = excluded.updated_at`,
      [
        exp.experimentId,
        exp.workspaceId,
        exp.opportunityId,
        exp.recommendationId,
        exp.planId,
        exp.name,
        exp.hypothesis,
        exp.controlSummary,
        exp.variantSummary,
        exp.status,
        exp.primaryMetricName,
        exp.minimumSampleSize,
        JSON.stringify(exp.metrics),
        exp.approvedByUserId,
        exp.startedAt,
        exp.completedAt,
        exp.createdAt,
        exp.updatedAt,
      ]
    );
    return exp;
  }

  public getExperiment(workspaceId: string, experimentId: string): Experiment | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM execution_experiments WHERE workspace_id = ? AND experiment_id = ?`,
      [workspaceId, experimentId]
    );
    return row ? this.mapExperimentRow(row) : null;
  }

  public listExperiments(workspaceId: string): Experiment[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM execution_experiments WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapExperimentRow(r));
  }

  private mapExperimentRow(row: Record<string, any>): Experiment {
    return {
      experimentId: String(row.experiment_id),
      workspaceId: String(row.workspace_id),
      opportunityId: String(row.opportunity_id),
      recommendationId: String(row.recommendation_id),
      planId: String(row.plan_id),
      name: String(row.name),
      hypothesis: String(row.hypothesis),
      controlSummary: String(row.control_summary),
      variantSummary: String(row.variant_summary),
      status: row.status as Experiment['status'],
      primaryMetricName: String(row.primary_metric_name),
      successThresholdPercent: 10,
      durationDays: 14,
      minimumSampleSize: Number(row.minimum_sample_size),
      metrics: JSON.parse(String(row.metrics_json || '[]')),
      approvedByUserId: row.approved_by_user_id ? String(row.approved_by_user_id) : null,
      startedAt: row.started_at ? String(row.started_at) : null,
      completedAt: row.completed_at ? String(row.completed_at) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  // ---------------------------------------------------------------------------
  // Execution Outcomes (Results + Evaluations + Memory Links)
  // ---------------------------------------------------------------------------
  public saveOutcome(outcome: ExecutionOutcome): ExecutionOutcome {
    this.db.execute(
      `INSERT INTO execution_outcomes (
        outcome_id, workspace_id, opportunity_id, recommendation_id, plan_id,
        experiment_id, result_json, evaluation_json, memory_promoted, memory_id, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(outcome_id) DO UPDATE SET
        result_json = excluded.result_json,
        evaluation_json = excluded.evaluation_json,
        memory_promoted = excluded.memory_promoted,
        memory_id = excluded.memory_id,
        recorded_at = excluded.recorded_at`,
      [
        outcome.outcomeId,
        outcome.workspaceId,
        outcome.opportunityId,
        outcome.recommendationId,
        outcome.planId,
        outcome.experimentId,
        JSON.stringify(outcome.result),
        JSON.stringify(outcome.evaluation),
        outcome.memoryPromoted ? 1 : 0,
        outcome.memoryId,
        outcome.recordedAt,
      ]
    );
    return outcome;
  }

  public getOutcomeByExperiment(workspaceId: string, experimentId: string): ExecutionOutcome | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM execution_outcomes WHERE workspace_id = ? AND experiment_id = ? ORDER BY recorded_at DESC LIMIT 1`,
      [workspaceId, experimentId]
    );
    return row ? this.mapOutcomeRow(row) : null;
  }

  public listOutcomes(workspaceId: string): ExecutionOutcome[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM execution_outcomes WHERE workspace_id = ? ORDER BY recorded_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapOutcomeRow(r));
  }

  private mapOutcomeRow(row: Record<string, any>): ExecutionOutcome {
    return {
      outcomeId: String(row.outcome_id),
      workspaceId: String(row.workspace_id),
      opportunityId: String(row.opportunity_id),
      recommendationId: String(row.recommendation_id),
      planId: String(row.plan_id),
      experimentId: String(row.experiment_id),
      result: JSON.parse(String(row.result_json)),
      evaluation: JSON.parse(String(row.evaluation_json)),
      memoryPromoted: Number(row.memory_promoted) === 1,
      memoryId: row.memory_id ? String(row.memory_id) : null,
      recordedAt: String(row.recorded_at),
    };
  }
}
