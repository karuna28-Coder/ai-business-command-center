/**
 * PHASE 3.13 — AI BUSINESS AUTOPILOT REPOSITORY
 * SQLite persistence layer for Policies, Triggers, Proposals, Runs, Executions, Measurements, and Learnings
 */

import type { DatabaseProvider } from '../data/database';
import type {
  ActionProposal,
  AutopilotLearning,
  AutopilotMeasurement,
  AutopilotPolicy,
  AutopilotRun,
  AutopilotTrigger,
  ExecutionResult,
} from './autopilotTypes';

export class AutopilotRepository {
  constructor(private readonly db: DatabaseProvider) {}

  // ==========================================
  // 1. POLICIES
  // ==========================================

  public getPolicy(workspaceId: string): AutopilotPolicy | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM autopilot_policies WHERE workspace_id = ?`,
      [workspaceId]
    );
    if (!row) return null;
    return this.mapPolicyRow(row);
  }

  public savePolicy(policy: AutopilotPolicy): void {
    this.db.execute(
      `INSERT OR REPLACE INTO autopilot_policies (
        policy_id, workspace_id, autonomy_level, allowed_actions_json, blocked_actions_json,
        max_spend_per_action_usd, max_daily_spend_usd, max_actions_per_cycle,
        daily_execution_limit, cooldown_minutes, allowed_integrations_json,
        require_human_approval_for_external, risk_threshold, circuit_breaker_threshold,
        circuit_breaker_tripped, circuit_breaker_reason, circuit_breaker_tripped_at,
        business_hours_only, is_active, updated_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        policy.policyId,
        policy.workspaceId,
        policy.autonomyLevel,
        JSON.stringify(policy.allowedActions),
        JSON.stringify(policy.blockedActions),
        policy.maxSpendPerActionUsd,
        policy.maxDailySpendUsd,
        policy.maxActionsPerCycle,
        policy.dailyExecutionLimit,
        policy.cooldownMinutes,
        JSON.stringify(policy.allowedIntegrations),
        policy.requireHumanApprovalForExternal ? 1 : 0,
        policy.riskThreshold,
        policy.circuitBreakerThreshold,
        policy.circuitBreakerTripped ? 1 : 0,
        policy.circuitBreakerReason || null,
        policy.circuitBreakerTrippedAt || null,
        policy.businessHoursOnly ? 1 : 0,
        policy.isActive ? 1 : 0,
        policy.updatedBy,
        policy.createdAt,
        policy.updatedAt,
      ]
    );
  }

  public tripCircuitBreaker(workspaceId: string, reason: string): void {
    const nowIso = new Date().toISOString();
    this.db.execute(
      `UPDATE autopilot_policies SET circuit_breaker_tripped = 1, circuit_breaker_reason = ?, circuit_breaker_tripped_at = ?, updated_at = ? WHERE workspace_id = ?`,
      [reason, nowIso, nowIso, workspaceId]
    );
  }

  public resetCircuitBreaker(workspaceId: string, updatedBy: string): void {
    const nowIso = new Date().toISOString();
    this.db.execute(
      `UPDATE autopilot_policies SET circuit_breaker_tripped = 0, circuit_breaker_reason = NULL, circuit_breaker_tripped_at = NULL, updated_by = ?, updated_at = ? WHERE workspace_id = ?`,
      [updatedBy, nowIso, workspaceId]
    );
  }

  // ==========================================
  // 2. TRIGGERS
  // ==========================================

  public createTrigger(trigger: AutopilotTrigger): void {
    this.db.execute(
      `INSERT OR REPLACE INTO autopilot_triggers (
        trigger_id, workspace_id, trigger_type, source_subsystem, severity,
        headline, description, evidence_json, status, dedup_key, triggered_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        trigger.triggerId,
        trigger.workspaceId,
        trigger.triggerType,
        trigger.sourceSubsystem,
        trigger.severity,
        trigger.headline,
        trigger.description,
        JSON.stringify(trigger.evidence),
        trigger.status,
        trigger.dedupKey,
        trigger.triggeredAt,
        trigger.createdAt,
      ]
    );
  }

  public getTrigger(triggerId: string, workspaceId: string): AutopilotTrigger | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM autopilot_triggers WHERE trigger_id = ? AND workspace_id = ?`,
      [triggerId, workspaceId]
    );
    if (!row) return null;
    return this.mapTriggerRow(row);
  }

  public findActiveTriggerByDedupKey(workspaceId: string, dedupKey: string): AutopilotTrigger | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM autopilot_triggers WHERE workspace_id = ? AND dedup_key = ? AND status IN ('PENDING', 'ANALYZING', 'PROPOSED') ORDER BY triggered_at DESC LIMIT 1`,
      [workspaceId, dedupKey]
    );
    if (!row) return null;
    return this.mapTriggerRow(row);
  }

  public listTriggers(workspaceId: string, limit = 50): AutopilotTrigger[] {
    const rows = this.db.query<any>(
      `SELECT * FROM autopilot_triggers WHERE workspace_id = ? ORDER BY triggered_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapTriggerRow(r));
  }

  public updateTriggerStatus(triggerId: string, workspaceId: string, status: string): void {
    this.db.execute(
      `UPDATE autopilot_triggers SET status = ? WHERE trigger_id = ? AND workspace_id = ?`,
      [status, triggerId, workspaceId]
    );
  }

  // ==========================================
  // 3. PROPOSALS
  // ==========================================

  public createProposal(proposal: ActionProposal): void {
    this.db.execute(
      `INSERT OR REPLACE INTO autopilot_action_proposals (
        proposal_id, trigger_id, workspace_id, action_type, title, description,
        action_classification, required_autonomy_level, estimated_spend_usd,
        estimated_impact_json, confidence, risk_level, evidence_summary,
        simulation_run_id, simulation_delta_revenue_usd, reasoning_summary,
        assumptions_json, affected_systems_json, rollback_plan, approval_status,
        approval_requirement, approver_user_id, approver_role, approval_notes,
        approved_at, blocked_reason, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        proposal.proposalId,
        proposal.triggerId,
        proposal.workspaceId,
        proposal.actionType,
        proposal.title,
        proposal.description,
        proposal.actionClassification,
        proposal.requiredAutonomyLevel,
        proposal.estimatedSpendUsd,
        JSON.stringify(proposal.estimatedImpact),
        proposal.confidence,
        proposal.riskLevel,
        proposal.evidenceSummary,
        proposal.simulationRunId || null,
        proposal.simulationDeltaRevenueUsd ?? null,
        proposal.reasoningSummary,
        JSON.stringify(proposal.assumptions),
        JSON.stringify(proposal.affectedSystems),
        proposal.rollbackPlan,
        proposal.approvalStatus,
        proposal.approvalRequirement,
        proposal.approverUserId || null,
        proposal.approverRole || null,
        proposal.approvalNotes || null,
        proposal.approvedAt || null,
        proposal.blockedReason || null,
        proposal.createdAt,
      ]
    );
  }

  public getProposal(proposalId: string, workspaceId: string): ActionProposal | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM autopilot_action_proposals WHERE proposal_id = ? AND workspace_id = ?`,
      [proposalId, workspaceId]
    );
    if (!row) return null;
    return this.mapProposalRow(row);
  }

  public listProposals(workspaceId: string, limit = 50): ActionProposal[] {
    const rows = this.db.query<any>(
      `SELECT * FROM autopilot_action_proposals WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapProposalRow(r));
  }

  public listPendingApprovals(workspaceId: string): ActionProposal[] {
    const rows = this.db.query<any>(
      `SELECT * FROM autopilot_action_proposals WHERE workspace_id = ? AND approval_status = 'PENDING' ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapProposalRow(r));
  }

  public updateProposalApproval(params: {
    proposalId: string;
    workspaceId: string;
    approvalStatus: string;
    approverUserId: string;
    approverRole: string;
    approvalNotes?: string;
    blockedReason?: string;
  }): void {
    const nowIso = new Date().toISOString();
    this.db.execute(
      `UPDATE autopilot_action_proposals SET approval_status = ?, approver_user_id = ?, approver_role = ?, approval_notes = ?, approved_at = ?, blocked_reason = ? WHERE proposal_id = ? AND workspace_id = ?`,
      [
        params.approvalStatus,
        params.approverUserId,
        params.approverRole,
        params.approvalNotes || null,
        params.approvalStatus === 'APPROVED' || params.approvalStatus === 'AUTO_APPROVED' ? nowIso : null,
        params.blockedReason || null,
        params.proposalId,
        params.workspaceId,
      ]
    );
  }

  // ==========================================
  // 4. RUNS
  // ==========================================

  public createRun(run: AutopilotRun): void {
    this.db.execute(
      `INSERT OR REPLACE INTO autopilot_runs (
        run_id, workspace_id, trigger_id, proposal_id, autonomy_level,
        status, current_stage, started_at, completed_at, error_message,
        summary, execution_plan_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        run.runId,
        run.workspaceId,
        run.triggerId || null,
        run.proposalId || null,
        run.autonomyLevel,
        run.status,
        run.currentStage,
        run.startedAt,
        run.completedAt || null,
        run.errorMessage || null,
        run.summary,
        run.executionPlan ? JSON.stringify(run.executionPlan) : null,
        run.createdAt,
      ]
    );
  }

  public getRun(runId: string, workspaceId: string): AutopilotRun | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM autopilot_runs WHERE run_id = ? AND workspace_id = ?`,
      [runId, workspaceId]
    );
    if (!row) return null;
    return this.mapRunRow(row);
  }

  public listRuns(workspaceId: string, limit = 50): AutopilotRun[] {
    const rows = this.db.query<any>(
      `SELECT * FROM autopilot_runs WHERE workspace_id = ? ORDER BY started_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapRunRow(r));
  }

  public updateRunStage(params: {
    runId: string;
    workspaceId: string;
    stage: string;
    status: string;
    summary?: string;
    proposalId?: string;
    errorMessage?: string;
    completed?: boolean;
  }): void {
    const nowIso = new Date().toISOString();
    this.db.execute(
      `UPDATE autopilot_runs SET current_stage = ?, status = ?, summary = COALESCE(?, summary), proposal_id = COALESCE(?, proposal_id), error_message = ?, completed_at = ? WHERE run_id = ? AND workspace_id = ?`,
      [
        params.stage,
        params.status,
        params.summary || null,
        params.proposalId || null,
        params.errorMessage || null,
        params.completed ? nowIso : null,
        params.runId,
        params.workspaceId,
      ]
    );
  }

  // ==========================================
  // 5. EXECUTIONS
  // ==========================================

  public createExecution(exec: ExecutionResult): void {
    this.db.execute(
      `INSERT OR REPLACE INTO autopilot_executions (
        execution_id, proposal_id, run_id, workspace_id, action_classification,
        executor_type, executed_by, execution_status, target_system,
        external_reference_id, cost_usd, duration_ms, audit_trail_json, executed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        exec.executionId,
        exec.proposalId,
        exec.runId,
        exec.workspaceId,
        exec.actionClassification,
        exec.executorType,
        exec.executedBy,
        exec.executionStatus,
        exec.targetSystem,
        exec.externalReferenceId || null,
        exec.costUsd,
        exec.durationMs,
        JSON.stringify(exec.auditTrail),
        exec.executedAt,
      ]
    );
  }

  public getExecution(executionId: string, workspaceId: string): ExecutionResult | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM autopilot_executions WHERE execution_id = ? AND workspace_id = ?`,
      [executionId, workspaceId]
    );
    if (!row) return null;
    return this.mapExecutionRow(row);
  }

  public listExecutions(workspaceId: string, limit = 50): ExecutionResult[] {
    const rows = this.db.query<any>(
      `SELECT * FROM autopilot_executions WHERE workspace_id = ? ORDER BY executed_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapExecutionRow(r));
  }

  public getTodayExecutionStats(workspaceId: string): { countToday: number; spendTodayUsd: number } {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const row = this.db.queryOne<any>(
      `SELECT COUNT(*) as cnt, SUM(cost_usd) as total_cost FROM autopilot_executions WHERE workspace_id = ? AND executed_at LIKE ?`,
      [workspaceId, `${todayPrefix}%`]
    );
    return {
      countToday: Number(row?.cnt || 0),
      spendTodayUsd: Number(row?.total_cost || 0),
    };
  }

  public getConsecutiveFailures(workspaceId: string): number {
    const rows = this.db.query<any>(
      `SELECT execution_status FROM autopilot_executions WHERE workspace_id = ? ORDER BY executed_at DESC LIMIT 10`,
      [workspaceId]
    );
    let consecutive = 0;
    for (const r of rows) {
      if (r.execution_status === 'FAILED') {
        consecutive++;
      } else {
        break;
      }
    }
    return consecutive;
  }

  // ==========================================
  // 6. MEASUREMENTS & LEARNINGS
  // ==========================================

  public createMeasurement(m: AutopilotMeasurement): void {
    this.db.execute(
      `INSERT OR REPLACE INTO autopilot_measurements (
        measurement_id, execution_id, proposal_id, workspace_id,
        expected_revenue_delta_usd, actual_revenue_delta_usd, variance_revenue_usd,
        expected_metric_shift_json, actual_metric_shift_json, roi_or_roas, measured_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        m.measurementId,
        m.executionId,
        m.proposalId,
        m.workspaceId,
        m.expectedRevenueDeltaUsd,
        m.actualRevenueDeltaUsd,
        m.varianceRevenueUsd,
        JSON.stringify(m.expectedMetricShift),
        JSON.stringify(m.actualMetricShift),
        m.roiOrRoas ?? null,
        m.measuredAt,
        m.createdAt,
      ]
    );
  }

  public listMeasurements(workspaceId: string, limit = 50): AutopilotMeasurement[] {
    const rows = this.db.query<any>(
      `SELECT * FROM autopilot_measurements WHERE workspace_id = ? ORDER BY measured_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapMeasurementRow(r));
  }

  public createLearning(l: AutopilotLearning): void {
    this.db.execute(
      `INSERT OR REPLACE INTO autopilot_learnings (
        learning_id, execution_id, proposal_id, workspace_id, action_type,
        prediction_summary, actual_result_summary, variance_usd, was_successful,
        learning_insight, root_cause, fed_to_memory, fed_to_strategy, fed_to_growth, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        l.learningId,
        l.executionId,
        l.proposalId,
        l.workspaceId,
        l.actionType,
        l.predictionSummary,
        l.actualResultSummary,
        l.varianceUsd,
        l.wasSuccessful ? 1 : 0,
        l.learningInsight,
        l.rootCause || null,
        l.fedToMemory ? 1 : 0,
        l.fedToStrategy ? 1 : 0,
        l.fedToGrowth ? 1 : 0,
        l.createdAt,
      ]
    );
  }

  public listLearnings(workspaceId: string, limit = 50): AutopilotLearning[] {
    const rows = this.db.query<any>(
      `SELECT * FROM autopilot_learnings WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapLearningRow(r));
  }

  // ==========================================
  // ROW MAPPERS
  // ==========================================

  private mapPolicyRow(row: any): AutopilotPolicy {
    return {
      policyId: row.policy_id,
      workspaceId: row.workspace_id,
      autonomyLevel: Number(row.autonomy_level) as any,
      allowedActions: JSON.parse(row.allowed_actions_json || '[]'),
      blockedActions: JSON.parse(row.blocked_actions_json || '[]'),
      maxSpendPerActionUsd: Number(row.max_spend_per_action_usd || 0),
      maxDailySpendUsd: Number(row.max_daily_spend_usd || 0),
      maxActionsPerCycle: Number(row.max_actions_per_cycle || 5),
      dailyExecutionLimit: Number(row.daily_execution_limit || 20),
      cooldownMinutes: Number(row.cooldown_minutes || 15),
      allowedIntegrations: JSON.parse(row.allowed_integrations_json || '[]'),
      requireHumanApprovalForExternal: Boolean(row.require_human_approval_for_external),
      riskThreshold: row.risk_threshold,
      circuitBreakerThreshold: Number(row.circuit_breaker_threshold || 3),
      circuitBreakerTripped: Boolean(row.circuit_breaker_tripped),
      circuitBreakerReason: row.circuit_breaker_reason || undefined,
      circuitBreakerTrippedAt: row.circuit_breaker_tripped_at || undefined,
      businessHoursOnly: Boolean(row.business_hours_only),
      isActive: Boolean(row.is_active),
      updatedBy: row.updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapTriggerRow(row: any): AutopilotTrigger {
    return {
      triggerId: row.trigger_id,
      workspaceId: row.workspace_id,
      triggerType: row.trigger_type,
      sourceSubsystem: row.source_subsystem,
      severity: row.severity,
      headline: row.headline,
      description: row.description,
      evidence: JSON.parse(row.evidence_json || '[]'),
      status: row.status,
      dedupKey: row.dedup_key,
      triggeredAt: row.triggered_at,
      createdAt: row.created_at,
    };
  }

  private mapProposalRow(row: any): ActionProposal {
    return {
      proposalId: row.proposal_id,
      triggerId: row.trigger_id,
      workspaceId: row.workspace_id,
      actionType: row.action_type,
      title: row.title,
      description: row.description,
      actionClassification: row.action_classification,
      requiredAutonomyLevel: Number(row.required_autonomy_level) as any,
      estimatedSpendUsd: Number(row.estimated_spend_usd || 0),
      estimatedImpact: JSON.parse(row.estimated_impact_json || '{}'),
      confidence: Number(row.confidence),
      riskLevel: row.risk_level,
      evidenceSummary: row.evidence_summary,
      simulationRunId: row.simulation_run_id || undefined,
      simulationDeltaRevenueUsd: row.simulation_delta_revenue_usd != null ? Number(row.simulation_delta_revenue_usd) : undefined,
      reasoningSummary: row.reasoning_summary,
      assumptions: JSON.parse(row.assumptions_json || '[]'),
      affectedSystems: JSON.parse(row.affected_systems_json || '[]'),
      rollbackPlan: row.rollback_plan,
      approvalStatus: row.approval_status,
      approvalRequirement: row.approval_requirement,
      approverUserId: row.approver_user_id || undefined,
      approverRole: row.approver_role || undefined,
      approvalNotes: row.approval_notes || undefined,
      approvedAt: row.approved_at || undefined,
      blockedReason: row.blocked_reason || undefined,
      createdAt: row.created_at,
    };
  }

  private mapRunRow(row: any): AutopilotRun {
    return {
      runId: row.run_id,
      workspaceId: row.workspace_id,
      triggerId: row.trigger_id || undefined,
      proposalId: row.proposal_id || undefined,
      autonomyLevel: Number(row.autonomy_level) as any,
      status: row.status,
      currentStage: row.current_stage,
      startedAt: row.started_at,
      completedAt: row.completed_at || undefined,
      errorMessage: row.error_message || undefined,
      summary: row.summary,
      executionPlan: row.execution_plan_json ? JSON.parse(row.execution_plan_json) : undefined,
      createdAt: row.created_at,
    };
  }

  private mapExecutionRow(row: any): ExecutionResult {
    return {
      executionId: row.execution_id,
      proposalId: row.proposal_id,
      runId: row.run_id,
      workspaceId: row.workspace_id,
      actionClassification: row.action_classification,
      executorType: row.executor_type,
      executedBy: row.executed_by,
      executionStatus: row.execution_status,
      targetSystem: row.target_system,
      externalReferenceId: row.external_reference_id || undefined,
      costUsd: Number(row.cost_usd || 0),
      durationMs: Number(row.duration_ms || 0),
      auditTrail: JSON.parse(row.audit_trail_json || '[]'),
      executedAt: row.executed_at,
    };
  }

  private mapMeasurementRow(row: any): AutopilotMeasurement {
    return {
      measurementId: row.measurement_id,
      executionId: row.execution_id,
      proposalId: row.proposal_id,
      workspaceId: row.workspace_id,
      expectedRevenueDeltaUsd: Number(row.expected_revenue_delta_usd),
      actualRevenueDeltaUsd: Number(row.actual_revenue_delta_usd),
      varianceRevenueUsd: Number(row.variance_revenue_usd),
      expectedMetricShift: JSON.parse(row.expected_metric_shift_json || '{}'),
      actualMetricShift: JSON.parse(row.actual_metric_shift_json || '{}'),
      roiOrRoas: row.roi_or_roas != null ? Number(row.roi_or_roas) : undefined,
      measuredAt: row.measured_at,
      createdAt: row.created_at,
    };
  }

  private mapLearningRow(row: any): AutopilotLearning {
    return {
      learningId: row.learning_id,
      executionId: row.execution_id,
      proposalId: row.proposal_id,
      workspaceId: row.workspace_id,
      actionType: row.action_type,
      predictionSummary: row.prediction_summary,
      actualResultSummary: row.actual_result_summary,
      varianceUsd: Number(row.variance_usd),
      wasSuccessful: Boolean(row.was_successful),
      learningInsight: row.learning_insight,
      rootCause: row.root_cause || undefined,
      fedToMemory: Boolean(row.fed_to_memory),
      fedToStrategy: Boolean(row.fed_to_strategy),
      fedToGrowth: Boolean(row.fed_to_growth),
      createdAt: row.created_at,
    };
  }
}
