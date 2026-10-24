/**
 * PHASE 3.6 — AUTONOMOUS BUSINESS PLANNING & MULTI-AGENT STRATEGY ENGINE TYPES
 *
 * Defines strict, deterministic contracts for:
 * 1. Strategic Objectives (10 categories + USER PROVIDED vs ESTIMATE / AI GENERATED provenance)
 * 2. Multi-Agent Strategy Generation & 8-Agent Planning Contracts
 * 3. Task Decomposition (8 lifecycle states) & Strategy Plan DAG (sequential, fan-out, fan-in, failure propagation)
 * 4. Resource & Constraint Engine (8 deterministic constraint detectors)
 * 5. Strategy Simulation (strictly labelled SIMULATED / ESTIMATE)
 * 6. Multi-Dimensional Strategy Option Comparison (no hidden subjective ranking)
 * 7. Human Strategy Approval Control Plane (9 states + separation of duties)
 * 8. Strategy -> Execution Bridge (Phase 3.2 ExecutionEngine + Phase 3.4/3.5 integrations)
 * 9. Strategy Monitoring & Drift Detection
 * 10. Strategy Replanning & Immutable Version History (v1, v2, v3...)
 * 11. Memory & Learning Governance
 * 12. Strategic Knowledge Graph & End-to-End Traceability
 * 13. Strategy Copilot & Executive Strategy View
 */

import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { UserRole } from '../security/securityTypes';
import type { AgentId } from '../types';

export type StrategicObjectiveCategory =
  | 'INCREASE_QUALIFIED_LEADS'
  | 'IMPROVE_CONVERSION_RATE'
  | 'INCREASE_REVENUE'
  | 'REDUCE_ACQUISITION_COST'
  | 'IMPROVE_RETENTION'
  | 'IMPROVE_CAMPAIGN_PERFORMANCE'
  | 'LAUNCH_PRODUCT'
  | 'VALIDATE_BUSINESS_OPPORTUNITY'
  | 'IMPROVE_OPERATIONAL_EFFICIENCY'
  | 'IMPROVE_CUSTOMER_ENGAGEMENT';

export type StrategicPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type ObjectiveStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'AT_RISK'
  | 'ACHIEVED'
  | 'PAUSED'
  | 'ARCHIVED';

export type TargetValueProvenance = 'USER PROVIDED' | 'ESTIMATE / AI GENERATED';

export interface ObjectiveEvidenceItem {
  readonly evidenceId: string;
  readonly source: string;
  readonly metricOrField: string;
  readonly observedValue: string | number | boolean | null;
  readonly observedAt: string;
  readonly provenanceLabel: 'REAL DATA' | 'DEMO DATA' | 'USER PROVIDED' | 'ESTIMATE' | 'VERIFIED';
}

export interface StrategicObjectiveRecord {
  readonly objectiveId: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly description: string;
  readonly category: StrategicObjectiveCategory;
  readonly targetMetric: string;
  readonly baseline: number;
  readonly target: number;
  readonly valueProvenance: TargetValueProvenance;
  readonly deadline: string;
  readonly priority: StrategicPriority;
  readonly constraints: ReadonlyArray<string>;
  readonly assumptions: ReadonlyArray<string>;
  readonly evidence: ReadonlyArray<ObjectiveEvidenceItem>;
  readonly provenance: DataProvenanceMetadata;
  readonly status: ObjectiveStatus;
  readonly owner: AgentId;
  readonly ownerUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AgentPlanningContract {
  readonly agentId: AgentId;
  readonly agentLabel: string;
  readonly assignedObjective: string;
  readonly assignedTasks: ReadonlyArray<string>;
  readonly requiredInputs: ReadonlyArray<string>;
  readonly expectedOutputs: ReadonlyArray<string>;
  readonly dependencies: ReadonlyArray<AgentId>;
  readonly toolsRequired: ReadonlyArray<string>;
  readonly evidenceRequired: ReadonlyArray<string>;
  readonly estimatedEffortHours: number;
  readonly risks: ReadonlyArray<string>;
  readonly completionCriteria: ReadonlyArray<string>;
  readonly auditorReviewed: boolean;
}

export type StrategyTaskStatus =
  | 'PLANNED'
  | 'READY'
  | 'BLOCKED'
  | 'WAITING_APPROVAL'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type StrategyTaskExecutionMode =
  | 'INTERNAL'
  | 'SIMULATED'
  | 'EXTERNAL_GOVERNED';

export interface StrategyTaskRecord {
  readonly taskId: string;
  readonly strategyId: string;
  readonly objectiveId: string;
  readonly workspaceId: string;
  readonly agent: AgentId;
  readonly title: string;
  readonly description: string;
  readonly priority: StrategicPriority;
  readonly dependencies: ReadonlyArray<string>;
  readonly requiredData: ReadonlyArray<string>;
  readonly requiredTools: ReadonlyArray<string>;
  readonly approvalRequired: boolean;
  readonly executionMode: StrategyTaskExecutionMode;
  readonly acceptanceCriteria: ReadonlyArray<string>;
  readonly status: StrategyTaskStatus;
  readonly blockerReason: string | null;
  readonly outputSummary: string | null;
  readonly linkedExecutionId: string | null;
  readonly provenance: DataProvenanceMetadata;
  readonly startedAt: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type StrategyDependencyType = 'SEQUENTIAL' | 'FAN_OUT' | 'FAN_IN';

export interface StrategyDependencyEdge {
  readonly dependencyId: string;
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly fromTaskId: string;
  readonly toTaskId: string;
  readonly fromAgent: AgentId;
  readonly toAgent: AgentId;
  readonly dependencyType: StrategyDependencyType;
  readonly status: 'PENDING' | 'SATISFIED' | 'BLOCKED_BY_FAILURE';
  readonly updatedAt: string;
}

export type ResourceConstraintType =
  | 'INSUFFICIENT_DATA'
  | 'INSUFFICIENT_BUDGET'
  | 'MISSING_INTEGRATION'
  | 'MISSING_CREDENTIALS'
  | 'CONFLICTING_TASKS'
  | 'IMPOSSIBLE_DEPENDENCIES'
  | 'EXPIRED_INFORMATION'
  | 'RESOURCE_OVERLOAD';

export interface DetectedResourceConstraint {
  readonly type: ResourceConstraintType;
  readonly severity: StrategicPriority;
  readonly message: string;
  readonly affectedResource: string;
}

export interface StrategyResourceRecord {
  readonly resourceId: string;
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly availableTimeHours: number;
  readonly requiredTimeHours: number;
  readonly availableBudgetUsd: number;
  readonly requiredBudgetUsd: number;
  readonly agentCapacity: Record<AgentId, { availableHours: number; allocatedHours: number; overloaded: boolean }>;
  readonly integrationAvailability: ReadonlyArray<{
    integrationId: string;
    provider: string;
    connectionStatus: string;
    credentialsValid: boolean;
  }>;
  readonly dataAvailability: {
    hasSufficientData: boolean;
    freshRecordsCount: number;
    staleRecordsCount: number;
  };
  readonly constraintsDetected: ReadonlyArray<DetectedResourceConstraint>;
  readonly feasible: boolean;
  readonly evaluatedAt: string;
}

export interface StrategyOptionRecord {
  readonly optionId: string;
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly summary: string;
  readonly isRecommended: boolean;
  readonly expectedMeasurableImpact: string;
  readonly estimatedImpactLabel: 'ESTIMATE';
  readonly costUsd: number;
  readonly effortHours: number;
  readonly riskLevel: StrategicPriority;
  readonly dataConfidence: number;
  readonly executionComplexity: 'LOW' | 'MODERATE' | 'HIGH';
  readonly dependencyCount: number;
  readonly timeToMeasurementDays: number;
  readonly tradeoffs: ReadonlyArray<string>;
  readonly createdAt: string;
}

export interface StrategySimulationResult {
  readonly simulationId: string;
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly classification: 'SIMULATED';
  readonly provenanceLabel: 'ESTIMATE';
  readonly isVerifiedBusinessResult: false;
  readonly expectedOutcomes: ReadonlyArray<{
    metric: string;
    baseline: number;
    projectedRange: string;
    classification: 'ESTIMATE';
  }>;
  readonly estimatedCostUsd: number;
  readonly estimatedEffortHours: number;
  readonly simulatedRisks: ReadonlyArray<string>;
  readonly criticalPathDependencies: ReadonlyArray<string>;
  readonly possibleFailurePoints: ReadonlyArray<string>;
  readonly simulatedAt: string;
}

export type StrategyApprovalStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'FAILED';

export interface StrategyApprovalRecord {
  readonly approvalId: string;
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly versionNumber: number;
  readonly status: StrategyApprovalStatus;
  readonly requesterUserId: string;
  readonly requesterRole: UserRole;
  readonly approverUserId: string | null;
  readonly approverRole: UserRole | null;
  readonly requiredRole: UserRole;
  readonly executionScope: string;
  readonly externalActions: ReadonlyArray<{
    integrationId: string;
    operation: string;
    requiresExplicitApproval: boolean;
    providerConnected: boolean;
  }>;
  readonly rollbackStrategy: string;
  readonly decisionNotes: string | null;
  readonly expiresAt: string;
  readonly requestedAt: string;
  readonly decidedAt: string | null;
  readonly updatedAt: string;
}

export interface StrategyRiskRecord {
  readonly riskId: string;
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly category: string;
  readonly severity: StrategicPriority;
  readonly description: string;
  readonly mitigation: string;
  readonly ownerAgent: AgentId;
  readonly status: 'OPEN' | 'MITIGATED' | 'TRIGGERED';
  readonly createdAt: string;
}

export interface StrategyAssumptionRecord {
  readonly assumptionId: string;
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly statement: string;
  readonly validationMethod: string;
  readonly status: 'VALIDATED' | 'UNVALIDATED' | 'FAILED' | 'STALE';
  readonly evidenceRef: string | null;
  readonly updatedAt: string;
}

export interface StrategyVersionRecord {
  readonly versionId: string;
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly versionNumber: number;
  readonly versionLabel: string; // 'v1', 'v2', 'v3'...
  readonly previousPlanSnapshot: Record<string, unknown> | null;
  readonly currentPlanSnapshot: Record<string, unknown>;
  readonly changesSummary: string;
  readonly reason: string;
  readonly evidence: ReadonlyArray<ObjectiveEvidenceItem>;
  readonly actorUserId: string;
  readonly approvalStatus: StrategyApprovalStatus;
  readonly createdAt: string;
}

export interface StrategyMeasurementRecord {
  readonly measurementId: string;
  readonly strategyId: string;
  readonly objectiveId: string;
  readonly workspaceId: string;
  readonly metricName: string;
  readonly baselineValue: number;
  readonly targetValue: number;
  readonly measuredValue: number;
  readonly deltaPercent: number;
  readonly sampleSize: number;
  readonly isSimulated: boolean;
  readonly provenanceLabel: 'VERIFIED' | 'REAL DATA' | 'SIMULATED' | 'ESTIMATE' | 'DEMO DATA';
  readonly experimentId: string | null;
  readonly executionId: string | null;
  readonly measuredAt: string;
}

export interface StrategyLearningRecord {
  readonly learningId: string;
  readonly strategyId: string;
  readonly objectiveId: string;
  readonly workspaceId: string;
  readonly patternType: 'SUCCESSFUL_PATTERN' | 'FAILED_STRATEGY' | 'BLOCKED_UNVERIFIED';
  readonly title: string;
  readonly summary: string;
  readonly measuredOutcome: string;
  readonly validatedAssumptions: ReadonlyArray<string>;
  readonly failedAssumptions: ReadonlyArray<string>;
  readonly executionConstraints: ReadonlyArray<string>;
  readonly promotedToMemory: boolean;
  readonly memoryId: string | null;
  readonly verificationStatus: 'VERIFIED' | 'UNVERIFIED_BLOCKED';
  readonly provenance: DataProvenanceMetadata;
  readonly recordedAt: string;
}

export type StrategyDriftType =
  | 'STRATEGY_DRIFT'
  | 'OBJECTIVE_DRIFT'
  | 'FAILED_ASSUMPTIONS'
  | 'STALE_EVIDENCE'
  | 'MISSED_DEADLINES'
  | 'REPEATED_FAILURES'
  | 'UNEXPECTED_RESULTS';

export interface StrategyMonitoringStatus {
  readonly evaluatedAt: string;
  readonly taskCompletionPercent: number;
  readonly objectiveProgressPercent: number;
  readonly kpiMovementDeltaPercent: number;
  readonly executionFailuresCount: number;
  readonly activeBlockersCount: number;
  readonly budgetUtilizationPercent: number;
  readonly timeElapsedPercent: number;
  readonly dataFreshness: 'FRESH' | 'STALE' | 'NO_DATA';
  readonly integrationHealth: 'HEALTHY' | 'DEGRADED' | 'NOT_CONFIGURED';
  readonly detectedDrifts: ReadonlyArray<{
    driftType: StrategyDriftType;
    severity: StrategicPriority;
    description: string;
  }>;
  readonly replanRecommended: boolean;
}

export interface StrategyRecord {
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly objectiveId: string;
  readonly title: string;
  readonly currentSituation: string;
  readonly recommendedOptionId: string;
  readonly status: StrategyApprovalStatus;
  readonly currentVersion: number;
  readonly agentContracts: ReadonlyArray<AgentPlanningContract>;
  readonly expectedOutcomes: ReadonlyArray<{
    metric: string;
    baseline: number;
    target: number;
    classification: 'ESTIMATE' | 'USER PROVIDED';
    timeframeDays: number;
  }>;
  readonly executionPlanSummary: string;
  readonly measurementPlanSummary: string;
  readonly approvalRequirements: {
    requiresHumanApproval: boolean;
    requiredRole: UserRole;
    separationOfDutiesEnforced: boolean;
    auditorReviewed: boolean;
  };
  readonly resourceEvaluation: StrategyResourceRecord;
  readonly monitoringStatus: StrategyMonitoringStatus;
  readonly linkedDecisionId: string | null;
  readonly linkedExecutionPlanId: string | null;
  readonly linkedExperimentId: string | null;
  readonly traceId: string;
  readonly correlationId: string;
  readonly provenance: DataProvenanceMetadata;
  readonly createdByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface StrategicKnowledgeGraphTrace {
  readonly strategyId: string;
  readonly workspaceId: string;
  readonly generatedAt: string;
  readonly objective: StrategicObjectiveRecord;
  readonly strategy: StrategyRecord;
  readonly versions: ReadonlyArray<StrategyVersionRecord>;
  readonly options: ReadonlyArray<StrategyOptionRecord>;
  readonly tasks: ReadonlyArray<StrategyTaskRecord>;
  readonly dependencies: ReadonlyArray<StrategyDependencyEdge>;
  readonly agents: ReadonlyArray<{
    agentId: AgentId;
    taskIds: ReadonlyArray<string>;
    completedCount: number;
    blockedCount: number;
  }>;
  readonly approvals: ReadonlyArray<StrategyApprovalRecord>;
  readonly risks: ReadonlyArray<StrategyRiskRecord>;
  readonly assumptions: ReadonlyArray<StrategyAssumptionRecord>;
  readonly linkedDecisions: ReadonlyArray<string>;
  readonly linkedExecutions: ReadonlyArray<string>;
  readonly linkedExperiments: ReadonlyArray<string>;
  readonly measurements: ReadonlyArray<StrategyMeasurementRecord>;
  readonly learnings: ReadonlyArray<StrategyLearningRecord>;
}

export interface StrategyCopilotAnswer {
  readonly question: string;
  readonly strategyId: string | null;
  readonly workspaceId: string;
  readonly answeredAt: string;
  readonly groundedInStoredData: true;
  readonly answerSummary: string;
  readonly whyProposed: string;
  readonly supportingEvidence: ReadonlyArray<ObjectiveEvidenceItem>;
  readonly dependentAssumptions: ReadonlyArray<string>;
  readonly failureCauses: ReadonlyArray<string>;
  readonly blockedTasks: ReadonlyArray<{ taskId: string; title: string; agent: AgentId; reason: string }>;
  readonly changesSincePreviousVersion: string;
  readonly staleEvidenceItems: ReadonlyArray<string>;
  readonly measuredOutcomes: ReadonlyArray<string>;
  readonly actionsRequiringApproval: ReadonlyArray<string>;
}
