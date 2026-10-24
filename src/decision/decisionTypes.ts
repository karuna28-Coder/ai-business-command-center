/**
 * PHASE 3.3 — AI BUSINESS INTELLIGENCE & DECISION INTELLIGENCE TYPES
 *
 * Defines strict, deterministic contracts for:
 * - Signal (DATA -> SIGNAL)
 * - Insight (SIGNAL -> INSIGHT)
 * - DecisionRecord & DecisionOption (INSIGHT -> OPPORTUNITY -> DECISION -> RECOMMENDATION)
 * - DecisionEvidenceItem & DecisionProvenance
 * - DecisionRiskAssessment & Auditor Verdict
 * - DecisionScoreBreakdown
 * - DecisionOutcomeLearning (EXECUTION -> MEASUREMENT -> LEARNING)
 * - ExecutiveBriefing (11-Question Decision Intelligence Summary)
 */

import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { AgentId } from '../types';

export type SignalType =
  | 'TREND'
  | 'ANOMALY'
  | 'THRESHOLD'
  | 'CHANGE'
  | 'CONTRADICTION'
  | 'RISK'
  | 'OPPORTUNITY'
  | 'DATA_QUALITY'
  | 'PERFORMANCE'
  | 'EXPERIMENT'
  | 'EXECUTION';

export type SignalDetectorCategory =
  | 'LEAD_PIPELINE'
  | 'CONVERSION'
  | 'CAMPAIGN_METRICS'
  | 'TASK_BACKLOG'
  | 'OPERATIONAL_BLOCKER'
  | 'EXECUTION_FAILURE'
  | 'EXPERIMENT_CHANGE'
  | 'DATA_QUALITY_DEGRADATION'
  | 'INTEGRATION_FAILURE'
  | 'SRE_DEGRADATION'
  | 'UNAPPROVED_STAGE_BOTTLENECK'
  | 'MEMORY_CONTRADICTION';

export type SignalDirection = 'UP' | 'DOWN' | 'FLAT' | 'UNKNOWN';

export type SignalSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type SignalStatus =
  | 'NEW'
  | 'ACKNOWLEDGED'
  | 'DISMISSED'
  | 'PROMOTED'
  | 'RESOLVED'
  | 'NO_DATA';

export type EvidenceSourceClassification =
  | 'VERIFIED_EXTERNAL'
  | 'STRUCTURED_IMPORT'
  | 'APPROVED_STAGE_OUTPUT'
  | 'EXECUTION_OUTCOME'
  | 'EXPERIMENT_RESULT'
  | 'AGENT_MEMORY'
  | 'RAG_DOCUMENT'
  | 'SRE_TELEMETRY'
  | 'SIMULATED'
  | 'DEMO';

export interface DecisionEvidenceItem {
  readonly evidenceId: string;
  readonly sourceType: EvidenceSourceClassification;
  readonly sourceRef: string;
  readonly entityType: string;
  readonly metricOrField: string;
  readonly observedValue: string | number | boolean | null;
  readonly baselineOrThreshold?: string | number | null;
  readonly summary: string;
  readonly observedAt: string;
  readonly verified: boolean;
  readonly trustWeight: number;
  readonly isSimulatedOrDemo: boolean;
  readonly citationExcerpt?: string;
}

export interface Signal {
  readonly signalId: string;
  readonly workspaceId: string;
  readonly signalType: SignalType;
  readonly detectorCategory: SignalDetectorCategory;
  readonly title: string;
  readonly description: string;
  readonly source: string;
  readonly evidence: ReadonlyArray<DecisionEvidenceItem>;
  readonly observedValue: number | null;
  readonly baselineValue: number | null;
  readonly delta: number | null;
  readonly deltaPercent: number | null;
  readonly zeroDenominatorGuard: boolean;
  readonly direction: SignalDirection;
  readonly detectedAt: string;
  readonly provenance: DataProvenanceMetadata;
  readonly confidence: number;
  readonly severity: SignalSeverity;
  readonly status: SignalStatus;
  readonly ownerAgent: AgentId;
}

export type InsightCategory =
  | 'GROWTH'
  | 'CONVERSION'
  | 'RETENTION'
  | 'EFFICIENCY'
  | 'RISK_MITIGATION'
  | 'DATA_INTEGRITY'
  | 'OPERATIONS';

export type InsightStatus =
  | 'ACTIVE'
  | 'ACKNOWLEDGED'
  | 'PROMOTED_TO_DECISION'
  | 'DISMISSED'
  | 'STALE'
  | 'INSUFFICIENT_EVIDENCE';

export interface Insight {
  readonly insightId: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly whatIsHappening: string;
  readonly whyItIsHappening: string;
  readonly category: InsightCategory;
  readonly signalIds: ReadonlyArray<string>;
  readonly evidence: ReadonlyArray<DecisionEvidenceItem>;
  readonly counterEvidence: ReadonlyArray<DecisionEvidenceItem>;
  readonly ragCitations: ReadonlyArray<string>;
  readonly memoryIds: ReadonlyArray<string>;
  readonly confidence: number;
  readonly uncertaintyNotes: ReadonlyArray<string>;
  readonly impactSeverity: SignalSeverity;
  readonly status: InsightStatus;
  readonly ownerAgent: AgentId;
  readonly provenance: DataProvenanceMetadata;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type DecisionRiskCategory =
  | 'FINANCIAL'
  | 'OPERATIONAL'
  | 'COMPLIANCE'
  | 'DATA_QUALITY'
  | 'REPUTATIONAL'
  | 'EXTERNAL_SIDE_EFFECT'
  | 'SECURITY';

export interface DecisionRiskItem {
  readonly riskId: string;
  readonly category: DecisionRiskCategory;
  readonly severity: SignalSeverity;
  readonly probability: number;
  readonly description: string;
  readonly mitigation: string;
  readonly blocksApproval: boolean;
}

export interface DecisionRiskAssessment {
  readonly overallRiskLevel: SignalSeverity;
  readonly auditorVerdict: 'APPROVED' | 'WARN' | 'BLOCKED';
  readonly auditorNotes: string;
  readonly items: ReadonlyArray<DecisionRiskItem>;
}

export type DecisionPriorityTier =
  | 'P0_CRITICAL'
  | 'P1_HIGH'
  | 'P2_MEDIUM'
  | 'P3_LOW'
  | 'DEFER_INSUFFICIENT_DATA';

export interface DecisionScoreBreakdown {
  readonly evidenceStrengthScore: number;
  readonly expectedImpactScore: number;
  readonly confidenceScore: number;
  readonly urgencyScore: number;
  readonly reversibilityScore: number;
  readonly riskPenalty: number;
  readonly compositeScore: number;
  readonly priorityTier: DecisionPriorityTier;
  readonly scoringFormula: string;
  readonly explanation: string;
}

export type DecisionOptionActionType =
  | 'DO_NOTHING'
  | 'CONSERVATIVE_INTERNAL'
  | 'CONTROLLED_EXPERIMENT'
  | 'EXTERNAL_EXECUTION';

export interface DecisionOption {
  readonly optionId: string;
  readonly title: string;
  readonly description: string;
  readonly actionType: DecisionOptionActionType;
  readonly executionMode: 'SIMULATION' | 'INTERNAL' | 'EXTERNAL';
  readonly expectedBenefitRange: {
    readonly metricName: string;
    readonly unit: string;
    readonly baselineValue: number | null;
    readonly conservativeDelta: number;
    readonly expectedDelta: number;
    readonly optimisticDelta: number;
    readonly isEstimateOnly: true;
  };
  readonly assumptions: ReadonlyArray<string>;
  readonly risks: ReadonlyArray<DecisionRiskItem>;
  readonly requiredApprovals: ReadonlyArray<string>;
  readonly estimatedEffortDays: number;
  readonly reversibility: 'HIGH' | 'MEDIUM' | 'LOW';
  readonly score: DecisionScoreBreakdown;
}

export type DecisionStatus =
  | 'OPEN'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'DEFERRED'
  | 'CONVERTED_TO_EXECUTION'
  | 'MEASURED'
  | 'LEARNED'
  | 'CANCELLED';

export type DecisionApprovalStatus =
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'DEFERRED'
  | 'STALE';

export interface DecisionMeasurementPlan {
  readonly targetMetric: string;
  readonly baselineValue: number | null;
  readonly successThresholdPercent: number;
  readonly evaluationWindowDays: number;
  readonly minimumSampleSize: number;
}

export interface DecisionRecord {
  readonly decisionId: string;
  readonly workspaceId: string;
  readonly version: number;
  readonly title: string;
  readonly problemStatement: string;
  readonly rootCauseDiagnosis: string;
  readonly signalIds: ReadonlyArray<string>;
  readonly insightIds: ReadonlyArray<string>;
  readonly opportunityId: string | null;
  readonly recommendationId: string | null;
  readonly planId: string | null;
  readonly experimentId: string | null;
  readonly evidence: ReadonlyArray<DecisionEvidenceItem>;
  readonly evidenceSufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT_NO_DATA';
  readonly options: ReadonlyArray<DecisionOption>;
  readonly recommendedOptionId: string | null;
  readonly selectedOptionId: string | null;
  readonly assumptions: ReadonlyArray<string>;
  readonly riskAssessment: DecisionRiskAssessment;
  readonly score: DecisionScoreBreakdown;
  readonly approvalRequired: boolean;
  readonly requiredApprovalRole: 'reviewer' | 'admin';
  readonly approvalStatus: DecisionApprovalStatus;
  readonly approvedVersion: number | null;
  readonly decidedByUserId: string | null;
  readonly decidedByRole: string | null;
  readonly decisionNotes: string | null;
  readonly idempotencyKey: string | null;
  readonly measurementPlan: DecisionMeasurementPlan;
  readonly status: DecisionStatus;
  readonly ownerAgent: AgentId;
  readonly contributingAgents: ReadonlyArray<AgentId>;
  readonly provenance: DataProvenanceMetadata;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly decidedAt: string | null;
}

export interface DecisionOutcomeLearning {
  readonly learningId: string;
  readonly workspaceId: string;
  readonly decisionId: string;
  readonly opportunityId: string | null;
  readonly recommendationId: string | null;
  readonly planId: string | null;
  readonly experimentId: string | null;
  readonly outcomeId: string | null;
  readonly whatHappened: string;
  readonly whatWasLearned: string;
  readonly expectedDelta: number | null;
  readonly observedDelta: number | null;
  readonly predictionError: number | null;
  readonly outcomeStatus: 'SUCCESS' | 'PARTIAL' | 'FAILED' | 'INCONCLUSIVE' | 'NO_DATA';
  readonly isVerifiedOutcome: boolean;
  readonly memoryPromoted: boolean;
  readonly memoryId: string | null;
  readonly recordedAt: string;
}

export interface ExecutiveBriefing {
  readonly workspaceId: string;
  readonly generatedAt: string;
  readonly dataClassification: 'VERIFIED' | 'SIMULATED_OR_DEMO' | 'NO_DATA';
  readonly questionsAnswered: {
    readonly q1_whatIsHappening: string;
    readonly q2_whyIsItHappening: string;
    readonly q3_supportingEvidenceSummary: string;
    readonly q4_opportunitiesAndRisksSummary: string;
    readonly q5_candidateDecisionsSummary: string;
    readonly q6_assumptionsAndRisksSummary: string;
    readonly q7_recommendedActionSummary: string;
    readonly q8_approvalRequirementsSummary: string;
    readonly q9_successMeasurementSummary: string;
    readonly q10_postExecutionOutcomeSummary: string;
    readonly q11_verifiedLearningSummary: string;
  };
  readonly counts: {
    readonly activeSignals: number;
    readonly noDataSignals: number;
    readonly activeInsights: number;
    readonly openDecisions: number;
    readonly approvedDecisions: number;
    readonly convertedDecisions: number;
    readonly verifiedLearnings: number;
  };
  readonly topPriorityDecisions: ReadonlyArray<DecisionRecord>;
}

export type DecisionFreshnessStatus = 'FRESH' | 'AGING' | 'STALE' | 'INVALIDATED';

export interface DecisionFreshnessEvaluation {
  readonly decisionId: string;
  readonly workspaceId: string;
  readonly status: DecisionFreshnessStatus;
  readonly ageHours: number;
  readonly staleEvidenceIds: ReadonlyArray<string>;
  readonly invalidatedAssumptions: ReadonlyArray<string>;
  readonly requiresReEvaluation: boolean;
  readonly evaluatedAt: string;
}

export interface DecisionContradiction {
  readonly contradictionId: string;
  readonly workspaceId: string;
  readonly decisionId: string | null;
  readonly signalIds: ReadonlyArray<string>;
  readonly memoryIds: ReadonlyArray<string>;
  readonly severity: SignalSeverity;
  readonly description: string;
  readonly resolutionStatus: 'OPEN' | 'RESOLVED';
  readonly detectedAt: string;
}

export interface DecisionAssumptionItem {
  readonly assumptionId: string;
  readonly decisionId: string;
  readonly workspaceId: string;
  readonly statement: string;
  readonly status: 'VALID' | 'UNVERIFIED' | 'INVALIDATED';
  readonly verifiedByEvidenceId: string | null;
}

export interface DecisionApprovalAuditRecord {
  readonly approvalId: string;
  readonly decisionId: string;
  readonly workspaceId: string;
  readonly version: number;
  readonly decision: 'APPROVED' | 'REJECTED' | 'DEFERRED';
  readonly selectedOptionId: string | null;
  readonly decidedByUserId: string;
  readonly decidedByRole: string;
  readonly notes: string | null;
  readonly idempotencyKey: string | null;
  readonly decidedAt: string;
}

export interface DecisionTrace {
  readonly traceId: string;
  readonly decisionId: string;
  readonly workspaceId: string;
  readonly version: number;
  readonly decision: DecisionRecord;
  readonly insights: ReadonlyArray<Insight>;
  readonly signals: ReadonlyArray<Signal>;
  readonly evidence: ReadonlyArray<DecisionEvidenceItem>;
  readonly contradictions: ReadonlyArray<DecisionContradiction>;
  readonly freshness: DecisionFreshnessEvaluation;
  readonly opportunityId: string | null;
  readonly recommendationId: string | null;
  readonly planId: string | null;
  readonly experimentId: string | null;
  readonly learnings: ReadonlyArray<DecisionOutcomeLearning>;
  readonly traceChecksum: string;
  readonly integrityVerified: boolean;
  readonly generatedAt: string;
}

export interface DecisionCopilotResponse {
  readonly workspaceId: string;
  readonly question: string;
  readonly answer: string;
  readonly citedSignalIds: ReadonlyArray<string>;
  readonly citedInsightIds: ReadonlyArray<string>;
  readonly citedDecisionIds: ReadonlyArray<string>;
  readonly citedEvidenceIds: ReadonlyArray<string>;
  readonly dataClassification: 'VERIFIED' | 'SIMULATED_OR_DEMO' | 'NO_DATA';
  readonly generatedAt: string;
}
