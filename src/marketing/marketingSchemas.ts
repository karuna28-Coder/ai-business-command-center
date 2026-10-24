/**
 * PHASE 3.10 — MARKETING & SALES INTELLIGENCE SCHEMAS
 */

import { z } from 'zod';
import {
  CANONICAL_ATTRIBUTION_MODELS,
  CANONICAL_MARKETING_CHANNELS,
  CANONICAL_PIPELINE_STAGES,
} from './marketingTypes';

export const QueryMarketingStateSchema = z.object({
  workspaceId: z.string().default('real'),
});

export const IngestCampaignSchema = z.object({
  workspaceId: z.string().default('real'),
  campaignId: z.string().min(1),
  name: z.string().min(1),
  channel: z.enum(CANONICAL_MARKETING_CHANNELS as [string, ...string[]]),
  status: z.enum(['active', 'paused', 'completed', 'draft']).default('active'),
  budgetUsd: z.number().nonnegative(),
  spendUsd: z.number().nonnegative(),
  impressions: z.number().int().nonnegative(),
  clicks: z.number().int().nonnegative(),
  leadsCount: z.number().int().nonnegative(),
  qualifiedLeadsCount: z.number().int().nonnegative(),
  opportunitiesCount: z.number().int().nonnegative(),
  customersCount: z.number().int().nonnegative(),
  revenueUsd: z.number().nonnegative(),
});

export const IngestLeadSchema = z.object({
  workspaceId: z.string().default('real'),
  leadId: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  company: z.string().min(1),
  sourceChannel: z.enum(CANONICAL_MARKETING_CHANNELS as [string, ...string[]]),
  campaignId: z.string().optional(),
  leadScore: z.number().min(0).max(100).default(50),
  qualificationStatus: z.enum(['PROSPECT', 'MQL', 'SQL', 'DISQUALIFIED']).default('MQL'),
  engagementScore: z.number().min(0).max(100).default(50),
  conversionLikelihoodPercent: z.number().min(0).max(100).default(20),
  daysAging: z.number().int().nonnegative().default(0),
  followUpStatus: z.enum(['PENDING', 'CONTACTED', 'QUALIFIED', 'STALLED']).default('PENDING'),
});

export const IngestSalesDealSchema = z.object({
  workspaceId: z.string().default('real'),
  dealId: z.string().min(1),
  leadId: z.string().optional(),
  customerId: z.string().optional(),
  dealName: z.string().min(1),
  companyName: z.string().min(1),
  stage: z.enum(CANONICAL_PIPELINE_STAGES as [string, ...string[]]),
  valueUsd: z.number().nonnegative(),
  winProbabilityPercent: z.number().min(0).max(100),
  daysInStage: z.number().int().nonnegative().default(0),
  closeDateEstimated: z.string(),
  isStalled: z.boolean().default(false),
  assignedRep: z.string().min(1),
});

export const CalculateAttributionSchema = z.object({
  workspaceId: z.string().default('real'),
  model: z.enum(CANONICAL_ATTRIBUTION_MODELS as [string, ...string[]]).default('last_touch'),
});

export const ApproveMarketingActionSchema = z.object({
  workspaceId: z.string().default('real'),
  opportunityId: z.string().min(1),
  notes: z.string().optional(),
});

export const RecordMarketingLearningSchema = z.object({
  workspaceId: z.string().default('real'),
  opportunityId: z.string().optional().nullable(),
  category: z.string().optional(),
  expectedImpactUsd: z.number(),
  measuredImpactUsd: z.number(),
  rootCause: z.string().min(3),
  promoteToVerifiedMemory: z.boolean().default(true),
});

export const MarketingCopilotQuestionSchema = z.object({
  workspaceId: z.string().default('real'),
  question: z.string().min(2),
  campaignId: z.string().optional(),
  channel: z.string().optional(),
});
