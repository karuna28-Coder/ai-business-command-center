/**
 * PHASE 3.9 — AI CUSTOMER INTELLIGENCE, RETENTION & LIFECYCLE TYPES
 */

import type { AgentId } from '../types';
import type { DataFreshnessState, RevenueDataProvenance, RevenueMetricName } from '../revenue/revenueTypes';

// ============================================================================
// 1. CANONICAL LIFECYCLE STATES
// ============================================================================

export type CustomerLifecycleStage =
  | 'PROSPECT'
  | 'LEAD'
  | 'QUALIFIED'
  | 'OPPORTUNITY'
  | 'NEW_CUSTOMER'
  | 'ACTIVE_CUSTOMER'
  | 'AT_RISK'
  | 'CHURNED'
  | 'REACTIVATED'
  | 'EXPANDED';

export const CANONICAL_LIFECYCLE_STAGES: ReadonlyArray<CustomerLifecycleStage> = [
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
];

// ============================================================================
// 2. CANONICAL CUSTOMER METRICS (23 NORMALIZED DETERMINISTIC METRICS)
// ============================================================================

export type CustomerMetricName =
  | 'customer_count'
  | 'active_customer_count'
  | 'new_customer_count'
  | 'churned_customer_count'
  | 'reactivated_customer_count'
  | 'retention_rate'
  | 'churn_rate'
  | 'customer_growth_rate'
  | 'repeat_purchase_rate'
  | 'purchase_frequency'
  | 'average_customer_value'
  | 'customer_lifetime_value'
  | 'customer_revenue'
  | 'customer_margin'
  | 'expansion_revenue'
  | 'contraction_revenue'
  | 'retention_revenue'
  | 'customer_acquisition_cost'
  | 'ltv_to_cac'
  | 'engagement_rate'
  | 'inactive_customer_rate'
  | 'cohort_retention'
  | 'customer_concentration';

export interface CustomerMetricValue {
  readonly metricId: string;
  readonly metricName: CustomerMetricName;
  readonly label: string;
  readonly value: number;
  readonly previousValue: number;
  readonly deltaPercent: number | null;
  readonly trend: 'UP' | 'DOWN' | 'NEUTRAL' | 'UNKNOWN';
  readonly unit: 'USD' | 'PERCENT' | 'COUNT' | 'RATIO' | 'DAYS' | 'SCORE';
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
// 3. CUSTOMER 360° PROFILE MODEL
// ============================================================================

export interface CustomerInteractionRecord {
  readonly interactionId: string;
  readonly type: 'SUPPORT_TICKET' | 'PAGE_VIEW' | 'LOGIN' | 'FEATURE_USE' | 'EMAIL_OPEN' | 'CAMPAIGN_CLICK' | 'PAYMENT' | 'REFUND';
  readonly channel: string;
  readonly summary: string;
  readonly sentimentScore: number; // -1.0 to 1.0
  readonly occurredAt: string;
}

export interface Customer360Profile {
  readonly customerId: string;
  readonly externalId: string;
  readonly workspaceId: string;
  readonly name: string;
  readonly email: string;
  readonly companyName: string;
  readonly planTier: string;
  readonly lifecycleStage: CustomerLifecycleStage;
  readonly status: 'active' | 'trialing' | 'past_due' | 'churned' | 'prospect';
  readonly mrrUsd: number;
  readonly arrUsd: number;
  readonly totalSpendUsd: number;
  readonly totalOrdersCount: number;
  readonly firstSeenAt: string;
  readonly lastActiveAt: string;
  readonly daysInactive: number;
  readonly segments: ReadonlyArray<CustomerSegmentName>;
  readonly riskScore: number; // 0 (safe) to 100 (critical churn risk)
  readonly healthScore: number; // 0 to 100
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly recentInteractions: ReadonlyArray<CustomerInteractionRecord>;
  readonly flags: {
    readonly hasOpenRefund: boolean;
    readonly hasPaymentFailure: boolean;
    readonly isHighValue: boolean;
    readonly isDiscountDependent: boolean;
    readonly isContracting: boolean;
  };
}

// ============================================================================
// 4. CUSTOMER SEGMENTS (16 MULTI-DIMENSIONAL SEGMENTS)
// ============================================================================

export type CustomerSegmentName =
  | 'high_value'
  | 'low_value'
  | 'new'
  | 'loyal'
  | 'inactive'
  | 'at_risk'
  | 'churned'
  | 'reactivated'
  | 'expanding'
  | 'contracting'
  | 'high_growth_potential'
  | 'high_support_risk'
  | 'price_sensitive'
  | 'discount_dependent'
  | 'high_margin'
  | 'low_margin';

export interface CustomerSegmentRecord {
  readonly segmentName: CustomerSegmentName;
  readonly label: string;
  readonly description: string;
  readonly customerCount: number;
  readonly totalMrrUsd: number;
  readonly averageHealthScore: number;
  readonly criteria: ReadonlyArray<string>;
  readonly detectedAt: string;
}

// ============================================================================
// 5. CHURN & RETENTION RISKS (12 DETERMINISTIC DETECTORS)
// ============================================================================

export type CustomerRiskType =
  | 'declining_engagement'
  | 'declining_purchase_frequency'
  | 'declining_revenue'
  | 'long_inactivity'
  | 'increasing_refunds'
  | 'support_friction'
  | 'payment_failure'
  | 'contracting_usage'
  | 'discount_dependency'
  | 'sentiment_deterioration'
  | 'high_value_inactivity'
  | 'renewal_at_risk';

export interface CustomerRiskRecord {
  readonly riskId: string;
  readonly workspaceId: string;
  readonly customerId: string;
  readonly customerName: string;
  readonly riskType: CustomerRiskType;
  readonly severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  readonly numericalEvidence: {
    readonly observedMetric: string;
    readonly observedValue: number;
    readonly threshold: number;
    readonly unit: string;
    readonly rationale: string;
  };
  readonly confidence: number;
  readonly freshness: DataFreshnessState;
  readonly provenance: RevenueDataProvenance;
  readonly recommendedAction: string;
  readonly measurementPlan: string;
  readonly detectedAt: string;
  readonly status: 'ACTIVE' | 'MITIGATED' | 'DISMISSED';
}

// ============================================================================
// 6. CUSTOMER OPPORTUNITIES (11 CATEGORIES)
// ============================================================================

export type CustomerOpportunityCategory =
  | 'upsell'
  | 'cross_sell'
  | 'expansion'
  | 'reactivation'
  | 'retention_intervention'
  | 'loyalty_improvement'
  | 'pricing_optimization'
  | 'personalized_offer'
  | 'product_adoption_improvement'
  | 'engagement_recovery'
  | 'high_value_customer_protection';

export interface CustomerOpportunityRecord {
  readonly opportunityId: string;
  readonly workspaceId: string;
  readonly customerId?: string;
  readonly targetSegment?: CustomerSegmentName;
  readonly category: CustomerOpportunityCategory;
  readonly title: string;
  readonly description: string;
  readonly evidence: ReadonlyArray<string>;
  readonly expectedImpactEstimate: {
    readonly targetMetric: CustomerMetricName | RevenueMetricName;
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
// 7. COHORT RETENTION & REVENUE MATRIX
// ============================================================================

export interface CohortCell {
  readonly periodIndex: number; // 0 = Month 0, 1 = Month 1, etc.
  readonly periodLabel: string;
  readonly retainedCount: number;
  readonly retentionRatePercent: number;
  readonly cohortRevenueUsd: number;
  readonly expansionRevenueUsd: number;
  readonly contractionRevenueUsd: number;
}

export interface CustomerCohortRecord {
  readonly cohortId: string;
  readonly cohortType: 'acquisition_month' | 'plan_tier' | 'campaign';
  readonly cohortLabel: string;
  readonly initialCustomerCount: number;
  readonly initialRevenueUsd: number;
  readonly periods: ReadonlyArray<CohortCell>;
  readonly status: 'STABLE' | 'INSUFFICIENT_DATA';
}

// ============================================================================
// 8. CUSTOMER JOURNEY & FRICTION ANALYSIS
// ============================================================================

export interface CustomerJourneyStageAnalysis {
  readonly fromStage: CustomerLifecycleStage;
  readonly toStage: CustomerLifecycleStage;
  readonly totalAttempts: number;
  readonly successfulTransitions: number;
  readonly conversionRatePercent: number;
  readonly averageDurationDays: number;
  readonly frictionLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'BLOCKER';
  readonly bottleneckIdentified: boolean;
  readonly primaryFrictionReason?: string;
}

// ============================================================================
// 9. CUSTOMER EXPERIMENTS
// ============================================================================

export type CustomerExperimentType =
  | 'retention_intervention'
  | 'reactivation_campaign'
  | 'upsell_experiment'
  | 'cross_sell_experiment'
  | 'engagement_experiment'
  | 'pricing_offer_experiment'
  | 'lifecycle_intervention';

export interface CustomerExperimentRecord {
  readonly experimentId: string;
  readonly workspaceId: string;
  readonly type: CustomerExperimentType;
  readonly hypothesis: string;
  readonly baselineRate: number;
  readonly control: string;
  readonly treatment: string;
  readonly targetSegment: CustomerSegmentName;
  readonly minimumSampleSize: number;
  readonly currentSampleSize: number;
  readonly measurementWindowDays: number;
  readonly successMetric: CustomerMetricName;
  readonly guardrails: ReadonlyArray<string>;
  readonly approvalRequired: boolean;
  readonly status: 'DRAFT' | 'APPROVED' | 'RUNNING' | 'CONCLUDED' | 'INSUFFICIENT_SAMPLE_SIZE';
  readonly winnerDeclared: boolean;
  readonly verifiedWinner: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly createdAt: string;
}

// ============================================================================
// 10. GOVERNED ACTIONS & AUDITOR CONTRACT
// ============================================================================

export type GovernedCustomerActionClassification =
  | 'INTERNAL_ACTION'
  | 'SIMULATED_ACTION'
  | 'PREPARE_FOR_APPROVAL'
  | 'APPROVED_EXTERNAL_ACTION'
  | 'BLOCKED_ACTION';

export interface GovernedCustomerAction {
  readonly actionId: string;
  readonly workspaceId: string;
  readonly customerId?: string;
  readonly title: string;
  readonly classification: GovernedCustomerActionClassification;
  readonly targetChannel: string;
  readonly costUsd: number;
  readonly requiresHumanApproval: boolean;
  readonly approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  readonly approvedByUserId?: string;
  readonly auditTrail: ReadonlyArray<{
    readonly timestamp: string;
    readonly actor: string;
    readonly event: string;
  }>;
  readonly blockedReason?: string;
}

export interface AgentCustomerContract {
  readonly agentId: AgentId;
  readonly roleName: string;
  readonly responsibility: string;
  readonly permittedContext: ReadonlyArray<string>;
  readonly primaryMetric: CustomerMetricName;
  readonly safetyGuardrail: string;
}

export interface AuditorCustomerVerificationVerdict {
  readonly auditorAgentId: 'auditor';
  readonly workspaceId: string;
  readonly calculationsAccurate: boolean;
  readonly zeroFabricationVerified: boolean;
  readonly risksEvidenceBased: boolean;
  readonly permissionsVerified: boolean;
  readonly dataFreshnessAcceptable: boolean;
  readonly approvalGatesEnforced: boolean;
  readonly verified: boolean;
  readonly violations: ReadonlyArray<string>;
  readonly signedAt: string;
}

// ============================================================================
// 11. CUSTOMER LEARNING & PERSISTENT STATE
// ============================================================================

export interface CustomerLearningRecord {
  readonly learningId: string;
  readonly workspaceId: string;
  readonly opportunityId?: string | null;
  readonly targetSegment?: CustomerSegmentName;
  readonly expectedImpactRate: number;
  readonly measuredImpactRate: number;
  readonly variancePercent: number;
  readonly rootCause: string;
  readonly verifiedMemoryId: string | null;
  readonly isDemo: boolean;
  readonly provenance: RevenueDataProvenance;
  readonly recordedAt: string;
}

export interface CustomerIntelligenceState {
  readonly workspaceId: string;
  readonly isDemo: boolean;
  readonly summaryMetrics: Record<CustomerMetricName, CustomerMetricValue>;
  readonly customers: ReadonlyArray<Customer360Profile>;
  readonly segments: ReadonlyArray<CustomerSegmentRecord>;
  readonly activeRisks: ReadonlyArray<CustomerRiskRecord>;
  readonly opportunities: ReadonlyArray<CustomerOpportunityRecord>;
  readonly cohorts: ReadonlyArray<CustomerCohortRecord>;
  readonly journeyStages: ReadonlyArray<CustomerJourneyStageAnalysis>;
  readonly experiments: ReadonlyArray<CustomerExperimentRecord>;
  readonly agentContracts: ReadonlyArray<AgentCustomerContract>;
  readonly auditorVerdict: AuditorCustomerVerificationVerdict;
  readonly learnings: ReadonlyArray<CustomerLearningRecord>;
  readonly dataQuality: {
    readonly totalProfiles: number;
    readonly activeCustomersCount: number;
    readonly atRiskCustomersCount: number;
    readonly freshnessState: DataFreshnessState;
    readonly zeroDivisionHandled: boolean;
    readonly missingDataHandled: boolean;
    readonly hasStaleDataWarning: boolean;
  };
  readonly lastEvaluatedAt: string;
}
