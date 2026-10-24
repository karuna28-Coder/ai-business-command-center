/**
 * PHASE 3.6 — AUTONOMOUS BUSINESS PLANNING & MULTI-AGENT STRATEGY ZOD SCHEMAS
 */

import { z } from 'zod';

export const StrategicObjectiveCategorySchema = z.enum([
  'INCREASE_QUALIFIED_LEADS',
  'IMPROVE_CONVERSION_RATE',
  'INCREASE_REVENUE',
  'REDUCE_ACQUISITION_COST',
  'IMPROVE_RETENTION',
  'IMPROVE_CAMPAIGN_PERFORMANCE',
  'LAUNCH_PRODUCT',
  'VALIDATE_BUSINESS_OPPORTUNITY',
  'IMPROVE_OPERATIONAL_EFFICIENCY',
  'IMPROVE_CUSTOMER_ENGAGEMENT',
]);

export const StrategicPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const ObjectiveStatusSchema = z.enum([
  'DRAFT',
  'ACTIVE',
  'AT_RISK',
  'ACHIEVED',
  'PAUSED',
  'ARCHIVED',
]);

export const CreateStrategicObjectiveRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  objectiveId: z.string().min(1).max(128).optional(),
  title: z.string().min(3).max(200),
  description: z.string().min(3).max(1000),
  category: StrategicObjectiveCategorySchema.default('INCREASE_REVENUE'),
  targetMetric: z.string().min(2).max(120),
  baseline: z.number().finite(),
  target: z.number().finite(),
  valueProvenance: z.enum(['USER PROVIDED', 'ESTIMATE / AI GENERATED']).default('USER PROVIDED'),
  deadline: z.string().min(4).max(64).optional(),
  priority: StrategicPrioritySchema.default('HIGH'),
  constraints: z.array(z.string()).default(['Maintain CAC payback <= 12 months', 'Require human approval for external writes']),
  assumptions: z.array(z.string()).default(['Target ICP segment demand remains stable over quarter']),
  owner: z
    .enum(['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'])
    .default('operations'),
});

export const GenerateStrategyRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  objectiveId: z.string().min(1).max(128),
  strategyId: z.string().min(1).max(128).optional(),
  availableTimeHours: z.number().min(0).max(100000).default(160),
  availableBudgetUsd: z.number().min(0).max(100000000).default(50000),
  agentCapacityHoursPerAgent: z.number().min(1).max(10000).default(40),
  requiredIntegrations: z.array(z.string()).default([]),
  customConstraints: z.array(z.string()).default([]),
  simulateImpossibleDependency: z.boolean().default(false),
  simulateConflictingTasks: z.boolean().default(false),
  simulateExpiredInformation: z.boolean().default(false),
});

export const SimulateStrategyRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  optionId: z.string().optional(),
  budgetScenarioMultiplier: z.number().min(0.1).max(10).default(1.0),
});

export const ApproveOrRejectStrategyRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  notes: z.string().max(1000).optional(),
  enforceSeparationOfDuties: z.boolean().default(true),
  bridgeToExecutionEngine: z.boolean().default(true),
});

export const ReplanStrategyRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  reason: z.string().min(3).max(1000),
  triggerSignalId: z.string().optional(),
  triggerEventId: z.string().optional(),
  updatedTarget: z.number().finite().optional(),
  failedAssumptions: z.array(z.string()).default([]),
  additionalTasks: z
    .array(
      z.object({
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
        title: z.string().min(3).max(200),
        description: z.string().min(3).max(500),
        priority: StrategicPrioritySchema.default('HIGH'),
        executionMode: z.enum(['INTERNAL', 'SIMULATED', 'EXTERNAL_GOVERNED']).default('INTERNAL'),
        approvalRequired: z.boolean().default(true),
      })
    )
    .default([]),
});

export const ExecuteStrategyTaskRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  taskId: z.string().min(1).max(128),
  simulateFailure: z.boolean().default(false),
  outputSummary: z.string().max(1000).optional(),
});

export const RecordStrategyMeasurementRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  strategyId: z.string().min(1).max(128),
  metricName: z.string().min(1).max(120),
  measuredValue: z.number().finite(),
  sampleSize: z.number().int().min(1).default(100),
  isSimulated: z.boolean().default(false),
  isVerifiedSource: z.boolean().default(true),
  validatedAssumptions: z.array(z.string()).default([]),
  failedAssumptions: z.array(z.string()).default([]),
  promoteToMemory: z.boolean().default(true),
});
