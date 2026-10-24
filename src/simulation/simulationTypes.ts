/**
 * PHASE 3.12 — BUSINESS SIMULATION & WHAT-IF INTELLIGENCE ENGINE
 * Core Domain Types and Controlled Vocabulary
 */

import type { AgentId } from '../types';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';

export type ScenarioCategory =
  | 'PRICING_MONETIZATION'
  | 'MARKETING_ACQUISITION'
  | 'SALES_PIPELINE'
  | 'CUSTOMER_RETENTION'
  | 'OPERATIONAL_CAPACITY'
  | 'MACRO_GROWTH';

export type ScenarioVariableType =
  | 'price_change'
  | 'discount_change'
  | 'marketing_spend_change'
  | 'conversion_rate_change'
  | 'cac_change'
  | 'churn_rate_change'
  | 'retention_improvement'
  | 'aov_change'
  | 'sales_cycle_change'
  | 'lead_volume_change'
  | 'channel_allocation_change'
  | 'staffing_capacity_change'
  | 'revenue_growth_target';

export type VariableUnit = 'USD' | 'PERCENT' | 'DAYS' | 'COUNT' | 'RATIO';

export type SimulationDataQuality = 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';

export type SimulationRiskType =
  | 'DOWNSIDE'
  | 'DATA_UNCERTAINTY'
  | 'ASSUMPTION_UNCERTAINTY'
  | 'EXECUTION'
  | 'DEPENDENCY'
  | 'THRESHOLD_VIOLATION';

export type RiskSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ScenarioVariable {
  variableId: string;
  scenarioId: string;
  variableType: ScenarioVariableType;
  name: string;
  unit: VariableUnit;
  baselineValue: number;
  simulatedValue: number;
  deltaValue: number;
  deltaPercent: number;
  minBound?: number;
  maxBound?: number;
  isEstimate: true;
}

export interface ScenarioAssumption {
  assumptionId: string;
  scenarioId: string;
  variableId?: string;
  statement: string;
  justification: string;
  confidence: number;
  evidenceReferences: string[];
  isContradictory: boolean;
  validationError?: string;
}

export interface SimulationScenario {
  scenarioId: string;
  workspaceId: string;
  name: string;
  description: string;
  category: ScenarioCategory;
  baselineSnapshotId?: string;
  variables: ScenarioVariable[];
  assumptions: ScenarioAssumption[];
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SimulationMetrics {
  revenue: number;
  profit: number;
  grossMarginPercent: number;
  customerCount: number;
  churnRate: number;
  cac: number;
  ltv: number;
  ltvCacRatio: number;
  conversionRate: number;
  pipelineValue: number;
  monthlyBurn: number;
  runwayMonths: number;
  aov: number;
  marketingEfficiencyRatio: number;
  paybackPeriodMonths: number;
}

export interface SimulationMetricDelta {
  deltaRevenueUsd: number;
  deltaRevenuePercent: number;
  deltaProfitUsd: number;
  deltaCustomerCount: number;
  deltaChurnPercent: number;
  deltaCacUsd: number;
  deltaLtvUsd: number;
  deltaLtvCacRatio: number;
  deltaConversionRatePercent: number;
  deltaPipelineUsd: number;
  deltaAovUsd: number;
}

export interface MonthlySimulationBreakdown {
  month: number;
  monthLabel: string;
  baselineRevenue: number;
  simulatedRevenue: number;
  baselineCustomers: number;
  simulatedCustomers: number;
  baselineProfit: number;
  simulatedProfit: number;
}

export interface SimulationEvidence {
  evidenceId: string;
  sourceSystem: 'revenue' | 'customer' | 'marketing' | 'graph' | 'experiments' | 'integrations';
  recordId: string;
  claim: string;
  observedValue: number | string;
  confidence: number;
  freshnessTimestamp: string;
  provenance: DataProvenanceMetadata;
}

export interface SimulationRiskAssessment {
  overallRiskScore: number; // 0 to 100
  riskLevel: RiskSeverity;
  downsideRiskUsd: number;
  worstCaseRevenueUsd: number;
  identifiedRisks: Array<{
    riskType: SimulationRiskType;
    severity: RiskSeverity;
    title: string;
    description: string;
    mitigation: string;
  }>;
  thresholdViolations: Array<{
    metric: string;
    threshold: number;
    simulatedValue: number;
    violationMessage: string;
    isViolated: boolean;
  }>;
}

export interface SensitivityVariableRange {
  variableType: ScenarioVariableType;
  variableName: string;
  baselineValue: number;
  unit: VariableUnit;
  elasticity: number; // % change in revenue / % change in variable
  impactRank: number;
  steps: Array<{
    percentShift: number; // -20%, -10%, 0%, +10%, +20%
    variableValue: number;
    resultingRevenue: number;
    resultingProfit: number;
    deltaRevenueUsd: number;
  }>;
}

export interface SensitivityAnalysisResult {
  scenarioId: string;
  workspaceId: string;
  baselineRevenue: number;
  mostSensitiveVariable: ScenarioVariableType;
  highestElasticity: number;
  variables: SensitivityVariableRange[];
  analyzedAt: string;
}

export interface SimulationResult {
  resultId: string;
  runId: string;
  scenarioId: string;
  workspaceId: string;
  baseline: SimulationMetrics;
  simulated: SimulationMetrics;
  delta: SimulationMetricDelta;
  dataQuality: SimulationDataQuality;
  confidence: number;
  isEstimate: true;
  isHypothetical: true;
  breakdownByMonth: MonthlySimulationBreakdown[];
  sensitivitySummary: Array<{
    variableType: ScenarioVariableType;
    elasticity: number;
    impactRank: number;
    impactUsd: number;
  }>;
  riskAssessment: SimulationRiskAssessment;
  evidenceList: SimulationEvidence[];
  summary: string;
  generatedAt: string;
}

export interface SimulationRun {
  runId: string;
  scenarioId: string;
  workspaceId: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  executionDurationMs: number;
  baselineMetrics: SimulationMetrics;
  simulatedMetrics: SimulationMetrics;
  deltas: SimulationMetricDelta;
  dataQuality: SimulationDataQuality;
  confidence: number;
  isEstimate: true;
  summary: string;
  result?: SimulationResult;
  createdAt: string;
}

export interface ScenarioComparisonMatrixItem {
  scenarioId: string;
  name: string;
  category: ScenarioCategory;
  revenueUsd: number;
  deltaRevenueUsd: number;
  profitUsd: number;
  deltaProfitUsd: number;
  customerCount: number;
  cacUsd: number;
  ltvUsd: number;
  ltvCacRatio: number;
  churnRatePercent: number;
  pipelineUsd: number;
  overallRiskScore: number;
  confidence: number;
  estimatedEffortCostUsd: number;
  score: number;
}

export interface SimulationComparison {
  comparisonId: string;
  workspaceId: string;
  name: string;
  scenarioIds: string[];
  baseScenarioId: string;
  matrix: ScenarioComparisonMatrixItem[];
  rankingByOutcome: Array<{
    rank: number;
    scenarioId: string;
    name: string;
    primaryAdvantage: string;
    tradeOff: string;
    score: number;
  }>;
  tradeOffAnalysis: {
    revenueMaximizer: string;
    profitMaximizer: string;
    lowestRisk: string;
    capitalEfficient: string;
  };
  recommendations: string[];
  createdAt: string;
}

export interface SimulationLearning {
  learningId: string;
  scenarioId: string;
  workspaceId: string;
  experimentId?: string;
  hypothesis: string;
  simulatedDeltaUsd: number;
  measuredDeltaUsd?: number;
  varianceUsd?: number;
  rootCause?: string;
  validatedAt?: string;
  createdAt: string;
}

export interface ContradictionValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface SimulationExperimentProposal {
  proposalId: string;
  scenarioId: string;
  workspaceId: string;
  hypothesis: string;
  treatmentVariables: Array<{ variableType: ScenarioVariableType; targetValue: number }>;
  guardrails: string[];
  minSampleSize: number;
  targetDurationDays: number;
  requiresApproval: true;
  status: 'PROPOSED';
  estimatedCostUsd: number;
  projectedRevenueDeltaUsd: number;
  proposedAt: string;
}

export interface SimulationAgentReview {
  agentId: AgentId;
  agentRole: string;
  verdict: 'APPROVED' | 'CONCERNS' | 'REJECTED';
  rationale: string;
  verifiedAt: string;
}

export interface SimulationAuditorVerdict {
  workspaceId: string;
  totalScenariosAudited: number;
  calculationsAccurate: boolean;
  zeroFabricationVerified: boolean;
  estimatesStrictlyLabeled: boolean;
  contradictionSafetyActive: boolean;
  zeroDenominatorSafetyVerified: boolean;
  agentSignOffs: SimulationAgentReview[];
  overallStatus: 'COMPLIANT' | 'NON_COMPLIANT';
  auditedAt: string;
}
