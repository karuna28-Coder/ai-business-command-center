/**
 * PHASE 3.5 — REAL-TIME CONTROL PLANE ZOD VALIDATION SCHEMAS
 */

import { z } from 'zod';

export const BusinessEventDomainCategorySchema = z.enum([
  'CRM',
  'Analytics',
  'Marketing',
  'Advertising',
  'Payments',
  'Communications',
  'Storage',
  'Productivity',
  'Internal',
]);

export const RealTimeSignalDetectorTypeSchema = z.enum([
  'NEW_CUSTOMER',
  'NEW_LEAD',
  'LEAD_STATUS_CHANGE',
  'DEAL_CREATED',
  'DEAL_STALLED',
  'DEAL_WON_LOST',
  'CAMPAIGN_STARTED',
  'CAMPAIGN_PERFORMANCE_CHANGE',
  'ADVERTISING_SPEND_ANOMALY',
  'CONVERSION_RATE_CHANGE',
  'WEBSITE_TRAFFIC_CHANGE',
  'REVENUE_CHANGE',
  'PAYMENT_FAILURE',
  'REFUND_SPIKE',
  'CUSTOMER_INACTIVITY',
  'COMMUNICATION_RESPONSE_CHANGE',
  'TASK_OVERDUE',
  'DATA_QUALITY_DEGRADATION',
  'INTEGRATION_HEALTH_DEGRADATION',
  'UNUSUAL_METRIC_MOVEMENT',
]);

export const ControlPlaneSeveritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const ActionClassificationSchema = z.enum([
  'INTERNAL_ACTION',
  'SIMULATED_ACTION',
  'APPROVAL_REQUIRED',
  'EXTERNAL_ACTION',
  'BLOCKED',
]);

export const RuleComparisonOperatorSchema = z.enum([
  'GT',
  'GTE',
  'LT',
  'LTE',
  'EQ',
  'NEQ',
  'PCT_INCREASE_GTE',
  'PCT_DECREASE_GTE',
  'CONTAINS',
  'IN',
]);

export const BusinessRuleConditionSchema = z.object({
  field: z.string().min(1).max(120),
  operator: RuleComparisonOperatorSchema,
  value: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.union([z.string(), z.number()])),
  ]),
  baselineValue: z.number().optional(),
});

export const IngestBusinessEventRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  eventId: z.string().min(1).max(128).optional(),
  integrationId: z.string().min(1).max(128).default('internal_app'),
  provider: z.string().min(1).max(128).default('internal'),
  domainCategory: BusinessEventDomainCategorySchema.optional(),
  entityType: z.string().min(1).max(80),
  entityId: z.string().min(1).max(160),
  eventType: z.string().min(1).max(160),
  sequenceNumber: z.number().int().min(1).default(1),
  occurredAt: z.string().optional(),
  correlationId: z.string().max(128).optional(),
  traceId: z.string().max(128).optional(),
  operationId: z.string().max(128).optional(),
  idempotencyKey: z.string().min(1).max(200).optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  maxStaleAgeHours: z.number().min(0.01).max(8760).default(72),
  simulateProcessingFailure: z.boolean().optional(),
});

export const CreateBusinessRuleRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  ruleId: z.string().min(1).max(128).optional(),
  name: z.string().min(2).max(160),
  description: z.string().min(3).max(500),
  enabled: z.boolean().default(true),
  domainCategory: BusinessEventDomainCategorySchema.default('CRM'),
  entityType: z.string().min(1).max(80).default('deal'),
  conditions: z.array(BusinessRuleConditionSchema).min(1).max(12),
  logicalOperator: z.enum(['AND', 'OR']).default('AND'),
  comparisonWindowDays: z.number().int().min(1).max(365).default(7),
  cooldownMinutes: z.number().int().min(0).max(10080).default(30),
  signalType: RealTimeSignalDetectorTypeSchema.default('UNUSUAL_METRIC_MOVEMENT'),
  severity: ControlPlaneSeveritySchema.default('HIGH'),
  createRecommendation: z.boolean().default(true),
  createApprovalRequest: z.boolean().default(false),
  proposedActionType: ActionClassificationSchema.default('APPROVAL_REQUIRED'),
  targetAgent: z
    .enum(['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'])
    .default('operations'),
});

export const UpdateBusinessRuleRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  name: z.string().min(2).max(160).optional(),
  description: z.string().min(3).max(500).optional(),
  enabled: z.boolean().optional(),
  conditions: z.array(BusinessRuleConditionSchema).min(1).max(12).optional(),
  logicalOperator: z.enum(['AND', 'OR']).optional(),
  comparisonWindowDays: z.number().int().min(1).max(365).optional(),
  cooldownMinutes: z.number().int().min(0).max(10080).optional(),
  severity: ControlPlaneSeveritySchema.optional(),
  createRecommendation: z.boolean().optional(),
  createApprovalRequest: z.boolean().optional(),
});

export const CreateApprovalRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  decisionId: z.string().nullable().optional(),
  signalId: z.string().nullable().optional(),
  opportunityId: z.string().nullable().optional(),
  ruleId: z.string().nullable().optional(),
  title: z.string().min(3).max(200),
  proposedAction: z.string().min(2).max(160),
  actionClassification: ActionClassificationSchema.default('EXTERNAL_ACTION'),
  provider: z.string().min(1).max(120),
  integrationId: z.string().min(1).max(120),
  affectedEntityType: z.string().min(1).max(80),
  affectedEntityId: z.string().min(1).max(160),
  payload: z.record(z.string(), z.unknown()).default({}),
  risks: z.array(z.string()).default(['External state mutation requires verification']),
  assumptions: z.array(z.string()).default(['Target external record remains active']),
  rollbackStrategy: z
    .string()
    .min(3)
    .max(400)
    .default('Restore prior entity snapshot via governed compensating write'),
  expiryMinutes: z.number().min(1).max(10080).default(1440),
  requiredRole: z.enum(['admin', 'reviewer', 'operator', 'viewer']).default('reviewer'),
  idempotencyKey: z.string().min(1).max(200).optional(),
});

export const ResolveApprovalRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  approvalId: z.string().min(1).max(128),
  notes: z.string().max(500).optional(),
  autoExecuteOnApprove: z.boolean().default(false),
});

export const ExecuteGovernedActionRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  approvalId: z.string().optional(),
  actionClassification: ActionClassificationSchema.optional(),
  operation: z.string().min(2).max(160).optional(),
  integrationId: z.string().min(1).max(120).optional(),
  targetEntityType: z.string().min(1).max(80).optional(),
  targetEntityId: z.string().min(1).max(160).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  rollbackPayload: z.record(z.string(), z.unknown()).optional(),
  idempotencyKey: z.string().max(200).optional(),
  timeoutMs: z.number().int().min(50).max(60000).default(5000),
  maxAttempts: z.number().int().min(1).max(5).default(3),
  simulateTransientFailures: z.number().int().min(0).max(5).default(0),
  simulatePermanentFailure: z.boolean().default(false),
  simulateTimeout: z.boolean().default(false),
});

export const EvaluateControlPlaneRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  triggerType: z.enum(['SCHEDULED', 'EVENT_TRIGGERED', 'INCREMENTAL', 'MANUAL']).default('MANUAL'),
  respectCooldown: z.boolean().default(false),
  cooldownSeconds: z.number().int().min(0).max(3600).default(15),
});

export const ReplayBusinessEventsRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  eventIds: z.array(z.string().min(1)).optional(),
  includeDeadLetteredOnly: z.boolean().default(false),
  limit: z.number().int().min(1).max(100).default(25),
});

export const RecordExperimentMeasurementLoopSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  experimentId: z.string().min(1).max(128),
  decisionId: z.string().nullable().optional(),
  signalId: z.string().nullable().optional(),
  executionId: z.string().nullable().optional(),
  hypothesis: z.string().min(5).max(500),
  metricName: z.string().min(2).max(120),
  baselineValue: z.number().finite(),
  treatmentValue: z.number().finite(),
  controlValue: z.number().finite().nullable().optional(),
  sampleSize: z.number().int().min(1),
  measurementWindowDays: z.number().int().min(1).max(365).default(7),
  promoteToMemory: z.boolean().default(true),
  isVerifiedSource: z.boolean().default(true),
});
