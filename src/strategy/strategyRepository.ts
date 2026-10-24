/**
 * PHASE 3.6 — AUTONOMOUS BUSINESS PLANNING & MULTI-AGENT STRATEGY REPOSITORY
 *
 * Normalized transactional persistence for:
 * - strategic_objectives
 * - strategies
 * - strategy_versions
 * - strategy_options
 * - strategy_tasks
 * - strategy_dependencies
 * - strategy_resources
 * - strategy_approvals
 * - strategy_risks
 * - strategy_assumptions
 * - strategy_measurements
 * - strategy_learning
 */

import type { DatabaseProvider } from '../data/database';
import { redactSecrets } from '../integrations/integrationSecurity';
import type {
  StrategicObjectiveRecord,
  StrategyApprovalRecord,
  StrategyAssumptionRecord,
  StrategyDependencyEdge,
  StrategyLearningRecord,
  StrategyMeasurementRecord,
  StrategyOptionRecord,
  StrategyRecord,
  StrategyResourceRecord,
  StrategyRiskRecord,
  StrategyTaskRecord,
  StrategyVersionRecord,
} from './strategyTypes';

export class StrategyRepository {
  private readonly db: DatabaseProvider;

  constructor(db: DatabaseProvider) {
    this.db = db;
  }

  public runInTransaction<T>(fn: () => T): T {
    return this.db.transaction(fn);
  }

  // ===========================================================================
  // 1. STRATEGIC OBJECTIVES
  // ===========================================================================

  public saveObjective(obj: StrategicObjectiveRecord): StrategicObjectiveRecord {
    this.db.execute(
      `INSERT INTO strategic_objectives (
        objective_id, workspace_id, title, description, category,
        target_metric, baseline_value, target_value, value_provenance,
        deadline, priority, constraints_json, assumptions_json,
        evidence_json, provenance_json, status, owner_agent,
        owner_user_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(objective_id) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        category = excluded.category,
        target_metric = excluded.target_metric,
        baseline_value = excluded.baseline_value,
        target_value = excluded.target_value,
        value_provenance = excluded.value_provenance,
        deadline = excluded.deadline,
        priority = excluded.priority,
        constraints_json = excluded.constraints_json,
        assumptions_json = excluded.assumptions_json,
        evidence_json = excluded.evidence_json,
        status = excluded.status,
        owner_agent = excluded.owner_agent,
        updated_at = excluded.updated_at`,
      [
        obj.objectiveId,
        obj.workspaceId,
        obj.title,
        obj.description,
        obj.category,
        obj.targetMetric,
        obj.baseline,
        obj.target,
        obj.valueProvenance,
        obj.deadline,
        obj.priority,
        JSON.stringify(obj.constraints),
        JSON.stringify(obj.assumptions),
        JSON.stringify(redactSecrets(obj.evidence)),
        JSON.stringify(redactSecrets(obj.provenance)),
        obj.status,
        obj.owner,
        obj.ownerUserId,
        obj.createdAt,
        obj.updatedAt,
      ]
    );
    return obj;
  }

  public getObjective(workspaceId: string, objectiveId: string): StrategicObjectiveRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM strategic_objectives WHERE workspace_id = ? AND objective_id = ?`,
      [workspaceId, objectiveId]
    );
    return row ? this.mapObjectiveRow(row) : null;
  }

  public listObjectives(
    workspaceId: string,
    filters?: {
      status?: string;
      priority?: string;
      agent?: string;
    }
  ): StrategicObjectiveRecord[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];
    if (filters?.status) {
      clauses.push(`status = ?`);
      params.push(filters.status);
    }
    if (filters?.priority) {
      clauses.push(`priority = ?`);
      params.push(filters.priority);
    }
    if (filters?.agent) {
      clauses.push(`owner_agent = ?`);
      params.push(filters.agent);
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM strategic_objectives WHERE ${clauses.join(' AND ')} ORDER BY updated_at DESC`,
      params
    );
    return rows.map((r) => this.mapObjectiveRow(r));
  }

  private mapObjectiveRow(r: Record<string, any>): StrategicObjectiveRecord {
    return {
      objectiveId: String(r.objective_id),
      workspaceId: String(r.workspace_id),
      title: String(r.title),
      description: String(r.description),
      category: r.category,
      targetMetric: String(r.target_metric),
      baseline: Number(r.baseline_value),
      target: Number(r.target_value),
      valueProvenance: r.value_provenance,
      deadline: String(r.deadline),
      priority: r.priority,
      constraints: JSON.parse(String(r.constraints_json || '[]')),
      assumptions: JSON.parse(String(r.assumptions_json || '[]')),
      evidence: JSON.parse(String(r.evidence_json || '[]')),
      provenance: JSON.parse(String(r.provenance_json || '{}')),
      status: r.status,
      owner: r.owner_agent,
      ownerUserId: String(r.owner_user_id),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ===========================================================================
  // 2. STRATEGIES
  // ===========================================================================

  public saveStrategy(strategy: StrategyRecord): StrategyRecord {
    this.db.execute(
      `INSERT INTO strategies (
        strategy_id, workspace_id, objective_id, title, current_situation,
        recommended_option_id, status, current_version, agent_contracts_json,
        expected_outcomes_json, execution_plan_summary, measurement_plan_summary,
        approval_requirements_json, resource_evaluation_json, monitoring_status_json,
        linked_decision_id, linked_execution_plan_id, linked_experiment_id,
        trace_id, correlation_id, provenance_json, created_by_user_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(strategy_id) DO UPDATE SET
        title = excluded.title,
        current_situation = excluded.current_situation,
        recommended_option_id = excluded.recommended_option_id,
        status = excluded.status,
        current_version = excluded.current_version,
        agent_contracts_json = excluded.agent_contracts_json,
        expected_outcomes_json = excluded.expected_outcomes_json,
        execution_plan_summary = excluded.execution_plan_summary,
        measurement_plan_summary = excluded.measurement_plan_summary,
        approval_requirements_json = excluded.approval_requirements_json,
        resource_evaluation_json = excluded.resource_evaluation_json,
        monitoring_status_json = excluded.monitoring_status_json,
        linked_decision_id = excluded.linked_decision_id,
        linked_execution_plan_id = excluded.linked_execution_plan_id,
        linked_experiment_id = excluded.linked_experiment_id,
        updated_at = excluded.updated_at`,
      [
        strategy.strategyId,
        strategy.workspaceId,
        strategy.objectiveId,
        strategy.title,
        strategy.currentSituation,
        strategy.recommendedOptionId,
        strategy.status,
        strategy.currentVersion,
        JSON.stringify(strategy.agentContracts),
        JSON.stringify(strategy.expectedOutcomes),
        strategy.executionPlanSummary,
        strategy.measurementPlanSummary,
        JSON.stringify(strategy.approvalRequirements),
        JSON.stringify(strategy.resourceEvaluation),
        JSON.stringify(strategy.monitoringStatus),
        strategy.linkedDecisionId,
        strategy.linkedExecutionPlanId,
        strategy.linkedExecutionPlanId ? strategy.linkedExperimentId : null,
        strategy.traceId,
        strategy.correlationId,
        JSON.stringify(redactSecrets(strategy.provenance)),
        strategy.createdByUserId,
        strategy.createdAt,
        strategy.updatedAt,
      ]
    );
    return strategy;
  }

  public getStrategy(workspaceId: string, strategyId: string): StrategyRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM strategies WHERE workspace_id = ? AND strategy_id = ?`,
      [workspaceId, strategyId]
    );
    return row ? this.mapStrategyRow(row) : null;
  }

  public listStrategies(
    workspaceId: string,
    filters?: {
      objectiveId?: string;
      status?: string;
    }
  ): StrategyRecord[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];
    if (filters?.objectiveId) {
      clauses.push(`objective_id = ?`);
      params.push(filters.objectiveId);
    }
    if (filters?.status) {
      clauses.push(`status = ?`);
      params.push(filters.status);
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM strategies WHERE ${clauses.join(' AND ')} ORDER BY updated_at DESC`,
      params
    );
    return rows.map((r) => this.mapStrategyRow(r));
  }

  private mapStrategyRow(r: Record<string, any>): StrategyRecord {
    return {
      strategyId: String(r.strategy_id),
      workspaceId: String(r.workspace_id),
      objectiveId: String(r.objective_id),
      title: String(r.title),
      currentSituation: String(r.current_situation),
      recommendedOptionId: String(r.recommended_option_id),
      status: r.status,
      currentVersion: Number(r.current_version || 1),
      agentContracts: JSON.parse(String(r.agent_contracts_json || '[]')),
      expectedOutcomes: JSON.parse(String(r.expected_outcomes_json || '[]')),
      executionPlanSummary: String(r.execution_plan_summary),
      measurementPlanSummary: String(r.measurement_plan_summary),
      approvalRequirements: JSON.parse(String(r.approval_requirements_json || '{}')),
      resourceEvaluation: JSON.parse(String(r.resource_evaluation_json || '{}')),
      monitoringStatus: JSON.parse(String(r.monitoring_status_json || '{}')),
      linkedDecisionId: r.linked_decision_id ? String(r.linked_decision_id) : null,
      linkedExecutionPlanId: r.linked_execution_plan_id ? String(r.linked_execution_plan_id) : null,
      linkedExperimentId: r.linked_experiment_id ? String(r.linked_experiment_id) : null,
      traceId: String(r.trace_id),
      correlationId: String(r.correlation_id),
      provenance: JSON.parse(String(r.provenance_json || '{}')),
      createdByUserId: String(r.created_by_user_id),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ===========================================================================
  // 3. STRATEGY VERSIONS
  // ===========================================================================

  public saveStrategyVersion(ver: StrategyVersionRecord): StrategyVersionRecord {
    this.db.execute(
      `INSERT INTO strategy_versions (
        version_id, strategy_id, workspace_id, version_number, version_label,
        previous_plan_json, current_plan_json, changes_summary, reason,
        evidence_json, actor_user_id, approval_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(strategy_id, version_number) DO UPDATE SET
        approval_status = excluded.approval_status,
        changes_summary = excluded.changes_summary`,
      [
        ver.versionId,
        ver.strategyId,
        ver.workspaceId,
        ver.versionNumber,
        ver.versionLabel,
        ver.previousPlanSnapshot ? JSON.stringify(redactSecrets(ver.previousPlanSnapshot)) : null,
        JSON.stringify(redactSecrets(ver.currentPlanSnapshot)),
        ver.changesSummary,
        ver.reason,
        JSON.stringify(redactSecrets(ver.evidence)),
        ver.actorUserId,
        ver.approvalStatus,
        ver.createdAt,
      ]
    );
    return ver;
  }

  public listStrategyVersions(workspaceId: string, strategyId: string): StrategyVersionRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM strategy_versions WHERE workspace_id = ? AND strategy_id = ? ORDER BY version_number ASC`,
      [workspaceId, strategyId]
    );
    return rows.map((r) => ({
      versionId: String(r.version_id),
      strategyId: String(r.strategy_id),
      workspaceId: String(r.workspace_id),
      versionNumber: Number(r.version_number),
      versionLabel: String(r.version_label),
      previousPlanSnapshot: r.previous_plan_json ? JSON.parse(String(r.previous_plan_json)) : null,
      currentPlanSnapshot: JSON.parse(String(r.current_plan_json || '{}')),
      changesSummary: String(r.changes_summary),
      reason: String(r.reason),
      evidence: JSON.parse(String(r.evidence_json || '[]')),
      actorUserId: String(r.actor_user_id),
      approvalStatus: r.approval_status,
      createdAt: String(r.created_at),
    }));
  }

  // ===========================================================================
  // 4. STRATEGY OPTIONS
  // ===========================================================================

  public saveStrategyOption(opt: StrategyOptionRecord): StrategyOptionRecord {
    this.db.execute(
      `INSERT INTO strategy_options (
        option_id, strategy_id, workspace_id, title, summary, is_recommended,
        expected_measurable_impact, estimated_impact_label, cost_usd,
        effort_hours, risk_level, data_confidence, execution_complexity,
        dependency_count, time_to_measurement_days, tradeoffs_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(option_id) DO UPDATE SET
        is_recommended = excluded.is_recommended`,
      [
        opt.optionId,
        opt.strategyId,
        opt.workspaceId,
        opt.title,
        opt.summary,
        opt.isRecommended ? 1 : 0,
        opt.expectedMeasurableImpact,
        opt.estimatedImpactLabel,
        opt.costUsd,
        opt.effortHours,
        opt.riskLevel,
        opt.dataConfidence,
        opt.executionComplexity,
        opt.dependencyCount,
        opt.timeToMeasurementDays,
        JSON.stringify(opt.tradeoffs),
        opt.createdAt,
      ]
    );
    return opt;
  }

  public listStrategyOptions(workspaceId: string, strategyId?: string): StrategyOptionRecord[] {
    const rows = strategyId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_options WHERE workspace_id = ? AND strategy_id = ? ORDER BY created_at ASC`,
          [workspaceId, strategyId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_options WHERE workspace_id = ? ORDER BY created_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => ({
      optionId: String(r.option_id),
      strategyId: String(r.strategy_id),
      workspaceId: String(r.workspace_id),
      title: String(r.title),
      summary: String(r.summary),
      isRecommended: Boolean(Number(r.is_recommended)),
      expectedMeasurableImpact: String(r.expected_measurable_impact),
      estimatedImpactLabel: 'ESTIMATE',
      costUsd: Number(r.cost_usd),
      effortHours: Number(r.effort_hours),
      riskLevel: r.risk_level,
      dataConfidence: Number(r.data_confidence),
      executionComplexity: r.execution_complexity,
      dependencyCount: Number(r.dependency_count),
      timeToMeasurementDays: Number(r.time_to_measurement_days),
      tradeoffs: JSON.parse(String(r.tradeoffs_json || '[]')),
      createdAt: String(r.created_at),
    }));
  }

  // ===========================================================================
  // 5. STRATEGY TASKS & DAG DEPENDENCIES
  // ===========================================================================

  public saveStrategyTask(task: StrategyTaskRecord): StrategyTaskRecord {
    this.db.execute(
      `INSERT INTO strategy_tasks (
        task_id, strategy_id, objective_id, workspace_id, agent_id,
        title, description, priority, dependencies_json, required_data_json,
        required_tools_json, approval_required, execution_mode,
        acceptance_criteria_json, status, blocker_reason, output_summary,
        linked_execution_id, provenance_json, started_at, completed_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(task_id) DO UPDATE SET
        status = excluded.status,
        blocker_reason = excluded.blocker_reason,
        output_summary = excluded.output_summary,
        linked_execution_id = excluded.linked_execution_id,
        started_at = excluded.started_at,
        completed_at = excluded.completed_at,
        updated_at = excluded.updated_at`,
      [
        task.taskId,
        task.strategyId,
        task.objectiveId,
        task.workspaceId,
        task.agent,
        task.title,
        task.description,
        task.priority,
        JSON.stringify(task.dependencies),
        JSON.stringify(task.requiredData),
        JSON.stringify(task.requiredTools),
        task.approvalRequired ? 1 : 0,
        task.executionMode,
        JSON.stringify(task.acceptanceCriteria),
        task.status,
        task.blockerReason,
        task.outputSummary,
        task.linkedExecutionId,
        JSON.stringify(redactSecrets(task.provenance)),
        task.startedAt,
        task.completedAt,
        task.createdAt,
        task.updatedAt,
      ]
    );
    return task;
  }

  public getStrategyTask(workspaceId: string, taskId: string): StrategyTaskRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM strategy_tasks WHERE workspace_id = ? AND task_id = ?`,
      [workspaceId, taskId]
    );
    return row ? this.mapStrategyTaskRow(row) : null;
  }

  public listStrategyTasks(
    workspaceId: string,
    filters?: {
      strategyId?: string;
      objectiveId?: string;
      agent?: string;
      status?: string;
    }
  ): StrategyTaskRecord[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];
    if (filters?.strategyId) {
      clauses.push(`strategy_id = ?`);
      params.push(filters.strategyId);
    }
    if (filters?.objectiveId) {
      clauses.push(`objective_id = ?`);
      params.push(filters.objectiveId);
    }
    if (filters?.agent) {
      clauses.push(`agent_id = ?`);
      params.push(filters.agent);
    }
    if (filters?.status) {
      clauses.push(`status = ?`);
      params.push(filters.status);
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM strategy_tasks WHERE ${clauses.join(' AND ')} ORDER BY created_at ASC`,
      params
    );
    return rows.map((r) => this.mapStrategyTaskRow(r));
  }

  private mapStrategyTaskRow(r: Record<string, any>): StrategyTaskRecord {
    return {
      taskId: String(r.task_id),
      strategyId: String(r.strategy_id),
      objectiveId: String(r.objective_id),
      workspaceId: String(r.workspace_id),
      agent: r.agent_id,
      title: String(r.title),
      description: String(r.description),
      priority: r.priority,
      dependencies: JSON.parse(String(r.dependencies_json || '[]')),
      requiredData: JSON.parse(String(r.required_data_json || '[]')),
      requiredTools: JSON.parse(String(r.required_tools_json || '[]')),
      approvalRequired: Boolean(Number(r.approval_required)),
      executionMode: r.execution_mode,
      acceptanceCriteria: JSON.parse(String(r.acceptance_criteria_json || '[]')),
      status: r.status,
      blockerReason: r.blocker_reason ? String(r.blocker_reason) : null,
      outputSummary: r.output_summary ? String(r.output_summary) : null,
      linkedExecutionId: r.linked_execution_id ? String(r.linked_execution_id) : null,
      provenance: JSON.parse(String(r.provenance_json || '{}')),
      startedAt: r.started_at ? String(r.started_at) : null,
      completedAt: r.completed_at ? String(r.completed_at) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  public saveStrategyDependency(dep: StrategyDependencyEdge): StrategyDependencyEdge {
    this.db.execute(
      `INSERT INTO strategy_dependencies (
        dependency_id, strategy_id, workspace_id, from_task_id, to_task_id,
        from_agent, to_agent, dependency_type, status, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(dependency_id) DO UPDATE SET
        status = excluded.status,
        updated_at = excluded.updated_at`,
      [
        dep.dependencyId,
        dep.strategyId,
        dep.workspaceId,
        dep.fromTaskId,
        dep.toTaskId,
        dep.fromAgent,
        dep.toAgent,
        dep.dependencyType,
        dep.status,
        dep.updatedAt,
      ]
    );
    return dep;
  }

  public listStrategyDependencies(workspaceId: string, strategyId?: string): StrategyDependencyEdge[] {
    const rows = strategyId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_dependencies WHERE workspace_id = ? AND strategy_id = ?`,
          [workspaceId, strategyId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_dependencies WHERE workspace_id = ?`,
          [workspaceId]
        );
    return rows.map((r) => ({
      dependencyId: String(r.dependency_id),
      strategyId: String(r.strategy_id),
      workspaceId: String(r.workspace_id),
      fromTaskId: String(r.from_task_id),
      toTaskId: String(r.to_task_id),
      fromAgent: r.from_agent,
      toAgent: r.to_agent,
      dependencyType: r.dependency_type,
      status: r.status,
      updatedAt: String(r.updated_at),
    }));
  }

  // ===========================================================================
  // 6. RESOURCES, APPROVALS, RISKS, ASSUMPTIONS, MEASUREMENTS & LEARNING
  // ===========================================================================

  public saveStrategyResource(res: StrategyResourceRecord): StrategyResourceRecord {
    this.db.execute(
      `INSERT INTO strategy_resources (
        resource_id, strategy_id, workspace_id, available_time_hours, required_time_hours,
        available_budget_usd, required_budget_usd, agent_capacity_json,
        integration_availability_json, data_availability_json,
        constraints_detected_json, feasible, evaluated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(resource_id) DO UPDATE SET
        constraints_detected_json = excluded.constraints_detected_json,
        feasible = excluded.feasible,
        evaluated_at = excluded.evaluated_at`,
      [
        res.resourceId,
        res.strategyId,
        res.workspaceId,
        res.availableTimeHours,
        res.requiredTimeHours,
        res.availableBudgetUsd,
        res.requiredBudgetUsd,
        JSON.stringify(res.agentCapacity),
        JSON.stringify(res.integrationAvailability),
        JSON.stringify(res.dataAvailability),
        JSON.stringify(res.constraintsDetected),
        res.feasible ? 1 : 0,
        res.evaluatedAt,
      ]
    );
    return res;
  }

  public saveStrategyApproval(appr: StrategyApprovalRecord): StrategyApprovalRecord {
    this.db.execute(
      `INSERT INTO strategy_approvals (
        approval_id, strategy_id, workspace_id, version_number, status,
        requester_user_id, requester_role, approver_user_id, approver_role,
        required_role, execution_scope, external_actions_json,
        rollback_strategy, decision_notes, expires_at, requested_at, decided_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(approval_id) DO UPDATE SET
        status = excluded.status,
        approver_user_id = excluded.approver_user_id,
        approver_role = excluded.approver_role,
        decision_notes = excluded.decision_notes,
        decided_at = excluded.decided_at,
        updated_at = excluded.updated_at`,
      [
        appr.approvalId,
        appr.strategyId,
        appr.workspaceId,
        appr.versionNumber,
        appr.status,
        appr.requesterUserId,
        appr.requesterRole,
        appr.approverUserId,
        appr.approverRole,
        appr.requiredRole,
        appr.executionScope,
        JSON.stringify(appr.externalActions),
        appr.rollbackStrategy,
        appr.decisionNotes,
        appr.expiresAt,
        appr.requestedAt,
        appr.decidedAt,
        appr.updatedAt,
      ]
    );
    return appr;
  }

  public listStrategyApprovals(workspaceId: string, strategyId?: string): StrategyApprovalRecord[] {
    const rows = strategyId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_approvals WHERE workspace_id = ? AND strategy_id = ? ORDER BY updated_at DESC`,
          [workspaceId, strategyId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_approvals WHERE workspace_id = ? ORDER BY updated_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => ({
      approvalId: String(r.approval_id),
      strategyId: String(r.strategy_id),
      workspaceId: String(r.workspace_id),
      versionNumber: Number(r.version_number || 1),
      status: r.status,
      requesterUserId: String(r.requester_user_id),
      requesterRole: r.requester_role,
      approverUserId: r.approver_user_id ? String(r.approver_user_id) : null,
      approverRole: r.approver_role ? r.approver_role : null,
      requiredRole: r.required_role,
      executionScope: String(r.execution_scope),
      externalActions: JSON.parse(String(r.external_actions_json || '[]')),
      rollbackStrategy: String(r.rollback_strategy),
      decisionNotes: r.decision_notes ? String(r.decision_notes) : null,
      expiresAt: String(r.expires_at),
      requestedAt: String(r.requested_at),
      decidedAt: r.decided_at ? String(r.decided_at) : null,
      updatedAt: String(r.updated_at),
    }));
  }

  public saveStrategyRisk(risk: StrategyRiskRecord): StrategyRiskRecord {
    this.db.execute(
      `INSERT INTO strategy_risks (
        risk_id, strategy_id, workspace_id, category, severity,
        description, mitigation, owner_agent, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(risk_id) DO UPDATE SET
        status = excluded.status,
        severity = excluded.severity`,
      [
        risk.riskId,
        risk.strategyId,
        risk.workspaceId,
        risk.category,
        risk.severity,
        risk.description,
        risk.mitigation,
        risk.ownerAgent,
        risk.status,
        risk.createdAt,
      ]
    );
    return risk;
  }

  public listStrategyRisks(workspaceId: string, strategyId?: string): StrategyRiskRecord[] {
    const rows = strategyId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_risks WHERE workspace_id = ? AND strategy_id = ? ORDER BY created_at DESC`,
          [workspaceId, strategyId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_risks WHERE workspace_id = ? ORDER BY created_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => ({
      riskId: String(r.risk_id),
      strategyId: String(r.strategy_id),
      workspaceId: String(r.workspace_id),
      category: String(r.category),
      severity: r.severity,
      description: String(r.description),
      mitigation: String(r.mitigation),
      ownerAgent: r.owner_agent,
      status: r.status,
      createdAt: String(r.created_at),
    }));
  }

  public saveStrategyAssumption(assump: StrategyAssumptionRecord): StrategyAssumptionRecord {
    this.db.execute(
      `INSERT INTO strategy_assumptions (
        assumption_id, strategy_id, workspace_id, statement,
        validation_method, status, evidence_ref, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(assumption_id) DO UPDATE SET
        status = excluded.status,
        updated_at = excluded.updated_at`,
      [
        assump.assumptionId,
        assump.strategyId,
        assump.workspaceId,
        assump.statement,
        assump.validationMethod,
        assump.status,
        assump.evidenceRef,
        assump.updatedAt,
      ]
    );
    return assump;
  }

  public listStrategyAssumptions(workspaceId: string, strategyId?: string): StrategyAssumptionRecord[] {
    const rows = strategyId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_assumptions WHERE workspace_id = ? AND strategy_id = ? ORDER BY updated_at DESC`,
          [workspaceId, strategyId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_assumptions WHERE workspace_id = ? ORDER BY updated_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => ({
      assumptionId: String(r.assumption_id),
      strategyId: String(r.strategy_id),
      workspaceId: String(r.workspace_id),
      statement: String(r.statement),
      validationMethod: String(r.validation_method),
      status: r.status,
      evidenceRef: r.evidence_ref ? String(r.evidence_ref) : null,
      updatedAt: String(r.updated_at),
    }));
  }

  public saveStrategyMeasurement(m: StrategyMeasurementRecord): StrategyMeasurementRecord {
    this.db.execute(
      `INSERT INTO strategy_measurements (
        measurement_id, strategy_id, objective_id, workspace_id, metric_name,
        baseline_value, target_value, measured_value, delta_percent,
        sample_size, is_simulated, provenance_label, experiment_id,
        execution_id, measured_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        m.measurementId,
        m.strategyId,
        m.objectiveId,
        m.workspaceId,
        m.metricName,
        m.baselineValue,
        m.targetValue,
        m.measuredValue,
        m.deltaPercent,
        m.sampleSize,
        m.isSimulated ? 1 : 0,
        m.provenanceLabel,
        m.experimentId,
        m.executionId,
        m.measuredAt,
      ]
    );
    return m;
  }

  public listStrategyMeasurements(
    workspaceId: string,
    strategyId?: string,
    excludeSimulated = false
  ): StrategyMeasurementRecord[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];
    if (strategyId) {
      clauses.push(`strategy_id = ?`);
      params.push(strategyId);
    }
    if (excludeSimulated) {
      clauses.push(`is_simulated = 0`);
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM strategy_measurements WHERE ${clauses.join(' AND ')} ORDER BY measured_at DESC`,
      params
    );
    return rows.map((r) => ({
      measurementId: String(r.measurement_id),
      strategyId: String(r.strategy_id),
      objectiveId: String(r.objective_id),
      workspaceId: String(r.workspace_id),
      metricName: String(r.metric_name),
      baselineValue: Number(r.baseline_value),
      targetValue: Number(r.target_value),
      measuredValue: Number(r.measured_value),
      deltaPercent: Number(r.delta_percent),
      sampleSize: Number(r.sample_size),
      isSimulated: Boolean(Number(r.is_simulated)),
      provenanceLabel: r.provenance_label,
      experimentId: r.experiment_id ? String(r.experiment_id) : null,
      executionId: r.execution_id ? String(r.execution_id) : null,
      measuredAt: String(r.measured_at),
    }));
  }

  public saveStrategyLearning(l: StrategyLearningRecord): StrategyLearningRecord {
    this.db.execute(
      `INSERT INTO strategy_learning (
        learning_id, strategy_id, objective_id, workspace_id, pattern_type,
        title, summary, measured_outcome, validated_assumptions_json,
        failed_assumptions_json, execution_constraints_json, promoted_to_memory,
        memory_id, verification_status, provenance_json, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        l.learningId,
        l.strategyId,
        l.objectiveId,
        l.workspaceId,
        l.patternType,
        l.title,
        l.summary,
        l.measuredOutcome,
        JSON.stringify(l.validatedAssumptions),
        JSON.stringify(l.failedAssumptions),
        JSON.stringify(l.executionConstraints),
        l.promotedToMemory ? 1 : 0,
        l.memoryId,
        l.verificationStatus,
        JSON.stringify(redactSecrets(l.provenance)),
        l.recordedAt,
      ]
    );
    return l;
  }

  public listStrategyLearnings(workspaceId: string, strategyId?: string): StrategyLearningRecord[] {
    const rows = strategyId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_learning WHERE workspace_id = ? AND strategy_id = ? ORDER BY recorded_at DESC`,
          [workspaceId, strategyId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM strategy_learning WHERE workspace_id = ? ORDER BY recorded_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => ({
      learningId: String(r.learning_id),
      strategyId: String(r.strategy_id),
      objectiveId: String(r.objective_id),
      workspaceId: String(r.workspace_id),
      patternType: r.pattern_type,
      title: String(r.title),
      summary: String(r.summary),
      measuredOutcome: String(r.measured_outcome),
      validatedAssumptions: JSON.parse(String(r.validated_assumptions_json || '[]')),
      failedAssumptions: JSON.parse(String(r.failed_assumptions_json || '[]')),
      executionConstraints: JSON.parse(String(r.execution_constraints_json || '[]')),
      promotedToMemory: Boolean(Number(r.promoted_to_memory)),
      memoryId: r.memory_id ? String(r.memory_id) : null,
      verificationStatus: r.verification_status,
      provenance: JSON.parse(String(r.provenance_json || '{}')),
      recordedAt: String(r.recorded_at),
    }));
  }
}
