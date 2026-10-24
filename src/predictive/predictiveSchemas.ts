/**
 * PHASE 4.1 — PREDICTIVE BUSINESS INTELLIGENCE SCHEMAS
 * Zod validation schemas for forecast generation, anomaly prediction,
 * risk scoring, early-warning handling, backtesting, and simulation-decision integration.
 */

import { z } from 'zod';

export const PredictiveGenerateForecastSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  forecastType: z.enum([
    'REVENUE',
    'CUSTOMER_CHURN',
    'SALES_PIPELINE',
    'MARKETING_PERFORMANCE',
    'DEMAND_OPPORTUNITY',
    'KPI_TREND',
  ]),
  targetMetric: z.string().min(2),
  horizonDays: z.number().int().min(7).max(365).optional().default(90),
  interval: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).optional().default('MONTHLY'),
  growthScenarioOverridePct: z.number().optional(),
});

export const PredictiveQueryForecastsSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  forecastType: z.enum([
    'REVENUE',
    'CUSTOMER_CHURN',
    'SALES_PIPELINE',
    'MARKETING_PERFORMANCE',
    'DEMAND_OPPORTUNITY',
    'KPI_TREND',
  ]).optional(),
  limit: z.number().int().min(1).max(50).optional().default(10),
});

export const PredictiveDetectEarlyWarningsSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  minSeverity: z.enum(['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional().default('INFO'),
});

export const PredictiveAcknowledgeEarlyWarningSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  signalId: z.string().min(3),
  status: z.enum(['ACKNOWLEDGED', 'MITIGATED', 'DISMISSED']),
  mitigationNotes: z.string().optional(),
});

export const PredictiveRunBacktestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  forecastType: z.enum([
    'REVENUE',
    'CUSTOMER_CHURN',
    'SALES_PIPELINE',
    'MARKETING_PERFORMANCE',
    'DEMAND_OPPORTUNITY',
    'KPI_TREND',
  ]).default('REVENUE'),
  targetMetric: z.string().min(2).default('arr_usd'),
  evaluationWindowDays: z.number().int().min(14).max(180).optional().default(90),
});

export const PredictiveIntegratePredictionDecisionSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  forecastId: z.string().min(5),
  mitigationGoal: z.string().min(5),
  maxBudgetUsd: z.number().nonnegative().optional().default(2000),
});
