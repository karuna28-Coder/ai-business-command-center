/**
 * PHASE 3.12 — BUSINESS SIMULATION REPOSITORY
 * SQLite persistence layer for Scenarios, Runs, Results, Comparisons, and Learnings
 */

import type { DatabaseProvider } from '../data/database';
import type {
  ScenarioAssumption,
  ScenarioComparisonMatrixItem,
  ScenarioVariable,
  SimulationComparison,
  SimulationLearning,
  SimulationResult,
  SimulationRun,
  SimulationScenario,
} from './simulationTypes';

export class SimulationRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public createScenario(scenario: SimulationScenario): void {
    this.db.transaction(() => {
      this.db.execute(
        `INSERT OR REPLACE INTO simulation_scenarios (
          scenario_id, workspace_id, name, description, category,
          baseline_snapshot_id, is_active, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          scenario.scenarioId,
          scenario.workspaceId,
          scenario.name,
          scenario.description,
          scenario.category,
          scenario.baselineSnapshotId || null,
          scenario.isActive ? 1 : 0,
          scenario.createdBy,
          scenario.createdAt,
          scenario.updatedAt,
        ]
      );

      // Save variables
      this.db.execute(
        `DELETE FROM simulation_variables WHERE scenario_id = ?`,
        [scenario.scenarioId]
      );
      for (const v of scenario.variables) {
        this.db.execute(
          `INSERT INTO simulation_variables (
            variable_id, scenario_id, workspace_id, variable_type, name, unit,
            baseline_value, simulated_value, delta_value, delta_percent, min_bound, max_bound, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            v.variableId,
            scenario.scenarioId,
            scenario.workspaceId,
            v.variableType,
            v.name,
            v.unit,
            v.baselineValue,
            v.simulatedValue,
            v.deltaValue,
            v.deltaPercent,
            v.minBound ?? null,
            v.maxBound ?? null,
            new Date().toISOString(),
          ]
        );
      }

      // Save assumptions
      this.db.execute(
        `DELETE FROM simulation_assumptions WHERE scenario_id = ?`,
        [scenario.scenarioId]
      );
      for (const a of scenario.assumptions) {
        this.db.execute(
          `INSERT INTO simulation_assumptions (
            assumption_id, scenario_id, variable_id, workspace_id, statement,
            justification, confidence, evidence_json, is_contradictory, validation_error, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            a.assumptionId,
            scenario.scenarioId,
            a.variableId ?? null,
            scenario.workspaceId,
            a.statement,
            a.justification,
            a.confidence,
            JSON.stringify(a.evidenceReferences),
            a.isContradictory ? 1 : 0,
            a.validationError ?? null,
            new Date().toISOString(),
          ]
        );
      }
    });
  }

  public getScenario(scenarioId: string, workspaceId: string): SimulationScenario | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM simulation_scenarios WHERE scenario_id = ? AND workspace_id = ?`,
      [scenarioId, workspaceId]
    );
    if (!row) return null;

    const varRows = this.db.query<any>(
      `SELECT * FROM simulation_variables WHERE scenario_id = ?`,
      [scenarioId]
    );
    const variables: ScenarioVariable[] = varRows.map((r) => ({
      variableId: r.variable_id,
      scenarioId: r.scenario_id,
      variableType: r.variable_type,
      name: r.name,
      unit: r.unit,
      baselineValue: Number(r.baseline_value),
      simulatedValue: Number(r.simulated_value),
      deltaValue: Number(r.delta_value),
      deltaPercent: Number(r.delta_percent),
      minBound: r.min_bound != null ? Number(r.min_bound) : undefined,
      maxBound: r.max_bound != null ? Number(r.max_bound) : undefined,
      isEstimate: true,
    }));

    const assumpRows = this.db.query<any>(
      `SELECT * FROM simulation_assumptions WHERE scenario_id = ?`,
      [scenarioId]
    );
    const assumptions: ScenarioAssumption[] = assumpRows.map((r) => ({
      assumptionId: r.assumption_id,
      scenarioId: r.scenario_id,
      variableId: r.variable_id ?? undefined,
      statement: r.statement,
      justification: r.justification,
      confidence: Number(r.confidence),
      evidenceReferences: JSON.parse(r.evidence_json || '[]'),
      isContradictory: Boolean(r.is_contradictory),
      validationError: r.validation_error ?? undefined,
    }));

    return {
      scenarioId: row.scenario_id,
      workspaceId: row.workspace_id,
      name: row.name,
      description: row.description,
      category: row.category,
      baselineSnapshotId: row.baseline_snapshot_id ?? undefined,
      variables,
      assumptions,
      isActive: Boolean(row.is_active),
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public listScenarios(workspaceId: string): SimulationScenario[] {
    const rows = this.db.query<any>(
      `SELECT scenario_id FROM simulation_scenarios WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows
      .map((r) => this.getScenario(r.scenario_id, workspaceId))
      .filter((s): s is SimulationScenario => s !== null);
  }

  public saveRun(run: SimulationRun): void {
    this.db.execute(
      `INSERT OR REPLACE INTO simulation_runs (
        run_id, scenario_id, workspace_id, status, execution_duration_ms,
        baseline_metrics_json, simulated_metrics_json, deltas_json, data_quality,
        confidence, is_estimate, summary, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        run.runId,
        run.scenarioId,
        run.workspaceId,
        run.status,
        run.executionDurationMs,
        JSON.stringify(run.baselineMetrics),
        JSON.stringify(run.simulatedMetrics),
        JSON.stringify(run.deltas),
        run.dataQuality,
        run.confidence,
        run.isEstimate ? 1 : 0,
        run.summary,
        run.createdAt,
      ]
    );
  }

  public getRun(runId: string, workspaceId: string): SimulationRun | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM simulation_runs WHERE run_id = ? AND workspace_id = ?`,
      [runId, workspaceId]
    );
    if (!row) return null;

    const run: SimulationRun = {
      runId: row.run_id,
      scenarioId: row.scenario_id,
      workspaceId: row.workspace_id,
      status: row.status,
      executionDurationMs: Number(row.execution_duration_ms),
      baselineMetrics: JSON.parse(row.baseline_metrics_json),
      simulatedMetrics: JSON.parse(row.simulated_metrics_json),
      deltas: JSON.parse(row.deltas_json),
      dataQuality: row.data_quality,
      confidence: Number(row.confidence),
      isEstimate: true,
      summary: row.summary,
      createdAt: row.created_at,
    };

    const result = this.getResultByRunId(runId, workspaceId);
    if (result) run.result = result;

    return run;
  }

  public listRuns(scenarioId: string, workspaceId: string): SimulationRun[] {
    const rows = this.db.query<any>(
      `SELECT run_id FROM simulation_runs WHERE scenario_id = ? AND workspace_id = ? ORDER BY created_at DESC`,
      [scenarioId, workspaceId]
    );
    return rows
      .map((r) => this.getRun(r.run_id, workspaceId))
      .filter((r): r is SimulationRun => r !== null);
  }

  public saveResult(result: SimulationResult): void {
    this.db.execute(
      `INSERT OR REPLACE INTO simulation_results (
        result_id, run_id, scenario_id, workspace_id, metrics_json,
        breakdown_json, sensitivity_json, risk_json, evidence_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        result.resultId,
        result.runId,
        result.scenarioId,
        result.workspaceId,
        JSON.stringify({ baseline: result.baseline, simulated: result.simulated, delta: result.delta }),
        JSON.stringify(result.breakdownByMonth),
        JSON.stringify(result.sensitivitySummary),
        JSON.stringify(result.riskAssessment),
        JSON.stringify(result.evidenceList),
        result.generatedAt,
      ]
    );
  }

  public getResultByRunId(runId: string, workspaceId: string): SimulationResult | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM simulation_results WHERE run_id = ? AND workspace_id = ?`,
      [runId, workspaceId]
    );
    if (!row) return null;

    const metrics = JSON.parse(row.metrics_json);
    const runRow = this.db.queryOne<any>(
      `SELECT * FROM simulation_runs WHERE run_id = ?`,
      [runId]
    );

    return {
      resultId: row.result_id,
      runId: row.run_id,
      scenarioId: row.scenario_id,
      workspaceId: row.workspace_id,
      baseline: metrics.baseline,
      simulated: metrics.simulated,
      delta: metrics.delta,
      dataQuality: runRow?.data_quality || 'HIGH',
      confidence: Number(runRow?.confidence || 0.85),
      isEstimate: true,
      isHypothetical: true,
      breakdownByMonth: JSON.parse(row.breakdown_json || '[]'),
      sensitivitySummary: JSON.parse(row.sensitivity_json || '[]'),
      riskAssessment: JSON.parse(row.risk_json || '{}'),
      evidenceList: JSON.parse(row.evidence_json || '[]'),
      summary: runRow?.summary || 'Simulation completed successfully.',
      generatedAt: row.created_at,
    };
  }

  public getLatestResultForScenario(scenarioId: string, workspaceId: string): SimulationResult | null {
    const row = this.db.queryOne<any>(
      `SELECT r.run_id FROM simulation_runs r
       JOIN simulation_results res ON r.run_id = res.run_id
       WHERE r.scenario_id = ? AND r.workspace_id = ? AND r.status = 'COMPLETED'
       ORDER BY r.created_at DESC LIMIT 1`,
      [scenarioId, workspaceId]
    );
    if (!row) return null;
    return this.getResultByRunId(row.run_id, workspaceId);
  }

  public saveComparison(comparison: SimulationComparison): void {
    this.db.execute(
      `INSERT OR REPLACE INTO simulation_comparisons (
        comparison_id, workspace_id, name, scenario_ids_json, base_scenario_id,
        matrix_json, trade_offs_json, recommendation_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        comparison.comparisonId,
        comparison.workspaceId,
        comparison.name,
        JSON.stringify(comparison.scenarioIds),
        comparison.baseScenarioId,
        JSON.stringify(comparison.matrix),
        JSON.stringify(comparison.tradeOffAnalysis),
        JSON.stringify(comparison.recommendations),
        comparison.createdAt,
      ]
    );
  }

  public getComparison(comparisonId: string, workspaceId: string): SimulationComparison | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM simulation_comparisons WHERE comparison_id = ? AND workspace_id = ?`,
      [comparisonId, workspaceId]
    );
    if (!row) return null;

    const matrix: ScenarioComparisonMatrixItem[] = JSON.parse(row.matrix_json || '[]');
    const sorted = [...matrix].sort((a, b) => b.score - a.score);
    const rankingByOutcome = sorted.map((item, idx) => ({
      rank: idx + 1,
      scenarioId: item.scenarioId,
      name: item.name,
      primaryAdvantage: item.deltaRevenueUsd > 0 ? `+$${item.deltaRevenueUsd.toLocaleString()} ARR` : `Higher margin`,
      tradeOff: item.cacUsd > 500 ? 'Higher CAC' : 'Standard effort',
      score: item.score,
    }));

    return {
      comparisonId: row.comparison_id,
      workspaceId: row.workspace_id,
      name: row.name,
      scenarioIds: JSON.parse(row.scenario_ids_json || '[]'),
      baseScenarioId: row.base_scenario_id,
      matrix,
      rankingByOutcome,
      tradeOffAnalysis: JSON.parse(row.trade_offs_json || '{}'),
      recommendations: JSON.parse(row.recommendation_json || '[]'),
      createdAt: row.created_at,
    };
  }

  public listComparisons(workspaceId: string): SimulationComparison[] {
    const rows = this.db.query<any>(
      `SELECT comparison_id FROM simulation_comparisons WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows
      .map((r) => this.getComparison(r.comparison_id, workspaceId))
      .filter((c): c is SimulationComparison => c !== null);
  }

  public saveLearning(learning: SimulationLearning): void {
    this.db.execute(
      `INSERT OR REPLACE INTO simulation_learnings (
        learning_id, scenario_id, workspace_id, experiment_id, hypothesis,
        simulated_delta_usd, measured_delta_usd, variance_usd, root_cause,
        validated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        learning.learningId,
        learning.scenarioId,
        learning.workspaceId,
        learning.experimentId ?? null,
        learning.hypothesis,
        learning.simulatedDeltaUsd,
        learning.measuredDeltaUsd ?? null,
        learning.varianceUsd ?? null,
        learning.rootCause ?? null,
        learning.validatedAt ?? null,
        learning.createdAt,
      ]
    );
  }

  public getLearnings(workspaceId: string): SimulationLearning[] {
    const rows = this.db.query<any>(
      `SELECT * FROM simulation_learnings WHERE workspace_id = ? ORDER BY created_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      learningId: r.learning_id,
      scenarioId: r.scenario_id,
      workspaceId: r.workspace_id,
      experimentId: r.experiment_id ?? undefined,
      hypothesis: r.hypothesis,
      simulatedDeltaUsd: Number(r.simulated_delta_usd),
      measuredDeltaUsd: r.measured_delta_usd != null ? Number(r.measured_delta_usd) : undefined,
      varianceUsd: r.variance_usd != null ? Number(r.variance_usd) : undefined,
      rootCause: r.root_cause ?? undefined,
      validatedAt: r.validated_at ?? undefined,
      createdAt: r.created_at,
    }));
  }
}
