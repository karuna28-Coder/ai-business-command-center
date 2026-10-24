/**
 * PHASE 3.15 — BUSINESS AUTONOMY GOVERNANCE SCHEMAS
 * Strict Zod Validation Schemas
 */

import { z } from 'zod';

export const AutonomyLevelSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const GovernanceClassificationSchema = z.enum([
  'ALLOWED',
  'APPROVAL_REQUIRED',
  'BLOCKED',
  'ESCALATED',
]);

export const GovernanceActionCategorySchema = z.enum([
  'FINANCIAL',
  'OPERATIONAL',
  'CUSTOMER_COMMUNICATION',
  'PRICING',
  'INFRASTRUCTURE',
  'MARKETING_SPEND',
  'DATA_MODIFICATION',
  'SYSTEM_CONFIG',
  'STRATEGIC_PLAN',
  'SIMULATION',
  'INTERNAL_COMPUTE',
]);

export const GovernanceReversibilitySchema = z.enum([
  'REVERSIBLE',
  'PARTIALLY_REVERSIBLE',
  'IRREVERSIBLE',
]);

export const ActionPermissionRuleSchema = z.object({
  ruleId: z.string().min(1),
  actionName: z.string().min(1),
  category: GovernanceActionCategorySchema,
  minAutonomyLevel: AutonomyLevelSchema,
  maxRiskScore: z.number().min(0).max(1),
  maxCostUsd: z.number().min(0),
  requiresDualApproval: z.boolean().optional(),
  allowedAgents: z.array(z.string()).optional(),
  allowedRoles: z.array(z.enum(['admin', 'operator', 'reviewer', 'viewer'])).optional(),
  isBlacklisted: z.boolean().optional(),
  description: z.string().optional(),
});

export const FinancialLimitsPolicySchema = z.object({
  maxCostPerActionWithoutApproval: z.number().min(0),
  maxDailySpendWithoutApproval: z.number().min(0),
  hardMaxCostPerAction: z.number().min(0),
  hardMaxDailySpend: z.number().min(0),
  currency: z.literal('USD'),
});

export const ApprovalPolicyRuleSchema = z.object({
  category: GovernanceActionCategorySchema,
  requiresApproval: z.boolean(),
  dualControlRequired: z.boolean(),
  minApproverRole: z.enum(['admin', 'operator', 'reviewer', 'viewer']),
  autoExpireMinutes: z.number().min(1),
});

export const AgentPermissionPolicySchema = z.object({
  agentId: z.string().min(1),
  allowedCategories: z.array(GovernanceActionCategorySchema),
  blockedActions: z.array(z.string()),
  canExecuteWithoutApproval: z.boolean(),
  maxRiskCeiling: z.number().min(0).max(1),
});

export const IntegrationPermissionPolicySchema = z.object({
  integrationId: z.string().min(1),
  allowWrite: z.boolean(),
  allowedActions: z.array(z.string()),
  requiresApprovalForWrite: z.boolean(),
});

export const GovernanceEvaluationRequestSchema = z.object({
  workspaceId: z.string().min(1),
  actionId: z.string().min(1),
  actionName: z.string().min(1),
  category: GovernanceActionCategorySchema,
  proposingAgent: z.string().optional(),
  actorUserId: z.string().min(1),
  actorRole: z.enum(['admin', 'operator', 'reviewer', 'viewer']),
  costUsd: z.number().min(0).optional(),
  blastRadius: z.number().min(0).optional(),
  reversibility: GovernanceReversibilitySchema.optional(),
  operationalScore: z.number().min(0).max(1).optional(),
  integrationId: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
  contextReason: z.string().optional(),
});

export const ApproveActionSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  approvalId: z.string().min(1),
  comment: z.string().optional(),
});

export const RejectActionSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  approvalId: z.string().min(1),
  reason: z.string().min(1),
});

export const OverrideActionSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  actionId: z.string().min(1),
  actionName: z.string().min(1),
  overrideClassification: GovernanceClassificationSchema,
  reason: z.string().min(1),
});

export const EmergencyStopToggleSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  reason: z.string().min(1),
});

export const ResetCircuitBreakerSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  breakerName: z.string().min(1),
  reason: z.string().optional(),
});

export const UpdatePolicySchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  autonomyLevel: AutonomyLevelSchema.optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  financialLimits: FinancialLimitsPolicySchema.partial().optional(),
  rules: z.array(ActionPermissionRuleSchema).optional(),
  approvalPolicies: z.record(ApprovalPolicyRuleSchema).optional(),
  agentPolicies: z.record(AgentPermissionPolicySchema).optional(),
  integrationPolicies: z.record(IntegrationPermissionPolicySchema).optional(),
  blacklistedActions: z.array(z.string()).optional(),
  changeSummary: z.string().min(1),
});

export const RollbackPolicySchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  targetVersion: z.number().int().min(1),
  reason: z.string().min(1),
});
