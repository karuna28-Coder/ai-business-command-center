/**
 * STAGE 2.6 — PRODUCTION-GRADE AGENT MEMORY TYPES
 *
 * Explicitly separates three distinct architectural pillars:
 *   1. Workflow State (`AgentWorkflowState`) — Current pipeline run outputs & approval gates
 *   2. RAG Knowledge (`VectorStore` / `RAGContext`) — External/internal document evidence chunks
 *   3. Agent Memory (`AgentMemoryStore` / `AgentMemoryContext`) — Retained historical decisions,
 *      preferences, episodic events, working context, assumptions, and empirical experiment outcomes
 *
 * Architecture Invariant:
 *   Workflow State !== RAG Knowledge !== Agent Memory
 */

import type { AgentId } from '../types';

export type MemoryLayerArchitectureGuarantee = {
  readonly workflowState: 'CURRENT_PIPELINE_STAGE_OUTPUTS_AND_GATES';
  readonly ragKnowledge: 'EXTERNAL_AND_INTERNAL_DOCUMENT_EVIDENCE_CHUNKS';
  readonly agentMemory: 'RETAINED_DECISIONS_PREFERENCES_EPISODES_AND_OUTCOMES';
};

export const ARCHITECTURE_SEPARATION_INVARIANT: MemoryLayerArchitectureGuarantee = {
  workflowState: 'CURRENT_PIPELINE_STAGE_OUTPUTS_AND_GATES',
  ragKnowledge: 'EXTERNAL_AND_INTERNAL_DOCUMENT_EVIDENCE_CHUNKS',
  agentMemory: 'RETAINED_DECISIONS_PREFERENCES_EPISODES_AND_OUTCOMES',
} as const;

export type MemoryType =
  | 'short_term'
  | 'working'
  | 'episodic'
  | 'semantic'
  | 'preference'
  | 'decision'
  | 'experiment'
  | 'outcome';

export type MemoryScope =
  | 'session'
  | 'workflow'
  | 'agent'
  | 'workspace'
  | 'user';

export type MemoryCategory =
  | 'business_identity'
  | 'target_icp'
  | 'offer_positioning'
  | 'pricing_decision'
  | 'channel_preference'
  | 'lead_intelligence'
  | 'content_strategy'
  | 'ad_experiment'
  | 'sales_objection'
  | 'operational_constraint'
  | 'experiment_outcome'
  | 'audit_finding'
  | 'user_preference'
  | 'rejection_feedback'
  | 'general';

export type MemoryProvenance =
  | 'USER PROVIDED'
  | 'APPROVED_STAGE_OUTPUT'
  | 'VERIFIED'
  | 'IMPORTED'
  | 'REAL CRM DATA'
  | 'EXPERIMENT RESULT'
  | 'DECISION_LOG'
  | 'AI GENERATED'
  | 'ESTIMATE'
  | 'NEEDS VERIFICATION'
  | 'DEMO DATA'
  | 'DETERMINISTIC FALLBACK';

export type MemoryApprovalStatus =
  | 'approved'
  | 'unapproved'
  | 'pending'
  | 'rejected';

export type MemoryVerificationStatus =
  | 'VERIFIED'
  | 'UNVERIFIED'
  | 'HYPOTHESIS'
  | 'ASSUMPTION'
  | 'TESTED_OUTCOME'
  | 'DEPRECATED';

export type MemoryStatus =
  | 'ACTIVE'
  | 'SUPERSEDED'
  | 'EXPIRED'
  | 'DELETED'
  | 'ARCHIVED';

export type MemorySourceType =
  | 'user_input'
  | 'stage_approval'
  | 'stage_rejection'
  | 'experiment_result'
  | 'decision_log'
  | 'lead_import'
  | 'metric_entry'
  | 'agent_execution'
  | 'manual_memory'
  | 'system_event';

export type MemoryErrorCode =
  | 'EMPTY_MEMORY_CONTENT'
  | 'INVALID_MEMORY_ITEM'
  | 'UNAPPROVED_STAGE_MEMORY_REJECTED'
  | 'HYPOTHESIS_PROMOTION_REJECTED'
  | 'DEMO_REAL_CONTAMINATION_BLOCKED'
  | 'WORKSPACE_ACCESS_DENIED'
  | 'UNAUTHORIZED_MEMORY_CATEGORY'
  | 'UNAUTHORIZED_MEMORY_WRITE'
  | 'MEMORY_NOT_FOUND'
  | 'MEMORY_STORE_ERROR'
  | 'NO_MEMORIES'
  | 'NO_RELEVANT_MEMORIES';

export interface MemoryItem {
  memoryId: string;
  workspaceId: string;
  sessionId?: string;
  workflowId?: string;
  agentId?: AgentId | 'system' | 'user';
  memoryType: MemoryType;
  scope: MemoryScope;
  category: MemoryCategory;
  key: string;
  title: string;
  content: string;
  summary: string;
  structuredValue?: Record<string, unknown>;
  tags: string[];
  provenance: MemoryProvenance;
  verificationStatus: MemoryVerificationStatus;
  approvalStatus: MemoryApprovalStatus;
  status: MemoryStatus;
  sourceType: MemorySourceType;
  sourceId?: string;
  sourceStage?: AgentId;
  confidence: number;
  importance: number;
  version: number;
  supersedesMemoryId?: string;
  supersededByMemoryId?: string;
  accessCount: number;
  lastAccessedAt?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
  promptInjectionDetected?: boolean;
}

export interface MemoryWriteRequest {
  memoryId?: string;
  workspaceId?: string;
  sessionId?: string;
  workflowId?: string;
  agentId?: AgentId | 'system' | 'user';
  memoryType: MemoryType;
  scope?: MemoryScope;
  category: MemoryCategory;
  key?: string;
  title: string;
  content: string;
  summary?: string;
  structuredValue?: Record<string, unknown>;
  tags?: string[];
  provenance?: MemoryProvenance;
  verificationStatus?: MemoryVerificationStatus;
  approvalStatus?: MemoryApprovalStatus;
  sourceType?: MemorySourceType;
  sourceId?: string;
  sourceStage?: AgentId;
  confidence?: number;
  importance?: number;
  supersedesMemoryId?: string;
  expiresAt?: string;
  ttlSeconds?: number;
  isDemo?: boolean;
  confirmedByUser?: boolean;
  hasEmpiricalEvidence?: boolean;
}

export interface MemoryWriteResult {
  success: boolean;
  status: 'STORED' | 'UPDATED_DEDUPLICATED' | 'SUPERSEDED_PREVIOUS' | 'REJECTED' | 'ERROR';
  memoryId: string;
  workspaceId: string;
  version: number;
  supersededMemoryId?: string;
  memoryItem?: MemoryItem;
  warnings: string[];
  errorCode?: MemoryErrorCode;
  errorMessage?: string;
}

export interface MemoryMetadataFilter {
  memoryTypes?: MemoryType[];
  scopes?: MemoryScope[];
  categories?: MemoryCategory[];
  provenance?: MemoryProvenance[];
  verificationStatuses?: MemoryVerificationStatus[];
  onlyApproved?: boolean;
  includeUnverified?: boolean;
  includeSuperseded?: boolean;
  includeExpired?: boolean;
  sessionId?: string;
  workflowId?: string;
  tags?: string[];
}

export interface MemoryQuery {
  query: string;
  agentId: AgentId;
  workspaceId?: string;
  topK?: number;
  minRelevanceScore?: number;
  maxContextChars?: number;
  referenceTimeIso?: string;
  filters?: MemoryMetadataFilter;
}

export interface MemoryScoredItem {
  memoryId: string;
  workspaceId: string;
  memoryType: MemoryType;
  scope: MemoryScope;
  category: MemoryCategory;
  key: string;
  title: string;
  content: string;
  summary: string;
  relevanceScore: number;
  semanticScore: number;
  recencyScore: number;
  importanceScore: number;
  provenance: MemoryProvenance;
  verificationStatus: MemoryVerificationStatus;
  approvalStatus: MemoryApprovalStatus;
  status: MemoryStatus;
  sourceType: MemorySourceType;
  sourceStage?: AgentId;
  version: number;
  supersedesMemoryId?: string;
  createdAt: string;
  updatedAt: string;
  promptInjectionDetected?: boolean;
}

export interface MemoryRetrievalResult {
  query: string;
  agentId: AgentId;
  workspaceId: string;
  status: 'SUCCESS' | 'NO_MEMORIES' | 'NO_RELEVANT_MEMORIES' | 'ERROR';
  errorCode?: MemoryErrorCode;
  errorMessage?: string;
  results: MemoryScoredItem[];
  totalActiveMemoriesInWorkspace: number;
  retrievedAt: string;
  durationMs: number;
}

export interface MemoryCitation {
  citationKey: string;
  memoryId: string;
  title: string;
  memoryType: MemoryType;
  category: MemoryCategory;
  scope: MemoryScope;
  provenance: MemoryProvenance;
  verificationStatus: MemoryVerificationStatus;
  approvalStatus: MemoryApprovalStatus;
  version: number;
  relevanceScore: number;
  excerpt: string;
}

export interface AgentMemoryContext {
  agentId: AgentId;
  workspaceId: string;
  query: string;
  status: 'SUCCESS' | 'NO_MEMORIES' | 'NO_RELEVANT_MEMORIES' | 'ERROR';
  hasMemories: boolean;
  memories: Array<{
    citationKey: string;
    memoryId: string;
    title: string;
    memoryType: MemoryType;
    scope: MemoryScope;
    category: MemoryCategory;
    key: string;
    sanitizedContent: string;
    relevanceScore: number;
    provenance: MemoryProvenance;
    verificationStatus: MemoryVerificationStatus;
    approvalStatus: MemoryApprovalStatus;
    version: number;
    updatedAt: string;
    promptInjectionDetected: boolean;
  }>;
  citations: MemoryCitation[];
  formattedContext: string;
  totalChars: number;
  promptInjectionFiltered: boolean;
  conflictWarnings: string[];
  emptyMemoryNotice?: string;
  retrievedAt: string;
}

export interface MemoryAuditEvent {
  eventId: string;
  timestamp: string;
  workspaceId: string;
  action: 'WRITE' | 'SUPERSEDE' | 'DEDUPLICATE' | 'REJECT' | 'DELETE' | 'EXPIRE' | 'CLEAR';
  memoryId?: string;
  category?: MemoryCategory;
  memoryType?: MemoryType;
  actor: string;
  details: string;
  errorCode?: MemoryErrorCode;
}
