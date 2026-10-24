/**
 * PHASE 3.7 — ZOD VALIDATION SCHEMAS FOR AUTONOMY & CONTINUOUS GROWTH ENGINE
 */

import { z } from 'zod';

export const GrowthObjectiveCategorySchema = z.enum([
  'REVENUE_GROWTH',
  'QUALIFIED_LEAD_GROWTH',
  'CONVERSION_IMPROVEMENT',
  'CAC_REDUCTION',
  'RETENTION_IMPROVEMENT',
  'CUSTOMER_REACTIVATION',
  'CAMPAIGN_OPTIMIZATION',
  'ADVERTISING_OPTIMIZATION',
  'SALES_PIPELINE_IMPROVEMENT',
  'OPERATIONAL_EFFICIENCY',
  'PRODUCT_VALIDATION',
  'CUSTOMER_ENGAGEMENT',
]);

export const CreateGrowthObjectiveRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  objectiveId: z.string().optional(),
  title: z.string().min(3).max(240),
  description: z.string().min(3).max(2000),
  category: GrowthObjectiveCategorySchema.default('REVENUE_GROWTH'),
  metricName: z.string().min(1).max(120),
  baseline: z.number().finite(),
  currentValue: z.number().finite().optional(),
  target: z.number().finite(),
  measurementWindowDays: z.number().int().min(1).max(365).default(30),
  confidence: z.number().min(0).max(1).default(0.9),
  provenanceLabel: z
    .enum([
      'REAL DATA',
      'ESTIMATE',
      'SIMULATED',
      'AI GENERATED',
      'VERIFIED',
      'NEEDS VERIFICATION',
      'DETERMINISTIC',
      'DEMO DATA',
    ])
    .default('REAL DATA'),
  freshness: z.enum(['FRESH', 'STALE', 'EXPIRED']).default('FRESH'),
  ownerAgent: z
    .enum([
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ])
    .default('operations'),
});

export const RunOptimizationRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  objectiveId: z.string().min(1),
  opportunityId: z.string().optional(),
  triggerType: z
    .enum(['EVENT', 'SIGNAL', 'MANUAL', 'MEASUREMENT_VARIANCE'])
    .default('MANUAL'),
  triggerRefId: z.string().optional(),
  respectCooldown: z.boolean().default(false),
  cooldownSeconds: z.number().int().min(0).max(86_400).default(30),
  minImprovementThresholdPercent: z.number().min(0).max(100).default(5),
  maxDailyOptimizationRuns: z.number().int().min(1).max(100).default(25),
  maxStrategyVersions: z.number().int().min(1).max(50).default(10),
  consecutiveFailuresCount: z.number().int().min(0).default(0),
});

export const CreateGrowthExperimentRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  objectiveId: z.string().min(1),
  opportunityId: z.string().optional(),
  proposalId: z.string().optional(),
  experimentType: z
    .enum([
      'AB_EXPERIMENT',
      'CAMPAIGN_EXPERIMENT',
      'PRICING_EXPERIMENT',
      'CONTENT_EXPERIMENT',
      'LEAD_SOURCE_EXPERIMENT',
      'SALES_PROCESS_EXPERIMENT',
      'OPERATIONAL_EXPERIMENT',
    ])
    .default('AB_EXPERIMENT'),
  title: z.string().min(3).max(240),
  hypothesis: z.string().min(5).max(2000),
  successMetric: z.string().min(1).max(120),
  baselineValue: z.number().finite(),
  expectedTargetValue: z.number().finite(),
  controlVariant: z.string().min(2).default('Current baseline experience (Control)'),
  treatmentVariant: z.string().min(2).default('Optimized multi-agent variant (Treatment)'),
  measurementWindowDays: z.number().int().min(1).max(180).default(14),
  minimumSampleSize: z.number().int().min(10).max(1_000_000).default(50),
  stoppingCondition: z
    .string()
    .default('Stop after 14 days or once n >= 50 with >=90% confidence'),
  riskGuardrail: z
    .string()
    .default('Auto-halt if conversion drops > 10% or spend exceeds budget cap'),
  budgetAllocatedUsd: z.number().min(0).default(1500),
  ownerAgent: z
    .enum([
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ])
    .default('product'),
});

export const UpsertBusinessGuardrailRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  guardrailId: z.string().optional(),
  name: z.string().min(3).max(200).default('Primary Production Business Guardrail'),
  maxBudgetUsd: z.number().min(0).default(15000),
  maxSpendUsd: z.number().min(0).default(5000),
  maxExecutionFrequencyPerDay: z.number().int().min(1).default(12),
  maxRetryCount: z.number().int().min(0).max(20).default(3),
  minDataConfidence: z.number().min(0).max(1).default(0.75),
  minSampleSize: z.number().int().min(1).default(30),
  maxAcceptableLossPercent: z.number().min(0).max(100).default(12),
  maxCampaignDeviationPercent: z.number().min(0).max(100).default(20),
  approvalRequired: z.boolean().default(true),
  providerHealthRequired: z.boolean().default(true),
  enabled: z.boolean().default(true),
});

export const UpsertAutonomyPolicyRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  policyId: z.string().optional(),
  agent: z.enum([
    'research',
    'product',
    'leads',
    'content',
    'ads',
    'sales',
    'operations',
    'auditor',
  ]),
  actionType: z.string().min(1).max(120).default('DEFAULT_WORKFLOW_ACTION'),
  maxAutonomyLevel: z.number().int().min(0).max(5).default(4),
  approvalRequired: z.boolean().default(true),
  allowedProviders: z.array(z.string()).default(['hubspot_crm', 'google_analytics_4', 'stripe_payments']),
  budgetLimitUsd: z.number().min(0).default(5000),
  frequencyLimitPerDay: z.number().int().min(1).default(10),
  riskLimit: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  enabled: z.boolean().default(true),
  invokedByAgentSelfEscalation: z.boolean().optional(),
});
