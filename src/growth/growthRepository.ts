/**
 * PHASE 3.7 — SQLITE REPOSITORY FOR BUSINESS AUTONOMY & CONTINUOUS GROWTH ENGINE
 */

import type { DatabaseProvider } from '../data/database';
import {
  AUTONOMY_LEVEL_LABELS,
  AutonomyLevel,
  type AutonomyPolicyRecord,
  type BusinessGuardrailRecord,
  type GrowthExperimentMeasurement,
  type GrowthExperimentRecord,
  type GrowthLearningRecord,
  type GrowthObjectiveRecord,
  type GrowthOpportunityRecord,
  type OptimizationProposalRecord,
  type OptimizationRunRecord,
  type StrategyRevisionRecord,
} from './growthTypes';

export class GrowthRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public runInTransaction<T>(fn: () => T): T {
    return this.db.transaction(fn);
  }

  // ===========================================================================
  // 1. GROWTH OBJECTIVES
  // ===========================================================================

  public saveObjective(obj: GrowthObjectiveRecord): GrowthObjectiveRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO growth_objectives (
        objective_id, workspace_id, title, description, category, metric_name,
        baseline_value, current_value, target_value, delta_value, trend,
        measurement_window_days, confidence, provenance_label, provenance_json,
        freshness, status, owner_agent, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        obj.objectiveId,
        obj.workspaceId,
        obj.title,
        obj.description,
        obj.category,
        obj.metricName,
        obj.baseline,
        obj.currentValue,
        obj.target,
        obj.delta,
        obj.trend,
        obj.measurementWindowDays,
        obj.confidence,
        obj.provenanceLabel,
        JSON.stringify(obj.provenance),
        obj.freshness,
        obj.status,
        obj.ownerAgent,
        obj.createdAt,
        obj.updatedAt,
      ]
    );
    return obj;
  }

  public getObjective(workspaceId: string, objectiveId: string): GrowthObjectiveRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM growth_objectives WHERE workspace_id = ? AND objective_id = ?`,
      [workspaceId, objectiveId]
    );
    return row ? this.mapObjectiveRow(row) : null;
  }

  public listObjectives(
    workspaceId: string,
    filters?: { category?: string; status?: string; agent?: string }
  ): GrowthObjectiveRecord[] {
    let sql = `SELECT * FROM growth_objectives WHERE workspace_id = ?`;
    const params: any[] = [workspaceId];
    if (filters?.category) {
      sql += ` AND category = ?`;
      params.push(filters.category);
    }
    if (filters?.status) {
      sql += ` AND status = ?`;
      params.push(filters.status);
    }
    if (filters?.agent) {
      sql += ` AND owner_agent = ?`;
      params.push(filters.agent);
    }
    sql += ` ORDER BY updated_at DESC`;
    return this.db.query<Record<string, any>>(sql, params).map((r) => this.mapObjectiveRow(r));
  }

  private mapObjectiveRow(row: Record<string, any>): GrowthObjectiveRecord {
    return {
      objectiveId: String(row.objective_id),
      workspaceId: String(row.workspace_id),
      title: String(row.title),
      description: String(row.description),
      category: row.category,
      metricName: String(row.metric_name),
      baseline: Number(row.baseline_value),
      currentValue: Number(row.current_value),
      target: Number(row.target_value),
      delta: Number(row.delta_value),
      trend: row.trend,
      measurementWindowDays: Number(row.measurement_window_days),
      confidence: Number(row.confidence),
      provenanceLabel: row.provenance_label,
      provenance: JSON.parse(String(row.provenance_json || '{}')),
      freshness: row.freshness,
      status: row.status,
      ownerAgent: row.owner_agent,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  // ===========================================================================
  // 2. GROWTH OPPORTUNITIES
  // ===========================================================================

  public saveOpportunity(opp: GrowthOpportunityRecord): GrowthOpportunityRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO growth_opportunities (
        opportunity_id, workspace_id, objective_id, category, title, description,
        source, confidence, expected_measurable_impact, impact_label,
        evidence_json, assumptions_json, risks_json, freshness,
        affected_entities_json, owner_agent, status, provenance_json,
        detected_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        opp.opportunityId,
        opp.workspaceId,
        opp.objectiveId,
        opp.category,
        opp.title,
        opp.description,
        opp.source,
        opp.confidence,
        opp.expectedMeasurableImpact,
        opp.impactLabel,
        JSON.stringify(opp.evidence),
        JSON.stringify(opp.assumptions),
        JSON.stringify(opp.risks),
        opp.freshness,
        JSON.stringify(opp.affectedEntities),
        opp.ownerAgent,
        opp.status,
        JSON.stringify(opp.provenance),
        opp.detectedAt,
        opp.updatedAt,
      ]
    );
    return opp;
  }

  public listOpportunities(
    workspaceId: string,
    filters?: { category?: string; status?: string; agent?: string; objectiveId?: string }
  ): GrowthOpportunityRecord[] {
    let sql = `SELECT * FROM growth_opportunities WHERE workspace_id = ?`;
    const params: any[] = [workspaceId];
    if (filters?.category) {
      sql += ` AND category = ?`;
      params.push(filters.category);
    }
    if (filters?.status) {
      sql += ` AND status = ?`;
      params.push(filters.status);
    }
    if (filters?.agent) {
      sql += ` AND owner_agent = ?`;
      params.push(filters.agent);
    }
    if (filters?.objectiveId) {
      sql += ` AND objective_id = ?`;
      params.push(filters.objectiveId);
    }
    sql += ` ORDER BY detected_at DESC`;
    return this.db.query<Record<string, any>>(sql, params).map((r) => this.mapOpportunityRow(r));
  }

  private mapOpportunityRow(row: Record<string, any>): GrowthOpportunityRecord {
    return {
      opportunityId: String(row.opportunity_id),
      workspaceId: String(row.workspace_id),
      objectiveId: row.objective_id ? String(row.objective_id) : null,
      category: row.category,
      title: String(row.title),
      description: String(row.description),
      source: String(row.source),
      confidence: Number(row.confidence),
      expectedMeasurableImpact: String(row.expected_measurable_impact),
      impactLabel: 'ESTIMATE',
      evidence: JSON.parse(String(row.evidence_json || '[]')),
      assumptions: JSON.parse(String(row.assumptions_json || '[]')),
      risks: JSON.parse(String(row.risks_json || '[]')),
      freshness: row.freshness,
      affectedEntities: JSON.parse(String(row.affected_entities_json || '[]')),
      ownerAgent: row.owner_agent,
      status: row.status,
      provenance: JSON.parse(String(row.provenance_json || '{}')),
      detectedAt: String(row.detected_at),
      updatedAt: String(row.updated_at),
    };
  }

  // ===========================================================================
  // 3. OPTIMIZATION PROPOSALS & OPTIMIZATION RUNS
  // ===========================================================================

  public saveOptimizationProposal(prop: OptimizationProposalRecord): OptimizationProposalRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO optimization_proposals (
        proposal_id, run_id, workspace_id, objective_id, opportunity_id,
        candidate_code, title, summary, expected_impact_value, expected_impact_unit,
        expected_impact_label, estimated_cost_usd, effort_hours, risk_level,
        confidence, execution_complexity, measurement_time_days, dependencies_json,
        agent_workflow_json, auditor_verification_json, required_autonomy_level,
        approval_status, approved_by_user_id, provenance_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        prop.proposalId,
        prop.runId,
        prop.workspaceId,
        prop.objectiveId,
        prop.opportunityId,
        prop.candidateCode,
        prop.title,
        prop.summary,
        prop.expectedImpactValue,
        prop.expectedImpactUnit,
        prop.expectedImpactLabel,
        prop.estimatedCostUsd,
        prop.effortHours,
        prop.riskLevel,
        prop.confidence,
        prop.executionComplexity,
        prop.measurementTimeDays,
        JSON.stringify(prop.dependencies),
        JSON.stringify(prop.agentWorkflow),
        JSON.stringify(prop.auditorVerification),
        prop.requiredAutonomyLevel,
        prop.approvalStatus,
        prop.approvedByUserId,
        JSON.stringify(prop.provenance),
        prop.createdAt,
        prop.updatedAt,
      ]
    );
    return prop;
  }

  public getOptimizationProposal(
    workspaceId: string,
    proposalId: string
  ): OptimizationProposalRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM optimization_proposals WHERE workspace_id = ? AND proposal_id = ?`,
      [workspaceId, proposalId]
    );
    return row ? this.mapProposalRow(row) : null;
  }

  public listOptimizationProposals(
    workspaceId: string,
    filters?: { objectiveId?: string; status?: string; risk?: string }
  ): OptimizationProposalRecord[] {
    let sql = `SELECT * FROM optimization_proposals WHERE workspace_id = ?`;
    const params: any[] = [workspaceId];
    if (filters?.objectiveId) {
      sql += ` AND objective_id = ?`;
      params.push(filters.objectiveId);
    }
    if (filters?.status) {
      sql += ` AND approval_status = ?`;
      params.push(filters.status);
    }
    if (filters?.risk) {
      sql += ` AND risk_level = ?`;
      params.push(filters.risk);
    }
    sql += ` ORDER BY created_at DESC`;
    return this.db.query<Record<string, any>>(sql, params).map((r) => this.mapProposalRow(r));
  }

  private mapProposalRow(row: Record<string, any>): OptimizationProposalRecord {
    return {
      proposalId: String(row.proposal_id),
      runId: String(row.run_id),
      workspaceId: String(row.workspace_id),
      objectiveId: String(row.objective_id),
      opportunityId: row.opportunity_id ? String(row.opportunity_id) : null,
      candidateCode: row.candidate_code,
      title: String(row.title),
      summary: String(row.summary),
      expectedImpactValue: Number(row.expected_impact_value),
      expectedImpactUnit: String(row.expected_impact_unit),
      expectedImpactLabel: 'ESTIMATE',
      estimatedCostUsd: Number(row.estimated_cost_usd),
      effortHours: Number(row.effort_hours),
      riskLevel: row.risk_level,
      confidence: Number(row.confidence),
      executionComplexity: row.execution_complexity,
      measurementTimeDays: Number(row.measurement_time_days),
      dependencies: JSON.parse(String(row.dependencies_json || '[]')),
      agentWorkflow: JSON.parse(String(row.agent_workflow_json || '[]')),
      auditorVerification: JSON.parse(String(row.auditor_verification_json || '{}')),
      requiredAutonomyLevel: Number(row.required_autonomy_level) as AutonomyLevel,
      approvalStatus: row.approval_status,
      approvedByUserId: row.approved_by_user_id ? String(row.approved_by_user_id) : null,
      provenance: JSON.parse(String(row.provenance_json || '{}')),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  public saveOptimizationRun(run: OptimizationRunRecord): OptimizationRunRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO optimization_runs (
        run_id, workspace_id, objective_id, trigger_type, trigger_ref_id,
        status, candidates_count, blocked_reason, cooldown_active,
        circuit_breaker_tripped, improvement_delta_percent, trace_id,
        correlation_id, started_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        run.runId,
        run.workspaceId,
        run.objectiveId,
        run.triggerType,
        run.triggerRefId,
        run.status,
        run.candidatesCount,
        run.blockedReason,
        run.cooldownActive ? 1 : 0,
        run.circuitBreakerTripped ? 1 : 0,
        run.improvementDeltaPercent,
        run.traceId,
        run.correlationId,
        run.startedAt,
        run.completedAt,
      ]
    );
    return run;
  }

  public listOptimizationRuns(workspaceId: string, limit = 50): OptimizationRunRecord[] {
    return this.db
      .query<Record<string, any>>(
        `SELECT * FROM optimization_runs WHERE workspace_id = ? ORDER BY completed_at DESC LIMIT ?`,
        [workspaceId, limit]
      )
      .map((row) => ({
        runId: String(row.run_id),
        workspaceId: String(row.workspace_id),
        objectiveId: String(row.objective_id),
        triggerType: row.trigger_type,
        triggerRefId: row.trigger_ref_id ? String(row.trigger_ref_id) : null,
        status: row.status,
        candidatesCount: Number(row.candidates_count),
        blockedReason: row.blocked_reason ? String(row.blocked_reason) : null,
        cooldownActive: Boolean(row.cooldown_active),
        circuitBreakerTripped: Boolean(row.circuit_breaker_tripped),
        improvementDeltaPercent: Number(row.improvement_delta_percent),
        traceId: String(row.trace_id),
        correlationId: String(row.correlation_id),
        startedAt: String(row.started_at),
        completedAt: String(row.completed_at),
      }));
  }

  // ===========================================================================
  // 4. GROWTH EXPERIMENTS & MEASUREMENTS
  // ===========================================================================

  public saveExperiment(exp: GrowthExperimentRecord): GrowthExperimentRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO growth_experiments (
        experiment_id, workspace_id, objective_id, opportunity_id, proposal_id,
        experiment_type, title, hypothesis, success_metric, baseline_value,
        expected_target_value, control_variant, treatment_variant,
        measurement_window_days, minimum_sample_size, stopping_condition,
        risk_guardrail, budget_allocated_usd, status, conclusion, owner_agent,
        approval_required, approved_by_user_id, provenance_json,
        started_at, completed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        exp.experimentId,
        exp.workspaceId,
        exp.objectiveId,
        exp.opportunityId,
        exp.proposalId,
        exp.experimentType,
        exp.title,
        exp.hypothesis,
        exp.successMetric,
        exp.baselineValue,
        exp.expectedTargetValue,
        exp.controlVariant,
        exp.treatmentVariant,
        exp.measurementWindowDays,
        exp.minimumSampleSize,
        exp.stoppingCondition,
        exp.riskGuardrail,
        exp.budgetAllocatedUsd,
        exp.status,
        exp.conclusion,
        exp.ownerAgent,
        exp.approvalRequired ? 1 : 0,
        exp.approvedByUserId,
        JSON.stringify(exp.provenance),
        exp.startedAt,
        exp.completedAt,
        exp.createdAt,
        exp.updatedAt,
      ]
    );
    return exp;
  }

  public getExperiment(workspaceId: string, experimentId: string): GrowthExperimentRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM growth_experiments WHERE workspace_id = ? AND experiment_id = ?`,
      [workspaceId, experimentId]
    );
    return row ? this.mapExperimentRow(row) : null;
  }

  public listExperiments(
    workspaceId: string,
    filters?: { status?: string; agent?: string; objectiveId?: string }
  ): GrowthExperimentRecord[] {
    let sql = `SELECT * FROM growth_experiments WHERE workspace_id = ?`;
    const params: any[] = [workspaceId];
    if (filters?.status) {
      sql += ` AND status = ?`;
      params.push(filters.status);
    }
    if (filters?.agent) {
      sql += ` AND owner_agent = ?`;
      params.push(filters.agent);
    }
    if (filters?.objectiveId) {
      sql += ` AND objective_id = ?`;
      params.push(filters.objectiveId);
    }
    sql += ` ORDER BY created_at DESC`;
    return this.db.query<Record<string, any>>(sql, params).map((r) => this.mapExperimentRow(r));
  }

  private mapExperimentRow(row: Record<string, any>): GrowthExperimentRecord {
    return {
      experimentId: String(row.experiment_id),
      workspaceId: String(row.workspace_id),
      objectiveId: String(row.objective_id),
      opportunityId: row.opportunity_id ? String(row.opportunity_id) : null,
      proposalId: row.proposal_id ? String(row.proposal_id) : null,
      experimentType: row.experiment_type,
      title: String(row.title),
      hypothesis: String(row.hypothesis),
      successMetric: String(row.success_metric),
      baselineValue: Number(row.baseline_value),
      expectedTargetValue: Number(row.expected_target_value),
      controlVariant: String(row.control_variant),
      treatmentVariant: String(row.treatment_variant),
      measurementWindowDays: Number(row.measurement_window_days),
      minimumSampleSize: Number(row.minimum_sample_size),
      stoppingCondition: String(row.stopping_condition),
      riskGuardrail: String(row.risk_guardrail),
      budgetAllocatedUsd: Number(row.budget_allocated_usd),
      status: row.status,
      conclusion: row.conclusion,
      ownerAgent: row.owner_agent,
      approvalRequired: Boolean(row.approval_required),
      approvedByUserId: row.approved_by_user_id ? String(row.approved_by_user_id) : null,
      provenance: JSON.parse(String(row.provenance_json || '{}')),
      startedAt: row.started_at ? String(row.started_at) : null,
      completedAt: row.completed_at ? String(row.completed_at) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  public saveExperimentMeasurement(
    meas: GrowthExperimentMeasurement
  ): GrowthExperimentMeasurement {
    this.db.execute(
      `INSERT OR REPLACE INTO growth_experiment_measurements (
        measurement_id, experiment_id, workspace_id, metric_name,
        baseline_value, treatment_value, lift_percent, sample_size,
        confidence_score, conclusion, is_verified_source, provenance_json, measured_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        meas.measurementId,
        meas.experimentId,
        meas.workspaceId,
        meas.metricName,
        meas.baselineValue,
        meas.treatmentValue,
        meas.liftPercent,
        meas.sampleSize,
        meas.confidenceScore,
        meas.conclusion,
        meas.isVerifiedSource ? 1 : 0,
        JSON.stringify(meas.provenance),
        meas.measuredAt,
      ]
    );
    return meas;
  }

  public listExperimentMeasurements(
    workspaceId: string,
    experimentId?: string
  ): GrowthExperimentMeasurement[] {
    let sql = `SELECT * FROM growth_experiment_measurements WHERE workspace_id = ?`;
    const params: any[] = [workspaceId];
    if (experimentId) {
      sql += ` AND experiment_id = ?`;
      params.push(experimentId);
    }
    sql += ` ORDER BY measured_at DESC`;
    return this.db.query<Record<string, any>>(sql, params).map((row) => ({
      measurementId: String(row.measurement_id),
      experimentId: String(row.experiment_id),
      workspaceId: String(row.workspace_id),
      metricName: String(row.metric_name),
      baselineValue: Number(row.baseline_value),
      treatmentValue: Number(row.treatment_value),
      liftPercent: Number(row.lift_percent),
      sampleSize: Number(row.sample_size),
      confidenceScore: Number(row.confidence_score),
      conclusion: row.conclusion,
      isVerifiedSource: Boolean(row.is_verified_source),
      provenance: JSON.parse(String(row.provenance_json || '{}')),
      measuredAt: String(row.measured_at),
    }));
  }

  // ===========================================================================
  // 5. BUSINESS GUARDRAILS
  // ===========================================================================

  public saveGuardrail(g: BusinessGuardrailRecord): BusinessGuardrailRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO business_guardrails (
        guardrail_id, workspace_id, name, max_budget_usd, max_spend_usd,
        max_execution_frequency_per_day, max_retry_count, min_data_confidence,
        min_sample_size, max_acceptable_loss_percent, max_campaign_deviation_percent,
        approval_required, provider_health_required, enabled, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        g.guardrailId,
        g.workspaceId,
        g.name,
        g.maxBudgetUsd,
        g.maxSpendUsd,
        g.maxExecutionFrequencyPerDay,
        g.maxRetryCount,
        g.minDataConfidence,
        g.minSampleSize,
        g.maxAcceptableLossPercent,
        g.maxCampaignDeviationPercent,
        g.approvalRequired ? 1 : 0,
        g.providerHealthRequired ? 1 : 0,
        g.enabled ? 1 : 0,
        g.updatedBy,
        g.updatedAt,
      ]
    );
    return g;
  }

  public listGuardrails(workspaceId: string): BusinessGuardrailRecord[] {
    return this.db
      .query<Record<string, any>>(
        `SELECT * FROM business_guardrails WHERE workspace_id = ? ORDER BY updated_at DESC`,
        [workspaceId]
      )
      .map((row) => ({
        guardrailId: String(row.guardrail_id),
        workspaceId: String(row.workspace_id),
        name: String(row.name),
        maxBudgetUsd: Number(row.max_budget_usd),
        maxSpendUsd: Number(row.max_spend_usd),
        maxExecutionFrequencyPerDay: Number(row.max_execution_frequency_per_day),
        maxRetryCount: Number(row.max_retry_count),
        minDataConfidence: Number(row.min_data_confidence),
        minSampleSize: Number(row.min_sample_size),
        maxAcceptableLossPercent: Number(row.max_acceptable_loss_percent),
        maxCampaignDeviationPercent: Number(row.max_campaign_deviation_percent),
        approvalRequired: Boolean(row.approval_required),
        providerHealthRequired: Boolean(row.provider_health_required),
        enabled: Boolean(row.enabled),
        updatedBy: String(row.updated_by),
        updatedAt: String(row.updated_at),
      }));
  }

  // ===========================================================================
  // 6 & 7. AUTONOMY POLICIES
  // ===========================================================================

  public saveAutonomyPolicy(p: AutonomyPolicyRecord): AutonomyPolicyRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO autonomy_policies (
        policy_id, workspace_id, agent, action_type, max_autonomy_level,
        approval_required, allowed_providers_json, budget_limit_usd,
        frequency_limit_per_day, risk_limit, enabled, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.policyId,
        p.workspaceId,
        p.agent,
        p.actionType,
        p.maxAutonomyLevel,
        p.approvalRequired ? 1 : 0,
        JSON.stringify(p.allowedProviders),
        p.budgetLimitUsd,
        p.frequencyLimitPerDay,
        p.riskLimit,
        p.enabled ? 1 : 0,
        p.updatedBy,
        p.updatedAt,
      ]
    );
    return p;
  }

  public getAutonomyPolicyById(
    workspaceId: string,
    policyId: string
  ): AutonomyPolicyRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM autonomy_policies WHERE workspace_id = ? AND policy_id = ?`,
      [workspaceId, policyId]
    );
    return row ? this.mapAutonomyPolicyRow(row) : null;
  }

  public listAutonomyPolicies(
    workspaceId: string,
    filters?: { agent?: string; maxAutonomyLevel?: number }
  ): AutonomyPolicyRecord[] {
    let sql = `SELECT * FROM autonomy_policies WHERE workspace_id = ?`;
    const params: any[] = [workspaceId];
    if (filters?.agent) {
      sql += ` AND agent = ?`;
      params.push(filters.agent);
    }
    if (filters?.maxAutonomyLevel !== undefined) {
      sql += ` AND max_autonomy_level <= ?`;
      params.push(filters.maxAutonomyLevel);
    }
    sql += ` ORDER BY agent ASC`;
    return this.db
      .query<Record<string, any>>(sql, params)
      .map((r) => this.mapAutonomyPolicyRow(r));
  }

  private mapAutonomyPolicyRow(row: Record<string, any>): AutonomyPolicyRecord {
    const level = Number(row.max_autonomy_level) as AutonomyLevel;
    return {
      policyId: String(row.policy_id),
      workspaceId: String(row.workspace_id),
      agent: row.agent,
      actionType: String(row.action_type),
      maxAutonomyLevel: level,
      maxAutonomyLabel: AUTONOMY_LEVEL_LABELS[level] || `LEVEL ${level}`,
      approvalRequired: Boolean(row.approval_required),
      allowedProviders: JSON.parse(String(row.allowed_providers_json || '[]')),
      budgetLimitUsd: Number(row.budget_limit_usd),
      frequencyLimitPerDay: Number(row.frequency_limit_per_day),
      riskLimit: row.risk_limit,
      enabled: Boolean(row.enabled),
      updatedBy: String(row.updated_by),
      updatedAt: String(row.updated_at),
    };
  }

  // ===========================================================================
  // 10 & 11. GROWTH LEARNING & STRATEGY REVISIONS
  // ===========================================================================

  public saveGrowthLearning(l: GrowthLearningRecord): GrowthLearningRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO growth_learning (
        learning_id, workspace_id, objective_id, experiment_id, strategy_id,
        proposal_id, memory_category, learning_type, title, summary,
        expected_value, actual_value, absolute_error, percentage_error,
        target_achievement_percent, cost_variance_usd, time_variance_hours,
        sample_size, confidence, verification_status, promoted_memory_id,
        provenance_json, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        l.learningId,
        l.workspaceId,
        l.objectiveId,
        l.experimentId,
        l.strategyId,
        l.proposalId,
        l.memoryCategory,
        l.learningType,
        l.title,
        l.summary,
        l.expectedValue,
        l.actualValue,
        l.absoluteError,
        l.percentageError,
        l.targetAchievementPercent,
        l.costVarianceUsd,
        l.timeVarianceHours,
        l.sampleSize,
        l.confidence,
        l.verificationStatus,
        l.promotedMemoryId,
        JSON.stringify(l.provenance),
        l.recordedAt,
      ]
    );
    return l;
  }

  public listGrowthLearning(workspaceId: string): GrowthLearningRecord[] {
    return this.db
      .query<Record<string, any>>(
        `SELECT * FROM growth_learning WHERE workspace_id = ? ORDER BY recorded_at DESC`,
        [workspaceId]
      )
      .map((row) => ({
        learningId: String(row.learning_id),
        workspaceId: String(row.workspace_id),
        objectiveId: row.objective_id ? String(row.objective_id) : null,
        experimentId: row.experiment_id ? String(row.experiment_id) : null,
        strategyId: row.strategy_id ? String(row.strategy_id) : null,
        proposalId: row.proposal_id ? String(row.proposal_id) : null,
        memoryCategory: row.memory_category,
        learningType: row.learning_type,
        title: String(row.title),
        summary: String(row.summary),
        expectedValue: Number(row.expected_value),
        actualValue: Number(row.actual_value),
        absoluteError: Number(row.absolute_error),
        percentageError: Number(row.percentage_error),
        targetAchievementPercent: Number(row.target_achievement_percent),
        costVarianceUsd: Number(row.cost_variance_usd),
        timeVarianceHours: Number(row.time_variance_hours),
        sampleSize: Number(row.sample_size),
        confidence: Number(row.confidence),
        verificationStatus: row.verification_status,
        promotedMemoryId: row.promoted_memory_id ? String(row.promoted_memory_id) : null,
        provenance: JSON.parse(String(row.provenance_json || '{}')),
        recordedAt: String(row.recorded_at),
      }));
  }

  public saveStrategyRevision(rev: StrategyRevisionRecord): StrategyRevisionRecord {
    this.db.execute(
      `INSERT OR REPLACE INTO strategy_revisions (
        revision_id, workspace_id, strategy_id, objective_id, measurement_id,
        learning_id, from_version, proposed_version, variance_percent,
        root_cause_analysis, revision_proposal, failed_assumptions_json,
        approval_status, approved_by_user_id, resulting_strategy_version_id,
        provenance_json, requested_at, decided_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        rev.revisionId,
        rev.workspaceId,
        rev.strategyId,
        rev.objectiveId,
        rev.measurementId,
        rev.learningId,
        rev.fromVersion,
        rev.proposedVersion,
        rev.variancePercent,
        rev.rootCauseAnalysis,
        rev.revisionProposal,
        JSON.stringify(rev.failedAssumptions),
        rev.approvalStatus,
        rev.approvedByUserId,
        rev.resultingStrategyVersionId,
        JSON.stringify(rev.provenance),
        rev.requestedAt,
        rev.decidedAt,
      ]
    );
    return rev;
  }

  public getStrategyRevision(
    workspaceId: string,
    revisionId: string
  ): StrategyRevisionRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM strategy_revisions WHERE workspace_id = ? AND revision_id = ?`,
      [workspaceId, revisionId]
    );
    return row ? this.mapStrategyRevisionRow(row) : null;
  }

  public listStrategyRevisions(workspaceId: string, strategyId?: string): StrategyRevisionRecord[] {
    const sql = strategyId
      ? `SELECT * FROM strategy_revisions WHERE workspace_id = ? AND strategy_id = ? ORDER BY requested_at DESC`
      : `SELECT * FROM strategy_revisions WHERE workspace_id = ? ORDER BY requested_at DESC`;
    const params = strategyId ? [workspaceId, strategyId] : [workspaceId];
    return this.db
      .query<Record<string, any>>(sql, params)
      .map((r) => this.mapStrategyRevisionRow(r));
  }

  private mapStrategyRevisionRow(row: Record<string, any>): StrategyRevisionRecord {
    return {
      revisionId: String(row.revision_id),
      workspaceId: String(row.workspace_id),
      strategyId: String(row.strategy_id),
      objectiveId: String(row.objective_id),
      measurementId: row.measurement_id ? String(row.measurement_id) : null,
      learningId: row.learning_id ? String(row.learning_id) : null,
      fromVersion: Number(row.from_version),
      proposedVersion: Number(row.proposed_version),
      variancePercent: Number(row.variance_percent),
      rootCauseAnalysis: String(row.root_cause_analysis),
      revisionProposal: String(row.revision_proposal),
      failedAssumptions: JSON.parse(String(row.failed_assumptions_json || '[]')),
      approvalStatus: row.approval_status,
      approvedByUserId: row.approved_by_user_id ? String(row.approved_by_user_id) : null,
      resultingStrategyVersionId: row.resulting_strategy_version_id
        ? String(row.resulting_strategy_version_id)
        : null,
      provenance: JSON.parse(String(row.provenance_json || '{}')),
      requestedAt: String(row.requested_at),
      decidedAt: row.decided_at ? String(row.decided_at) : null,
    };
  }
}
