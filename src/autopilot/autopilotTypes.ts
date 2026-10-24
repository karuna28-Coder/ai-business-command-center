/**
 * PHASE 3.13 — AI BUSINESS AUTOPILOT
 * Core Domain Types and Controlled Vocabulary
 */

import type { AgentId } from '../types';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { RiskSeverity } from '../simulation/simulationTypes';

export type AutonomyLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type ActionClassification =
  | 'INTERNAL_ACTION'
  | 'SIMULATED_ACTION'
  | 'EXTERNAL_ACTION'
  | 'HIGH_RISK_ACTION'
  | 'BLOCKED_ACTION';

export type ApprovalRequirement =
  | 'HUMAN_MANDATORY'
  | 'PRE_APPROVED_POLICY'
  | 'AUTONOMOUS_ALLOWED';

export type ApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'AUTO_APPROVED'
  | 'BLOCKED';

export type TriggerType =
  | 'REVENUE_SIGNAL'
  | 'CUSTOMER_CHURN_RISK'
  | 'MARKETING_EFFICIENCY_DROP'
  | 'SALES_PIPELINE_STALL'
  | 'OPERATIONAL_FAILURE'
  | 'GROWTH_OPPORTUNITY'
  | 'KPI_THRESHOLD_BREACH'
  | 'EXPERIMENT_CONCLUDED'
  | 'STRATEGY_DEVIATION'
  | 'SCHEDULED_EVALUATION'
  | 'CONTROL_PLANE_EVENT';

export type TriggerStatus =
  | 'PENDING'
  | 'ANALYZING'
  | 'PROPOSED'
  | 'RESOLVED'
  | 'SUPPRESSED'
  | 'COOLDOWN';

export type AutopilotRunStage =
  | 'DETECTING'
  | 'ANALYZING'
  | 'SIMULATING'
  | 'DECIDING'
  | 'AWAITING_APPROVAL'
  | 'EXECUTING'
  | 'MEASURING'
  | 'COMPLETED'
  | 'BLOCKED'
  | 'FAILED';

export interface AutopilotPolicy {
  policyId: string;
  workspaceId: string;
  autonomyLevel: AutonomyLevel;
  allowedActions: string[];
  blockedActions: string[];
  maxSpendPerActionUsd: number;
  maxDailySpendUsd: number;
  maxActionsPerCycle: number;
  dailyExecutionLimit: number;
  cooldownMinutes: number;
  allowedIntegrations: string[];
  requireHumanApprovalForExternal: boolean;
  riskThreshold: RiskSeverity;
  circuitBreakerThreshold: number;
  circuitBreakerTripped: boolean;
  circuitBreakerReason?: string;
  circuitBreakerTrippedAt?: string;
  businessHoursOnly: boolean;
  isActive: boolean;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AutopilotTrigger {
  triggerId: string;
  workspaceId: string;
  triggerType: TriggerType;
  sourceSubsystem: string;
  severity: RiskSeverity;
  headline: string;
  description: string;
  evidence: Array<{
    claim: string;
    sourceRecordId?: string;
    observedValue?: number | string;
    provenance?: DataProvenanceMetadata;
  }>;
  status: TriggerStatus;
  dedupKey: string;
  triggeredAt: string;
  createdAt: string;
}

export interface ActionProposal {
  proposalId: string;
  triggerId: string;
  workspaceId: string;
  actionType: string;
  title: string;
  description: string;
  actionClassification: ActionClassification;
  requiredAutonomyLevel: AutonomyLevel;
  estimatedSpendUsd: number;
  estimatedImpact: {
    revenueDeltaUsd?: number;
    customerDeltaCount?: number;
    churnReductionPercent?: number;
    cacDeltaUsd?: number;
    conversionLiftPercent?: number;
    isEstimate: true;
  };
  confidence: number;
  riskLevel: RiskSeverity;
  evidenceSummary: string;
  simulationRunId?: string;
  simulationDeltaRevenueUsd?: number;
  reasoningSummary: string;
  assumptions: Array<{
    statement: string;
    confidence: number;
  }>;
  affectedSystems: string[];
  rollbackPlan: string;
  approvalStatus: ApprovalStatus;
  approvalRequirement: ApprovalRequirement;
  approverUserId?: string;
  approverRole?: string;
  approvalNotes?: string;
  approvedAt?: string;
  blockedReason?: string;
  createdAt: string;
}

export interface ExecutionPlan {
  planId: string;
  proposalId: string;
  workspaceId: string;
  steps: Array<{
    stepNumber: number;
    targetSubsystem: string;
    actionName: string;
    parameters: Record<string, unknown>;
    isExternal: boolean;
  }>;
  safetyCheckPassed: boolean;
  verificationAudit: string;
}

export interface ExecutionResult {
  executionId: string;
  proposalId: string;
  runId: string;
  workspaceId: string;
  actionClassification: ActionClassification;
  executorType: 'HUMAN_APPROVED' | 'AUTONOMOUS_POLICY';
  executedBy: string;
  executionStatus: 'SUCCESS' | 'FAILED' | 'ROLLED_BACK';
  targetSystem: string;
  externalReferenceId?: string;
  costUsd: number;
  durationMs: number;
  auditTrail: Array<{
    timestamp: string;
    event: string;
    actor: string;
    details?: string;
  }>;
  executedAt: string;
  errorReason?: string;
}

export interface AutopilotMeasurement {
  measurementId: string;
  executionId: string;
  proposalId: string;
  workspaceId: string;
  expectedRevenueDeltaUsd: number;
  actualRevenueDeltaUsd: number;
  varianceRevenueUsd: number;
  expectedMetricShift: Record<string, number>;
  actualMetricShift: Record<string, number>;
  roiOrRoas?: number;
  measuredAt: string;
  createdAt: string;
}

export interface AutopilotLearning {
  learningId: string;
  executionId: string;
  proposalId: string;
  workspaceId: string;
  actionType: string;
  predictionSummary: string;
  actualResultSummary: string;
  varianceUsd: number;
  wasSuccessful: boolean;
  learningInsight: string;
  rootCause?: string;
  fedToMemory: boolean;
  fedToStrategy: boolean;
  fedToGrowth: boolean;
  createdAt: string;
}

export interface AutopilotRun {
  runId: string;
  workspaceId: string;
  triggerId?: string;
  proposalId?: string;
  autonomyLevel: AutonomyLevel;
  status: AutopilotRunStage;
  currentStage: AutopilotRunStage;
  startedAt: string;
  completedAt?: string;
  errorMessage?: string;
  summary: string;
  executionPlan?: ExecutionPlan;
  createdAt: string;
}

export interface AutopilotState {
  workspaceId: string;
  policy: AutopilotPolicy;
  currentAutonomyLevel: AutonomyLevel;
  activeTriggers: AutopilotTrigger[];
  pendingApprovals: ActionProposal[];
  recentRuns: AutopilotRun[];
  recentExecutions: ExecutionResult[];
  recentLearnings: AutopilotLearning[];
  metrics: {
    totalTriggersDetected: number;
    totalActionsProposed: number;
    totalActionsExecuted: number;
    totalBlockedActions: number;
    pendingApprovalCount: number;
    consecutiveFailures: number;
    circuitBreakerTripped: boolean;
    netRealizedDeltaUsd: number;
    accuracyRatePercent: number;
  };
  safetyGuards: {
    hardControlsEnforced: boolean;
    financialLimitsActive: boolean;
    cooldownActive: boolean;
    circuitBreakerOpen: boolean;
    dailyLimitRemaining: number;
  };
  dataQuality: {
    zeroFabricationVerified: boolean;
    estimatesStrictlyLabeled: boolean;
    provenanceGuaranteed: boolean;
  };
}

export interface AutopilotCopilotResponse {
  question: string;
  answer: string;
  citations: string[];
  suggestedFollowUps: string[];
  groundedRecordIds: string[];
  isEstimate: boolean;
}

export interface AutopilotAgentSignOff {
  agentId: AgentId;
  agentRole: string;
  verdict: 'APPROVED' | 'REJECTED' | 'CONDITIONAL';
  comments: string;
  evaluatedAt: string;
}

export interface AutopilotAuditorVerdict {
  status: 'COMPLIANT' | 'NON_COMPLIANT';
  zeroFabricationVerified: boolean;
  hardControlsRespected: boolean;
  circuitBreakerFunctional: boolean;
  agentSignOffs: AutopilotAgentSignOff[];
  recommendations: string[];
  evaluatedAt: string;
}
