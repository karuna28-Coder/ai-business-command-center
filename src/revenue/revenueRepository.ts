/**
 * PHASE 3.8 — REVENUE INTELLIGENCE SQLITE REPOSITORY
 */

import type { DatabaseProvider } from '../data/database';
import { redactSecrets } from '../integrations/integrationSecurity';
import type {
  FinancialScenarioRecord,
  RevenueForecastRecord,
  RevenueLearningRecord,
  RevenueMetricName,
  RevenueMetricValue,
  RevenueOpportunityRecord,
  RevenueSignalRecord,
  RevenueTransactionRecord,
} from './revenueTypes';

export class RevenueRepository {
  private readonly db: DatabaseProvider;

  constructor(db: DatabaseProvider) {
    this.db = db;
  }

  // ============================================================================
  // TRANSACTIONS
  // ============================================================================

  public insertTransaction(tx: RevenueTransactionRecord): void {
    const isDemoInt = tx.isDemo ? 1 : 0;
    const safeMeta = redactSecrets(tx.metadata || {});

    // Deterministic identity resolution by (workspace_id, provider, external_id)
    const existing = this.db.query<{ transaction_id: string }>(
      `SELECT transaction_id FROM revenue_transactions WHERE workspace_id = ? AND provider = ? AND external_id = ?`,
      [tx.workspaceId, tx.provider, tx.externalId]
    );
    const resolvedTxId = existing.length > 0 ? existing[0].transaction_id : tx.transactionId;

    this.db.execute(
      `INSERT OR REPLACE INTO revenue_transactions (
        transaction_id, workspace_id, external_id, provider, customer_id,
        amount, net_amount, fee, currency, type, status, is_demo,
        provenance_json, occurred_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        resolvedTxId,
        tx.workspaceId,
        tx.externalId,
        tx.provider,
        tx.customerId || null,
        tx.amount,
        tx.netAmount,
        tx.fee,
        tx.currency,
        tx.type,
        tx.status,
        isDemoInt,
        JSON.stringify({ ...tx.provenance, metadata: safeMeta }),
        tx.occurredAt,
        tx.createdAt,
      ]
    );
  }

  public listTransactions(
    workspaceId: string,
    options?: { limit?: number; since?: string }
  ): RevenueTransactionRecord[] {
    const limit = options?.limit || 100;
    const isDemoWorkspace = workspaceId === 'demo';
    const isDemoInt = isDemoWorkspace ? 1 : 0;

    let sql = `SELECT * FROM revenue_transactions WHERE workspace_id = ? AND is_demo = ?`;
    const params: any[] = [workspaceId, isDemoInt];

    if (options?.since) {
      sql += ` AND occurred_at >= ?`;
      params.push(options.since);
    }

    sql += ` ORDER BY occurred_at DESC LIMIT ?`;
    params.push(limit);

    const rows = this.db.query<Record<string, any>>(sql, params);
    return rows.map((r) => {
      let prov: any = {};
      try {
        prov = JSON.parse(r.provenance_json);
      } catch {
        // fallback
      }
      return {
        transactionId: r.transaction_id,
        workspaceId: r.workspace_id,
        externalId: r.external_id,
        provider: r.provider,
        customerId: r.customer_id,
        amount: Number(r.amount),
        netAmount: Number(r.net_amount),
        fee: Number(r.fee),
        currency: r.currency,
        type: r.type,
        status: r.status,
        isDemo: Boolean(r.is_demo),
        provenance: prov,
        occurredAt: r.occurred_at,
        createdAt: r.created_at,
        metadata: prov.metadata,
      };
    });
  }

  // ============================================================================
  // METRICS
  // ============================================================================

  public saveMetric(workspaceId: string, metric: RevenueMetricValue): void {
    const isDemoInt = metric.isDemo ? 1 : 0;
    this.db.execute(
      `INSERT OR REPLACE INTO revenue_metrics (
        metric_id, workspace_id, metric_name, current_value, previous_value,
        delta_percent, trend, time_window, unit, is_demo, provenance_json, calculated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `${workspaceId}_${metric.metricName}`,
        workspaceId,
        metric.metricName,
        metric.value,
        metric.previousValue,
        metric.deltaPercent,
        metric.trend,
        metric.timeWindow,
        metric.unit,
        isDemoInt,
        JSON.stringify(metric.provenance),
        metric.calculatedAt,
      ]
    );
  }

  public listMetrics(workspaceId: string): RevenueMetricValue[] {
    const isDemoWorkspace = workspaceId === 'demo';
    const isDemoInt = isDemoWorkspace ? 1 : 0;
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM revenue_metrics WHERE workspace_id = ? AND is_demo = ? ORDER BY calculated_at DESC`,
      [workspaceId, isDemoInt]
    );

    return rows.map((r) => {
      let prov: any = {};
      try {
        prov = JSON.parse(r.provenance_json);
      } catch {
        // fallback
      }
      return {
        metricName: r.metric_name as RevenueMetricName,
        label: r.metric_name.replace(/_/g, ' ').toUpperCase(),
        value: Number(r.current_value),
        previousValue: r.previous_value !== null ? Number(r.previous_value) : null,
        deltaPercent: r.delta_percent !== null ? Number(r.delta_percent) : null,
        trend: r.trend,
        unit: r.unit,
        timeWindow: r.time_window,
        confidence: prov.confidence || 0.95,
        freshness: prov.freshness || 'REAL_TIME',
        isDemo: Boolean(r.is_demo),
        isEstimate: Boolean(prov.isEstimate),
        provenance: prov,
        calculatedAt: r.calculated_at,
      };
    });
  }

  // ============================================================================
  // SIGNALS
  // ============================================================================

  public saveSignal(signal: RevenueSignalRecord): void {
    const isDemoInt = signal.isDemo ? 1 : 0;
    this.db.execute(
      `INSERT OR REPLACE INTO revenue_signals (
        signal_id, workspace_id, type, severity, title, summary,
        evidence_json, source, confidence, freshness, is_demo,
        provenance_json, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        signal.signalId,
        signal.workspaceId,
        signal.type,
        signal.severity,
        signal.title,
        signal.summary,
        JSON.stringify(signal.evidence),
        signal.source,
        signal.confidence,
        signal.freshness,
        isDemoInt,
        JSON.stringify(signal.provenance),
        signal.detectedAt,
      ]
    );
  }

  public listSignals(workspaceId: string, limit = 50): RevenueSignalRecord[] {
    const isDemoWorkspace = workspaceId === 'demo';
    const isDemoInt = isDemoWorkspace ? 1 : 0;
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM revenue_signals WHERE workspace_id = ? AND is_demo = ? ORDER BY detected_at DESC LIMIT ?`,
      [workspaceId, isDemoInt, limit]
    );

    return rows.map((r) => {
      let evidence: any = {};
      let prov: any = {};
      try {
        evidence = JSON.parse(r.evidence_json);
        prov = JSON.parse(r.provenance_json);
      } catch {
        // fallback
      }
      return {
        signalId: r.signal_id,
        workspaceId: r.workspace_id,
        type: r.type,
        severity: r.severity,
        title: r.title,
        summary: r.summary,
        evidence,
        source: r.source,
        confidence: Number(r.confidence),
        freshness: r.freshness,
        isDemo: Boolean(r.is_demo),
        provenance: prov,
        detectedAt: r.detected_at,
      };
    });
  }

  // ============================================================================
  // FORECASTS
  // ============================================================================

  public saveForecast(forecast: RevenueForecastRecord): void {
    const isDemoInt = forecast.isDemo ? 1 : 0;
    this.db.execute(
      `INSERT OR REPLACE INTO revenue_forecasts (
        forecast_id, workspace_id, metric_name, scenario, time_window,
        forecast_value, lower_bound, upper_bound, growth_rate_percent,
        method, input_points_count, confidence, assumptions_json,
        limitations_json, is_demo, provenance_json, generated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        forecast.forecastId,
        forecast.workspaceId,
        forecast.metricName,
        forecast.scenario,
        forecast.timeWindow,
        forecast.forecastValue,
        forecast.lowerBound,
        forecast.upperBound,
        forecast.growthRatePercent,
        forecast.method,
        forecast.inputPointsCount,
        forecast.confidence,
        JSON.stringify(forecast.assumptions),
        JSON.stringify(forecast.limitations),
        isDemoInt,
        JSON.stringify(forecast.provenance),
        forecast.generatedAt,
      ]
    );
  }

  public listForecasts(workspaceId: string, metricName?: string): RevenueForecastRecord[] {
    const isDemoWorkspace = workspaceId === 'demo';
    const isDemoInt = isDemoWorkspace ? 1 : 0;
    let sql = `SELECT * FROM revenue_forecasts WHERE workspace_id = ? AND is_demo = ?`;
    const params: any[] = [workspaceId, isDemoInt];

    if (metricName) {
      sql += ` AND metric_name = ?`;
      params.push(metricName);
    }
    sql += ` ORDER BY generated_at DESC`;

    const rows = this.db.query<Record<string, any>>(sql, params);
    return rows.map((r) => {
      let assumptions: string[] = [];
      let limitations: string[] = [];
      let prov: any = {};
      try {
        assumptions = JSON.parse(r.assumptions_json);
        limitations = JSON.parse(r.limitations_json);
        prov = JSON.parse(r.provenance_json);
      } catch {
        // fallback
      }
      return {
        forecastId: r.forecast_id,
        workspaceId: r.workspace_id,
        metricName: r.metric_name,
        scenario: r.scenario,
        timeWindow: r.time_window,
        forecastValue: r.forecast_value !== null ? Number(r.forecast_value) : null,
        lowerBound: r.lower_bound !== null ? Number(r.lower_bound) : null,
        upperBound: r.upper_bound !== null ? Number(r.upper_bound) : null,
        growthRatePercent: r.growth_rate_percent !== null ? Number(r.growth_rate_percent) : null,
        method: r.method,
        inputPointsCount: Number(r.input_points_count),
        confidence: Number(r.confidence),
        assumptions,
        limitations,
        isDemo: Boolean(r.is_demo),
        provenance: prov,
        generatedAt: r.generated_at,
      };
    });
  }

  // ============================================================================
  // OPPORTUNITIES
  // ============================================================================

  public saveOpportunity(opp: RevenueOpportunityRecord): void {
    const isDemoInt = opp.isDemo ? 1 : 0;
    this.db.execute(
      `INSERT OR REPLACE INTO revenue_opportunities (
        opportunity_id, workspace_id, category, title, description,
        evidence_json, expected_impact_json, confidence, cost_usd,
        effort_hours, risk_level, dependencies_json, measurement_plan_json,
        status, is_demo, provenance_json, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        opp.opportunityId,
        opp.workspaceId,
        opp.category,
        opp.title,
        opp.description,
        JSON.stringify(opp.evidence),
        JSON.stringify(opp.expectedImpactEstimate),
        opp.confidence,
        opp.costUsd,
        opp.effortHours,
        opp.riskLevel,
        JSON.stringify(opp.dependencies),
        JSON.stringify(opp.measurementPlan),
        opp.status,
        isDemoInt,
        JSON.stringify(opp.provenance),
        opp.detectedAt,
      ]
    );
  }

  public updateOpportunityStatus(workspaceId: string, opportunityId: string, status: string): void {
    this.db.execute(
      `UPDATE revenue_opportunities SET status = ? WHERE workspace_id = ? AND opportunity_id = ?`,
      [status, workspaceId, opportunityId]
    );
  }

  public listOpportunities(workspaceId: string, status?: string): RevenueOpportunityRecord[] {
    const isDemoWorkspace = workspaceId === 'demo';
    const isDemoInt = isDemoWorkspace ? 1 : 0;
    let sql = `SELECT * FROM revenue_opportunities WHERE workspace_id = ? AND is_demo = ?`;
    const params: any[] = [workspaceId, isDemoInt];

    if (status) {
      sql += ` AND status = ?`;
      params.push(status);
    }
    sql += ` ORDER BY detected_at DESC`;

    const rows = this.db.query<Record<string, any>>(sql, params);
    return rows.map((r) => {
      let evidence: string[] = [];
      let expectedImpact: any = {};
      let dependencies: string[] = [];
      let measurementPlan: any = {};
      let prov: any = {};
      try {
        evidence = JSON.parse(r.evidence_json);
        expectedImpact = JSON.parse(r.expected_impact_json);
        dependencies = JSON.parse(r.dependencies_json);
        measurementPlan = JSON.parse(r.measurement_plan_json);
        prov = JSON.parse(r.provenance_json);
      } catch {
        // fallback
      }
      return {
        opportunityId: r.opportunity_id,
        workspaceId: r.workspace_id,
        category: r.category,
        title: r.title,
        description: r.description,
        evidence,
        expectedImpactEstimate: expectedImpact,
        confidence: Number(r.confidence),
        costUsd: Number(r.cost_usd),
        effortHours: Number(r.effort_hours),
        riskLevel: r.risk_level,
        dependencies,
        measurementPlan,
        status: r.status,
        isDemo: Boolean(r.is_demo),
        provenance: prov,
        detectedAt: r.detected_at,
      };
    });
  }

  // ============================================================================
  // SCENARIOS
  // ============================================================================

  public saveScenario(scenario: FinancialScenarioRecord): void {
    const isDemoInt = scenario.isDemo ? 1 : 0;
    this.db.execute(
      `INSERT OR REPLACE INTO revenue_scenarios (
        scenario_id, workspace_id, name, description, parameters_json,
        projected_revenue, projected_cost, projected_margin, projected_cac,
        projected_conversion, risk_score, confidence, time_to_impact_weeks,
        implementation_effort_hours, dimensions_comparison_json, is_demo,
        provenance_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        scenario.scenarioId,
        scenario.workspaceId,
        scenario.name,
        scenario.description,
        JSON.stringify(scenario.parameters),
        scenario.projectedRevenue,
        scenario.projectedCost,
        scenario.projectedMargin,
        scenario.projectedCac,
        scenario.projectedConversion,
        scenario.riskScore,
        scenario.confidence,
        scenario.timeToImpactWeeks,
        scenario.implementationEffortHours,
        JSON.stringify(scenario.dimensionsComparison),
        isDemoInt,
        JSON.stringify(scenario.provenance),
        scenario.createdAt,
      ]
    );
  }

  public listScenarios(workspaceId: string): FinancialScenarioRecord[] {
    const isDemoWorkspace = workspaceId === 'demo';
    const isDemoInt = isDemoWorkspace ? 1 : 0;
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM revenue_scenarios WHERE workspace_id = ? AND is_demo = ? ORDER BY created_at DESC`,
      [workspaceId, isDemoInt]
    );

    return rows.map((r) => {
      let parameters: any = {};
      let dimensions: any = {};
      let prov: any = {};
      try {
        parameters = JSON.parse(r.parameters_json);
        dimensions = JSON.parse(r.dimensions_comparison_json);
        prov = JSON.parse(r.provenance_json);
      } catch {
        // fallback
      }
      return {
        scenarioId: r.scenario_id,
        workspaceId: r.workspace_id,
        name: r.name,
        description: r.description,
        parameters,
        projectedRevenue: Number(r.projected_revenue),
        projectedCost: Number(r.projected_cost),
        projectedMargin: Number(r.projected_margin),
        projectedCac: Number(r.projected_cac),
        projectedConversion: Number(r.projected_conversion),
        riskScore: Number(r.risk_score),
        confidence: Number(r.confidence),
        timeToImpactWeeks: Number(r.time_to_impact_weeks),
        implementationEffortHours: Number(r.implementation_effort_hours),
        dimensionsComparison: dimensions,
        isDemo: Boolean(r.is_demo),
        provenance: prov,
        createdAt: r.created_at,
      };
    });
  }

  // ============================================================================
  // LEARNING
  // ============================================================================

  public saveLearning(learning: RevenueLearningRecord): void {
    const isDemoInt = learning.isDemo ? 1 : 0;
    this.db.execute(
      `INSERT OR REPLACE INTO revenue_learning (
        learning_id, workspace_id, opportunity_id, expected_impact_usd,
        measured_impact_usd, variance_percent, root_cause,
        verified_memory_id, is_demo, provenance_json, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        learning.learningId,
        learning.workspaceId,
        learning.opportunityId || null,
        learning.expectedImpactUsd,
        learning.measuredImpactUsd,
        learning.variancePercent,
        learning.rootCause,
        learning.verifiedMemoryId || null,
        isDemoInt,
        JSON.stringify(learning.provenance),
        learning.recordedAt,
      ]
    );
  }

  public listLearnings(workspaceId: string): RevenueLearningRecord[] {
    const isDemoWorkspace = workspaceId === 'demo';
    const isDemoInt = isDemoWorkspace ? 1 : 0;
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM revenue_learning WHERE workspace_id = ? AND is_demo = ? ORDER BY recorded_at DESC`,
      [workspaceId, isDemoInt]
    );

    return rows.map((r) => {
      let prov: any = {};
      try {
        prov = JSON.parse(r.provenance_json);
      } catch {
        // fallback
      }
      return {
        learningId: r.learning_id,
        workspaceId: r.workspace_id,
        opportunityId: r.opportunity_id,
        expectedImpactUsd: Number(r.expected_impact_usd),
        measuredImpactUsd: Number(r.measured_impact_usd),
        variancePercent: Number(r.variance_percent),
        rootCause: r.root_cause,
        verifiedMemoryId: r.verified_memory_id,
        isDemo: Boolean(r.is_demo),
        provenance: prov,
        recordedAt: r.recorded_at,
      };
    });
  }
}
