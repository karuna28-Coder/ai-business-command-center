/**
 * PHASE 3.8 — AI REVENUE & FINANCIAL INTELLIGENCE ENGINE TYPES
 *
 * Strict, deterministic, enterprise-grade contracts for:
 * - 24 Normalized Financial & Business Metrics
 * - Strict Provenance, Confidence, Freshness & Real/Demo Isolation
 * - Normalized Multi-Provider Financial Records (Stripe, CRM, Ad Platforms, Invoicing)
 * - 16 Deterministic Revenue Signal Detectors
 * - Multi-Scenario Transparent Revenue Forecasting (Baseline, Conservative, Expected, Growth, Downside)
 * - 12 Categorized Revenue Opportunities with Measurable Evidence & Guardrails
 * - Deterministic Financial Scenario Engine (Multi-Dimension Comparison without Single Subjective Winner)
 * - Grounded AI Revenue Decision Copilot
 * - 8-Agent Revenue Planning Matrix & Quality & Feasibility Auditor Contract
 * - Integration with Phase 3.7 Continuous Growth & Autonomy Engine
 * - Governed Action Execution (5 Classifications, Separation of Duties, Audit Trail)
 */

import type { AgentId } from '../types';

export type RevenueProvenanceLabel =
  | 'REAL DATA'
  | 'DEMO DATA'
  | 'IMPORTED DATA'
  | 'AI GENERATED ESTIMATE'
  | 'DETERMINISTIC CALCULATION';

export type DataFreshnessState =
  | 'REAL_TIME'
  | 'HOURLY'
  | 'DAILY'
  | 'STALE'
  | 'NO_DATA';

export interface RevenueDataProvenance {
  readonly source: string;
  readonly classification: RevenueProvenanceLabel;
  readonly capturedAt: string;
  readonly confidence: number;
  readonly sourceType?: string;
  readonly provider?: string;
  readonly integrationId?: string;
  readonly workspaceId?: string;
  readonly externalRecordId?: string;
  readonly fetchedAt?: string;
  readonly ingestedAt?: string;
  readonly schemaVersion?: string;
  readonly checksum?: string;
  readonly isSimulatedOrDemo?: boolean;
}

// ============================================================================
// 1. REVENUE METRICS (24 CANONICAL METRICS)
// ============================================================================

export type RevenueMetricName =
  | 'revenue'
  | 'recurring_revenue'
  | 'one_time_revenue'
  | 'gross_revenue'
  | 'net_revenue'
  | 'refunds'
  | 'discounts'
  | 'transaction_count'
  | 'average_order_value'
  | 'customer_lifetime_value'
  | 'acquisition_cost'
  | 'gross_margin'
  | 'contribution_margin'
  | 'revenue_growth'
  | 'revenue_per_customer'
  | 'revenue_per_lead'
  | 'revenue_per_sales_opportunity'
  | 'sales_pipeline_value'
  | 'pipeline_velocity'
  | 'win_rate'
  | 'sales_cycle'
  | 'churn_impact'
  | 'retention_revenue'
  | 'expansion_revenue'
  | 'contraction_revenue';

export interface RevenueMetricValue {
  readonly metricName: RevenueMetricName;
  readonly label: string;
  readonly value: number;
  readonly previousValue: number | null;
  readonly deltaPercent: number | null;
  readonly trend: 'UP' | 'DOWN' | 'FLAT' | 'UNKNOWN';
  readonly unit: 'USD' | 'PERCENT' | 'COUNT' | 'DAYS';
  readonly timeWindow: '7d' | '30d' | '90d' | '12m';
  readonly confidence: number;
  readonly freshness: DataFreshnessState;
  readonly isDemo: boolean;
  readonly isEstimate: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly calculatedAt: string;
}

// ============================================================================
// 2. NORMALIZED REVENUE TRANSACTIONS
// ============================================================================

export type TransactionType =
  | 'ONE_TIME'
  | 'RECURRING'
  | 'REFUND'
  | 'DISCOUNT'
  | 'EXPANSION'
  | 'CONTRACTION';

export type TransactionStatus =
  | 'SUCCEEDED'
  | 'PENDING'
  | 'FAILED'
  | 'REFUNDED'
  | 'DISPUTED';

export interface RevenueTransactionRecord {
  readonly transactionId: string;
  readonly workspaceId: string;
  readonly externalId: string;
  readonly provider: 'stripe' | 'hubspot' | 'salesforce' | 'internal' | 'manual' | string;
  readonly customerId: string | null;
  readonly amount: number;
  readonly netAmount: number;
  readonly fee: number;
  readonly currency: string;
  readonly type: TransactionType;
  readonly status: TransactionStatus;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly occurredAt: string;
  readonly createdAt: string;
  readonly metadata?: Record<string, unknown>;
}

// ============================================================================
// 3. REVENUE SIGNALS (16 DETERMINISTIC DETECTORS)
// ============================================================================

export type RevenueSignalType =
  | 'revenue_acceleration'
  | 'revenue_decline'
  | 'margin_deterioration'
  | 'unusual_refund_increase'
  | 'aov_change'
  | 'cac_increase'
  | 'ltv_decrease'
  | 'pipeline_slowdown'
  | 'conversion_deterioration'
  | 'revenue_concentration_risk'
  | 'customer_expansion_opportunity'
  | 'customer_contraction'
  | 'high_value_opportunity'
  | 'pricing_anomaly'
  | 'discount_dependency'
  | 'revenue_leakage';

export type RevenueSignalSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface RevenueSignalEvidence {
  readonly metricName: string;
  readonly baselineValue: number;
  readonly observedValue: number;
  readonly deltaPercent: number;
  readonly threshold: number;
  readonly dataPointsCount: number;
  readonly rationale: string;
}

export interface RevenueSignalRecord {
  readonly signalId: string;
  readonly workspaceId: string;
  readonly type: RevenueSignalType;
  readonly severity: RevenueSignalSeverity;
  readonly title: string;
  readonly summary: string;
  readonly evidence: RevenueSignalEvidence;
  readonly source: string;
  readonly confidence: number;
  readonly freshness: DataFreshnessState;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly detectedAt: string;
}

// ============================================================================
// 4. REVENUE FORECASTING (TRANSPARENT, SCENARIO-BASED)
// ============================================================================

export type ForecastScenario =
  | 'baseline'
  | 'conservative'
  | 'expected'
  | 'growth'
  | 'downside';

export type ForecastMethod =
  | 'LINEAR_REGRESSION'
  | 'MOVING_AVERAGE'
  | 'EXPONENTIAL_SMOOTHING'
  | 'INSUFFICIENT_DATA';

export interface RevenueForecastRecord {
  readonly forecastId: string;
  readonly workspaceId: string;
  readonly metricName: RevenueMetricName;
  readonly scenario: ForecastScenario;
  readonly timeWindow: '30d' | '60d' | '90d' | '12m';
  readonly forecastValue: number | null;
  readonly lowerBound: number | null;
  readonly upperBound: number | null;
  readonly growthRatePercent: number | null;
  readonly method: ForecastMethod;
  readonly inputPointsCount: number;
  readonly confidence: number;
  readonly assumptions: ReadonlyArray<string>;
  readonly limitations: ReadonlyArray<string>;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly generatedAt: string;
}

// ============================================================================
// 5. REVENUE OPPORTUNITIES (12 CATEGORIES)
// ============================================================================

export type RevenueOpportunityCategory =
  | 'pricing_improvement'
  | 'conversion_improvement'
  | 'upsell'
  | 'cross_sell'
  | 'retention'
  | 'churn_reduction'
  | 'cac_reduction'
  | 'margin_improvement'
  | 'sales_pipeline_improvement'
  | 'refund_reduction'
  | 'discount_optimization'
  | 'campaign_optimization';

export interface ExpectedImpactEstimate {
  readonly targetMetric: RevenueMetricName;
  readonly minLiftPercent: number;
  readonly maxLiftPercent: number;
  readonly estimatedRevenueDeltaUsd: number;
  readonly isEstimate: true;
  readonly explanation: string;
}

export interface RevenueMeasurementPlan {
  readonly targetMetric: RevenueMetricName;
  readonly measurementWindowDays: number;
  readonly successThresholdUsd: number;
  readonly requiredSampleSize: number;
}

export interface RevenueOpportunityRecord {
  readonly opportunityId: string;
  readonly workspaceId: string;
  readonly category: RevenueOpportunityCategory;
  readonly title: string;
  readonly description: string;
  readonly evidence: ReadonlyArray<string>;
  readonly expectedImpactEstimate: ExpectedImpactEstimate;
  readonly confidence: number;
  readonly costUsd: number;
  readonly effortHours: number;
  readonly riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  readonly dependencies: ReadonlyArray<string>;
  readonly measurementPlan: RevenueMeasurementPlan;
  readonly status: 'DETECTED' | 'PROPOSED' | 'APPROVED' | 'REJECTED' | 'EXECUTING' | 'MEASURED';
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly detectedAt: string;
}

// ============================================================================
// 6. FINANCIAL SCENARIO ENGINE (SEPARATE MULTI-DIMENSIONAL EVALUATION)
// ============================================================================

export interface FinancialDimensionDelta {
  readonly baseline: number;
  readonly projected: number;
  readonly deltaPercent: number;
  readonly unit: string;
}

export interface FinancialScenarioRecord {
  readonly scenarioId: string;
  readonly workspaceId: string;
  readonly name: string;
  readonly description: string;
  readonly parameters: Record<string, number>;
  readonly projectedRevenue: number;
  readonly projectedCost: number;
  readonly projectedMargin: number;
  readonly projectedCac: number;
  readonly projectedConversion: number;
  readonly riskScore: number;
  readonly confidence: number;
  readonly timeToImpactWeeks: number;
  readonly implementationEffortHours: number;
  readonly dimensionsComparison: Record<string, FinancialDimensionDelta>;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly createdAt: string;
}

// ============================================================================
// 7. MULTI-AGENT REVENUE WORKFLOW & AUDITOR CONTRACT
// ============================================================================

export interface AgentRevenueContract {
  readonly agentId: AgentId;
  readonly roleName: string;
  readonly responsibility: string;
  readonly primaryRevenueMetric: RevenueMetricName;
  readonly inputRequirements: ReadonlyArray<string>;
  readonly expectedOutputs: ReadonlyArray<string>;
  readonly financialGuardrails: ReadonlyArray<string>;
  readonly isAuditVerified: boolean;
}

export interface AuditorFinancialVerificationVerdict {
  readonly verified: boolean;
  readonly auditorAgentId: 'auditor';
  readonly calculationsAccurate: boolean;
  readonly zeroFabricationVerified: boolean;
  readonly assumptionsRealistic: boolean;
  readonly riskAcceptable: boolean;
  readonly permissionsVerified: boolean;
  readonly dataFreshnessAcceptable: boolean;
  readonly provenanceAccurate: boolean;
  readonly violations: ReadonlyArray<string>;
  readonly verifiedAt: string;
}

// ============================================================================
// 8. GOVERNED EXECUTION & ACTION CLASSIFICATIONS
// ============================================================================

export type FinancialActionClassification =
  | 'INTERNAL_ACTION'
  | 'SIMULATED_ACTION'
  | 'PREPARE_FOR_APPROVAL'
  | 'APPROVED_EXTERNAL_ACTION'
  | 'BLOCKED_ACTION';

export interface GovernedFinancialAction {
  readonly actionId: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly classification: FinancialActionClassification;
  readonly targetProvider: string;
  readonly costUsd: number;
  readonly requiresHumanApproval: boolean;
  readonly approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_REQUIRED';
  readonly approvedByUserId: string | null;
  readonly blockedReason?: string;
  readonly auditTrail: ReadonlyArray<{
    timestamp: string;
    actor: string;
    event: string;
  }>;
}

// ============================================================================
// 9. REVENUE LEARNING & MEMORY PROMOTION
// ============================================================================

export interface RevenueLearningRecord {
  readonly learningId: string;
  readonly workspaceId: string;
  readonly opportunityId: string | null;
  readonly expectedImpactUsd: number;
  readonly measuredImpactUsd: number;
  readonly variancePercent: number;
  readonly rootCause: string;
  readonly verifiedMemoryId: string | null;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly recordedAt: string;
}

// ============================================================================
// 9b. REVENUE EXPERIMENTS
// ============================================================================

export type RevenueExperimentType =
  | 'pricing_experiment'
  | 'conversion_experiment'
  | 'retention_experiment'
  | 'cac_reduction_experiment'
  | 'upsell_experiment'
  | 'campaign_efficiency_experiment';

export interface RevenueExperimentRecord {
  readonly experimentId: string;
  readonly workspaceId: string;
  readonly type: RevenueExperimentType;
  readonly hypothesis: string;
  readonly baseline: number;
  readonly control: string;
  readonly treatment: string;
  readonly minimumSampleSize: number;
  readonly currentSampleSize: number;
  readonly measurementWindowDays: number;
  readonly successMetric: RevenueMetricName;
  readonly guardrails: ReadonlyArray<string>;
  readonly approvalRequired: boolean;
  readonly status: 'DRAFT' | 'APPROVED' | 'RUNNING' | 'CONCLUDED' | 'INSUFFICIENT_SAMPLE_SIZE';
  readonly winnerDeclared: boolean;
  readonly verifiedWinner: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly createdAt: string;
}

// ============================================================================
// 10. REVENUE INTELLIGENCE COMPLETE STATE
// ============================================================================

export interface RevenueIntelligenceState {
  readonly workspaceId: string;
  readonly isDemo: boolean;
  readonly summaryMetrics: Record<RevenueMetricName, RevenueMetricValue>;
  readonly recentTransactions: ReadonlyArray<RevenueTransactionRecord>;
  readonly activeSignals: ReadonlyArray<RevenueSignalRecord>;
  readonly forecasts: ReadonlyArray<RevenueForecastRecord>;
  readonly opportunities: ReadonlyArray<RevenueOpportunityRecord>;
  readonly scenarios: ReadonlyArray<FinancialScenarioRecord>;
  readonly experiments: ReadonlyArray<RevenueExperimentRecord>;
  readonly agentContracts: ReadonlyArray<AgentRevenueContract>;
  readonly auditorVerdict: AuditorFinancialVerificationVerdict;
  readonly learnings: ReadonlyArray<RevenueLearningRecord>;
  readonly dataQuality: {
    readonly totalTransactions: number;
    readonly realTransactionsCount: number;
    readonly demoTransactionsCount: number;
    readonly freshnessState: DataFreshnessState;
    readonly zeroDivisionHandled: boolean;
    readonly missingDataHandled: boolean;
    readonly hasStaleDataWarning: boolean;
  };
  readonly lastEvaluatedAt: string;
}
