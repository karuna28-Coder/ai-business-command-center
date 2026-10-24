/**
 * PHASE 4.1 — PREDICTIVE BUSINESS INTELLIGENCE REPOSITORY
 * SQLite persistence layer for forecasts, early warning signals,
 * backtesting evaluations, and prediction->simulation->decision integrations.
 */

import type { DatabaseProvider } from '../data/database';
import type {
  PredictiveForecast,
  EarlyWarningSignal,
  ForecastBacktestResult,
  PredictionSimulationDecisionIntegration,
  ForecastType,
  EarlyWarningSeverity,
  EarlyWarningStatus,
} from './predictiveTypes';

export class PredictiveRepository {
  constructor(private readonly db: DatabaseProvider) {}

  // =========================================================================
  // 1. PREDICTIVE FORECASTS
  // =========================================================================
  public saveForecast(forecast: PredictiveForecast): void {
    this.db.execute(
      `INSERT OR REPLACE INTO predictive_forecasts (
        forecast_id, workspace_id, forecast_type, target_metric, horizon_days, interval,
        baseline_value, predicted_end_value, predicted_growth_rate, confidence_score,
        uncertainty_score, data_quality, historical_points_used, model_freshness_hours,
        points_json, metadata_json, provenance_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        forecast.forecastId,
        forecast.workspaceId,
        forecast.forecastType,
        forecast.targetMetric,
        forecast.horizonDays,
        forecast.interval,
        forecast.baselineValue,
        forecast.predictedEndValue,
        forecast.predictedGrowthRatePct,
        forecast.confidenceScore,
        forecast.uncertaintyScore,
        forecast.dataQuality,
        forecast.historicalPointsUsed,
        forecast.modelFreshnessHours,
        JSON.stringify(forecast.points || []),
        JSON.stringify(forecast.metadata || {}),
        JSON.stringify(forecast.provenance),
        forecast.createdAt,
      ]
    );
  }

  public getForecast(forecastId: string): PredictiveForecast | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM predictive_forecasts WHERE forecast_id = ?`,
      [forecastId]
    );
    if (!row) return null;
    return this.mapForecastRow(row);
  }

  public listForecasts(
    workspaceId: string,
    options?: { forecastType?: ForecastType; limit?: number }
  ): PredictiveForecast[] {
    const ws = workspaceId || 'real';
    const limit = options?.limit ?? 20;
    let sql = `SELECT * FROM predictive_forecasts WHERE workspace_id = ?`;
    const params: unknown[] = [ws];
    if (options?.forecastType) {
      sql += ` AND forecast_type = ?`;
      params.push(options.forecastType);
    }
    sql += ` ORDER BY created_at DESC LIMIT ?`;
    params.push(limit);
    const rows = this.db.query<any>(sql, params);
    return rows.map((r) => this.mapForecastRow(r));
  }

  private mapForecastRow(row: any): PredictiveForecast {
    return {
      forecastId: row.forecast_id,
      workspaceId: row.workspace_id,
      forecastType: row.forecast_type,
      targetMetric: row.target_metric,
      horizonDays: Number(row.horizon_days),
      interval: row.interval,
      baselineValue: Number(row.baseline_value),
      predictedEndValue: Number(row.predicted_end_value),
      predictedGrowthRatePct: Number(row.predicted_growth_rate),
      confidenceScore: Number(row.confidence_score),
      uncertaintyScore: Number(row.uncertainty_score),
      dataQuality: row.data_quality,
      historicalPointsUsed: Number(row.historical_points_used),
      modelFreshnessHours: Number(row.model_freshness_hours),
      points: JSON.parse(row.points_json || '[]'),
      metadata: JSON.parse(row.metadata_json || '{}'),
      provenance: JSON.parse(row.provenance_json || '{}'),
      createdAt: row.created_at,
    };
  }

  // =========================================================================
  // 2. EARLY WARNING SIGNALS
  // =========================================================================
  public saveEarlyWarning(signal: EarlyWarningSignal): void {
    this.db.execute(
      `INSERT OR REPLACE INTO predictive_early_warnings (
        signal_id, workspace_id, domain, metric_name, severity, lead_time_days,
        probability, title, description, threshold_projected, current_value,
        predicted_value, recommended_mitigations_json, status, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        signal.signalId,
        signal.workspaceId,
        signal.domain,
        signal.metricName,
        signal.severity,
        signal.leadTimeDays,
        signal.probability,
        signal.title,
        signal.description,
        signal.thresholdProjected,
        signal.currentValue,
        signal.predictedValue,
        JSON.stringify(signal.recommendedMitigations || []),
        signal.status,
        signal.detectedAt,
      ]
    );
  }

  public getEarlyWarning(signalId: string): EarlyWarningSignal | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM predictive_early_warnings WHERE signal_id = ?`,
      [signalId]
    );
    if (!row) return null;
    return this.mapEarlyWarningRow(row);
  }

  public listEarlyWarnings(
    workspaceId: string,
    options?: { minSeverity?: EarlyWarningSeverity; status?: EarlyWarningStatus; limit?: number }
  ): EarlyWarningSignal[] {
    const ws = workspaceId || 'real';
    const limit = options?.limit ?? 30;
    let sql = `SELECT * FROM predictive_early_warnings WHERE workspace_id = ?`;
    const params: unknown[] = [ws];
    if (options?.status) {
      sql += ` AND status = ?`;
      params.push(options.status);
    }
    sql += ` ORDER BY detected_at DESC LIMIT ?`;
    params.push(limit);
    const rows = this.db.query<any>(sql, params);
    return rows.map((r) => this.mapEarlyWarningRow(r));
  }

  public updateEarlyWarningStatus(signalId: string, status: EarlyWarningStatus): void {
    this.db.execute(
      `UPDATE predictive_early_warnings SET status = ? WHERE signal_id = ?`,
      [status, signalId]
    );
  }

  private mapEarlyWarningRow(row: any): EarlyWarningSignal {
    return {
      signalId: row.signal_id,
      workspaceId: row.workspace_id,
      domain: row.domain,
      metricName: row.metric_name,
      severity: row.severity,
      leadTimeDays: Number(row.lead_time_days),
      probability: Number(row.probability),
      title: row.title,
      description: row.description,
      thresholdProjected: Number(row.threshold_projected),
      currentValue: Number(row.current_value),
      predictedValue: Number(row.predicted_value),
      recommendedMitigations: JSON.parse(row.recommended_mitigations_json || '[]'),
      status: row.status,
      detectedAt: row.detected_at,
    };
  }

  // =========================================================================
  // 3. BACKTESTING EVALUATIONS
  // =========================================================================
  public saveBacktestRecord(record: ForecastBacktestResult): void {
    this.db.execute(
      `INSERT OR REPLACE INTO predictive_backtest_records (
        backtest_id, workspace_id, target_metric, forecast_type, evaluation_window_days,
        mape_pct, rmse, directional_accuracy_pct, forecast_bias_pct, samples_count,
        accuracy_grade, recommendations_json, evaluated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.backtestId,
        record.workspaceId,
        record.targetMetric,
        record.forecastType,
        record.evaluationWindowDays,
        record.mapePct,
        record.rmse,
        record.directionalAccuracyPct,
        record.forecastBiasPct,
        record.samplesCount,
        record.accuracyGrade,
        JSON.stringify(record.recommendations || []),
        record.evaluatedAt,
      ]
    );
  }

  public getLatestBacktest(workspaceId: string, targetMetric: string): ForecastBacktestResult | null {
    const ws = workspaceId || 'real';
    const row = this.db.queryOne<any>(
      `SELECT * FROM predictive_backtest_records WHERE workspace_id = ? AND target_metric = ? ORDER BY evaluated_at DESC LIMIT 1`,
      [ws, targetMetric]
    );
    if (!row) return null;
    return this.mapBacktestRow(row);
  }

  public listBacktestRecords(workspaceId: string, limit = 20): ForecastBacktestResult[] {
    const ws = workspaceId || 'real';
    const rows = this.db.query<any>(
      `SELECT * FROM predictive_backtest_records WHERE workspace_id = ? ORDER BY evaluated_at DESC LIMIT ?`,
      [ws, limit]
    );
    return rows.map((r) => this.mapBacktestRow(r));
  }

  private mapBacktestRow(row: any): ForecastBacktestResult {
    return {
      backtestId: row.backtest_id,
      workspaceId: row.workspace_id,
      targetMetric: row.target_metric,
      forecastType: row.forecast_type,
      evaluationWindowDays: Number(row.evaluation_window_days),
      mapePct: Number(row.mape_pct),
      rmse: Number(row.rmse),
      directionalAccuracyPct: Number(row.directional_accuracy_pct),
      forecastBiasPct: Number(row.forecast_bias_pct),
      samplesCount: Number(row.samples_count),
      accuracyGrade: row.accuracy_grade,
      recommendations: JSON.parse(row.recommendations_json || '[]'),
      evaluatedAt: row.evaluated_at,
    };
  }

  // =========================================================================
  // 4. PREDICTION -> SIMULATION -> DECISION INTEGRATIONS
  // =========================================================================
  public saveIntegratedAction(action: PredictionSimulationDecisionIntegration): void {
    this.db.execute(
      `INSERT OR REPLACE INTO predictive_integrated_actions (
        integration_id, workspace_id, forecast_id, scenario_id, decision_option_id,
        governance_action_id, governance_classification, autonomy_level, projected_delta_usd,
        mitigation_summary, status, executed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        action.integrationId,
        action.workspaceId,
        action.forecastId,
        action.scenarioId,
        action.decisionOptionId,
        action.governanceActionId,
        action.governanceClassification,
        action.autonomyLevel,
        action.projectedDeltaUsd,
        action.mitigationSummary,
        action.status,
        action.executedAt,
      ]
    );
  }

  public listIntegratedActions(workspaceId: string, limit = 20): PredictionSimulationDecisionIntegration[] {
    const ws = workspaceId || 'real';
    const rows = this.db.query<any>(
      `SELECT * FROM predictive_integrated_actions WHERE workspace_id = ? ORDER BY executed_at DESC LIMIT ?`,
      [ws, limit]
    );
    return rows.map((r) => ({
      integrationId: r.integration_id,
      workspaceId: r.workspace_id,
      forecastId: r.forecast_id,
      scenarioId: r.scenario_id,
      decisionOptionId: r.decision_option_id,
      governanceActionId: r.governance_action_id,
      governanceClassification: r.governance_classification,
      autonomyLevel: Number(r.autonomy_level),
      projectedDeltaUsd: Number(r.projected_delta_usd),
      mitigationSummary: r.mitigation_summary,
      status: r.status,
      executedAt: r.executed_at,
    }));
  }
}
