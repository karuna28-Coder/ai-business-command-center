/**
 * PHASE 3.8 — REVENUE INTELLIGENCE ZOD SCHEMAS & API VALIDATION
 */

import { z } from 'zod';

export const CreateRevenueTransactionSchema = z.object({
  workspaceId: z.string().default('real'),
  externalId: z.string().min(1),
  provider: z.string().default('stripe'),
  customerId: z.string().nullable().optional(),
  amount: z.number(),
  netAmount: z.number().optional(),
  fee: z.number().default(0),
  currency: z.string().default('USD'),
  type: z.enum(['ONE_TIME', 'RECURRING', 'REFUND', 'DISCOUNT', 'EXPANSION', 'CONTRACTION']).default('ONE_TIME'),
  status: z.enum(['SUCCEEDED', 'PENDING', 'FAILED', 'REFUNDED', 'DISPUTED']).default('SUCCEEDED'),
  isDemo: z.boolean().default(false),
  occurredAt: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const QueryRevenueStateSchema = z.object({
  workspaceId: z.string().default('real'),
  timeWindow: z.enum(['7d', '30d', '90d', '12m']).default('30d'),
  forceRecalculate: z.boolean().default(false),
});

export const GenerateForecastSchema = z.object({
  workspaceId: z.string().default('real'),
  metricName: z.string().default('revenue'),
  scenario: z.enum(['baseline', 'conservative', 'expected', 'growth', 'downside']).default('expected'),
  timeWindow: z.enum(['30d', '60d', '90d', '12m']).default('30d'),
});

export const EvaluateScenarioSchema = z.object({
  workspaceId: z.string().default('real'),
  name: z.string().min(2),
  description: z.string().default(''),
  priceChangePercent: z.number().default(0),
  conversionChangePercent: z.number().default(0),
  cacChangePercent: z.number().default(0),
  churnChangePercent: z.number().default(0),
  costChangePercent: z.number().default(0),
});

export const RevenueCopilotQuestionSchema = z.object({
  workspaceId: z.string().default('real'),
  question: z.string().min(1),
});

export const ApproveOpportunityActionSchema = z.object({
  workspaceId: z.string().default('real'),
  opportunityId: z.string().min(1),
  notes: z.string().optional(),
});

export const RecordRevenueLearningSchema = z.object({
  workspaceId: z.string().default('real'),
  opportunityId: z.string().nullable().optional(),
  expectedImpactUsd: z.number(),
  measuredImpactUsd: z.number(),
  rootCause: z.string().min(1),
  promoteToVerifiedMemory: z.boolean().default(true),
});
