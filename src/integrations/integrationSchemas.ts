/**
 * PHASE 3.1 & PHASE 3.4 — INTEGRATION ZOD SCHEMAS & CANONICAL ENTITY VALIDATION
 *
 * Enforces strict runtime validation for:
 * - Provider credentials & non-secret configuration
 * - Provider request & response contracts
 * - All 16 Normalized Business Entities:
 *   Customer, Lead, Contact, Company, Deal, Campaign, CampaignMetric, Ad, AdMetric,
 *   WebsiteMetric, PaymentRecord, AnalyticsMetric, MarketingCampaign,
 *   CommunicationThread, KnowledgeDocument, TaskItem
 * - Provider-specific payload normalization (HubSpot, Salesforce, GA4, Meta Ads,
 *   Google Ads, Slack, Email/Webhook, Stripe, Google Drive, Webhook Task Provider)
 * - Data Provenance & Quality Check contracts
 * - Human-governed External Write Actions, Incremental Sync & Webhook Ingestion
 */

import { z } from 'zod';

export const IntegrationCategorySchema = z.enum([
  'CRM',
  'Analytics',
  'Marketing',
  'Communication',
  'Storage',
  'Payments',
  'Productivity',
]);

export const IntegrationAuthTypeSchema = z.enum([
  'API_KEY',
  'OAUTH2',
  'WEBHOOK_SECRET',
  'SERVICE_ACCOUNT',
  'BASIC_AUTH',
  'NONE',
]);

export const IntegrationConnectionStatusSchema = z.enum([
  'NOT_CONFIGURED',
  'CONFIGURING',
  'CONNECTING',
  'CONNECTED',
  'DEGRADED',
  'AUTH_FAILED',
  'RATE_LIMITED',
  'DISCONNECTED',
  'ERROR',
]);

export const IntegrationHealthStatusSchema = z.enum([
  'HEALTHY',
  'DEGRADED',
  'UNAVAILABLE',
  'NOT_CONFIGURED',
]);

export const DataSourceClassificationSchema = z.enum([
  'EXTERNAL_INTEGRATION',
  'STRUCTURED_IMPORT',
  'USER_INPUT',
  'AGENT_DERIVED',
  'SIMULATED',
  'DEMO',
  'NO_DATA',
]);

export const DataVerificationStatusSchema = z.enum([
  'VERIFIED_EXTERNAL',
  'VERIFIED_IMPORT',
  'UNVERIFIED',
  'SIMULATED_OR_DEMO',
  'NO_DATA',
]);

export const CanonicalEntityTypeSchema = z.enum([
  'customer',
  'lead',
  'contact',
  'company',
  'deal',
  'campaign',
  'campaign_metric',
  'ad',
  'ad_metric',
  'website_metric',
  'payment',
  'analytics_metric',
  'marketing_campaign',
  'communication_thread',
  'knowledge_document',
  'task_item',
]);

// Provider Credential & Configuration Schemas
export const ProviderCredentialsSchema = z
  .record(z.string().min(1), z.string().min(6))
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one valid credential key-value pair is required',
  });

export const ProviderConfigurationSchema = z.record(z.string(), z.unknown());

// Canonical Normalized Business Entity Input Schemas (Phase 3.1 + Phase 3.4)
export const NormalizedCustomerPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  name: z.string().min(1).max(160),
  email: z.string().email(),
  companyName: z.string().min(1).max(160),
  planTier: z.string().min(1).max(80).default('enterprise'),
  mrrUsd: z.number().min(0).default(0),
  arrUsd: z.number().min(0).default(0),
  status: z
    .enum(['active', 'trialing', 'past_due', 'churned', 'prospect'])
    .default('active'),
  lifecycleStage: z.string().min(1).max(80).default('customer'),
  updatedAt: z.string().optional(),
});

export const ExternalLeadPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  companyName: z.string().min(1).max(160),
  contactName: z.string().min(1).max(160),
  role: z.string().min(1).max(120).default('Decision Maker'),
  email: z.string().email(),
  score: z.number().min(0).max(100).default(70),
  status: z
    .enum(['new', 'contacted', 'qualified', 'proposal', 'closed_won', 'closed_lost'])
    .default('new'),
  estimatedValue: z.number().min(0).default(0),
  painPoints: z.array(z.string().min(1)).default([]),
  nextAction: z.string().min(1).max(300).default('Initial qualification review'),
  updatedAt: z.string().optional(),
});

export const NormalizedContactPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email(),
  phone: z.string().max(40).optional(),
  jobTitle: z.string().min(1).max(120).default('Stakeholder'),
  companyName: z.string().min(1).max(160),
  lifecycleStage: z
    .enum(['subscriber', 'lead', 'mql', 'sql', 'opportunity', 'customer'])
    .default('lead'),
  updatedAt: z.string().optional(),
});

export const NormalizedCompanyPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  name: z.string().min(1).max(160),
  domain: z.string().min(3).max(160),
  industry: z.string().min(1).max(120).default('Enterprise Software'),
  employeeCount: z.number().int().min(1).default(100),
  annualRevenueUsd: z.number().min(0).default(0),
  tier: z.enum(['enterprise', 'mid_market', 'smb']).default('enterprise'),
  updatedAt: z.string().optional(),
});

export const NormalizedDealPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  dealName: z.string().min(1).max(160),
  companyName: z.string().min(1).max(160),
  stage: z
    .enum([
      'discovery',
      'qualification',
      'technical_validation',
      'proposal',
      'negotiation',
      'closed_won',
      'closed_lost',
    ])
    .default('qualification'),
  amountUsd: z.number().min(0),
  probability: z.number().min(0).max(100).default(50),
  closeDate: z.string().min(4),
  ownerName: z.string().min(1).max(120).default('Account Executive'),
  isClosedWon: z.boolean().default(false),
  isClosedLost: z.boolean().default(false),
  updatedAt: z.string().optional(),
});

export const NormalizedCampaignPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  campaignName: z.string().min(1).max(160),
  channel: z.string().min(1).max(80),
  objective: z.string().min(1).max(160).default('pipeline_generation'),
  status: z.enum(['planned', 'running', 'completed', 'paused']).default('running'),
  dailyBudgetUsd: z.number().min(0).default(0),
  totalBudgetUsd: z.number().min(0).default(0),
  startDate: z.string().min(4),
  endDate: z.string().optional(),
});

export const NormalizedCampaignMetricPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  campaignId: z.string().min(1).max(128),
  campaignName: z.string().min(1).max(160),
  channel: z.string().min(1).max(80),
  impressions: z.number().int().min(0).default(0),
  clicks: z.number().int().min(0).default(0),
  spendUsd: z.number().min(0),
  conversions: z.number().int().min(0).default(0),
  revenueAttributedUsd: z.number().min(0).default(0),
  roas: z.number().min(0).default(0),
  cpaUsd: z.number().min(0).default(0),
  ctrPercent: z.number().min(0).max(100).default(0),
  periodStart: z.string().min(4),
  periodEnd: z.string().min(4),
});

export const NormalizedAdPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  adName: z.string().min(1).max(160),
  campaignId: z.string().min(1).max(128),
  channel: z.string().min(1).max(80),
  headline: z.string().min(1).max(240),
  format: z
    .enum(['single_image', 'video', 'carousel', 'search_text', 'display'])
    .default('single_image'),
  status: z.enum(['active', 'paused', 'archived']).default('active'),
  destinationUrl: z.string().max(500).optional(),
});

export const NormalizedAdMetricPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  adId: z.string().min(1).max(128),
  campaignId: z.string().min(1).max(128),
  impressions: z.number().int().min(0).default(0),
  clicks: z.number().int().min(0).default(0),
  spendUsd: z.number().min(0),
  conversions: z.number().int().min(0).default(0),
  ctrPercent: z.number().min(0).max(100).default(0),
  cpcUsd: z.number().min(0).default(0),
  periodStart: z.string().min(4),
  periodEnd: z.string().min(4),
});

export const NormalizedWebsiteMetricPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  propertyId: z.string().min(1).max(128),
  pagePath: z.string().min(1).max(240).default('/'),
  sessions: z.number().int().min(0),
  activeUsers: z.number().int().min(0).default(0),
  newUsers: z.number().int().min(0).default(0),
  conversions: z.number().int().min(0).default(0),
  conversionRatePercent: z.number().min(0).max(100).default(0),
  bounceRatePercent: z.number().min(0).max(100).default(0),
  avgSessionDurationSec: z.number().min(0).default(0),
  periodStart: z.string().min(4),
  periodEnd: z.string().min(4),
});

export const NormalizedPaymentPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  customerId: z.string().min(1).max(128),
  customerName: z.string().min(1).max(160),
  recordType: z.enum(['payment', 'invoice', 'subscription']).default('payment'),
  amountUsd: z.number().min(0),
  currency: z.string().min(3).max(8).default('USD'),
  status: z
    .enum(['succeeded', 'paid', 'active', 'past_due', 'failed', 'canceled'])
    .default('succeeded'),
  billingInterval: z.enum(['monthly', 'annual', 'one_time']).default('monthly'),
  mrrContributionUsd: z.number().min(0).default(0),
  occurredAt: z.string().min(4),
});

export const ExternalAnalyticsMetricPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  metricName: z.string().min(1).max(128),
  category: z
    .enum(['revenue', 'acquisition', 'retention', 'engagement', 'efficiency'])
    .default('acquisition'),
  value: z.number().finite(),
  unit: z.string().min(1).max(32).default('USD'),
  periodStart: z.string().min(4),
  periodEnd: z.string().min(4),
  dimension: z.string().max(120).optional(),
});

export const ExternalMarketingCampaignPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  campaignName: z.string().min(1).max(160),
  channel: z.string().min(1).max(80),
  status: z.enum(['planned', 'running', 'completed', 'paused']).default('running'),
  spendUsd: z.number().min(0).default(0),
  conversions: z.number().int().min(0).default(0),
  pipelineGeneratedUsd: z.number().min(0).default(0),
  hypothesis: z.string().min(1).max(400).optional(),
});

export const ExternalCommunicationPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  channelName: z.string().min(1).max(120),
  subject: z.string().min(1).max(240),
  sender: z.string().min(1).max(160),
  summary: z.string().min(1).max(2000),
  priority: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
  occurredAt: z.string().optional(),
});

export const ExternalDocumentPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  title: z.string().min(1).max(200),
  content: z.string().min(5).max(50_000),
  documentType: z.string().min(1).max(80).default('knowledge_article'),
  uri: z.string().max(500).optional(),
  indexIntoRag: z.boolean().default(true),
});

export const ExternalTaskPayloadSchema = z.object({
  externalId: z.string().min(1).max(128),
  title: z.string().min(1).max(200),
  owner: z.string().min(1).max(120).default('Operations'),
  priority: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
  status: z.enum(['todo', 'in_progress', 'blocked', 'completed']).default('todo'),
  category: z.string().min(1).max(80).default('External Sync'),
  dueInDays: z.number().int().min(0).max(365).default(7),
  kpiImpact: z.string().min(1).max(200).default('Operational alignment'),
});

// Request Schemas for Integration API & Manager
export const ConnectIntegrationRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128),
  config: z.record(z.string(), z.unknown()).default({}),
  credentials: z.record(z.string(), z.string()).optional(),
  simulateAuthFailure: z.boolean().optional(),
  simulateRateLimit: z.boolean().optional(),
  includeConnectingState: z.boolean().optional(),
});

export const DisconnectIntegrationRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128),
});

export const HealthCheckIntegrationRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128),
});

export const TestConnectionRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128),
  simulateAuthFailure: z.boolean().optional(),
  simulateRateLimit: z.boolean().optional(),
});

export const SyncIntegrationRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128),
  entityType: CanonicalEntityTypeSchema.optional(),
  cursor: z.string().max(256).optional(),
  limit: z.number().int().min(1).max(500).optional(),
  verifiedPayloadRecords: z.array(z.record(z.string(), z.unknown())).optional(),
  sourceClassification: z
    .enum(['EXTERNAL_INTEGRATION', 'STRUCTURED_IMPORT', 'SIMULATED', 'DEMO'])
    .optional(),
});

export const IncrementalSyncRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128),
  entityType: CanonicalEntityTypeSchema,
  cursor: z.string().max(256).optional(),
  limit: z.number().int().min(1).max(500).default(100),
  verifiedPayloadRecords: z.array(z.record(z.string(), z.unknown())).optional(),
});

export const WebhookIngestRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128),
  deliveryId: z.string().min(1).max(160),
  eventType: z.string().min(1).max(120).default('record.updated'),
  entityType: CanonicalEntityTypeSchema,
  signatureHeader: z.string().max(512).optional(),
  records: z.array(z.record(z.string(), z.unknown())).min(1).max(200),
});

export const StructuredDataImportRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128).default('structured_dataset_importer'),
  entityType: CanonicalEntityTypeSchema,
  sourceClassification: z
    .enum(['STRUCTURED_IMPORT', 'EXTERNAL_INTEGRATION', 'USER_INPUT', 'SIMULATED', 'DEMO'])
    .default('STRUCTURED_IMPORT'),
  records: z.array(z.record(z.string(), z.unknown())).min(1).max(500),
});

export const ProposeWriteActionRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  integrationId: z.string().min(1).max(128),
  operation: z.string().min(2).max(120),
  targetEntityId: z.string().min(1).max(160),
  payload: z.record(z.string(), z.unknown()),
  rationale: z.string().min(3).max(500),
});

export const ResolveWriteActionRequestSchema = z.object({
  workspaceId: z.string().min(1).max(64).default('real'),
  actionId: z.string().min(1).max(128),
  notes: z.string().max(500).optional(),
});

// Provider Response Schemas
export const AdapterFetchResponseSchema = z.object({
  status: z.enum(['OK', 'NOT_CONFIGURED', 'AUTH_FAILED', 'RATE_LIMITED', 'ERROR']),
  sourceType: DataSourceClassificationSchema,
  records: z.array(z.record(z.string(), z.unknown())),
  nextCursor: z.string().nullable().optional(),
  hasMore: z.boolean().optional(),
  message: z.string(),
  fetchedAt: z.string(),
});

/**
 * Provider-aware raw record mapper: converts provider-specific shapes
 * (HubSpot `properties`, Salesforce PascalCase fields, GA4 metrics, Meta/Google Ads fields, Stripe objects)
 * into canonical fields before strict Zod validation.
 */
export function preNormalizeProviderRecord(
  entityType: z.infer<typeof CanonicalEntityTypeSchema>,
  rawRecord: Record<string, unknown>
): Record<string, unknown> {
  const props =
    rawRecord.properties && typeof rawRecord.properties === 'object'
      ? (rawRecord.properties as Record<string, unknown>)
      : {};
  const merged: Record<string, unknown> = { ...props, ...rawRecord };

  const externalId = String(
    merged.externalId ||
      merged.id ||
      merged.hs_object_id ||
      merged.Id ||
      merged.stripeId ||
      ''
  ).trim();

  if (entityType === 'customer') {
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      name: String(merged.name || merged.customerName || merged.companyName || ''),
      companyName: String(merged.companyName || merged.name || ''),
      email: String(merged.email || ''),
      planTier: String(merged.planTier || merged.tier || 'enterprise'),
    };
  }

  if (entityType === 'company') {
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      name: String(merged.name || merged.companyName || ''),
      domain: String(merged.domain || 'enterprise.io'),
    };
  }

  if (entityType === 'campaign') {
    const rawStatus = String(merged.status || 'running').toLowerCase();
    const status = rawStatus === 'active' ? 'running' : rawStatus;
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      status,
      startDate: String(merged.startDate || '2026-09-01'),
    };
  }

  if (entityType === 'ad') {
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      campaignId: String(merged.campaignId || merged.campaignExternalId || ''),
    };
  }

  if (entityType === 'ad_metric') {
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      adId: String(merged.adId || merged.adExternalId || ''),
      campaignId: String(merged.campaignId || merged.campaignExternalId || ''),
      periodStart: String(merged.periodStart || '2026-09-01'),
      periodEnd: String(merged.periodEnd || '2026-09-30'),
    };
  }

  if (entityType === 'lead') {
    const first = String(merged.firstname || merged.FirstName || '').trim();
    const last = String(merged.lastname || merged.LastName || '').trim();
    const fullName =
      String(merged.contactName || merged.name || `${first} ${last}`.trim()).trim() ||
      (merged.contactName as string);
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      companyName:
        merged.companyName ??
        merged.company ??
        merged.Company ??
        merged.AccountName ??
        '',
      contactName: fullName,
      email: merged.email ?? merged.Email ?? '',
      role: merged.role ?? merged.jobtitle ?? merged.Title ?? 'Decision Maker',
      score:
        merged.score !== undefined
          ? Number(merged.score)
          : merged.hubspotscore !== undefined
            ? Number(merged.hubspotscore)
            : 75,
      estimatedValue:
        merged.estimatedValue !== undefined
          ? Number(merged.estimatedValue)
          : merged.amount !== undefined
            ? Number(merged.amount)
            : merged.AnnualRevenue !== undefined
              ? Number(merged.AnnualRevenue)
              : 0,
    };
  }

  if (entityType === 'deal') {
    const amountUsd =
      merged.amountUsd !== undefined
        ? Number(merged.amountUsd)
        : merged.amount !== undefined
          ? Number(merged.amount)
          : merged.Amount !== undefined
            ? Number(merged.Amount)
            : NaN;
    const rawStage = String(
      merged.stage || merged.dealstage || merged.StageName || 'qualification'
    ).toLowerCase();
    const stageMap: Record<string, string> = {
      prospecting: 'discovery',
      discovery: 'discovery',
      qualification: 'qualification',
      qualifiedtobuy: 'qualification',
      technical_validation: 'technical_validation',
      presentationscheduled: 'technical_validation',
      proposal: 'proposal',
      decisionmakerboughtin: 'proposal',
      negotiation: 'negotiation',
      contractsent: 'negotiation',
      closedwon: 'closed_won',
      'closed won': 'closed_won',
      closed_won: 'closed_won',
      closedlost: 'closed_lost',
      'closed lost': 'closed_lost',
      closed_lost: 'closed_lost',
    };
    const stage = stageMap[rawStage] || rawStage;
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      dealName: merged.dealName ?? merged.dealname ?? merged.Name ?? '',
      companyName: merged.companyName ?? merged.company ?? merged.AccountName ?? 'Enterprise Account',
      stage,
      amountUsd,
      probability:
        merged.probability !== undefined
          ? Number(merged.probability)
          : merged.Probability !== undefined
            ? Number(merged.Probability)
            : stage === 'closed_won'
              ? 100
              : stage === 'closed_lost'
                ? 0
                : 60,
      closeDate: String(
        merged.closeDate || merged.closedate || merged.CloseDate || '2026-12-31'
      ),
      isClosedWon: Boolean(merged.isClosedWon ?? stage === 'closed_won'),
      isClosedLost: Boolean(merged.isClosedLost ?? stage === 'closed_lost'),
    };
  }

  if (entityType === 'campaign_metric') {
    const spendUsd =
      merged.spendUsd !== undefined
        ? Number(merged.spendUsd)
        : merged.cost_micros !== undefined
          ? Number(merged.cost_micros) / 1_000_000
          : Number(merged.spend ?? NaN);
    const impressions = Number(merged.impressions ?? 0);
    const clicks = Number(merged.clicks ?? 0);
    const conversions = Number(merged.conversions ?? 0);
    const revenueAttributedUsd = Number(
      merged.revenueAttributedUsd ?? merged.pipelineGeneratedUsd ?? merged.conversion_value ?? 0
    );
    const roas =
      merged.roas !== undefined
        ? Number(merged.roas)
        : spendUsd > 0
          ? Number((revenueAttributedUsd / spendUsd).toFixed(2))
          : 0;
    const cpaUsd =
      merged.cpaUsd !== undefined
        ? Number(merged.cpaUsd)
        : conversions > 0
          ? Number((spendUsd / conversions).toFixed(2))
          : 0;
    const ctrPercent =
      merged.ctrPercent !== undefined
        ? Number(merged.ctrPercent)
        : impressions > 0
          ? Number(((clicks / impressions) * 100).toFixed(2))
          : 0;

    return {
      ...merged,
      externalId: externalId || merged.externalId,
      campaignId: String(
        merged.campaignId || merged.campaignExternalId || merged.campaign_id || externalId || ''
      ),
      campaignName: String(merged.campaignName || merged.campaign_name || ''),
      channel: String(merged.channel || merged.platform || 'Paid Search'),
      impressions,
      clicks,
      spendUsd,
      conversions,
      revenueAttributedUsd,
      roas,
      cpaUsd,
      ctrPercent,
      periodStart: String(merged.periodStart || merged.date_start || '2026-09-01'),
      periodEnd: String(merged.periodEnd || merged.date_stop || '2026-09-30'),
    };
  }

  if (entityType === 'website_metric') {
    const sessions = Number(merged.sessions ?? NaN);
    const conversions = Number(merged.conversions ?? 0);
    const conversionRatePercent =
      merged.conversionRatePercent !== undefined
        ? Number(merged.conversionRatePercent)
        : sessions > 0
          ? Number(((conversions / sessions) * 100).toFixed(2))
          : 0;
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      propertyId: String(merged.propertyId || merged.property_id || 'ga4-default'),
      pagePath: String(merged.pagePath || merged.page_path || '/'),
      sessions,
      activeUsers: Number(merged.activeUsers ?? merged.active_users ?? sessions),
      newUsers: Number(merged.newUsers ?? merged.new_users ?? 0),
      conversions,
      conversionRatePercent,
      bounceRatePercent: Number(merged.bounceRatePercent ?? merged.bounce_rate ?? 35),
      avgSessionDurationSec: Number(merged.avgSessionDurationSec ?? 120),
      periodStart: String(merged.periodStart || '2026-09-01'),
      periodEnd: String(merged.periodEnd || '2026-09-30'),
    };
  }

  if (entityType === 'payment') {
    const amountUsd =
      merged.amountUsd !== undefined
        ? Number(merged.amountUsd)
        : merged.amount_paid !== undefined
          ? Number(merged.amount_paid) / 100
          : merged.amount !== undefined
            ? Number(merged.amount)
            : NaN;
    return {
      ...merged,
      externalId: externalId || merged.externalId,
      customerId: String(merged.customerId || merged.customerExternalId || merged.customer || ''),
      customerName: String(merged.customerName || merged.customer_name || 'Enterprise Customer'),
      recordType: merged.recordType || merged.object || 'payment',
      amountUsd,
      currency: String(merged.currency || 'USD').toUpperCase(),
      status: merged.status || 'succeeded',
      billingInterval: merged.billingInterval || 'monthly',
      mrrContributionUsd:
        merged.mrrContributionUsd !== undefined
          ? Number(merged.mrrContributionUsd)
          : Number.isFinite(amountUsd)
            ? amountUsd
            : 0,
      occurredAt: String(merged.occurredAt || merged.created || new Date().toISOString()),
    };
  }

  return {
    ...merged,
    externalId: externalId || merged.externalId,
  };
}

export function validateCanonicalEntityPayload(
  entityType: z.infer<typeof CanonicalEntityTypeSchema>,
  rawRecord: Record<string, unknown>
): {
  valid: boolean;
  normalized?: Record<string, unknown>;
  errors: string[];
} {
  const preNormalized = preNormalizeProviderRecord(entityType, rawRecord);
  let result: z.SafeParseReturnType<any, any>;

  switch (entityType) {
    case 'customer':
      result = NormalizedCustomerPayloadSchema.safeParse(preNormalized);
      break;
    case 'lead':
      result = ExternalLeadPayloadSchema.safeParse(preNormalized);
      break;
    case 'contact':
      result = NormalizedContactPayloadSchema.safeParse(preNormalized);
      break;
    case 'company':
      result = NormalizedCompanyPayloadSchema.safeParse(preNormalized);
      break;
    case 'deal':
      result = NormalizedDealPayloadSchema.safeParse(preNormalized);
      break;
    case 'campaign':
      result = NormalizedCampaignPayloadSchema.safeParse(preNormalized);
      break;
    case 'campaign_metric':
      result = NormalizedCampaignMetricPayloadSchema.safeParse(preNormalized);
      break;
    case 'ad':
      result = NormalizedAdPayloadSchema.safeParse(preNormalized);
      break;
    case 'ad_metric':
      result = NormalizedAdMetricPayloadSchema.safeParse(preNormalized);
      break;
    case 'website_metric':
      result = NormalizedWebsiteMetricPayloadSchema.safeParse(preNormalized);
      break;
    case 'payment':
      result = NormalizedPaymentPayloadSchema.safeParse(preNormalized);
      break;
    case 'analytics_metric':
      result = ExternalAnalyticsMetricPayloadSchema.safeParse(preNormalized);
      break;
    case 'marketing_campaign':
      result = ExternalMarketingCampaignPayloadSchema.safeParse(preNormalized);
      break;
    case 'communication_thread':
      result = ExternalCommunicationPayloadSchema.safeParse(preNormalized);
      break;
    case 'knowledge_document':
      result = ExternalDocumentPayloadSchema.safeParse(preNormalized);
      break;
    case 'task_item':
      result = ExternalTaskPayloadSchema.safeParse(preNormalized);
      break;
    default:
      return {
        valid: false,
        errors: [`Unsupported canonical entity type '${String(entityType)}'`],
      };
  }

  if (!result.success) {
    return {
      valid: false,
      errors: result.error.issues.map(
        (issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`
      ),
    };
  }

  return {
    valid: true,
    normalized: result.data as Record<string, unknown>,
    errors: [],
  };
}
