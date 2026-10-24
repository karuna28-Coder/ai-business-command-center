/**
 * PHASE 3.3 — AI BUSINESS INTELLIGENCE & DECISION INTELLIGENCE ZOD SCHEMAS
 */

import { z } from 'zod';

export const SignalTypeSchema = z.enum([
  'TREND',
  'ANOMALY',
  'THRESHOLD',
  'CHANGE',
  'CONTRADICTION',
  'RISK',
  'OPPORTUNITY',
  'DATA_QUALITY',
  'PERFORMANCE',
  'EXPERIMENT',
  'EXECUTION',
]);

export const SignalDetectorCategorySchema = z.enum([
  'LEAD_PIPELINE',
  'CONVERSION',
  'CAMPAIGN_METRICS',
  'TASK_BACKLOG',
  'OPERATIONAL_BLOCKER',
  'EXECUTION_FAILURE',
  'EXPERIMENT_CHANGE',
  'DATA_QUALITY_DEGRADATION',
  'INTEGRATION_FAILURE',
  'SRE_DEGRADATION',
  'UNAPPROVED_STAGE_BOTTLENECK',
  'MEMORY_CONTRADICTION',
]);

export const SignalSeveritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const SignalStatusSchema = z.enum([
  'NEW',
  'ACKNOWLEDGED',
  'DISMISSED',
  'PROMOTED',
  'RESOLVED',
  'NO_DATA',
]);

export const AgentIdSchema = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
]);

export const DetectSignalsRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  includeExternalRecords: z.boolean().default(true),
  includeWorkflowState: z.boolean().default(true),
  includeExecutionAndExperiments: z.boolean().default(true),
  includeSreAndDataQuality: z.boolean().default(true),
});

export const UpdateSignalStatusRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  signalId: z.string().min(1),
  status: z.enum(['ACKNOWLEDGED', 'DISMISSED', 'PROMOTED', 'RESOLVED']),
  reason: z.string().max(1000).optional(),
});

export const GenerateInsightsRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  signalIds: z.array(z.string().min(1)).optional(),
});

export const ProposeDecisionRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  insightId: z.string().min(1).optional(),
  signalIds: z.array(z.string().min(1)).optional(),
  title: z.string().min(3).max(240).optional(),
  unsafeOverrideFlag: z.boolean().optional(),
});

export const ReviewDecisionRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  decisionId: z.string().min(1),
  decision: z.enum(['APPROVED', 'REJECTED', 'DEFERRED']),
  selectedOptionId: z.string().min(1).optional(),
  expectedVersion: z.number().int().min(1).optional(),
  idempotencyKey: z.string().min(1).max(200).optional(),
  notes: z.string().max(2000).optional(),
});

export const ConvertDecisionToExecutionRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  decisionId: z.string().min(1),
  executionMode: z.enum(['SIMULATION', 'INTERNAL', 'EXTERNAL']).optional(),
  idempotencyKey: z.string().min(1).max(200).optional(),
});

export const RecordDecisionLearningRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  decisionId: z.string().min(1),
  experimentId: z.string().min(1).optional(),
  promoteToMemory: z.boolean().default(true),
});

export const ReEvaluateDecisionRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  decisionId: z.string().min(1),
  updatedProblemStatement: z.string().min(3).max(2000).optional(),
  invalidatedAssumptions: z.array(z.string().min(1)).optional(),
  maxEvidenceAgeHours: z.number().min(0.01).max(8760).optional(),
});

export const DecisionTraceRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  decisionId: z.string().min(1),
});

export const DecisionCopilotRequestSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  question: z.string().min(2).max(1000),
});
