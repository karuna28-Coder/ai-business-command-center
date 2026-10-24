/**
 * PHASE 3.3 — DECISION INTELLIGENCE REPOSITORY
 *
 * Workspace-isolated SQLite persistence for:
 * - Signals (`decision_signals`)
 * - Insights (`decision_insights`)
 * - DecisionRecords (`decision_records`)
 * - DecisionOutcomeLearnings (`decision_learnings`)
 */

import type { DatabaseProvider } from '../data/database';
import type {
  DecisionApprovalAuditRecord,
  DecisionContradiction,
  DecisionEvidenceItem,
  DecisionOutcomeLearning,
  DecisionRecord,
  Insight,
  Signal,
} from './decisionTypes';

export class DecisionRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public runInTransaction<T>(fn: () => T): T {
    return this.db.transaction(fn);
  }

  // ---------------------------------------------------------------------------
  // 1. Signals
  // ---------------------------------------------------------------------------
  public saveSignal(signal: Signal): Signal {
    this.db.execute(
      `INSERT INTO decision_signals (
        signal_id, workspace_id, signal_type, detector_category, title, description,
        source, evidence_json, observed_value, baseline_value, delta, delta_percent,
        zero_denominator_guard, direction, detected_at, provenance_json,
        confidence, severity, status, owner_agent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(signal_id) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        evidence_json = excluded.evidence_json,
        observed_value = excluded.observed_value,
        baseline_value = excluded.baseline_value,
        delta = excluded.delta,
        delta_percent = excluded.delta_percent,
        zero_denominator_guard = excluded.zero_denominator_guard,
        direction = excluded.direction,
        provenance_json = excluded.provenance_json,
        confidence = excluded.confidence,
        severity = excluded.severity,
        status = excluded.status,
        owner_agent = excluded.owner_agent`,
      [
        signal.signalId,
        signal.workspaceId,
        signal.signalType,
        signal.detectorCategory,
        signal.title,
        signal.description,
        signal.source,
        JSON.stringify(signal.evidence),
        signal.observedValue,
        signal.baselineValue,
        signal.delta,
        signal.deltaPercent,
        signal.zeroDenominatorGuard ? 1 : 0,
        signal.direction,
        signal.detectedAt,
        JSON.stringify(signal.provenance),
        signal.confidence,
        signal.severity,
        signal.status,
        signal.ownerAgent,
      ]
    );
    this.db.execute(
      `INSERT INTO business_signals (
        signal_id, workspace_id, signal_type, detector_category, title, description,
        source, observed_value, baseline_value, delta, delta_percent,
        zero_denominator_guard, direction, detected_at, provenance_json,
        confidence, severity, status, owner_agent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(signal_id) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        observed_value = excluded.observed_value,
        baseline_value = excluded.baseline_value,
        delta = excluded.delta,
        delta_percent = excluded.delta_percent,
        zero_denominator_guard = excluded.zero_denominator_guard,
        direction = excluded.direction,
        provenance_json = excluded.provenance_json,
        confidence = excluded.confidence,
        severity = excluded.severity,
        status = excluded.status,
        owner_agent = excluded.owner_agent`,
      [
        signal.signalId,
        signal.workspaceId,
        signal.signalType,
        signal.detectorCategory,
        signal.title,
        signal.description,
        signal.source,
        signal.observedValue,
        signal.baselineValue,
        signal.delta,
        signal.deltaPercent,
        signal.zeroDenominatorGuard ? 1 : 0,
        signal.direction,
        signal.detectedAt,
        JSON.stringify(signal.provenance),
        signal.confidence,
        signal.severity,
        signal.status,
        signal.ownerAgent,
      ]
    );
    this.syncNormalizedEvidence(signal.workspaceId, 'SIGNAL', signal.signalId, signal.evidence);
    return this.getSignal(signal.workspaceId, signal.signalId)!;
  }

  public getSignal(workspaceId: string, signalId: string): Signal | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM decision_signals WHERE workspace_id = ? AND signal_id = ?`,
      [workspaceId, signalId]
    );
    return row ? this.mapSignalRow(row) : null;
  }

  public listSignals(workspaceId: string): Signal[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM decision_signals WHERE workspace_id = ? ORDER BY detected_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapSignalRow(r));
  }

  private mapSignalRow(r: Record<string, any>): Signal {
    return {
      signalId: String(r.signal_id),
      workspaceId: String(r.workspace_id),
      signalType: r.signal_type,
      detectorCategory: r.detector_category,
      title: String(r.title),
      description: String(r.description),
      source: String(r.source),
      evidence: JSON.parse(String(r.evidence_json || '[]')),
      observedValue:
        r.observed_value === null || r.observed_value === undefined
          ? null
          : Number(r.observed_value),
      baselineValue:
        r.baseline_value === null || r.baseline_value === undefined
          ? null
          : Number(r.baseline_value),
      delta: r.delta === null || r.delta === undefined ? null : Number(r.delta),
      deltaPercent:
        r.delta_percent === null || r.delta_percent === undefined
          ? null
          : Number(r.delta_percent),
      zeroDenominatorGuard: Boolean(r.zero_denominator_guard),
      direction: r.direction,
      detectedAt: String(r.detected_at),
      provenance: JSON.parse(String(r.provenance_json)),
      confidence: Number(r.confidence),
      severity: r.severity,
      status: r.status,
      ownerAgent: r.owner_agent,
    };
  }

  // ---------------------------------------------------------------------------
  // 2. Insights
  // ---------------------------------------------------------------------------
  public saveInsight(insight: Insight): Insight {
    this.db.execute(
      `INSERT INTO decision_insights (
        insight_id, workspace_id, title, what_is_happening, why_it_is_happening,
        category, signal_ids_json, evidence_json, counter_evidence_json,
        rag_citations_json, memory_ids_json, confidence, uncertainty_notes_json,
        impact_severity, status, owner_agent, provenance_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(insight_id) DO UPDATE SET
        title = excluded.title,
        what_is_happening = excluded.what_is_happening,
        why_it_is_happening = excluded.why_it_is_happening,
        category = excluded.category,
        signal_ids_json = excluded.signal_ids_json,
        evidence_json = excluded.evidence_json,
        counter_evidence_json = excluded.counter_evidence_json,
        rag_citations_json = excluded.rag_citations_json,
        memory_ids_json = excluded.memory_ids_json,
        confidence = excluded.confidence,
        uncertainty_notes_json = excluded.uncertainty_notes_json,
        impact_severity = excluded.impact_severity,
        status = excluded.status,
        owner_agent = excluded.owner_agent,
        provenance_json = excluded.provenance_json,
        updated_at = excluded.updated_at`,
      [
        insight.insightId,
        insight.workspaceId,
        insight.title,
        insight.whatIsHappening,
        insight.whyItIsHappening,
        insight.category,
        JSON.stringify(insight.signalIds),
        JSON.stringify(insight.evidence),
        JSON.stringify(insight.counterEvidence),
        JSON.stringify(insight.ragCitations),
        JSON.stringify(insight.memoryIds),
        insight.confidence,
        JSON.stringify(insight.uncertaintyNotes),
        insight.impactSeverity,
        insight.status,
        insight.ownerAgent,
        JSON.stringify(insight.provenance),
        insight.createdAt,
        insight.updatedAt,
      ]
    );
    this.db.execute(
      `INSERT INTO business_insights (
        insight_id, workspace_id, title, what_is_happening, why_it_is_happening,
        category, signal_ids_json, rag_citations_json, memory_ids_json,
        confidence, uncertainty_notes_json, impact_severity, status,
        owner_agent, provenance_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(insight_id) DO UPDATE SET
        title = excluded.title,
        what_is_happening = excluded.what_is_happening,
        why_it_is_happening = excluded.why_it_is_happening,
        category = excluded.category,
        signal_ids_json = excluded.signal_ids_json,
        rag_citations_json = excluded.rag_citations_json,
        memory_ids_json = excluded.memory_ids_json,
        confidence = excluded.confidence,
        uncertainty_notes_json = excluded.uncertainty_notes_json,
        impact_severity = excluded.impact_severity,
        status = excluded.status,
        owner_agent = excluded.owner_agent,
        provenance_json = excluded.provenance_json,
        updated_at = excluded.updated_at`,
      [
        insight.insightId,
        insight.workspaceId,
        insight.title,
        insight.whatIsHappening,
        insight.whyItIsHappening,
        insight.category,
        JSON.stringify(insight.signalIds),
        JSON.stringify(insight.ragCitations),
        JSON.stringify(insight.memoryIds),
        insight.confidence,
        JSON.stringify(insight.uncertaintyNotes),
        insight.impactSeverity,
        insight.status,
        insight.ownerAgent,
        JSON.stringify(insight.provenance),
        insight.createdAt,
        insight.updatedAt,
      ]
    );
    this.syncNormalizedEvidence(insight.workspaceId, 'INSIGHT', insight.insightId, insight.evidence);
    return this.getInsight(insight.workspaceId, insight.insightId)!;
  }

  public getInsight(workspaceId: string, insightId: string): Insight | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM decision_insights WHERE workspace_id = ? AND insight_id = ?`,
      [workspaceId, insightId]
    );
    return row ? this.mapInsightRow(row) : null;
  }

  public listInsights(workspaceId: string): Insight[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM decision_insights WHERE workspace_id = ? ORDER BY updated_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapInsightRow(r));
  }

  private mapInsightRow(r: Record<string, any>): Insight {
    return {
      insightId: String(r.insight_id),
      workspaceId: String(r.workspace_id),
      title: String(r.title),
      whatIsHappening: String(r.what_is_happening),
      whyItIsHappening: String(r.why_it_is_happening),
      category: r.category,
      signalIds: JSON.parse(String(r.signal_ids_json || '[]')),
      evidence: JSON.parse(String(r.evidence_json || '[]')),
      counterEvidence: JSON.parse(String(r.counter_evidence_json || '[]')),
      ragCitations: JSON.parse(String(r.rag_citations_json || '[]')),
      memoryIds: JSON.parse(String(r.memory_ids_json || '[]')),
      confidence: Number(r.confidence),
      uncertaintyNotes: JSON.parse(String(r.uncertainty_notes_json || '[]')),
      impactSeverity: r.impact_severity,
      status: r.status,
      ownerAgent: r.owner_agent,
      provenance: JSON.parse(String(r.provenance_json)),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ---------------------------------------------------------------------------
  // 3. Decision Records
  // ---------------------------------------------------------------------------
  public saveDecision(decision: DecisionRecord): DecisionRecord {
    this.db.execute(
      `INSERT INTO decision_records (
        decision_id, workspace_id, version, title, problem_statement, root_cause_diagnosis,
        signal_ids_json, insight_ids_json, opportunity_id, recommendation_id, plan_id,
        experiment_id, evidence_json, evidence_sufficiency, options_json,
        recommended_option_id, selected_option_id, assumptions_json, risk_assessment_json,
        score_json, approval_required, required_approval_role, approval_status,
        approved_version, decided_by_user_id, decided_by_role, decision_notes,
        idempotency_key, measurement_plan_json, status, owner_agent,
        contributing_agents_json, provenance_json, created_at, updated_at, decided_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(decision_id) DO UPDATE SET
        version = excluded.version,
        title = excluded.title,
        problem_statement = excluded.problem_statement,
        root_cause_diagnosis = excluded.root_cause_diagnosis,
        signal_ids_json = excluded.signal_ids_json,
        insight_ids_json = excluded.insight_ids_json,
        opportunity_id = excluded.opportunity_id,
        recommendation_id = excluded.recommendation_id,
        plan_id = excluded.plan_id,
        experiment_id = excluded.experiment_id,
        evidence_json = excluded.evidence_json,
        evidence_sufficiency = excluded.evidence_sufficiency,
        options_json = excluded.options_json,
        recommended_option_id = excluded.recommended_option_id,
        selected_option_id = excluded.selected_option_id,
        assumptions_json = excluded.assumptions_json,
        risk_assessment_json = excluded.risk_assessment_json,
        score_json = excluded.score_json,
        approval_required = excluded.approval_required,
        required_approval_role = excluded.required_approval_role,
        approval_status = excluded.approval_status,
        approved_version = excluded.approved_version,
        decided_by_user_id = excluded.decided_by_user_id,
        decided_by_role = excluded.decided_by_role,
        decision_notes = excluded.decision_notes,
        idempotency_key = excluded.idempotency_key,
        measurement_plan_json = excluded.measurement_plan_json,
        status = excluded.status,
        owner_agent = excluded.owner_agent,
        contributing_agents_json = excluded.contributing_agents_json,
        provenance_json = excluded.provenance_json,
        updated_at = excluded.updated_at,
        decided_at = excluded.decided_at`,
      [
        decision.decisionId,
        decision.workspaceId,
        decision.version,
        decision.title,
        decision.problemStatement,
        decision.rootCauseDiagnosis,
        JSON.stringify(decision.signalIds),
        JSON.stringify(decision.insightIds),
        decision.opportunityId,
        decision.recommendationId,
        decision.planId,
        decision.experimentId,
        JSON.stringify(decision.evidence),
        decision.evidenceSufficiency,
        JSON.stringify(decision.options),
        decision.recommendedOptionId,
        decision.selectedOptionId,
        JSON.stringify(decision.assumptions),
        JSON.stringify(decision.riskAssessment),
        JSON.stringify(decision.score),
        decision.approvalRequired ? 1 : 0,
        decision.requiredApprovalRole,
        decision.approvalStatus,
        decision.approvedVersion,
        decision.decidedByUserId,
        decision.decidedByRole,
        decision.decisionNotes,
        decision.idempotencyKey,
        JSON.stringify(decision.measurementPlan),
        decision.status,
        decision.ownerAgent,
        JSON.stringify(decision.contributingAgents),
        JSON.stringify(decision.provenance),
        decision.createdAt,
        decision.updatedAt,
        decision.decidedAt,
      ]
    );
    this.db.execute(
      `INSERT INTO decisions (
        decision_id, workspace_id, version, title, problem_statement, root_cause_diagnosis,
        signal_ids_json, insight_ids_json, opportunity_id, recommendation_id, plan_id,
        experiment_id, evidence_sufficiency, recommended_option_id, selected_option_id,
        score_json, approval_required, required_approval_role, approval_status,
        approved_version, decided_by_user_id, decided_by_role, decision_notes,
        idempotency_key, measurement_plan_json, status, owner_agent,
        provenance_json, created_at, updated_at, decided_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(decision_id) DO UPDATE SET
        version = excluded.version,
        title = excluded.title,
        problem_statement = excluded.problem_statement,
        root_cause_diagnosis = excluded.root_cause_diagnosis,
        signal_ids_json = excluded.signal_ids_json,
        insight_ids_json = excluded.insight_ids_json,
        opportunity_id = excluded.opportunity_id,
        recommendation_id = excluded.recommendation_id,
        plan_id = excluded.plan_id,
        experiment_id = excluded.experiment_id,
        evidence_sufficiency = excluded.evidence_sufficiency,
        recommended_option_id = excluded.recommended_option_id,
        selected_option_id = excluded.selected_option_id,
        score_json = excluded.score_json,
        approval_required = excluded.approval_required,
        required_approval_role = excluded.required_approval_role,
        approval_status = excluded.approval_status,
        approved_version = excluded.approved_version,
        decided_by_user_id = excluded.decided_by_user_id,
        decided_by_role = excluded.decided_by_role,
        decision_notes = excluded.decision_notes,
        idempotency_key = excluded.idempotency_key,
        measurement_plan_json = excluded.measurement_plan_json,
        status = excluded.status,
        owner_agent = excluded.owner_agent,
        provenance_json = excluded.provenance_json,
        updated_at = excluded.updated_at,
        decided_at = excluded.decided_at`,
      [
        decision.decisionId,
        decision.workspaceId,
        decision.version,
        decision.title,
        decision.problemStatement,
        decision.rootCauseDiagnosis,
        JSON.stringify(decision.signalIds),
        JSON.stringify(decision.insightIds),
        decision.opportunityId,
        decision.recommendationId,
        decision.planId,
        decision.experimentId,
        decision.evidenceSufficiency,
        decision.recommendedOptionId,
        decision.selectedOptionId,
        JSON.stringify(decision.score),
        decision.approvalRequired ? 1 : 0,
        decision.requiredApprovalRole,
        decision.approvalStatus,
        decision.approvedVersion,
        decision.decidedByUserId,
        decision.decidedByRole,
        decision.decisionNotes,
        decision.idempotencyKey,
        JSON.stringify(decision.measurementPlan),
        decision.status,
        decision.ownerAgent,
        JSON.stringify(decision.provenance),
        decision.createdAt,
        decision.updatedAt,
        decision.decidedAt,
      ]
    );

    // Sync normalized decision_options
    for (const opt of decision.options) {
      this.db.execute(
        `INSERT INTO decision_options (
          option_id, decision_id, workspace_id, title, description,
          action_type, execution_mode, expected_benefit_json, assumptions_json,
          required_approvals_json, estimated_effort_days, reversibility, score_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(option_id) DO UPDATE SET
          title = excluded.title,
          description = excluded.description,
          action_type = excluded.action_type,
          execution_mode = excluded.execution_mode,
          expected_benefit_json = excluded.expected_benefit_json,
          assumptions_json = excluded.assumptions_json,
          required_approvals_json = excluded.required_approvals_json,
          estimated_effort_days = excluded.estimated_effort_days,
          reversibility = excluded.reversibility,
          score_json = excluded.score_json`,
        [
          opt.optionId,
          decision.decisionId,
          decision.workspaceId,
          opt.title,
          opt.description,
          opt.actionType,
          opt.executionMode,
          JSON.stringify(opt.expectedBenefitRange),
          JSON.stringify(opt.assumptions),
          JSON.stringify(opt.requiredApprovals),
          opt.estimatedEffortDays,
          opt.reversibility,
          JSON.stringify(opt.score),
        ]
      );
    }

    // Sync normalized decision_evidence
    this.syncNormalizedEvidence(
      decision.workspaceId,
      'DECISION',
      decision.decisionId,
      decision.evidence
    );

    // Sync normalized decision_risks
    for (const r of decision.riskAssessment.items) {
      const rowId = `drsk-${decision.decisionId}-${r.riskId}`;
      this.db.execute(
        `INSERT INTO decision_risks (
          row_id, risk_id, decision_id, workspace_id, category, severity,
          probability, description, mitigation, blocks_approval, auditor_verdict
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(row_id) DO UPDATE SET
          severity = excluded.severity,
          probability = excluded.probability,
          description = excluded.description,
          mitigation = excluded.mitigation,
          blocks_approval = excluded.blocks_approval,
          auditor_verdict = excluded.auditor_verdict`,
        [
          rowId,
          r.riskId,
          decision.decisionId,
          decision.workspaceId,
          r.category,
          r.severity,
          r.probability,
          r.description,
          r.mitigation,
          r.blocksApproval ? 1 : 0,
          decision.riskAssessment.auditorVerdict,
        ]
      );
    }

    // Sync normalized decision_assumptions
    for (let idx = 0; idx < decision.assumptions.length; idx++) {
      const stmt = decision.assumptions[idx];
      const assumptionId = `asm-${decision.decisionId}-${idx + 1}`;
      const status = stmt.toLowerCase().includes('[invalidated]')
        ? 'INVALIDATED'
        : decision.evidenceSufficiency === 'INSUFFICIENT_NO_DATA'
        ? 'UNVERIFIED'
        : 'VALID';
      this.db.execute(
        `INSERT INTO decision_assumptions (
          assumption_id, decision_id, workspace_id, statement, status, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(assumption_id) DO UPDATE SET
          statement = excluded.statement,
          status = excluded.status,
          updated_at = excluded.updated_at`,
        [
          assumptionId,
          decision.decisionId,
          decision.workspaceId,
          stmt,
          status,
          decision.updatedAt,
        ]
      );
    }

    return this.getDecision(decision.workspaceId, decision.decisionId)!;
  }

  public getDecision(workspaceId: string, decisionId: string): DecisionRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM decision_records WHERE workspace_id = ? AND decision_id = ?`,
      [workspaceId, decisionId]
    );
    return row ? this.mapDecisionRow(row) : null;
  }

  public listDecisions(workspaceId: string): DecisionRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM decision_records WHERE workspace_id = ? ORDER BY updated_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapDecisionRow(r));
  }

  private mapDecisionRow(r: Record<string, any>): DecisionRecord {
    return {
      decisionId: String(r.decision_id),
      workspaceId: String(r.workspace_id),
      version: Number(r.version || 1),
      title: String(r.title),
      problemStatement: String(r.problem_statement),
      rootCauseDiagnosis: String(r.root_cause_diagnosis),
      signalIds: JSON.parse(String(r.signal_ids_json || '[]')),
      insightIds: JSON.parse(String(r.insight_ids_json || '[]')),
      opportunityId: r.opportunity_id ? String(r.opportunity_id) : null,
      recommendationId: r.recommendation_id ? String(r.recommendation_id) : null,
      planId: r.plan_id ? String(r.plan_id) : null,
      experimentId: r.experiment_id ? String(r.experiment_id) : null,
      evidence: JSON.parse(String(r.evidence_json || '[]')),
      evidenceSufficiency: r.evidence_sufficiency,
      options: JSON.parse(String(r.options_json || '[]')),
      recommendedOptionId: r.recommended_option_id ? String(r.recommended_option_id) : null,
      selectedOptionId: r.selected_option_id ? String(r.selected_option_id) : null,
      assumptions: JSON.parse(String(r.assumptions_json || '[]')),
      riskAssessment: JSON.parse(String(r.risk_assessment_json)),
      score: JSON.parse(String(r.score_json)),
      approvalRequired: Boolean(r.approval_required),
      requiredApprovalRole: r.required_approval_role || 'reviewer',
      approvalStatus: r.approval_status || 'PENDING_REVIEW',
      approvedVersion:
        r.approved_version === null || r.approved_version === undefined
          ? null
          : Number(r.approved_version),
      decidedByUserId: r.decided_by_user_id ? String(r.decided_by_user_id) : null,
      decidedByRole: r.decided_by_role ? String(r.decided_by_role) : null,
      decisionNotes: r.decision_notes ? String(r.decision_notes) : null,
      idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
      measurementPlan: JSON.parse(String(r.measurement_plan_json)),
      status: r.status,
      ownerAgent: r.owner_agent,
      contributingAgents: JSON.parse(String(r.contributing_agents_json || '[]')),
      provenance: JSON.parse(String(r.provenance_json)),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      decidedAt: r.decided_at ? String(r.decided_at) : null,
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Decision Outcome Learnings
  // ---------------------------------------------------------------------------
  public saveLearning(learning: DecisionOutcomeLearning): DecisionOutcomeLearning {
    this.db.execute(
      `INSERT INTO decision_learnings (
        learning_id, workspace_id, decision_id, opportunity_id, recommendation_id,
        plan_id, experiment_id, outcome_id, what_happened, what_was_learned,
        expected_delta, observed_delta, prediction_error, outcome_status,
        is_verified_outcome, memory_promoted, memory_id, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(learning_id) DO UPDATE SET
        what_happened = excluded.what_happened,
        what_was_learned = excluded.what_was_learned,
        expected_delta = excluded.expected_delta,
        observed_delta = excluded.observed_delta,
        prediction_error = excluded.prediction_error,
        outcome_status = excluded.outcome_status,
        is_verified_outcome = excluded.is_verified_outcome,
        memory_promoted = excluded.memory_promoted,
        memory_id = excluded.memory_id,
        recorded_at = excluded.recorded_at`,
      [
        learning.learningId,
        learning.workspaceId,
        learning.decisionId,
        learning.opportunityId,
        learning.recommendationId,
        learning.planId,
        learning.experimentId,
        learning.outcomeId,
        learning.whatHappened,
        learning.whatWasLearned,
        learning.expectedDelta,
        learning.observedDelta,
        learning.predictionError,
        learning.outcomeStatus,
        learning.isVerifiedOutcome ? 1 : 0,
        learning.memoryPromoted ? 1 : 0,
        learning.memoryId,
        learning.recordedAt,
      ]
    );
    this.db.execute(
      `INSERT INTO decision_learning (
        learning_id, workspace_id, decision_id, opportunity_id, recommendation_id,
        plan_id, experiment_id, outcome_id, what_happened, what_was_learned,
        expected_delta, observed_delta, prediction_error, outcome_status,
        is_verified_outcome, memory_promoted, memory_id, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(learning_id) DO UPDATE SET
        what_happened = excluded.what_happened,
        what_was_learned = excluded.what_was_learned,
        expected_delta = excluded.expected_delta,
        observed_delta = excluded.observed_delta,
        prediction_error = excluded.prediction_error,
        outcome_status = excluded.outcome_status,
        is_verified_outcome = excluded.is_verified_outcome,
        memory_promoted = excluded.memory_promoted,
        memory_id = excluded.memory_id,
        recorded_at = excluded.recorded_at`,
      [
        learning.learningId,
        learning.workspaceId,
        learning.decisionId,
        learning.opportunityId,
        learning.recommendationId,
        learning.planId,
        learning.experimentId,
        learning.outcomeId,
        learning.whatHappened,
        learning.whatWasLearned,
        learning.expectedDelta,
        learning.observedDelta,
        learning.predictionError,
        learning.outcomeStatus,
        learning.isVerifiedOutcome ? 1 : 0,
        learning.memoryPromoted ? 1 : 0,
        learning.memoryId,
        learning.recordedAt,
      ]
    );
    return this.getLearning(learning.workspaceId, learning.learningId)!;
  }

  public getLearning(
    workspaceId: string,
    learningId: string
  ): DecisionOutcomeLearning | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM decision_learnings WHERE workspace_id = ? AND learning_id = ?`,
      [workspaceId, learningId]
    );
    return row ? this.mapLearningRow(row) : null;
  }

  public listLearnings(workspaceId: string, decisionId?: string): DecisionOutcomeLearning[] {
    const rows = decisionId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM decision_learnings WHERE workspace_id = ? AND decision_id = ? ORDER BY recorded_at DESC`,
          [workspaceId, decisionId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM decision_learnings WHERE workspace_id = ? ORDER BY recorded_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => this.mapLearningRow(r));
  }

  private mapLearningRow(r: Record<string, any>): DecisionOutcomeLearning {
    return {
      learningId: String(r.learning_id),
      workspaceId: String(r.workspace_id),
      decisionId: String(r.decision_id),
      opportunityId: r.opportunity_id ? String(r.opportunity_id) : null,
      recommendationId: r.recommendation_id ? String(r.recommendation_id) : null,
      planId: r.plan_id ? String(r.plan_id) : null,
      experimentId: r.experiment_id ? String(r.experiment_id) : null,
      outcomeId: r.outcome_id ? String(r.outcome_id) : null,
      whatHappened: String(r.what_happened),
      whatWasLearned: String(r.what_was_learned),
      expectedDelta:
        r.expected_delta === null || r.expected_delta === undefined
          ? null
          : Number(r.expected_delta),
      observedDelta:
        r.observed_delta === null || r.observed_delta === undefined
          ? null
          : Number(r.observed_delta),
      predictionError:
        r.prediction_error === null || r.prediction_error === undefined
          ? null
          : Number(r.prediction_error),
      outcomeStatus: r.outcome_status,
      isVerifiedOutcome: Boolean(r.is_verified_outcome),
      memoryPromoted: Boolean(r.memory_promoted),
      memoryId: r.memory_id ? String(r.memory_id) : null,
      recordedAt: String(r.recorded_at),
    };
  }

  private syncNormalizedEvidence(
    workspaceId: string,
    parentType: 'SIGNAL' | 'INSIGHT' | 'DECISION',
    parentId: string,
    evidence: ReadonlyArray<DecisionEvidenceItem>
  ): void {
    for (const ev of evidence) {
      const rowId = `devd-${parentType.toLowerCase()}-${parentId}-${ev.evidenceId}`;
      this.db.execute(
        `INSERT INTO decision_evidence (
          row_id, evidence_id, workspace_id, parent_type, parent_id,
          source_type, source_ref, entity_type, metric_or_field,
          observed_value_json, baseline_or_threshold_json, summary,
          observed_at, verified, trust_weight, is_simulated_or_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(row_id) DO UPDATE SET
          observed_value_json = excluded.observed_value_json,
          baseline_or_threshold_json = excluded.baseline_or_threshold_json,
          summary = excluded.summary,
          verified = excluded.verified,
          trust_weight = excluded.trust_weight`,
        [
          rowId,
          ev.evidenceId,
          workspaceId,
          parentType,
          parentId,
          ev.sourceType,
          ev.sourceRef,
          ev.entityType,
          ev.metricOrField,
          JSON.stringify(ev.observedValue),
          JSON.stringify(ev.baselineOrThreshold ?? null),
          ev.summary,
          ev.observedAt,
          ev.verified ? 1 : 0,
          ev.trustWeight,
          ev.isSimulatedOrDemo ? 1 : 0,
        ]
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Decision Approvals Audit Table (`decision_approvals`)
  // ---------------------------------------------------------------------------
  public saveApprovalRecord(record: DecisionApprovalAuditRecord): void {
    this.db.execute(
      `INSERT INTO decision_approvals (
        approval_id, decision_id, workspace_id, version, decision,
        selected_option_id, decided_by_user_id, decided_by_role,
        notes, idempotency_key, decided_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(approval_id) DO UPDATE SET
        decision = excluded.decision,
        notes = excluded.notes`,
      [
        record.approvalId,
        record.decisionId,
        record.workspaceId,
        record.version,
        record.decision,
        record.selectedOptionId,
        record.decidedByUserId,
        record.decidedByRole,
        record.notes,
        record.idempotencyKey,
        record.decidedAt,
      ]
    );
  }

  public listApprovalRecords(
    workspaceId: string,
    decisionId?: string
  ): DecisionApprovalAuditRecord[] {
    const rows = decisionId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM decision_approvals WHERE workspace_id = ? AND decision_id = ? ORDER BY decided_at DESC`,
          [workspaceId, decisionId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM decision_approvals WHERE workspace_id = ? ORDER BY decided_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => ({
      approvalId: String(r.approval_id),
      decisionId: String(r.decision_id),
      workspaceId: String(r.workspace_id),
      version: Number(r.version),
      decision: r.decision,
      selectedOptionId: r.selected_option_id ? String(r.selected_option_id) : null,
      decidedByUserId: String(r.decided_by_user_id),
      decidedByRole: String(r.decided_by_role),
      notes: r.notes ? String(r.notes) : null,
      idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
      decidedAt: String(r.decided_at),
    }));
  }

  // ---------------------------------------------------------------------------
  // 6. Decision Contradictions Table (`decision_contradictions`)
  // ---------------------------------------------------------------------------
  public saveContradiction(c: DecisionContradiction): DecisionContradiction {
    this.db.execute(
      `INSERT INTO decision_contradictions (
        contradiction_id, workspace_id, decision_id, signal_ids_json,
        memory_ids_json, severity, description, resolution_status, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(contradiction_id) DO UPDATE SET
        severity = excluded.severity,
        description = excluded.description,
        resolution_status = excluded.resolution_status`,
      [
        c.contradictionId,
        c.workspaceId,
        c.decisionId,
        JSON.stringify(c.signalIds),
        JSON.stringify(c.memoryIds),
        c.severity,
        c.description,
        c.resolutionStatus,
        c.detectedAt,
      ]
    );
    return c;
  }

  public listContradictions(
    workspaceId: string,
    decisionId?: string
  ): DecisionContradiction[] {
    const rows = decisionId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM decision_contradictions WHERE workspace_id = ? AND (decision_id = ? OR decision_id IS NULL) ORDER BY detected_at DESC`,
          [workspaceId, decisionId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM decision_contradictions WHERE workspace_id = ? ORDER BY detected_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => ({
      contradictionId: String(r.contradiction_id),
      workspaceId: String(r.workspace_id),
      decisionId: r.decision_id ? String(r.decision_id) : null,
      signalIds: JSON.parse(String(r.signal_ids_json || '[]')),
      memoryIds: JSON.parse(String(r.memory_ids_json || '[]')),
      severity: r.severity,
      description: String(r.description),
      resolutionStatus: r.resolution_status || 'OPEN',
      detectedAt: String(r.detected_at),
    }));
  }

  public getNormalizedTableCounts(workspaceId: string): Record<string, number> {
    const countTable = (table: string) => {
      const row = this.db.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) as cnt FROM ${table} WHERE workspace_id = ?`,
        [workspaceId]
      );
      return Number(row?.cnt || 0);
    };
    return {
      business_signals: countTable('business_signals'),
      business_insights: countTable('business_insights'),
      decisions: countTable('decisions'),
      decision_options: countTable('decision_options'),
      decision_evidence: countTable('decision_evidence'),
      decision_risks: countTable('decision_risks'),
      decision_assumptions: countTable('decision_assumptions'),
      decision_approvals: countTable('decision_approvals'),
      decision_contradictions: countTable('decision_contradictions'),
      decision_learning: countTable('decision_learning'),
    };
  }
}
