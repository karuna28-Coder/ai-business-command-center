/**
 * PHASE 3.2 — AI BUSINESS EXECUTION & EXPERIMENT LOOP TYPES
 *
 * Defines strict, deterministic contracts for:
 * - Opportunity
 * - Recommendation
 * - ApprovalRequest
 * - ExecutionPlan
 * - ExecutionStep
 * - ExecutionRun
 * - Experiment
 * - ExperimentMetric
 * - ExperimentResult
 * - ExecutionOutcome
 */

import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { AgentId } from '../types';

export type ExecutionMode = 'SIMULATION' | 'INTERNAL' | 'EXTERNAL';

export type OpportunityStatus =
  | 'DETECTED'
  | 'REVIEWING'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'DISMISSED'
  | 'ARCHIVED';

export type OpportunitySourceType =
  | 'EXTERNAL_INTEGRATION'
  | 'STRUCTURED_IMPORT'
  | 'APPROVED_WORKFLOW_STAGE'
  | 'MANUAL_OPERATOR_EVIDENCE'
  | 'DEMO_SIMULATION';

export interface OpportunityEvidenceItem {
  readonly evidenceId: string;
  readonly recordId?: string;
  readonly entityType: string;
  readonly metricOrField: string;
  readonly observedValue: string | number;
  readonly thresholdOrBenchmark?: string | number;
  readonly summary: string;
  readonly provenance: DataProvenanceMetadata;
}

export interface Opportunity {
  readonly opportunityId: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly description: string;
  readonly category: 'GROWTH' | 'CONVERSION' | 'RETENTION' | 'PRICING' | 'EFFICIENCY';
  readonly source: OpportunitySourceType;
  readonly evidence: ReadonlyArray<OpportunityEvidenceItem>;
  readonly provenance: DataProvenanceMetadata;
  readonly confidence: number; // 0..1
  readonly detectedAt: string;
  readonly updatedAt: string;
  readonly status: OpportunityStatus;
  readonly ownerAgent?: AgentId;
}

export type RecommendationStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUPERSEDED';

export interface ExpectedMetricRange {
  readonly metricName: string;
  readonly unit: string;
  readonly baselineValue: number | null;
  readonly conservativeDelta: number;
  readonly expectedDelta: number;
  readonly optimisticDelta: number;
  readonly isEstimateOnly: true; // Explicit guard: never presented as actual result
}

export interface Recommendation {
  readonly recommendationId: string;
  readonly opportunityId: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly reasoningSummary: string;
  readonly hypothesis: string;
  readonly supportingEvidence: ReadonlyArray<OpportunityEvidenceItem>;
  readonly proposedActions: ReadonlyArray<string>;
  readonly requiredActions: ReadonlyArray<string>;
  readonly assumptions: ReadonlyArray<string>;
  readonly expectedImpactRange: ExpectedMetricRange;
  readonly requiredResources: ReadonlyArray<string>;
  readonly risks: ReadonlyArray<string>;
  readonly confidence: number; // 0..1
  readonly provenance: DataProvenanceMetadata;
  readonly status: RecommendationStatus;
  readonly version: number;
  readonly ownerAgent?: AgentId;
  readonly ragContextUsed?: ReadonlyArray<string>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ApprovalTargetType =
  | 'RECOMMENDATION'
  | 'EXECUTION_PLAN'
  | 'EXPERIMENT_LAUNCH'
  | 'EXTERNAL_WRITE_STEP';

export type ApprovalDecisionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ApprovalRequest {
  readonly approvalId: string;
  readonly workspaceId: string;
  readonly targetType: ApprovalTargetType;
  readonly targetId: string;
  readonly targetVersion: number;
  readonly opportunityId: string;
  readonly recommendationId?: string;
  readonly planId?: string;
  readonly experimentId?: string;
  readonly requestedByUserId: string;
  readonly status: ApprovalDecisionStatus;
  readonly decisionByUserId: string | null;
  readonly decisionRole: string | null;
  readonly decisionNotes: string | null;
  readonly idempotencyKey?: string | null;
  readonly requestedAt: string;
  readonly decidedAt: string | null;
}

export type ExecutionStepType =
  | 'ANALYZE_DATA'
  | 'GENERATE_ASSET'
  | 'PREPARE_EXPERIMENT'
  | 'PROPOSE_INTEGRATION_WRITE'
  | 'RECORD_BASELINE'
  | 'VERIFY_GUARDRAILS';

export type ExecutionStepStatus =
  | 'PENDING'
  | 'READY'
  | 'AWAITING_STEP_APPROVAL'
  | 'RUNNING'
  | 'PAUSED'
  | 'COMPLETED'
  | 'FAILED'
  | 'BLOCKED_BY_AUDITOR'
  | 'SKIPPED';

export interface ExecutionStep {
  readonly stepId: string;
  readonly planId: string;
  readonly stepNumber: number;
  readonly title: string;
  readonly description: string;
  readonly stepType: ExecutionStepType;
  readonly ownerAgent: AgentId;
  readonly executionMode: ExecutionMode;
  readonly dependencyStepIds: ReadonlyArray<string>;
  readonly expectedOutput: string;
  readonly reversible: boolean;
  readonly requiresHumanApproval: boolean;
  readonly status: ExecutionStepStatus;
  readonly toolOrActionName?: string;
  readonly externalIntegrationId?: string;
  readonly inputPayload: Record<string, unknown>;
  readonly outputResult: Record<string, unknown> | null;
  readonly errorMessage: string | null;
  readonly approvedByUserId: string | null;
  readonly startedAt: string | null;
  readonly completedAt: string | null;
}

export type ExecutionPlanStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXECUTING'
  | 'PAUSED'
  | 'PAUSED_FOR_APPROVAL'
  | 'COMPLETED'
  | 'FAILED'
  | 'BLOCKED_BY_AUDITOR'
  | 'CANCELLED';

export interface ExecutionPlan {
  readonly planId: string;
  readonly workspaceId: string;
  readonly opportunityId: string;
  readonly recommendationId: string;
  readonly title: string;
  readonly summary: string;
  readonly executionMode: ExecutionMode;
  readonly status: ExecutionPlanStatus;
  readonly version: number;
  readonly steps: ReadonlyArray<ExecutionStep>;
  readonly dependencies: ReadonlyArray<string>;
  readonly estimatedDuration: string;
  readonly requiredApprovals: ReadonlyArray<string>;
  readonly rollbackPlan: string;
  readonly successCriteria: ReadonlyArray<string>;
  readonly ragContextCitations?: ReadonlyArray<string>;
  readonly approvalId: string | null;
  readonly approvedByUserId: string | null;
  readonly approvedVersion: number | null;
  readonly createdByUserId: string;
  readonly provenance: DataProvenanceMetadata;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly completedAt: string | null;
}

export interface ExecutionRun {
  readonly runId: string;
  readonly workspaceId: string;
  readonly planId: string;
  readonly opportunityId: string;
  readonly recommendationId: string;
  readonly executionMode: ExecutionMode;
  readonly status:
    | 'RUNNING'
    | 'PAUSED'
    | 'COMPLETED'
    | 'FAILED'
    | 'BLOCKED_BY_AUDITOR'
    | 'CANCELLED';
  readonly idempotencyKey: string | null;
  readonly auditorVerdict: 'APPROVED' | 'BLOCKED';
  readonly auditorReason?: string | null;
  readonly externalExecutionClassification:
    | 'REAL_EXTERNAL_ACTION'
    | 'SIMULATED_ACTION'
    | 'INTERNAL_ACTION'
    | 'NOT_CONFIGURED';
  readonly triggeredByUserId: string;
  readonly startedAt: string;
  readonly completedAt: string | null;
}

export type ExperimentStatus =
  | 'DRAFT'
  | 'APPROVED_READY'
  | 'RUNNING'
  | 'PAUSED'
  | 'MEASURING'
  | 'COMPLETED'
  | 'STOPPED'
  | 'INCONCLUSIVE'
  | 'CANCELLED';

export type MeasurementDataClassification =
  | 'VERIFIED_EXTERNAL'
  | 'VERIFIED_IMPORT'
  | 'MANUAL_OBSERVATION'
  | 'SIMULATED_DEMO'
  | 'AWAITING_MEASUREMENT'
  | 'NO_DATA';

export interface ExperimentMetric {
  readonly metricId: string;
  readonly experimentId: string;
  readonly metricName: string;
  readonly unit: string;
  readonly baselineValue: number | null;
  readonly targetValue: number;
  readonly observedValue: number | null;
  readonly deltaAbsolute: number | null;
  readonly deltaPercent: number | null;
  readonly zeroDenominatorHandled?: boolean;
  readonly sampleSize: number;
  readonly minimumSampleSize: number;
  readonly dataClassification: MeasurementDataClassification;
  readonly provenance: DataProvenanceMetadata | null;
  readonly measuredAt: string | null;
}

export interface Experiment {
  readonly experimentId: string;
  readonly workspaceId: string;
  readonly opportunityId: string;
  readonly recommendationId: string;
  readonly planId: string;
  readonly name: string;
  readonly hypothesis: string;
  readonly controlSummary: string;
  readonly variantSummary: string;
  readonly status: ExperimentStatus;
  readonly primaryMetricName: string;
  readonly successThresholdPercent: number;
  readonly durationDays: number;
  readonly minimumSampleSize: number;
  readonly metrics: ReadonlyArray<ExperimentMetric>;
  readonly approvedByUserId: string | null;
  readonly startedAt: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ExperimentOutcomeStatus =
  | 'NO_DATA'
  | 'INCONCLUSIVE'
  | 'SUCCESS'
  | 'PARTIAL'
  | 'FAILED'
  | 'SIMULATED';

export type ExperimentVerdict =
  | 'VALIDATED_SUCCESS'
  | 'PARTIAL_SUCCESS'
  | 'INVALIDATED_HYPOTHESIS'
  | 'INCONCLUSIVE_INSUFFICIENT_DATA'
  | 'AWAITING_REAL_MEASUREMENT'
  | 'NO_DATA'
  | 'SIMULATED_SANDBOX_ONLY';

export interface ExperimentResult {
  readonly resultId: string;
  readonly experimentId: string;
  readonly workspaceId: string;
  readonly opportunityId: string;
  readonly recommendationId: string;
  readonly planId: string;
  readonly verdict: ExperimentVerdict;
  readonly outcomeStatus: ExperimentOutcomeStatus;
  readonly primaryMetricDeltaPercent: number | null;
  readonly statisticalConfidence: number; // 0..1
  readonly sampleSizeObserved: number;
  readonly minimumSampleSizeRequired: number;
  readonly dataClassification: MeasurementDataClassification;
  readonly isFabricated: false;
  readonly zeroDenominatorGuardTriggered?: boolean;
  readonly summary: string;
  readonly learnings: ReadonlyArray<string>;
  readonly evaluatedAt: string;
}

export interface ExecutionEvaluationReport {
  readonly evaluationId: string;
  readonly workspaceId: string;
  readonly experimentId: string;
  readonly resultId: string;
  readonly overallScore: number; // 0..100
  readonly passed: boolean;
  readonly dimensions: {
    readonly evidenceRigor: number;
    readonly hypothesisClarity: number;
    readonly executionGovernance: number;
    readonly measurementIntegrity: number;
  };
  readonly recommendedNextAction:
    | 'SCALE_WINNING_VARIANT'
    | 'ITERATE_HYPOTHESIS'
    | 'COLLECT_MORE_DATA'
    | 'ROLLBACK_AND_ARCHIVE';
  readonly findings: ReadonlyArray<string>;
  readonly promotedMemoryId: string | null;
  readonly evaluatedAt: string;
}

export interface ExecutionOutcome {
  readonly outcomeId: string;
  readonly workspaceId: string;
  readonly opportunityId: string;
  readonly recommendationId: string;
  readonly planId: string;
  readonly experimentId: string;
  readonly result: ExperimentResult;
  readonly evaluation: ExecutionEvaluationReport;
  readonly memoryPromoted: boolean;
  readonly memoryId: string | null;
  readonly recordedAt: string;
}
