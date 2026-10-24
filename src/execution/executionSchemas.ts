/**
 * PHASE 3.2 — AI BUSINESS EXECUTION & EXPERIMENT LOOP ZOD SCHEMAS
 */

import { z } from 'zod';

export const OpportunityCategorySchema = z.enum([
  'GROWTH',
  'CONVERSION',
  'RETENTION',
  'PRICING',
  'EFFICIENCY',
]);

export const ExecutionModeSchema = z.enum(['SIMULATION', 'INTERNAL', 'EXTERNAL']);

export const AgentOwnerSchema = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
]);

export const DetectOpportunitiesRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  includeWorkflowStages: z.boolean().optional().default(true),
  includeExternalRecords: z.boolean().optional().default(true),
});

export const CreateManualOpportunityRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  title: z.string().min(3).max(200),
  description: z.string().min(5).max(2000),
  category: OpportunityCategorySchema.default('GROWTH'),
  ownerAgent: AgentOwnerSchema.optional(),
  evidence: z
    .array(
      z.object({
        entityType: z.string().min(1),
        metricOrField: z.string().min(1),
        observedValue: z.union([z.string(), z.number()]),
        thresholdOrBenchmark: z.union([z.string(), z.number()]).optional(),
        summary: z.string().min(3),
      })
    )
    .min(1, 'At least one verifiable evidence item is required to create an opportunity'),
});

export const GenerateRecommendationRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  opportunityId: z.string().min(1),
  ownerAgent: AgentOwnerSchema.optional(),
});

export const CreateExecutionPlanRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  recommendationId: z.string().min(1),
  executionMode: ExecutionModeSchema.optional().default('INTERNAL'),
  externalIntegrationId: z.string().min(1).optional(),
  unsafeActionFlag: z.boolean().optional(),
});

export const ExecutionApprovalDecisionSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  approvalId: z.string().min(1).optional(),
  targetType: z
    .enum(['RECOMMENDATION', 'EXECUTION_PLAN', 'EXPERIMENT_LAUNCH', 'EXTERNAL_WRITE_STEP'])
    .optional(),
  targetId: z.string().min(1).optional(),
  expectedVersion: z.number().int().min(1).optional(),
  idempotencyKey: z.string().min(1).max(256).optional(),
  decision: z.enum(['APPROVED', 'REJECTED']),
  notes: z.string().max(1000).optional(),
});

export const ExecutePlanRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  planId: z.string().min(1),
  stepId: z.string().min(1).optional(),
  executionMode: ExecutionModeSchema.optional(),
  idempotencyKey: z.string().min(1).max(256).optional(),
  auditorBlockReason: z.string().max(500).optional(),
});

export const CreateExperimentRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  planId: z.string().min(1),
  name: z.string().min(3).max(200).optional(),
  primaryMetricName: z.string().min(1).optional(),
  baselineValue: z.number().nullable().optional(),
  targetValue: z.number().optional(),
  successThresholdPercent: z.number().optional().default(10),
  durationDays: z.number().int().min(1).max(365).optional().default(14),
  minimumSampleSize: z.number().int().min(1).max(1_000_000).optional().default(50),
});

export const RecordExperimentMeasurementRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  experimentId: z.string().min(1),
  metricName: z.string().min(1).optional(),
  baselineValue: z.number().optional(),
  observedValue: z.number(),
  sampleSize: z.number().int().min(0),
  sourceType: z
    .enum([
      'VERIFIED_EXTERNAL',
      'VERIFIED_IMPORT',
      'MANUAL_OBSERVATION',
      'SIMULATED_DEMO',
    ])
    .default('MANUAL_OBSERVATION'),
  externalRecordId: z.string().optional(),
  notes: z.string().max(1000).optional(),
});

export const EvaluateExperimentRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  experimentId: z.string().min(1),
  promoteToMemory: z.boolean().optional().default(true),
});
