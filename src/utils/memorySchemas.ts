/**
 * STAGE 2.6 — RUNTIME ZOD SCHEMAS FOR AGENT MEMORY
 *
 * Enforces runtime validation for all memory writes, memory items, queries,
 * scored retrieval results, citations, and AgentMemoryContext payloads.
 */

import { z } from 'zod';

export const MemoryAgentIdSchema = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
]);

export const MemoryActorSchema = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
  'system',
  'user',
]);

export const MemoryTypeSchema = z.enum([
  'short_term',
  'working',
  'episodic',
  'semantic',
  'preference',
  'decision',
  'experiment',
  'outcome',
]);

export const MemoryScopeSchema = z.enum([
  'session',
  'workflow',
  'agent',
  'workspace',
  'user',
]);

export const MemoryCategorySchema = z.enum([
  'business_identity',
  'target_icp',
  'offer_positioning',
  'pricing_decision',
  'channel_preference',
  'lead_intelligence',
  'content_strategy',
  'ad_experiment',
  'sales_objection',
  'operational_constraint',
  'experiment_outcome',
  'audit_finding',
  'user_preference',
  'rejection_feedback',
  'general',
]);

export const MemoryProvenanceSchema = z.enum([
  'USER PROVIDED',
  'APPROVED_STAGE_OUTPUT',
  'VERIFIED',
  'IMPORTED',
  'REAL CRM DATA',
  'EXPERIMENT RESULT',
  'DECISION_LOG',
  'AI GENERATED',
  'ESTIMATE',
  'NEEDS VERIFICATION',
  'DEMO DATA',
  'DETERMINISTIC FALLBACK',
]);

export const MemoryApprovalStatusSchema = z.enum([
  'approved',
  'unapproved',
  'pending',
  'rejected',
]);

export const MemoryVerificationStatusSchema = z.enum([
  'VERIFIED',
  'UNVERIFIED',
  'HYPOTHESIS',
  'ASSUMPTION',
  'TESTED_OUTCOME',
  'DEPRECATED',
]);

export const MemoryStatusSchema = z.enum([
  'ACTIVE',
  'SUPERSEDED',
  'EXPIRED',
  'DELETED',
  'ARCHIVED',
]);

export const MemorySourceTypeSchema = z.enum([
  'user_input',
  'stage_approval',
  'stage_rejection',
  'experiment_result',
  'decision_log',
  'lead_import',
  'metric_entry',
  'agent_execution',
  'manual_memory',
  'system_event',
]);

export const MemoryErrorCodeSchema = z.enum([
  'EMPTY_MEMORY_CONTENT',
  'INVALID_MEMORY_ITEM',
  'UNAPPROVED_STAGE_MEMORY_REJECTED',
  'HYPOTHESIS_PROMOTION_REJECTED',
  'DEMO_REAL_CONTAMINATION_BLOCKED',
  'WORKSPACE_ACCESS_DENIED',
  'UNAUTHORIZED_MEMORY_CATEGORY',
  'UNAUTHORIZED_MEMORY_WRITE',
  'MEMORY_NOT_FOUND',
  'MEMORY_STORE_ERROR',
  'NO_MEMORIES',
  'NO_RELEVANT_MEMORIES',
]);

export const MemoryItemSchema = z
  .object({
    memoryId: z.string().trim().min(1, 'memoryId is required'),
    workspaceId: z.string().trim().min(1, 'workspaceId is required'),
    sessionId: z.string().trim().min(1).optional(),
    workflowId: z.string().trim().min(1).optional(),
    agentId: MemoryActorSchema.optional(),
    memoryType: MemoryTypeSchema,
    scope: MemoryScopeSchema,
    category: MemoryCategorySchema,
    key: z.string().trim().min(1, 'key is required'),
    title: z.string().trim().min(1, 'title is required'),
    content: z.string().trim().min(1, 'content is required'),
    summary: z.string().trim().min(1, 'summary is required'),
    structuredValue: z.record(z.string(), z.unknown()).optional(),
    tags: z.array(z.string().trim().min(1)),
    provenance: MemoryProvenanceSchema,
    verificationStatus: MemoryVerificationStatusSchema,
    approvalStatus: MemoryApprovalStatusSchema,
    status: MemoryStatusSchema,
    sourceType: MemorySourceTypeSchema,
    sourceId: z.string().trim().min(1).optional(),
    sourceStage: MemoryAgentIdSchema.optional(),
    confidence: z.number().min(0).max(1),
    importance: z.number().min(0).max(1),
    version: z.number().int().min(1),
    supersedesMemoryId: z.string().trim().min(1).optional(),
    supersededByMemoryId: z.string().trim().min(1).optional(),
    accessCount: z.number().int().min(0),
    lastAccessedAt: z.string().optional(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
    expiresAt: z.string().optional(),
    promptInjectionDetected: z.boolean().optional(),
  })
  .strict();

export const MemoryWriteRequestSchema = z
  .object({
    memoryId: z.string().trim().min(1).optional(),
    workspaceId: z.string().trim().min(1).optional(),
    sessionId: z.string().trim().min(1).optional(),
    workflowId: z.string().trim().min(1).optional(),
    agentId: MemoryActorSchema.optional(),
    memoryType: MemoryTypeSchema,
    scope: MemoryScopeSchema.optional(),
    category: MemoryCategorySchema,
    key: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1, 'Memory title is required'),
    content: z.string(),
    summary: z.string().optional(),
    structuredValue: z.record(z.string(), z.unknown()).optional(),
    tags: z.array(z.string()).optional(),
    provenance: MemoryProvenanceSchema.optional(),
    verificationStatus: MemoryVerificationStatusSchema.optional(),
    approvalStatus: MemoryApprovalStatusSchema.optional(),
    sourceType: MemorySourceTypeSchema.optional(),
    sourceId: z.string().trim().min(1).optional(),
    sourceStage: MemoryAgentIdSchema.optional(),
    confidence: z.number().min(0).max(1).optional(),
    importance: z.number().min(0).max(1).optional(),
    supersedesMemoryId: z.string().trim().min(1).optional(),
    expiresAt: z.string().optional(),
    ttlSeconds: z.number().positive().optional(),
    isDemo: z.boolean().optional(),
    confirmedByUser: z.boolean().optional(),
    hasEmpiricalEvidence: z.boolean().optional(),
  })
  .strict();

export const MemoryMetadataFilterSchema = z
  .object({
    memoryTypes: z.array(MemoryTypeSchema).optional(),
    scopes: z.array(MemoryScopeSchema).optional(),
    categories: z.array(MemoryCategorySchema).optional(),
    provenance: z.array(MemoryProvenanceSchema).optional(),
    verificationStatuses: z.array(MemoryVerificationStatusSchema).optional(),
    onlyApproved: z.boolean().optional(),
    includeUnverified: z.boolean().optional(),
    includeSuperseded: z.boolean().optional(),
    includeExpired: z.boolean().optional(),
    sessionId: z.string().trim().min(1).optional(),
    workflowId: z.string().trim().min(1).optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

export const MemoryQuerySchema = z
  .object({
    query: z.string().trim().min(2, 'Memory query must be at least 2 characters'),
    agentId: MemoryAgentIdSchema,
    workspaceId: z.string().trim().min(1).optional(),
    topK: z.number().int().min(1).max(20).optional(),
    minRelevanceScore: z.number().min(0).max(1).optional(),
    maxContextChars: z.number().int().min(100).max(12000).optional(),
    referenceTimeIso: z.string().optional(),
    filters: MemoryMetadataFilterSchema.optional(),
  })
  .strict();

export const MemoryScoredItemSchema = z
  .object({
    memoryId: z.string().min(1),
    workspaceId: z.string().min(1),
    memoryType: MemoryTypeSchema,
    scope: MemoryScopeSchema,
    category: MemoryCategorySchema,
    key: z.string().min(1),
    title: z.string().min(1),
    content: z.string().min(1),
    summary: z.string().min(1),
    relevanceScore: z.number().min(0).max(1),
    semanticScore: z.number().min(0).max(1),
    recencyScore: z.number().min(0).max(1),
    importanceScore: z.number().min(0).max(1),
    provenance: MemoryProvenanceSchema,
    verificationStatus: MemoryVerificationStatusSchema,
    approvalStatus: MemoryApprovalStatusSchema,
    status: MemoryStatusSchema,
    sourceType: MemorySourceTypeSchema,
    sourceStage: MemoryAgentIdSchema.optional(),
    version: z.number().int().min(1),
    supersedesMemoryId: z.string().optional(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
    promptInjectionDetected: z.boolean().optional(),
  })
  .strict();

export const MemoryRetrievalResultSchema = z
  .object({
    query: z.string(),
    agentId: MemoryAgentIdSchema,
    workspaceId: z.string().min(1),
    status: z.enum(['SUCCESS', 'NO_MEMORIES', 'NO_RELEVANT_MEMORIES', 'ERROR']),
    errorCode: MemoryErrorCodeSchema.optional(),
    errorMessage: z.string().optional(),
    results: z.array(MemoryScoredItemSchema),
    totalActiveMemoriesInWorkspace: z.number().int().min(0),
    retrievedAt: z.string().min(1),
    durationMs: z.number().min(0),
  })
  .strict();

export const MemoryCitationSchema = z
  .object({
    citationKey: z.string().min(1),
    memoryId: z.string().min(1),
    title: z.string().min(1),
    memoryType: MemoryTypeSchema,
    category: MemoryCategorySchema,
    scope: MemoryScopeSchema,
    provenance: MemoryProvenanceSchema,
    verificationStatus: MemoryVerificationStatusSchema,
    approvalStatus: MemoryApprovalStatusSchema,
    version: z.number().int().min(1),
    relevanceScore: z.number().min(0).max(1),
    excerpt: z.string(),
  })
  .strict();

export const AgentMemoryContextSchema = z
  .object({
    agentId: MemoryAgentIdSchema,
    workspaceId: z.string().min(1),
    query: z.string(),
    status: z.enum(['SUCCESS', 'NO_MEMORIES', 'NO_RELEVANT_MEMORIES', 'ERROR']),
    hasMemories: z.boolean(),
    memories: z.array(
      z.object({
        citationKey: z.string().min(1),
        memoryId: z.string().min(1),
        title: z.string().min(1),
        memoryType: MemoryTypeSchema,
        scope: MemoryScopeSchema,
        category: MemoryCategorySchema,
        key: z.string().min(1),
        sanitizedContent: z.string().min(1),
        relevanceScore: z.number().min(0).max(1),
        provenance: MemoryProvenanceSchema,
        verificationStatus: MemoryVerificationStatusSchema,
        approvalStatus: MemoryApprovalStatusSchema,
        version: z.number().int().min(1),
        updatedAt: z.string().min(1),
        promptInjectionDetected: z.boolean(),
      })
    ),
    citations: z.array(MemoryCitationSchema),
    formattedContext: z.string(),
    totalChars: z.number().int().min(0),
    promptInjectionFiltered: z.boolean(),
    conflictWarnings: z.array(z.string()),
    emptyMemoryNotice: z.string().optional(),
    retrievedAt: z.string().min(1),
  })
  .strict();

export const MemoryWriteResultSchema = z
  .object({
    success: z.boolean(),
    status: z.enum([
      'STORED',
      'UPDATED_DEDUPLICATED',
      'SUPERSEDED_PREVIOUS',
      'REJECTED',
      'ERROR',
    ]),
    memoryId: z.string(),
    workspaceId: z.string().min(1),
    version: z.number().int().min(0),
    supersededMemoryId: z.string().optional(),
    memoryItem: MemoryItemSchema.optional(),
    warnings: z.array(z.string()),
    errorCode: MemoryErrorCodeSchema.optional(),
    errorMessage: z.string().optional(),
  })
  .strict();
