/**
 * PHASE 4.2 — ADVANCED MULTI-AGENT COLLABORATION TYPES
 * Domain types for agent-to-agent coordination, parallel DAG execution,
 * dynamic agent selection, structured handoffs, conflict resolution,
 * confidence aggregation, and Auditor verification.
 */

import type { AgentId } from '../types';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';

export type CollaborationProtocol =
  | 'SEQUENTIAL'
  | 'PARALLEL_FANOUT'
  | 'CONSENSUS'
  | 'PEER_REVIEW'
  | 'COMPETITIVE_DEBATE'
  | 'HIERARCHICAL';

export type CollaborationSessionStatus =
  | 'INITIALIZING'
  | 'DECOMPOSED'
  | 'EXECUTING'
  | 'RESOLVING_CONFLICTS'
  | 'AUDITOR_REVIEW'
  | 'COMPLETED'
  | 'FAILED';

export type ConflictResolutionStrategy =
  | 'CONSENSUS_WEIGHTED'
  | 'AUDITOR_OVERRIDE'
  | 'HIGHEST_CONFIDENCE'
  | 'EXECUTIVE_ESCALATION';

export type HandoffStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'RETRYING';

export type AuditorCollaborationVerdict = 'CERTIFIED_VALID' | 'REJECTED';

export interface DAGSubtask {
  subtaskId: string;
  title: string;
  assignedAgent: AgentId;
  domain: 'revenue' | 'customer' | 'marketing' | 'sales' | 'operations' | 'strategy' | 'auditing';
  dependencies: string[]; // Upstream subtaskIds that must complete first
  parallelLevel: number; // Topological layer (0, 1, 2, ...)
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'RETRYING';
  retryCount: number;
  maxRetries: number;
  estimatedDurationMs: number;
  actualDurationMs?: number;
  confidence: number; // 0.0 to 1.0
  uncertaintyScore: number;
  requiredTools: string[];
  outputPayload?: Record<string, unknown>;
  error?: string;
}

export interface AgentHandoffContract {
  handoffId: string;
  sessionId: string;
  workspaceId: string;
  fromAgent: AgentId;
  toAgent: AgentId;
  subtaskId: string;
  acceptanceCriteria: string[];
  payload: Record<string, unknown>;
  status: HandoffStatus;
  verifiedByAuditor: boolean;
  checksum: string;
  transferredAt: string;
}

export interface AgentConflictRecord {
  conflictId: string;
  sessionId: string;
  workspaceId: string;
  topic: string;
  agentA: AgentId;
  claimA: string;
  confidenceA: number;
  agentB: AgentId;
  claimB: string;
  confidenceB: number;
  resolutionStrategy: ConflictResolutionStrategy;
  resolutionOutcome: string;
  resolvedBy: AgentId;
  resolvedAt: string;
}

export interface AuditorInvariantCheck {
  invariant: string;
  passed: boolean;
  details: string;
}

export interface AuditorValidationRecord {
  auditId: string;
  sessionId: string;
  workspaceId: string;
  auditorAgent: AgentId;
  invariantsChecked: AuditorInvariantCheck[];
  allInvariantsPassed: boolean;
  verdict: AuditorCollaborationVerdict;
  notes: string;
  auditedAt: string;
}

export interface CollaborationSession {
  sessionId: string;
  workspaceId: string;
  goal: string;
  protocol: CollaborationProtocol;
  status: CollaborationSessionStatus;
  participatingAgents: AgentId[];
  dagTasks: DAGSubtask[];
  sharedContextId: string;
  aggregatedConfidence: number;
  compositeUncertainty: number;
  autonomyLevel: number;
  governanceStatus: 'ALLOWED' | 'APPROVAL_REQUIRED' | 'BLOCKED';
  auditorVerdict: AuditorCollaborationVerdict;
  deliverable?: Record<string, unknown>;
  provenance: DataProvenanceMetadata;
  createdAt: string;
  completedAt?: string;
}

export interface CollaborationTelemetry {
  workspaceId: string;
  timestamp: string;
  totalSessionsCount: number;
  activeSessionsCount: number;
  completedSessionsCount: number;
  totalHandoffsCount: number;
  totalConflictsResolved: number;
  averageCollaborationConfidence: number;
  auditorPassRatePct: number;
  zeroFabricationVerified: boolean;
}
