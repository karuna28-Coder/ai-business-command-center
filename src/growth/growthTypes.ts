/**
 * PHASE 3.7 — BUSINESS AUTONOMY, SELF-OPTIMIZATION & CONTINUOUS GROWTH ENGINE TYPES
 */

import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { AgentId } from '../types';

export type ProvenanceClassificationLabel =
  | 'REAL DATA'
  | 'ESTIMATE'
  | 'SIMULATED'
  | 'AI GENERATED'
  | 'VERIFIED'
  | 'NEEDS VERIFICATION'
  | 'DETERMINISTIC'
  | 'DEMO DATA';

// ============================================================================
// 1. BUSINESS GROWTH OBJECTIVES (12 CATEGORIES)
// ============================================================================

export type GrowthObjectiveCategory =
  | 'REVENUE_GROWTH'
  | 'QUALIFIED_LEAD_GROWTH'
  | 'CONVERSION_IMPROVEMENT'
  | 'CAC_REDUCTION'
  | 'RETENTION_IMPROVEMENT'
  | 'CUSTOMER_REACTIVATION'
  | 'CAMPAIGN_OPTIMIZATION'
  | 'ADVERTISING_OPTIMIZATION'
  | 'SALES_PIPELINE_IMPROVEMENT'
  | 'OPERATIONAL_EFFICIENCY'
  | 'PRODUCT_VALIDATION'
  | 'CUSTOMER_ENGAGEMENT';

export type GrowthTrendDirection = 'UP' | 'DOWN' | 'FLAT';

export type DataFreshnessState = 'FRESH' | 'STALE' | 'EXPIRED';

export interface GrowthObjectiveRecord {
  readonly objectiveId: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly description: string;
  readonly category: GrowthObjectiveCategory;
  readonly metricName: string;
  readonly baseline: number;
  readonly currentValue: number;
  readonly target: number;
  readonly delta: number;
  readonly trend: GrowthTrendDirection;
  readonly measurementWindowDays: number;
  readonly confidence: number;
  readonly provenanceLabel: ProvenanceClassificationLabel;
  readonly provenance: DataProvenanceMetadata;
  readonly freshness: DataFreshnessState;
  readonly status: 'ACTIVE' | 'PAUSED' | 'ACHIEVED' | 'AT_RISK';
  readonly ownerAgent: AgentId;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// ============================================================================
// 2. CONTINUOUS OPPORTUNITY DISCOVERY (8 CATEGORIES)
// ============================================================================

export type GrowthOpportunityCategory =
  | 'GROWTH_OPPORTUNITY'
  | 'CONVERSION_OPPORTUNITY'
  | 'COST_REDUCTION_OPPORTUNITY'
  | 'RETENTION_OPPORTUNITY'
  | 'CAMPAIGN_OPPORTUNITY'
  | 'SALES_OPPORTUNITY'
  | 'OPERATIONAL_OPPORTUNITY'
  | 'PRODUCT_OPPORTUNITY';

export interface GrowthOpportunityEvidence {
  readonly evidenceId: string;
  readonly sourceType: 'SIGNAL' | 'STRATEGY' | 'EXPERIMENT' | 'MEASUREMENT' | 'MEMORY' | 'RAG' | 'INTEGRATION' | 'BUSINESS_EVENT';
  readonly sourceId: string;
  readonly metricOrField: string;
  readonly observedValue: string | number;
  readonly observedAt: string;
  readonly classification: ProvenanceClassificationLabel;
}

export interface GrowthOpportunityRecord {
  readonly opportunityId: string;
  readonly workspaceId: string;
  readonly objectiveId: string | null;
  readonly category: GrowthOpportunityCategory;
  readonly title: string;
  readonly description: string;
  readonly source: string;
  readonly confidence: number;
  readonly expectedMeasurableImpact: string;
  readonly impactLabel: 'ESTIMATE';
  readonly evidence: ReadonlyArray<GrowthOpportunityEvidence>;
  readonly assumptions: ReadonlyArray<string>;
  readonly risks: ReadonlyArray<string>;
  readonly freshness: DataFreshnessState;
  readonly affectedEntities: ReadonlyArray<string>;
  readonly ownerAgent: AgentId;
  readonly status: 'DETECTED' | 'OPTIMIZING' | 'EXPERIMENTING' | 'APPROVED' | 'COMPLETED' | 'BLOCKED';
  readonly provenance: DataProvenanceMetadata;
  readonly detectedAt: string;
  readonly updatedAt: string;
}

// ============================================================================
// 3. SELF-OPTIMIZATION ENGINE & MULTI-AGENT WORKFLOW (9)
// ============================================================================

export type RiskSeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface MultiAgentOptimizationNode {
  readonly agent: AgentId;
  readonly stepOrder: number;
  readonly parallelGroup: number;
  readonly actionTitle: string;
  readonly dependencies: ReadonlyArray<AgentId>;
  readonly requiredAutonomyLevel: AutonomyLevel;
  readonly status: 'READY' | 'WAITING_APPROVAL' | 'COMPLETED' | 'BLOCKED';
}

export interface AuditorOptimizationVerification {
  readonly verifiedByAgent: 'auditor';
  readonly evidenceVerified: boolean;
  readonly feasibilityVerified: boolean;
  readonly risksVerified: boolean;
  readonly assumptionsVerified: boolean;
  readonly guardrailsPassed: boolean;
  readonly permissionsVerified: boolean;
  readonly executionReadiness: 'READY_FOR_HUMAN_APPROVAL' | 'BLOCKED_BY_GUARDRAIL' | 'NEEDS_DATA';
  readonly notes: string;
}

export interface OptimizationProposalRecord {
  readonly proposalId: string;
  readonly runId: string;
  readonly workspaceId: string;
  readonly objectiveId: string;
  readonly opportunityId: string | null;
  readonly candidateCode: 'CANDIDATE_A' | 'CANDIDATE_B' | 'CANDIDATE_C';
  readonly title: string;
  readonly summary: string;
  readonly expectedImpactValue: number;
  readonly expectedImpactUnit: string;
  readonly expectedImpactLabel: 'ESTIMATE';
  readonly estimatedCostUsd: number;
  readonly effortHours: number;
  readonly riskLevel: RiskSeverityLevel;
  readonly confidence: number;
  readonly executionComplexity: 'LOW' | 'MODERATE' | 'HIGH';
  readonly measurementTimeDays: number;
  readonly dependencies: ReadonlyArray<string>;
  readonly agentWorkflow: ReadonlyArray<MultiAgentOptimizationNode>;
  readonly auditorVerification: AuditorOptimizationVerification;
  readonly requiredAutonomyLevel: AutonomyLevel;
  readonly approvalStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'BLOCKED' | 'EXECUTED';
  readonly approvedByUserId: string | null;
  readonly provenance: DataProvenanceMetadata;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// ============================================================================
// 4. EXPERIMENT GENERATION & MEASUREMENTS
// ============================================================================

export type GrowthExperimentType =
  | 'AB_EXPERIMENT'
  | 'CAMPAIGN_EXPERIMENT'
  | 'PRICING_EXPERIMENT'
  | 'CONTENT_EXPERIMENT'
  | 'LEAD_SOURCE_EXPERIMENT'
  | 'SALES_PROCESS_EXPERIMENT'
  | 'OPERATIONAL_EXPERIMENT';

export type GrowthExperimentStatus =
  | 'HYPOTHESIS'
  | 'BASELINE'
  | 'CONTROL'
  | 'TREATMENT'
  | 'EXECUTION'
  | 'MEASUREMENT'
  | 'ANALYSIS'
  | 'CONCLUSION'
  | 'LEARNING'
  | 'BLOCKED';

export type GrowthExperimentConclusion =
  | 'PENDING_EVIDENCE'
  | 'INSUFFICIENT_SAMPLE'
  | 'VERIFIED_WINNER'
  | 'NO_SIGNIFICANT_EFFECT'
  | 'NEGATIVE_REGRESSION';

export interface GrowthExperimentRecord {
  readonly experimentId: string;
  readonly workspaceId: string;
  readonly objectiveId: string;
  readonly opportunityId: string | null;
  readonly proposalId: string | null;
  readonly experimentType: GrowthExperimentType;
  readonly title: string;
  readonly hypothesis: string;
  readonly successMetric: string;
  readonly baselineValue: number;
  readonly expectedTargetValue: number;
  readonly controlVariant: string;
  readonly treatmentVariant: string;
  readonly measurementWindowDays: number;
  readonly minimumSampleSize: number;
  readonly stoppingCondition: string;
  readonly riskGuardrail: string;
  readonly budgetAllocatedUsd: number;
  readonly status: GrowthExperimentStatus;
  readonly conclusion: GrowthExperimentConclusion;
  readonly ownerAgent: AgentId;
  readonly approvalRequired: boolean;
  readonly approvedByUserId: string | null;
  readonly provenance: DataProvenanceMetadata;
  readonly startedAt: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GrowthExperimentMeasurement {
  readonly measurementId: string;
  readonly experimentId: string;
  readonly workspaceId: string;
  readonly metricName: string;
  readonly baselineValue: number;
  readonly treatmentValue: number;
  readonly liftPercent: number;
  readonly sampleSize: number;
  readonly confidenceScore: number;
  readonly conclusion: GrowthExperimentConclusion;
  readonly isVerifiedSource: boolean;
  readonly provenance: DataProvenanceMetadata;
  readonly measuredAt: string;
}

// ============================================================================
// 5. BUSINESS GUARDRAILS
// ============================================================================

export interface BusinessGuardrailRecord {
  readonly guardrailId: string;
  readonly workspaceId: string;
  readonly name: string;
  readonly maxBudgetUsd: number;
  readonly maxSpendUsd: number;
  readonly maxExecutionFrequencyPerDay: number;
  readonly maxRetryCount: number;
  readonly minDataConfidence: number;
  readonly minSampleSize: number;
  readonly maxAcceptableLossPercent: number;
  readonly maxCampaignDeviationPercent: number;
  readonly approvalRequired: boolean;
  readonly providerHealthRequired: boolean;
  readonly enabled: boolean;
  readonly updatedBy: string;
  readonly updatedAt: string;
}

export interface GuardrailViolationItem {
  readonly ruleField:
    | 'MAX_BUDGET'
    | 'MAX_SPEND'
    | 'MAX_EXECUTION_FREQUENCY'
    | 'MAX_RETRY_COUNT'
    | 'MIN_DATA_CONFIDENCE'
    | 'MIN_SAMPLE_SIZE'
    | 'MAX_ACCEPTABLE_LOSS'
    | 'MAX_CAMPAIGN_DEVIATION'
    | 'APPROVAL_REQUIRED'
    | 'PROVIDER_HEALTH_REQUIRED';
  readonly thresholdValue: number | boolean | string;
  readonly observedValue: number | boolean | string;
  readonly structuredReason: string;
}

export interface GuardrailEvaluationResult {
  readonly allowed: boolean;
  readonly blocked: boolean;
  readonly classification: 'DETERMINISTIC';
  readonly guardrailId: string;
  readonly violations: ReadonlyArray<GuardrailViolationItem>;
  readonly structuredSummary: string;
  readonly evaluatedAt: string;
}

// ============================================================================
// 6 & 7. AUTONOMY LEVELS & AUTONOMY POLICY ENGINE
// ============================================================================

export enum AutonomyLevel {
  LEVEL_0_OBSERVE = 0,
  LEVEL_1_ANALYZE = 1,
  LEVEL_2_RECOMMEND = 2,
  LEVEL_3_SIMULATE = 3,
  LEVEL_4_PREPARE_FOR_APPROVAL = 4,
  LEVEL_5_EXECUTE_APPROVED_ACTION = 5,
}

export const AUTONOMY_LEVEL_LABELS: Record<AutonomyLevel, string> = {
  [AutonomyLevel.LEVEL_0_OBSERVE]: 'LEVEL 0 — OBSERVE',
  [AutonomyLevel.LEVEL_1_ANALYZE]: 'LEVEL 1 — ANALYZE',
  [AutonomyLevel.LEVEL_2_RECOMMEND]: 'LEVEL 2 — RECOMMEND',
  [AutonomyLevel.LEVEL_3_SIMULATE]: 'LEVEL 3 — SIMULATE',
  [AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL]: 'LEVEL 4 — PREPARE FOR APPROVAL',
  [AutonomyLevel.LEVEL_5_EXECUTE_APPROVED_ACTION]: 'LEVEL 5 — EXECUTE APPROVED ACTION',
};

export interface AutonomyPolicyRecord {
  readonly policyId: string;
  readonly workspaceId: string;
  readonly agent: AgentId;
  readonly actionType: string;
  readonly maxAutonomyLevel: AutonomyLevel;
  readonly maxAutonomyLabel: string;
  readonly approvalRequired: boolean;
  readonly allowedProviders: ReadonlyArray<string>;
  readonly budgetLimitUsd: number;
  readonly frequencyLimitPerDay: number;
  readonly riskLimit: RiskSeverityLevel;
  readonly enabled: boolean;
  readonly updatedBy: string;
  readonly updatedAt: string;
}

// ============================================================================
// 8. AI GROWTH COPILOT
// ============================================================================

export interface GrowthCopilotAnswer {
  readonly question: string;
  readonly workspaceId: string;
  readonly answeredAt: string;
  readonly groundedInStoredEvidence: true;
  readonly whatToImproveNext: string;
  readonly whyOpportunityDetected: string;
  readonly supportingEvidence: ReadonlyArray<string>;
  readonly availableExperiments: ReadonlyArray<string>;
  readonly previousExperimentOutcomes: ReadonlyArray<string>;
  readonly failedAssumptions: ReadonlyArray<string>;
  readonly existingRisks: ReadonlyArray<string>;
  readonly actionsRequiringApproval: ReadonlyArray<string>;
  readonly recentChanges: ReadonlyArray<string>;
  readonly currentlyBlockedItems: ReadonlyArray<string>;
}

// ============================================================================
// 10, 11 & 12. CONTINUOUS LEARNING, STRATEGY AUTO-REVISION & BUSINESS MEMORY
// ============================================================================

export type GrowthMemoryCategory =
  | 'growth_pattern'
  | 'experiment_result'
  | 'strategy_outcome'
  | 'failed_assumption'
  | 'successful_action'
  | 'provider_constraint'
  | 'optimization_learning';

export type GrowthLearningType =
  | 'SUCCESSFUL_PATTERN'
  | 'FAILED_ASSUMPTION'
  | 'FAILED_STRATEGY'
  | 'SUCCESSFUL_EXPERIMENT'
  | 'PROVIDER_CONSTRAINT'
  | 'OPERATIONAL_CONSTRAINT';

export interface GrowthLearningRecord {
  readonly learningId: string;
  readonly workspaceId: string;
  readonly objectiveId: string | null;
  readonly experimentId: string | null;
  readonly strategyId: string | null;
  readonly proposalId: string | null;
  readonly memoryCategory: GrowthMemoryCategory;
  readonly learningType: GrowthLearningType;
  readonly title: string;
  readonly summary: string;
  readonly expectedValue: number;
  readonly actualValue: number;
  readonly absoluteError: number;
  readonly percentageError: number;
  readonly targetAchievementPercent: number;
  readonly costVarianceUsd: number;
  readonly timeVarianceHours: number;
  readonly sampleSize: number;
  readonly confidence: number;
  readonly verificationStatus: 'VERIFIED' | 'NEEDS VERIFICATION' | 'BLOCKED_UNVERIFIED';
  readonly promotedMemoryId: string | null;
  readonly provenance: DataProvenanceMetadata;
  readonly recordedAt: string;
}

export interface StrategyRevisionRecord {
  readonly revisionId: string;
  readonly workspaceId: string;
  readonly strategyId: string;
  readonly objectiveId: string;
  readonly measurementId: string | null;
  readonly learningId: string | null;
  readonly fromVersion: number;
  readonly proposedVersion: number;
  readonly variancePercent: number;
  readonly rootCauseAnalysis: string;
  readonly revisionProposal: string;
  readonly failedAssumptions: ReadonlyArray<string>;
  readonly approvalStatus: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  readonly approvedByUserId: string | null;
  readonly resultingStrategyVersionId: string | null;
  readonly provenance: DataProvenanceMetadata;
  readonly requestedAt: string;
  readonly decidedAt: string | null;
}

// ============================================================================
// 13. REAL-TIME OPTIMIZATION LOOP RUN
// ============================================================================

export interface OptimizationRunRecord {
  readonly runId: string;
  readonly workspaceId: string;
  readonly objectiveId: string;
  readonly triggerType: 'EVENT' | 'SIGNAL' | 'MANUAL' | 'MEASUREMENT_VARIANCE';
  readonly triggerRefId: string | null;
  readonly status:
    | 'COMPLETED'
    | 'COOLDOWN_SKIPPED'
    | 'BELOW_IMPROVEMENT_THRESHOLD'
    | 'FREQUENCY_CAP_REACHED'
    | 'VERSION_LIMIT_REACHED'
    | 'CIRCUIT_BREAKER_TRIPPED'
    | 'DEDUPLICATED';
  readonly candidatesCount: number;
  readonly blockedReason: string | null;
  readonly cooldownActive: boolean;
  readonly circuitBreakerTripped: boolean;
  readonly improvementDeltaPercent: number;
  readonly traceId: string;
  readonly correlationId: string;
  readonly startedAt: string;
  readonly completedAt: string;
}

// ============================================================================
// 14. DETERMINISTIC BUSINESS GROWTH SCORECARD (10 SEPARATE DIMENSIONS)
// ============================================================================

export type ScorecardDimensionKey =
  | 'revenue'
  | 'pipeline'
  | 'leads'
  | 'conversion'
  | 'retention'
  | 'acquisition_cost'
  | 'marketing_efficiency'
  | 'operational_efficiency'
  | 'customer_activity'
  | 'experiment_velocity';

export interface ScorecardDimensionEntry {
  readonly dimension: ScorecardDimensionKey;
  readonly label: string;
  readonly unit: string;
  readonly current: number;
  readonly baseline: number;
  readonly target: number;
  readonly change: number;
  readonly changePercent: number;
  readonly trend: GrowthTrendDirection;
  readonly freshness: DataFreshnessState;
  readonly confidence: number;
  readonly classification: ProvenanceClassificationLabel;
}

export interface BusinessGrowthScorecard {
  readonly workspaceId: string;
  readonly evaluatedAt: string;
  readonly classification: 'DETERMINISTIC';
  readonly opaqueCombinedScoreUsed: false;
  readonly dimensions: ReadonlyArray<ScorecardDimensionEntry>;
}

// ============================================================================
// 20. END-TO-END GROWTH TRACE
// ============================================================================

export interface GrowthTraceRecord {
  readonly workspaceId: string;
  readonly generatedAt: string;
  readonly traceStages: {
    readonly events: ReadonlyArray<{ eventId: string; eventType: string; occurredAt: string }>;
    readonly signals: ReadonlyArray<{ signalId: string; type: string; severity: string }>;
    readonly opportunities: ReadonlyArray<GrowthOpportunityRecord>;
    readonly optimizations: ReadonlyArray<OptimizationProposalRecord>;
    readonly strategies: ReadonlyArray<{ strategyId: string; title: string; version: number; status: string }>;
    readonly approvals: ReadonlyArray<{ id: string; scope: string; status: string; approvedBy: string | null }>;
    readonly executions: ReadonlyArray<{ id: string; status: string; mode: string }>;
    readonly experiments: ReadonlyArray<GrowthExperimentRecord>;
    readonly measurements: ReadonlyArray<GrowthExperimentMeasurement>;
    readonly learnings: ReadonlyArray<GrowthLearningRecord>;
    readonly strategyRevisions: ReadonlyArray<StrategyRevisionRecord>;
  };
}
