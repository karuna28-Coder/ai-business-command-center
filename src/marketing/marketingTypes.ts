/**
 * PHASE 3.10 — AI MARKETING & SALES INTELLIGENCE TYPES
 */

import type { AgentId } from '../types';
import type { DataFreshnessState, RevenueDataProvenance, RevenueMetricName } from '../revenue/revenueTypes';
import type { CustomerMetricName } from '../customer/customerTypes';

// ============================================================================
// 1. CANONICAL MARKETING & SALES DOMAIN ENUMS / UNIONS
// ============================================================================

export type MarketingChannel =
  | 'organic'
  | 'paid_search'
  | 'paid_social'
  | 'email'
  | 'referral'
  | 'direct'
  | 'content'
  | 'partner';

export const CANONICAL_MARKETING_CHANNELS: ReadonlyArray<MarketingChannel> = [
  'organic',
  'paid_search',
  'paid_social',
  'email',
  'referral',
  'direct',
  'content',
  'partner',
];

export type SalesPipelineStage =
  | 'discovery'
  | 'qualification'
  | 'proposal'
  | 'negotiation'
  | 'closed_won'
  | 'closed_lost';

export const CANONICAL_PIPELINE_STAGES: ReadonlyArray<SalesPipelineStage> = [
  'discovery',
  'qualification',
  'proposal',
  'negotiation',
  'closed_won',
  'closed_lost',
];

export type AttributionModelType =
  | 'first_touch'
  | 'last_touch'
  | 'linear'
  | 'position_based'
  | 'deterministic_source';

export const CANONICAL_ATTRIBUTION_MODELS: ReadonlyArray<AttributionModelType> = [
  'first_touch',
  'last_touch',
  'linear',
  'position_based',
  'deterministic_source',
];

// ============================================================================
// 2. CANONICAL DETERMINISTIC METRICS (25 NORMALIZED METRICS)
// ============================================================================

export type MarketingMetricName =
  | 'lead_count'
  | 'qualified_lead_count'
  | 'opportunity_count'
  | 'customer_count'
  | 'lead_to_qualified_rate'
  | 'qualified_to_opportunity_rate'
  | 'opportunity_to_customer_rate'
  | 'lead_to_customer_rate'
  | 'conversion_rate'
  | 'campaign_conversion_rate'
  | 'channel_conversion_rate'
  | 'pipeline_value'
  | 'pipeline_velocity'
  | 'win_rate'
  | 'sales_cycle'
  | 'cost_per_lead'
  | 'cost_per_qualified_lead'
  | 'customer_acquisition_cost'
  | 'return_on_ad_spend'
  | 'marketing_roi'
  | 'revenue_per_lead'
  | 'revenue_per_customer'
  | 'campaign_revenue'
  | 'channel_revenue'
  | 'attributed_revenue';

export interface MarketingMetricValue {
  readonly metricId: string;
  readonly metricName: MarketingMetricName;
  readonly label: string;
  readonly value: number;
  readonly previousValue: number;
  readonly deltaPercent: number | null;
  readonly trend: 'UP' | 'DOWN' | 'NEUTRAL' | 'UNKNOWN';
  readonly unit: 'USD' | 'PERCENT' | 'COUNT' | 'RATIO' | 'DAYS';
  readonly timeWindow: '7d' | '30d' | '90d' | '12m';
  readonly source: string;
  readonly calculatedAt: string;
  readonly freshness: DataFreshnessState;
  readonly confidence: number;
  readonly provenance: RevenueDataProvenance;
  readonly isDemo: boolean;
  readonly isEstimate: boolean;
  readonly assumptions?: ReadonlyArray<string>;
}

// ============================================================================
// 3. CAMPAIGN INTELLIGENCE
// ============================================================================

export interface CampaignRecord {
  readonly campaignId: string;
  readonly workspaceId: string;
  readonly externalId: string;
  readonly name: string;
  readonly channel: MarketingChannel;
  readonly status: 'active' | 'paused' | 'completed' | 'draft';
  readonly budgetUsd: number;
  readonly spendUsd: number;
  readonly impressions: number;
  readonly clicks: number;
  readonly ctrPercent: number;
  readonly cpcUsd: number;
  readonly leadsCount: number;
  readonly qualifiedLeadsCount: number;
  readonly opportunitiesCount: number;
  readonly customersCount: number;
  readonly conversionRatePercent: number;
  readonly cacUsd: number;
  readonly revenueUsd: number;
  readonly roas: number;
  readonly roiPercent: number;
  readonly performanceStatus: 'high_performing' | 'underperforming' | 'declining' | 'healthy';
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// ============================================================================
// 4. CHANNEL INTELLIGENCE
// ============================================================================

export interface ChannelPerformanceRecord {
  readonly channel: MarketingChannel;
  readonly workspaceId: string;
  readonly leadVolume: number;
  readonly qualifiedLeads: number;
  readonly opportunities: number;
  readonly customers: number;
  readonly spendUsd: number;
  readonly revenueUsd: number;
  readonly cacUsd: number;
  readonly conversionRatePercent: number;
  readonly pipelineValueUsd: number;
  readonly roiPercent: number;
  readonly multiDimensionalEvidence: Record<string, number | string>;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly analyzedAt: string;
}

// ============================================================================
// 5. ATTRIBUTION ENGINE
// ============================================================================

export interface AttributionRecord {
  readonly attributionId: string;
  readonly workspaceId: string;
  readonly attributionModel: AttributionModelType;
  readonly campaignId?: string;
  readonly channel: MarketingChannel;
  readonly customerId?: string;
  readonly totalTouchpoints: number;
  readonly attributedRevenueUsd: number;
  readonly confidence: number;
  readonly assumptions: ReadonlyArray<string>;
  readonly status: 'COMPLETE' | 'PARTIAL_DATA' | 'INSUFFICIENT_DATA';
  readonly provenance: RevenueDataProvenance;
  readonly calculatedAt: string;
}

// ============================================================================
// 6. LEAD INTELLIGENCE
// ============================================================================

export interface LeadRecord {
  readonly leadId: string;
  readonly workspaceId: string;
  readonly externalId: string;
  readonly name: string;
  readonly email: string;
  readonly company: string;
  readonly sourceChannel: MarketingChannel;
  readonly campaignId?: string;
  readonly leadScore: number; // 0 to 100
  readonly qualificationStatus: 'PROSPECT' | 'MQL' | 'SQL' | 'DISQUALIFIED';
  readonly engagementScore: number; // 0 to 100
  readonly conversionLikelihoodPercent: number;
  readonly daysAging: number;
  readonly lastActivityAt: string;
  readonly followUpStatus: 'PENDING' | 'CONTACTED' | 'QUALIFIED' | 'STALLED';
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// ============================================================================
// 7. SALES PIPELINE INTELLIGENCE
// ============================================================================

export interface SalesDealRecord {
  readonly dealId: string;
  readonly workspaceId: string;
  readonly externalId: string;
  readonly leadId?: string;
  readonly customerId?: string;
  readonly dealName: string;
  readonly companyName: string;
  readonly stage: SalesPipelineStage;
  readonly valueUsd: number;
  readonly winProbabilityPercent: number;
  readonly daysInStage: number;
  readonly closeDateEstimated: string;
  readonly expectedRevenueUsd: number;
  readonly isStalled: boolean;
  readonly assignedRep: string;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// ============================================================================
// 8. ACQUISITION FUNNEL
// ============================================================================

export interface FunnelStageAnalysis {
  readonly stage: 'Campaign' | 'Impression' | 'Click' | 'Lead' | 'Qualified Lead' | 'Opportunity' | 'Customer' | 'Revenue';
  readonly stageOrder: number;
  readonly count: number;
  readonly dropOffCount: number;
  readonly dropOffRatePercent: number;
  readonly stageConversionRatePercent: number;
  readonly isBottleneck: boolean;
  readonly primaryFrictionReason?: string;
}

// ============================================================================
// 9. MARKETING & SALES OPPORTUNITIES
// ============================================================================

export type MarketingOpportunityCategory =
  | 'campaign_optimization'
  | 'channel_optimization'
  | 'lead_conversion_improvement'
  | 'pipeline_improvement'
  | 'follow_up_improvement'
  | 'high_value_lead_prioritization'
  | 'sales_cycle_reduction'
  | 'cac_reduction'
  | 'conversion_improvement'
  | 'reactivation'
  | 'customer_expansion';

export interface MarketingOpportunityRecord {
  readonly opportunityId: string;
  readonly workspaceId: string;
  readonly category: MarketingOpportunityCategory;
  readonly title: string;
  readonly description: string;
  readonly evidence: ReadonlyArray<string>;
  readonly expectedImpactEstimate: {
    readonly targetMetric: MarketingMetricName | RevenueMetricName | CustomerMetricName;
    readonly estimatedDeltaUsd: number;
    readonly isEstimate: true;
    readonly explanation: string;
  };
  readonly confidence: number;
  readonly costUsd: number;
  readonly effortHours: number;
  readonly riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  readonly dependencies: ReadonlyArray<string>;
  readonly timeToImpactDays: number;
  readonly measurementPlan: {
    readonly targetMetric: string;
    readonly windowDays: number;
    readonly requiredSampleSize: number;
  };
  readonly status: 'DETECTED' | 'PROPOSED' | 'APPROVED' | 'REJECTED' | 'EXECUTING' | 'MEASURED';
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly detectedAt: string;
}

// ============================================================================
// 10. GOVERNED EXECUTION ACTIONS
// ============================================================================

export interface GovernedMarketingAction {
  readonly actionId: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly classification:
    | 'INTERNAL_ACTION'
    | 'SIMULATED_ACTION'
    | 'PREPARE_FOR_APPROVAL'
    | 'APPROVED_EXTERNAL_ACTION'
    | 'BLOCKED_ACTION';
  readonly targetChannel: string;
  readonly costUsd: number;
  readonly requiresHumanApproval: true;
  readonly approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  readonly approvedByUserId?: string;
  readonly auditTrail: ReadonlyArray<{
    readonly timestamp: string;
    readonly actor: string;
    readonly event: string;
  }>;
  readonly blockedReason?: string;
}

// ============================================================================
// 11. MARKETING EXPERIMENTS
// ============================================================================

export type MarketingExperimentType =
  | 'campaign_experiment'
  | 'creative_experiment'
  | 'channel_experiment'
  | 'landing_page_experiment'
  | 'offer_experiment'
  | 'pricing_experiment'
  | 'sales_followup_experiment'
  | 'qualification_experiment';

export interface MarketingExperimentRecord {
  readonly experimentId: string;
  readonly workspaceId: string;
  readonly type: MarketingExperimentType;
  readonly hypothesis: string;
  readonly baselineRate: number;
  readonly control: string;
  readonly treatment: string;
  readonly targetSegment?: string;
  readonly minimumSampleSize: number;
  readonly currentSampleSize: number;
  readonly measurementWindowDays: number;
  readonly successMetric: string;
  readonly guardrails: ReadonlyArray<string>;
  readonly approvalRequired: boolean;
  readonly status: 'DRAFT' | 'APPROVED' | 'RUNNING' | 'CONCLUDED' | 'INSUFFICIENT_SAMPLE_SIZE';
  readonly winnerDeclared: boolean;
  readonly verifiedWinner: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly createdAt: string;
}

// ============================================================================
// 12. 8-AGENT CONTRACTS & AUDITOR VERDICT
// ============================================================================

export interface AgentMarketingContract {
  readonly agentId: AgentId;
  readonly roleName: string;
  readonly responsibility: string;
  readonly permittedContext: ReadonlyArray<string>;
  readonly primaryMetric: MarketingMetricName;
  readonly safetyGuardrail: string;
}

export interface AuditorMarketingVerificationVerdict {
  readonly auditorAgentId: 'auditor';
  readonly workspaceId: string;
  readonly calculationsAccurate: boolean;
  readonly zeroFabricationVerified: boolean;
  readonly evidenceBasedOpportunities: boolean;
  readonly attributionDataAccurate: boolean;
  readonly permissionsVerified: boolean;
  readonly verified: boolean;
  readonly violations: ReadonlyArray<string>;
  readonly signedAt: string;
}

// ============================================================================
// 13. LEARNINGS & DURABLE STATE
// ============================================================================

export interface MarketingLearningRecord {
  readonly learningId: string;
  readonly workspaceId: string;
  readonly opportunityId?: string | null;
  readonly category?: MarketingOpportunityCategory;
  readonly expectedImpactUsd: number;
  readonly measuredImpactUsd: number;
  readonly variancePercent: number;
  readonly rootCause: string;
  readonly verifiedMemoryId: string | null;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly recordedAt: string;
}

export interface MarketingSalesState {
  readonly workspaceId: string;
  readonly isDemo: boolean;
  readonly summaryMetrics: Record<MarketingMetricName, MarketingMetricValue>;
  readonly campaigns: ReadonlyArray<CampaignRecord>;
  readonly channels: ReadonlyArray<ChannelPerformanceRecord>;
  readonly attributions: ReadonlyArray<AttributionRecord>;
  readonly leads: ReadonlyArray<LeadRecord>;
  readonly pipeline: ReadonlyArray<SalesDealRecord>;
  readonly funnel: ReadonlyArray<FunnelStageAnalysis>;
  readonly opportunities: ReadonlyArray<MarketingOpportunityRecord>;
  readonly experiments: ReadonlyArray<MarketingExperimentRecord>;
  readonly agentContracts: ReadonlyArray<AgentMarketingContract>;
  readonly auditorVerdict: AuditorMarketingVerificationVerdict;
  readonly learnings: ReadonlyArray<MarketingLearningRecord>;
  readonly dataQuality: {
    readonly campaignsCount: number;
    readonly leadsCount: number;
    readonly dealsCount: number;
    readonly zeroDenominatorSafetyApplied: boolean;
    readonly missingDataQuarantineApplied: boolean;
    readonly lastRefreshedAt: string;
  };
}
