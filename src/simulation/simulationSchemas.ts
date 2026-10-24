/**
 * PHASE 3.12 — BUSINESS SIMULATION & WHAT-IF INTELLIGENCE ENGINE
 * Zod Validation Schemas for Runtime Validation & Governed Tools
 */

import { z } from 'zod';

export const ScenarioCategorySchema = z.enum([
  'PRICING_MONETIZATION',
  'MARKETING_ACQUISITION',
  'SALES_PIPELINE',
  'CUSTOMER_RETENTION',
  'OPERATIONAL_CAPACITY',
  'MACRO_GROWTH',
]);

export const ScenarioVariableTypeSchema = z.enum([
  'price_change',
  'discount_change',
  'marketing_spend_change',
  'conversion_rate_change',
  'cac_change',
  'churn_rate_change',
  'retention_improvement',
  'aov_change',
  'sales_cycle_change',
  'lead_volume_change',
  'channel_allocation_change',
  'staffing_capacity_change',
  'revenue_growth_target',
]);

export const VariableUnitSchema = z.enum(['USD', 'PERCENT', 'DAYS', 'COUNT', 'RATIO']);

export const ScenarioVariableInputSchema = z.object({
  variableType: ScenarioVariableTypeSchema,
  name: z.string().min(1),
  unit: VariableUnitSchema,
  simulatedValue: z.number(),
  deltaPercent: z.number().optional(),
  minBound: z.number().optional(),
  maxBound: z.number().optional(),
});

export const ScenarioAssumptionInputSchema = z.object({
  statement: z.string().min(1),
  justification: z.string().min(1),
  confidence: z.number().min(0).max(1).optional().default(0.8),
  variableId: z.string().optional(),
});

export const CreateScenarioSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  category: ScenarioCategorySchema,
  variables: z.array(ScenarioVariableInputSchema).min(1),
  assumptions: z.array(ScenarioAssumptionInputSchema).optional().default([]),
  createdBy: z.string().optional().default('simulator_agent'),
});

export const RunSimulationSchema = z.object({
  workspaceId: z.string().min(1),
  scenarioId: z.string().min(1),
  monthsHorizon: z.number().int().min(1).max(36).optional().default(12),
  includeDownsideStressTest: z.boolean().optional().default(true),
});

export const CompareScenariosSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1),
  scenarioIds: z.array(z.string().min(1)).min(2),
  baseScenarioId: z.string().optional(),
});

export const AnalyzeSensitivitySchema = z.object({
  workspaceId: z.string().min(1),
  scenarioId: z.string().min(1),
  percentSteps: z.array(z.number()).optional().default([-20, -10, 0, 10, 20]),
});

export const AnalyzeRiskSchema = z.object({
  workspaceId: z.string().min(1),
  scenarioId: z.string().min(1),
  burnToleranceUsd: z.number().optional(),
  minRunwayMonths: z.number().optional().default(6),
  maxAcceptableChurnRate: z.number().optional().default(0.15),
});

export const SimulationCopilotQuerySchema = z.object({
  workspaceId: z.string().min(1),
  question: z.string().min(1),
  scenarioId: z.string().optional(),
});

export const ProposeExperimentFromSimulationSchema = z.object({
  workspaceId: z.string().min(1),
  scenarioId: z.string().min(1),
  targetDurationDays: z.number().int().min(7).max(90).optional().default(30),
  minSampleSize: z.number().int().min(100).optional().default(500),
});

export const ProposeDecisionFromSimulationSchema = z.object({
  workspaceId: z.string().min(1),
  scenarioId: z.string().min(1),
  urgency: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional().default('MEDIUM'),
});

export const RecordSimulationLearningSchema = z.object({
  workspaceId: z.string().min(1),
  scenarioId: z.string().min(1),
  experimentId: z.string().optional(),
  hypothesis: z.string().min(1),
  simulatedDeltaUsd: z.number(),
  measuredDeltaUsd: z.number().optional(),
  rootCause: z.string().optional(),
});
