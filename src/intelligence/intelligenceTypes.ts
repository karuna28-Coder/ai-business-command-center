/**
 * PHASE 4.0 — ADVANCED AI INTELLIGENCE FOUNDATION TYPES
 * Core domain types for advanced multi-agent collaboration, adaptive task decomposition,
 * dynamic agent selection, shared reasoning context, cross-domain reasoning,
 * uncertainty propagation, intelligent workflow routing, adaptive tool selection,
 * continuous evaluation & self-improvement, and failure recovery.
 */

import type { AgentId } from '../types';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { EpistemicStatus } from '../operatingSystem/operatingSystemTypes';

export type CollaborationProtocol =
  | 'SEQUENTIAL'
  | 'CONSENSUS'
  | 'PEER_REVIEW'
  | 'COMPETITIVE_DEBATE'
  | 'HIERARCHICAL';

export type CoordinationIntent =
  | 'INFORM'
  | 'REQUEST_ANALYSIS'
  | 'PROPOSE_CROSS_DOMAIN_ACTION'
  | 'CHALLENGE_HYPOTHESIS'
  | 'CONFIRM_ALIGNMENT'
  | 'ESCALATE_TO_HUMAN';

export interface CoordinationMessage {
  messageId: string;
  conversationId: string;
  workspaceId: string;
  senderAgentId: AgentId;
  recipientAgentId: AgentId | 'all';
  intent: CoordinationIntent;
  topic: string;
  payload: Record<string, unknown>;
  confidence: number; // 0.0 to 1.0
  uncertaintyScore: number; // 0.0 to 1.0
  reasoningChain: string[];
  sharedContextRef?: string;
  createdAt: string;
}

export type TaskComplexity = 'LOW' | 'MEDIUM' | 'HIGH';
export type SubtaskStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'BLOCKED';

export interface UncertaintyDistribution {
  lowerBound: number;
  expectedValue: number;
  upperBound: number;
  confidenceIntervalPct: number; // e.g. 95
  distributionType: 'NORMAL' | 'TRIANGULAR' | 'LOGNORMAL';
}

export interface DecomposedSubtask {
  subtaskId: string;
  title: string;
  domain: 'revenue' | 'customer' | 'marketing' | 'operations' | 'strategy' | 'governance' | 'auditing';
  assignedAgent: AgentId;
  dependencies: string[]; // subtaskIds
  estimatedComplexity: TaskComplexity;
  estimatedDurationMs: number;
  confidence: number;
  requiredTools: string[];
  status: SubtaskStatus;
  uncertainty: UncertaintyDistribution;
  rationale: string;
}

export interface TaskDecompositionPlan {
  planId: string;
  workspaceId: string;
  rootGoal: string;
  subtasks: DecomposedSubtask[];
  criticalPath: string[]; // sequence of subtaskIds
  totalEstimatedDurationMs: number;
  overallConfidence: number;
  compositeUncertainty: number;
  status: 'PROPOSED' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED';
  provenance: DataProvenanceMetadata;
  createdAt: string;
}

export interface DynamicAgentCandidate {
  agentId: AgentId;
  affinityScore: number; // 0.0 to 1.0
  domainRelevance: number;
  historicalSuccessRate: number;
  currentWorkload: number;
  selected: boolean;
  rationale: string;
}

export interface DynamicAgentSelection {
  taskDescription: string;
  taskCategory: string;
  requiredCapabilities: string[];
  candidates: DynamicAgentCandidate[];
  selectedAgentId: AgentId;
  selectionConfidence: number;
  fallbackAgentId: AgentId;
  evaluatedAt: string;
}

export interface ReasoningHypothesis {
  id: string;
  statement: string;
  domain: string;
  proposerAgent: AgentId;
  confidence: number;
  supportingEvidence: string[];
  counterEvidence: string[];
  status: 'PROPOSED' | 'VALIDATED' | 'REFUTED';
}

export interface SharedBeliefItem {
  key: string;
  value: unknown;
  epistemicStatus: EpistemicStatus;
  uncertainty: number;
  sourceAgent: AgentId;
  verifiedAt: string;
}

export interface SharedReasoningContext {
  contextId: string;
  workspaceId: string;
  topic: string;
  graphEntityIds: string[];
  retrievedMemoryIds: string[];
  retrievedRagChunkIds: string[];
  activeHypotheses: ReasoningHypothesis[];
  sharedBeliefState: Record<string, SharedBeliefItem>;
  participatingAgents: AgentId[];
  version: number;
  lastUpdatedBy: AgentId;
  updatedAt: string;
}

export interface CausalChainLink {
  fromDomain: string;
  toDomain: string;
  mechanism: string;
  confidence: number;
  elasticityCoefficient: number;
  supportingGraphEdgeId?: string;
}

export interface CrossDomainReasoningResult {
  reasoningId: string;
  workspaceId: string;
  query: string;
  involvedDomains: Array<'revenue' | 'customer' | 'marketing' | 'operations' | 'strategy'>;
  causalChains: CausalChainLink[];
  synthesizedInsight: string;
  crossDomainRiskScore: number;
  recommendedStrategicAction: string;
  epistemicStatus: EpistemicStatus;
  confidence: number;
  provenance: DataProvenanceMetadata;
  createdAt: string;
}

export interface UncertaintyPropagation {
  analysisId: string;
  workspaceId: string;
  baseVariables: Record<string, { value: number; uncertaintyPct: number }>;
  causalCouplings: Array<{ from: string; to: string; transmissionRate: number }>;
  compositeUncertaintyPct: number;
  confidenceInterval95Pct: [number, number];
  sensitivityDrivers: Array<{ variable: string; contributionPct: number }>;
  calculatedAt: string;
}

export interface WorkflowRoutingStage {
  stageName: string;
  domain: string;
  selectedAgent: AgentId;
  routingReason: string;
  fallbackAgent: AgentId;
  executionStrategy: 'SERIAL' | 'PARALLEL' | 'CONDITIONAL';
  estimatedLatencyMs: number;
  governanceRequired: boolean;
}

export interface IntelligentWorkflowRouting {
  routingId: string;
  workspaceId: string;
  businessObjective: string;
  stages: WorkflowRoutingStage[];
  criticalDependencies: Array<{ upstream: string; downstream: string }>;
  totalEstimatedLatencyMs: number;
  adaptiveRoutingAdjustments: Array<{
    triggeredBy: string;
    adjustment: string;
    timestamp: string;
  }>;
  createdAt: string;
}

export interface AdaptiveToolCandidate {
  toolName: string;
  description: string;
  relevanceScore: number;
  riskScore: number;
  costUsd: number;
  permissionAllowed: boolean;
  governanceSafe: boolean;
  selected: boolean;
  rationale: string;
}

export interface AdaptiveToolSelection {
  selectionId: string;
  workspaceId: string;
  agentId: AgentId;
  objective: string;
  candidateTools: AdaptiveToolCandidate[];
  selectedTool: string;
  selectionScore: number;
  governanceApproved: boolean;
  selectedAt: string;
}

export interface SelfImprovementMetric {
  evaluationId: string;
  workspaceId: string;
  cycleNumber: number;
  taskAccuracyScore: number;
  reasoningConsistencyScore: number;
  forecastErrorVariance: number;
  recoveryEfficiencyScore: number;
  selfTuningAdjustments: Record<string, number>;
  tuningRationale: string;
  recordedAt: string;
}

export interface IntelligenceRecoveryResult {
  recoveryId: string;
  workspaceId: string;
  failedAgentOrTask: string;
  failureReason: string;
  mitigationStrategy: 'RE_ROUTE' | 'DECOMPOSE_FURTHER' | 'ESCALATE_HUMAN' | 'FALLBACK_AGENT';
  fallbackAgentId?: AgentId;
  actionsTaken: string[];
  status: 'RESOLVED' | 'ESCALATED' | 'FAILED';
  recoveredAt: string;
}

export interface AdvancedIntelligenceSnapshot {
  workspaceId: string;
  snapshotId: string;
  timestamp: string;
  intelligenceHealthScore: number;
  activeCollaborationsCount: number;
  coordinationMessagesCount: number;
  decompositionPlansCount: number;
  averageReasoningConfidence: number;
  compositeUncertainty: number;
  selfImprovementCyclesCount: number;
  sharedContextsCount: number;
  agentPerformanceRatings: Record<AgentId, { successRate: number; collaborationIndex: number }>;
  zeroFabricationVerified: boolean;
  governedAutonomyLevel: number;
}
