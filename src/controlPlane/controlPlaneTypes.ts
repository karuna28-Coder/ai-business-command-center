/**
 * PHASE 3.5 — REAL-TIME AI BUSINESS OPERATIONS CONTROL PLANE TYPES
 *
 * Defines strict, deterministic contracts for:
 * 1. Real-Time Business Event Processing
 * 2. 20 Real-Time Deterministic Signal Detectors
 * 3. Configurable Business Rules Engine
 * 4. Real-Time AI Decision Copilot (10-part structured diagnosis)
 * 5. Continuous Business Monitoring across 12 business domains
 * 6. Opportunity Detection (explicitly labelled ESTIMATE)
 * 7. Deterministic Action Recommendation Classification
 * 8. Human Approval Control Plane (9 states + separation of duties)
 * 9. Governed Action Execution Control (preconditions, lock, retry, rollback)
 * 10. Real-Time Experiment Loop & Memory Learning Loop
 * 11. RAG Live Knowledge Refresh & 8-Agent Real-Time Integration
 * 12. Executive Real-Time Summary & P0-P3 Alerting
 */

import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { UserRole } from '../security/securityTypes';
import type { AgentId } from '../types';

export type BusinessEventDomainCategory =
  | 'CRM'
  | 'Analytics'
  | 'Marketing'
  | 'Advertising'
  | 'Payments'
  | 'Communications'
  | 'Storage'
  | 'Productivity'
  | 'Internal';

export type ProvenanceBadgeLabel =
  | 'REAL DATA'
  | 'DEMO DATA'
  | 'AI GENERATED'
  | 'ESTIMATE'
  | 'VERIFIED'
  | 'NEEDS VERIFICATION'
  | 'DETERMINISTIC'
  | 'SIMULATED';

export type FreshnessStatus = 'FRESH' | 'STALE' | 'EXPIRED' | 'NO_DATA';

export interface RealTimeBusinessEvent {
  readonly eventId: string;
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly domainCategory: BusinessEventDomainCategory;
  readonly entityType: string;
  readonly entityId: string;
  readonly eventType: string;
  readonly sequenceNumber: number;
  readonly occurredAt: string;
  readonly receivedAt: string;
  readonly isStale: boolean;
  readonly status: 'PROCESSED' | 'DEDUPLICATED' | 'STALE_FLAGGED' | 'DEAD_LETTERED' | 'REPLAYED';
  readonly correlationId: string;
  readonly traceId: string;
  readonly operationId: string;
  readonly idempotencyKey: string;
  readonly payload: Record<string, unknown>;
  readonly provenance: DataProvenanceMetadata;
  readonly provenanceLabel: ProvenanceBadgeLabel;
  readonly lastError?: string | null;
  readonly replayCount: number;
}

export type RealTimeSignalDetectorType =
  | 'NEW_CUSTOMER'
  | 'NEW_LEAD'
  | 'LEAD_STATUS_CHANGE'
  | 'DEAL_CREATED'
  | 'DEAL_STALLED'
  | 'DEAL_WON_LOST'
  | 'CAMPAIGN_STARTED'
  | 'CAMPAIGN_PERFORMANCE_CHANGE'
  | 'ADVERTISING_SPEND_ANOMALY'
  | 'CONVERSION_RATE_CHANGE'
  | 'WEBSITE_TRAFFIC_CHANGE'
  | 'REVENUE_CHANGE'
  | 'PAYMENT_FAILURE'
  | 'REFUND_SPIKE'
  | 'CUSTOMER_INACTIVITY'
  | 'COMMUNICATION_RESPONSE_CHANGE'
  | 'TASK_OVERDUE'
  | 'DATA_QUALITY_DEGRADATION'
  | 'INTEGRATION_HEALTH_DEGRADATION'
  | 'UNUSUAL_METRIC_MOVEMENT';

export type ControlPlaneSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface SignalEvidenceItem {
  readonly evidenceId: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly fieldOrMetric: string;
  readonly observedValue: string | number | boolean | null;
  readonly baselineOrThreshold: string | number | boolean | null;
  readonly deltaPercent?: number | null;
  readonly summary: string;
  readonly source: string;
  readonly observedAt: string;
  readonly provenanceLabel: ProvenanceBadgeLabel;
}

export interface RealTimeSignalRecord {
  readonly signalId: string;
  readonly workspaceId: string;
  readonly type: RealTimeSignalDetectorType;
  readonly title: string;
  readonly severity: ControlPlaneSeverity;
  readonly confidence: number;
  readonly status: 'ACTIVE' | 'ACKNOWLEDGED' | 'DISMISSED' | 'PROMOTED' | 'RESOLVED';
  readonly evidence: ReadonlyArray<SignalEvidenceItem>;
  readonly source: string;
  readonly provider: string;
  readonly timestamp: string;
  readonly freshness: FreshnessStatus;
  readonly ageMinutes: number;
  readonly affectedEntities: ReadonlyArray<{ entityType: string; entityId: string; label?: string }>;
  readonly deterministicReason: string;
  readonly recommendedNextEvaluation: string;
  readonly ruleId?: string | null;
  readonly eventId?: string | null;
  readonly traceId: string;
  readonly correlationId: string;
  readonly operationId: string;
  readonly ownerAgent: AgentId;
  readonly provenance: DataProvenanceMetadata;
  readonly provenanceLabel: ProvenanceBadgeLabel;
}

export type RuleComparisonOperator =
  | 'GT'
  | 'GTE'
  | 'LT'
  | 'LTE'
  | 'EQ'
  | 'NEQ'
  | 'PCT_INCREASE_GTE'
  | 'PCT_DECREASE_GTE'
  | 'CONTAINS'
  | 'IN';

export interface BusinessRuleCondition {
  readonly field: string;
  readonly operator: RuleComparisonOperator;
  readonly value: string | number | boolean | ReadonlyArray<string | number>;
  readonly baselineValue?: number;
}

export type ActionClassification =
  | 'INTERNAL_ACTION'
  | 'SIMULATED_ACTION'
  | 'APPROVAL_REQUIRED'
  | 'EXTERNAL_ACTION'
  | 'BLOCKED';

export interface BusinessRuleRecord {
  readonly ruleId: string;
  readonly workspaceId: string;
  readonly name: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly domainCategory: BusinessEventDomainCategory;
  readonly entityType: string;
  readonly conditions: ReadonlyArray<BusinessRuleCondition>;
  readonly logicalOperator: 'AND' | 'OR';
  readonly comparisonWindowDays: number;
  readonly cooldownMinutes: number;
  readonly signalType: RealTimeSignalDetectorType;
  readonly severity: ControlPlaneSeverity;
  readonly createRecommendation: boolean;
  readonly createApprovalRequest: boolean;
  readonly proposedActionType: ActionClassification;
  readonly targetAgent: AgentId;
  readonly lastTriggeredAt: string | null;
  readonly triggerCount: number;
  readonly createdByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type RealTimeOpportunityType =
  | 'HIGH_PERFORMING_CAMPAIGN'
  | 'UNDERUTILIZED_LEAD_SOURCE'
  | 'STALLED_DEALS'
  | 'DECLINING_CONVERSION'
  | 'CUSTOMER_REACTIVATION'
  | 'PAYMENT_RECOVERY'
  | 'CONTENT_OPPORTUNITY'
  | 'ADVERTISING_OPTIMIZATION'
  | 'OPERATIONAL_BOTTLENECK'
  | 'DATA_QUALITY_ISSUE';

export interface EstimatedImpactDescriptor {
  readonly classification: 'ESTIMATE';
  readonly provenanceLabel: 'ESTIMATE';
  readonly metricName: string;
  readonly estimatedDeltaRange: string;
  readonly estimatedRevenueOrSavingsUsd: number;
  readonly confidenceInterval: string;
  readonly methodologyNote: string;
}

export interface RealTimeOpportunityRecord {
  readonly opportunityId: string;
  readonly workspaceId: string;
  readonly opportunityType: RealTimeOpportunityType;
  readonly title: string;
  readonly description: string;
  readonly status: 'OPEN' | 'PROMOTED' | 'APPROVED' | 'EXECUTED' | 'DISMISSED';
  readonly severity: ControlPlaneSeverity;
  readonly confidence: number;
  readonly source: string;
  readonly evidence: ReadonlyArray<SignalEvidenceItem>;
  readonly estimatedImpact: EstimatedImpactDescriptor;
  readonly assumptions: ReadonlyArray<string>;
  readonly risks: ReadonlyArray<string>;
  readonly freshness: FreshnessStatus;
  readonly affectedEntities: ReadonlyArray<{ entityType: string; entityId: string }>;
  readonly recommendedActionClass: ActionClassification;
  readonly ownerAgent: AgentId;
  readonly signalId: string | null;
  readonly traceId: string;
  readonly correlationId: string;
  readonly provenance: DataProvenanceMetadata;
  readonly provenanceLabel: ProvenanceBadgeLabel;
  readonly detectedAt: string;
  readonly updatedAt: string;
}

export type ControlPlaneApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'FAILED'
  | 'ROLLED_BACK';

export interface ControlPlaneApprovalRequest {
  readonly approvalId: string;
  readonly workspaceId: string;
  readonly decisionId: string | null;
  readonly signalId: string | null;
  readonly opportunityId: string | null;
  readonly ruleId: string | null;
  readonly title: string;
  readonly proposedAction: string;
  readonly actionClassification: ActionClassification;
  readonly provider: string;
  readonly integrationId: string;
  readonly affectedEntityType: string;
  readonly affectedEntityId: string;
  readonly payload: Record<string, unknown>;
  readonly evidence: ReadonlyArray<SignalEvidenceItem>;
  readonly expectedEffect: EstimatedImpactDescriptor;
  readonly risks: ReadonlyArray<string>;
  readonly assumptions: ReadonlyArray<string>;
  readonly rollbackStrategy: string;
  readonly expiresAt: string;
  readonly requesterUserId: string;
  readonly requesterRole: UserRole;
  readonly approverUserId: string | null;
  readonly approverRole: UserRole | null;
  readonly requiredRole: UserRole;
  readonly status: ControlPlaneApprovalStatus;
  readonly decisionNotes: string | null;
  readonly executionId: string | null;
  readonly idempotencyKey: string;
  readonly traceId: string;
  readonly correlationId: string;
  readonly provenance: DataProvenanceMetadata;
  readonly provenanceLabel: ProvenanceBadgeLabel;
  readonly requestedAt: string;
  readonly decidedAt: string | null;
  readonly updatedAt: string;
}

export interface ExecutionPreconditionResult {
  readonly providerConnected: boolean;
  readonly providerHealthy: boolean;
  readonly credentialsValid: boolean;
  readonly permissionsValid: boolean;
  readonly dataFresh: boolean;
  readonly approvalValid: boolean;
  readonly idempotentClean: boolean;
  readonly lockAcquired: boolean;
  readonly passed: boolean;
  readonly blockingReasons: ReadonlyArray<string>;
}

export interface ControlPlaneActionExecution {
  readonly executionId: string;
  readonly workspaceId: string;
  readonly approvalId: string | null;
  readonly decisionId: string | null;
  readonly opportunityId: string | null;
  readonly signalId: string | null;
  readonly actionClassification: ActionClassification;
  readonly operation: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly targetEntityType: string;
  readonly targetEntityId: string;
  readonly status:
    | 'EXECUTING'
    | 'COMPLETED'
    | 'FAILED'
    | 'BLOCKED'
    | 'ROLLED_BACK';
  readonly idempotencyKey: string;
  readonly lockKey: string;
  readonly preconditions: ExecutionPreconditionResult;
  readonly requestPayload: Record<string, unknown>;
  readonly providerResponse: Record<string, unknown> | null;
  readonly rollbackPayload: Record<string, unknown> | null;
  readonly attempts: number;
  readonly maxAttempts: number;
  readonly timeoutMs: number;
  readonly errorMessage: string | null;
  readonly executedByUserId: string;
  readonly approvedByUserId: string | null;
  readonly traceId: string;
  readonly correlationId: string;
  readonly operationId: string;
  readonly provenance: DataProvenanceMetadata;
  readonly provenanceLabel: ProvenanceBadgeLabel;
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly rolledBackAt: string | null;
}

export interface RealTimeDecisionCopilotBrief {
  readonly copilotId: string;
  readonly workspaceId: string;
  readonly signalId: string | null;
  readonly decisionId: string | null;
  readonly generatedAt: string;
  readonly generationMode: 'DETERMINISTIC_EVIDENCE_GROUNDED' | 'GEMINI_ASSISTED_WITH_STRICT_FACTS';
  readonly provenanceLabel: ProvenanceBadgeLabel;
  readonly whatHappened: string;
  readonly supportingEvidence: ReadonlyArray<SignalEvidenceItem>;
  readonly whyItMatters: string;
  readonly possibleCauses: ReadonlyArray<string>;
  readonly availableActions: ReadonlyArray<{
    actionTitle: string;
    classification: ActionClassification;
    targetProvider: string;
    requiresHumanApproval: boolean;
  }>;
  readonly risks: ReadonlyArray<string>;
  readonly assumptions: ReadonlyArray<string>;
  readonly expectedMeasurableOutcome: EstimatedImpactDescriptor;
  readonly requiredApproval: {
    approvalRequired: boolean;
    requiredRole: UserRole;
    separationOfDutiesEnforced: boolean;
    reason: string;
  };
  readonly recommendedExperiment: {
    hypothesis: string;
    primaryMetric: string;
    baselineValue: number;
    targetTreatmentLiftPercent: number;
    measurementWindowDays: number;
  };
  readonly traceId: string;
  readonly correlationId: string;
}

export type MonitoringDomain =
  | 'revenue'
  | 'leads'
  | 'pipeline'
  | 'conversion'
  | 'campaigns'
  | 'advertising'
  | 'customer_activity'
  | 'payments'
  | 'website_metrics'
  | 'operational_tasks'
  | 'integration_health'
  | 'data_quality';

export interface MonitoringRunRecord {
  readonly runId: string;
  readonly workspaceId: string;
  readonly triggerType: 'SCHEDULED' | 'EVENT_TRIGGERED' | 'INCREMENTAL' | 'MANUAL';
  readonly status: 'COMPLETED' | 'DEGRADED' | 'COOLDOWN_SKIPPED' | 'FAILED';
  readonly domainsEvaluated: ReadonlyArray<MonitoringDomain>;
  readonly eventsProcessed: number;
  readonly signalsDetected: number;
  readonly rulesTriggered: number;
  readonly opportunitiesDetected: number;
  readonly approvalsCreated: number;
  readonly alertsFired: number;
  readonly durationMs: number;
  readonly traceId: string;
  readonly correlationId: string;
  readonly errorMessage: string | null;
  readonly startedAt: string;
  readonly completedAt: string;
}

export interface RealTimeExperimentMeasurementRecord {
  readonly measurementId: string;
  readonly workspaceId: string;
  readonly experimentId: string;
  readonly decisionId: string | null;
  readonly signalId: string | null;
  readonly executionId: string | null;
  readonly hypothesis: string;
  readonly metricName: string;
  readonly baselineValue: number;
  readonly treatmentValue: number;
  readonly controlValue: number | null;
  readonly deltaValue: number;
  readonly deltaPercent: number;
  readonly sampleSize: number;
  readonly measurementWindowDays: number;
  readonly confidence: number;
  readonly conclusion: 'WINNING_VARIANT' | 'INCONCLUSIVE' | 'REGRESSION_DETECTED' | 'INSUFFICIENT_SAMPLE';
  readonly limitations: ReadonlyArray<string>;
  readonly promotedToMemory: boolean;
  readonly memoryId: string | null;
  readonly traceId: string;
  readonly correlationId: string;
  readonly provenance: DataProvenanceMetadata;
  readonly provenanceLabel: ProvenanceBadgeLabel;
  readonly measuredAt: string;
}

export interface BusinessLearningRecord {
  readonly learningId: string;
  readonly workspaceId: string;
  readonly patternType: 'SUCCESS_PATTERN' | 'FAILURE_PATTERN' | 'BLOCKED_CONTAMINATION';
  readonly category: string;
  readonly title: string;
  readonly summary: string;
  readonly sourceType: string;
  readonly verificationStatus: string;
  readonly confidence: number;
  readonly signalId: string | null;
  readonly decisionId: string | null;
  readonly opportunityId: string | null;
  readonly executionId: string | null;
  readonly experimentId: string | null;
  readonly memoryId: string | null;
  readonly evidence: ReadonlyArray<SignalEvidenceItem>;
  readonly traceId: string;
  readonly correlationId: string;
  readonly provenance: DataProvenanceMetadata;
  readonly provenanceLabel: ProvenanceBadgeLabel;
  readonly recordedAt: string;
}

export type AlertPriorityLevel = 'P0' | 'P1' | 'P2' | 'P3';

export type ControlPlaneAlertCategory =
  | 'CRITICAL_BUSINESS_SIGNAL'
  | 'REPEATED_EXECUTION_FAILURE'
  | 'INTEGRATION_FAILURE'
  | 'CREDENTIAL_FAILURE'
  | 'WEBHOOK_FAILURE'
  | 'DATA_FRESHNESS_FAILURE'
  | 'EVENT_PROCESSING_BACKLOG'
  | 'DLQ_GROWTH'
  | 'DECISION_FRESHNESS_FAILURE'
  | 'EXPERIMENT_MEASUREMENT_FAILURE';

export interface ControlPlaneFreshnessReport {
  readonly workspaceId: string;
  readonly evaluatedAt: string;
  readonly overallFreshness: FreshnessStatus;
  readonly dataFreshness: {
    status: FreshnessStatus;
    totalEntities: number;
    freshEntitiesCount: number;
    staleEntitiesCount: number;
    oldestRecordAgeMinutes: number;
  };
  readonly decisionFreshness: {
    status: FreshnessStatus;
    totalDecisions: number;
    freshDecisionsCount: number;
    staleDecisionsCount: number;
    requiresReEvaluationIds: ReadonlyArray<string>;
  };
  readonly ragFreshness: {
    status: FreshnessStatus;
    totalIndexedDocuments: number;
    staleDocumentsCount: number;
    lastRefreshedAt: string | null;
  };
}

export interface ExecutiveRealTimeSummary {
  readonly workspaceId: string;
  readonly generatedAt: string;
  readonly provenanceLabel: ProvenanceBadgeLabel;
  readonly currentBusinessHealth: {
    status: 'HEALTHY' | 'ATTENTION_REQUIRED' | 'AT_RISK' | 'NO_DATA';
    score: number;
    summary: string;
  };
  readonly majorChanges: ReadonlyArray<string>;
  readonly activeRisks: ReadonlyArray<string>;
  readonly opportunities: ReadonlyArray<{
    opportunityId: string;
    title: string;
    estimatedImpactLabel: 'ESTIMATE';
    estimatedValueUsd: number;
  }>;
  readonly pendingDecisionsCount: number;
  readonly pendingApprovalsCount: number;
  readonly executionStatus: {
    completedCount: number;
    executingCount: number;
    failedCount: number;
    rolledBackCount: number;
  };
  readonly experimentStatus: {
    measurementsCount: number;
    winningCount: number;
    regressionCount: number;
  };
  readonly dataFreshness: FreshnessStatus;
  readonly integrationHealth: {
    connectedCount: number;
    degradedOrErrorCount: number;
    notConfiguredCount: number;
  };
}
