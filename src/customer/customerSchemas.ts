/**
 * PHASE 3.9 — CUSTOMER INTELLIGENCE SCHEMAS
 */

import { z } from 'zod';

export const QueryCustomerStateSchema = z.object({
  workspaceId: z.string().default('real'),
});

export const QueryCustomer360Schema = z.object({
  workspaceId: z.string().default('real'),
  customerId: z.string().min(1),
});

export const IngestCustomerProfileSchema = z.object({
  workspaceId: z.string().default('real'),
  externalId: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  companyName: z.string().min(1),
  planTier: z.string().default('standard'),
  mrrUsd: z.number().nonnegative(),
  status: z.enum(['active', 'trialing', 'past_due', 'churned', 'prospect']).default('active'),
  lifecycleStage: z.enum([
    'PROSPECT',
    'LEAD',
    'QUALIFIED',
    'OPPORTUNITY',
    'NEW_CUSTOMER',
    'ACTIVE_CUSTOMER',
    'AT_RISK',
    'CHURNED',
    'REACTIVATED',
    'EXPANDED',
  ]).default('ACTIVE_CUSTOMER'),
  isDemo: z.boolean().default(false),
});

export const CustomerCopilotQuestionSchema = z.object({
  workspaceId: z.string().default('real'),
  question: z.string().min(2),
  customerId: z.string().optional(),
});

export const CreateCustomerExperimentSchema = z.object({
  workspaceId: z.string().default('real'),
  type: z.enum([
    'retention_intervention',
    'reactivation_campaign',
    'upsell_experiment',
    'cross_sell_experiment',
    'engagement_experiment',
    'pricing_offer_experiment',
    'lifecycle_intervention',
  ]),
  hypothesis: z.string().min(5),
  baselineRate: z.number(),
  control: z.string().min(1),
  treatment: z.string().min(1),
  targetSegment: z.string().default('at_risk'),
  minimumSampleSize: z.number().int().positive(),
  measurementWindowDays: z.number().int().positive(),
  successMetric: z.string(),
  guardrails: z.array(z.string()).optional(),
});

export const ApproveCustomerActionSchema = z.object({
  workspaceId: z.string().default('real'),
  opportunityId: z.string().optional(),
  riskId: z.string().optional(),
  notes: z.string().optional(),
});

export const RecordCustomerLearningSchema = z.object({
  workspaceId: z.string().default('real'),
  opportunityId: z.string().optional(),
  targetSegment: z.string().optional(),
  expectedImpactRate: z.number(),
  measuredImpactRate: z.number(),
  rootCause: z.string().min(5),
  promoteToVerifiedMemory: z.boolean().default(false),
});
