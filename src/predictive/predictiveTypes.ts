/**
 * PHASE 4.1 — PREDICTIVE BUSINESS INTELLIGENCE TYPES
 * Domain types for predictive forecasting, anomaly detection, risk prediction,
 * early-warning telemetry, forecast backtesting, and prediction->simulation->decision workflows.
 */

import type { AgentId } from '../types';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { EpistemicStatus } from '../operatingSystem/operatingSystemTypes';

export type ForecastType =
  | 'REVENUE'
  | 'CUSTOMER_CHURN'
  | 'SALES_PIPELINE'
  | 'MARKETING_PERFORMANCE'
  | 'DEMAND_OPPORTUNITY'
  | 'KPI_TREND';

export type DataQualityGrade =
  | 'HIGH_QUALITY'
  | 'MODERATE'
  | 'SPARSE'
  | 'INSUFFICIENT_HISTORY';

export type EarlyWarningSeverity =
  | 'INFO'
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'CRITICAL';

export type EarlyWarningStatus =
  | 'ACTIVE'
  | 'ACKNOWLEDGED'
  | 'MITIGATED'
  | 'DISMISSED';

export type BacktestAccuracyGrade =
  | 'EXCELLENT'
  | 'GOOD'
  | 'ACCEPTABLE'
  | 'DEGRADED';

export interface ForecastPoint {
  step: number; // e.g. day or month index (1..N)
  date: string; // ISO date string
  predictedValue: number;
  lowerBound95: number;
  upperBound95: number;
  p10: number;
  p50: number;
  p90: number;
  epistemicStatus: EpistemicStatus; // Always 'ESTIMATE' or 'INFERENCE'
}

export interface PredictiveForecast {
  forecastId: string;
  workspaceId: string;
  forecastType: ForecastType;
  targetMetric: string;
  horizonDays: number;
  interval: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  baselineValue: number;
  predictedEndValue: number;
  predictedGrowthRatePct: number;
  confidenceScore: number; // 0.0 to 1.0
  uncertaintyScore: number; // 0.0 to 1.0
  dataQuality: DataQualityGrade;
  historicalPointsUsed: number;
  modelFreshnessHours: number;
  points: ForecastPoint[];
  metadata: Record<string, unknown>;
  provenance: DataProvenanceMetadata;
  createdAt: string;
}

export interface EarlyWarningSignal {
  signalId: string;
  workspaceId: string;
  domain: 'revenue' | 'customer' | 'marketing' | 'sales' | 'operations' | 'strategy';
  metricName: string;
  severity: EarlyWarningSeverity;
  leadTimeDays: number;
  probability: number; // 0.0 to 1.0
  title: string;
  description: string;
  thresholdProjected: number;
  currentValue: number;
  predictedValue: number;
  recommendedMitigations: string[];
  status: EarlyWarningStatus;
  detectedAt: string;
}

export interface AnomalyPrediction {
  anomalyId: string;
  workspaceId: string;
  metricName: string;
  projectedOccurrenceDate: string;
  daysToAnomaly: number;
  divergenceSigma: number;
  baselineMean: number;
  predictedValue: number;
  probability: number;
  anomalyType: 'SPIKE' | 'DROP' | 'DRIFT' | 'VOLATILITY_BURST';
  rootCauseHypothesis: string;
  suggestedAction: string;
  evaluatedAt: string;
}

export interface BusinessRiskPrediction {
  riskId: string;
  workspaceId: string;
  category: 'REVENUE_VOLATILITY' | 'CUSTOMER_CONCENTRATION' | 'CHURN_ACCELERATION' | 'SPEND_INEFFICIENCY';
  riskScore: number; // 0 to 100
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  exposureUsd: number;
  probabilityPct: number;
  contributingDrivers: Array<{ driver: string; weightPct: number }>;
  mitigationPlan: string;
  evaluatedAt: string;
}

export interface ForecastBacktestResult {
  backtestId: string;
  workspaceId: string;
  targetMetric: string;
  forecastType: ForecastType;
  evaluationWindowDays: number;
  mapePct: number; // Mean Absolute Percentage Error (e.g. 4.2%)
  rmse: number; // Root Mean Squared Error
  directionalAccuracyPct: number; // Hit rate % predicting up/down (e.g. 92.5%)
  forecastBiasPct: number; // Systematic over (+) or under (-) forecasting
  samplesCount: number;
  accuracyGrade: BacktestAccuracyGrade;
  recommendations: string[];
  evaluatedAt: string;
}

export interface PredictionSimulationDecisionIntegration {
  integrationId: string;
  workspaceId: string;
  forecastId: string;
  scenarioId: string;
  decisionOptionId: string;
  governanceActionId: string;
  governanceClassification: string;
  autonomyLevel: number;
  projectedDeltaUsd: number;
  mitigationSummary: string;
  status: 'PROPOSED' | 'APPROVED' | 'AUTO_EXECUTED' | 'REJECTED';
  executedAt: string;
}

export interface PredictiveTelemetryOverview {
  workspaceId: string;
  timestamp: string;
  activeForecastsCount: number;
  activeEarlyWarningsCount: number;
  criticalSignalsCount: number;
  overallPredictiveHealthScore: number; // 0 to 100
  dataFreshnessHours: number;
  averageMapePct: number;
  governedAutonomyLevel: number;
  zeroFabricationVerified: boolean;
}
