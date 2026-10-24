/**
 * STAGE 2.5 — RUNTIME ZOD SCHEMAS FOR RAG + VECTOR KNOWLEDGE LAYER
 *
 * Validates document metadata, chunks, embedding records, retrieval queries,
 * retrieval results, and assembled RAG contexts at runtime.
 */

import { z } from 'zod';

export const WORKSPACE_ID_REGEX = /^(real|demo)(_[a-zA-Z0-9_-]+)?$/;

export function isValidWorkspaceId(workspaceId: unknown): workspaceId is string {
  return typeof workspaceId === 'string' && WORKSPACE_ID_REGEX.test(workspaceId.trim());
}

export const RAGWorkspaceIdSchema = z
  .string()
  .min(1)
  .refine((val) => WORKSPACE_ID_REGEX.test(val.trim()), {
    message:
      'Invalid workspaceId. Must be "real", "demo", or an isolated partition starting with "real_" or "demo_".',
  });

export const RAGDocumentTypeSchema = z.enum(['text', 'markdown', 'csv', 'json']);

export const RAGKnowledgeCategorySchema = z.enum([
  'market_research',
  'product_strategy',
  'lead_intelligence',
  'content_assets',
  'ads_playbook',
  'sales_playbook',
  'operations_sop',
  'general_business',
]);

export const RAGProvenanceSchema = z.enum([
  'USER PROVIDED',
  'IMPORTED',
  'VERIFIED',
  'DEMO DATA',
]);

export const RAGIngestionStatusSchema = z.enum([
  'PENDING',
  'PROCESSING',
  'INDEXED',
  'FAILED',
]);

export const RAGErrorCodeSchema = z.enum([
  'NO_DOCUMENTS',
  'NO_RELEVANT_RESULTS',
  'EMBEDDING_ERROR',
  'VECTOR_STORE_ERROR',
  'INVALID_QUERY',
  'INVALID_DOCUMENT',
  'EMPTY_DOCUMENT',
  'WORKSPACE_ACCESS_DENIED',
  'UNAUTHORIZED_RETRIEVAL_CATEGORY',
  'RETRIEVAL_TIMEOUT',
  'RAG_UNAVAILABLE',
]);

export const RAGAgentIdSchema = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
]);

export const DocumentMetadataSchema = z
  .object({
    documentId: z.string().min(1),
    workspaceId: RAGWorkspaceIdSchema,
    source: z.string().min(1),
    filename: z.string().min(1).optional(),
    title: z.string().min(1),
    documentType: RAGDocumentTypeSchema,
    knowledgeCategory: RAGKnowledgeCategorySchema,
    provenance: RAGProvenanceSchema,
    approvalStatus: z.enum(['approved', 'unapproved']).optional(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
    section: z.string().optional(),
    page: z.number().int().positive().optional(),
  })
  .strict();

export const DocumentChunkMetadataSchema = DocumentMetadataSchema.extend({
  chunkId: z.string().min(1),
  chunkIndex: z.number().int().nonnegative(),
  totalChunks: z.number().int().positive(),
  charStart: z.number().int().nonnegative(),
  charEnd: z.number().int().nonnegative(),
  promptInjectionDetected: z.boolean().optional(),
}).strict();

export const DocumentSchema = z
  .object({
    documentId: z.string().min(1),
    content: z.string().min(1),
    metadata: DocumentMetadataSchema,
    status: RAGIngestionStatusSchema,
  })
  .strict();

export const DocumentChunkSchema = z
  .object({
    chunkId: z.string().min(1),
    documentId: z.string().min(1),
    text: z.string().min(1),
    metadata: DocumentChunkMetadataSchema,
  })
  .strict();

export const EmbeddingVectorSchema = z
  .array(z.number().refine((n) => Number.isFinite(n), { message: 'Embedding value must be finite' }))
  .min(4);

export const EmbeddingRecordSchema = z
  .object({
    chunkId: z.string().min(1),
    documentId: z.string().min(1),
    workspaceId: RAGWorkspaceIdSchema,
    text: z.string().min(1),
    embedding: EmbeddingVectorSchema,
    metadata: DocumentChunkMetadataSchema,
  })
  .strict();

export const RetrievalFilterOptionsSchema = z
  .object({
    knowledgeCategories: z.array(RAGKnowledgeCategorySchema).optional(),
    documentIds: z.array(z.string().min(1)).optional(),
    provenance: z.array(RAGProvenanceSchema).optional(),
    onlyApproved: z.boolean().optional(),
  })
  .strict();

export const RetrievalQuerySchema = z
  .object({
    query: z.string().trim().min(2, 'Search query must be at least 2 characters long').max(1000),
    agentId: RAGAgentIdSchema,
    workspaceId: RAGWorkspaceIdSchema,
    topK: z.number().int().min(1).max(20).optional(),
    minScore: z.number().min(-1).max(1).optional(),
    maxContextChars: z.number().int().min(100).max(20000).optional(),
    timeoutMs: z.number().int().min(10).max(60000).optional(),
    filters: RetrievalFilterOptionsSchema.optional(),
  })
  .strict();

export const RetrievalResultItemSchema = z
  .object({
    documentId: z.string().min(1),
    chunkId: z.string().min(1),
    source: z.string().min(1),
    title: z.string().min(1),
    text: z.string().min(1),
    sanitizedText: z.string().min(1),
    score: z.number().min(-1.0001).max(1.0001),
    provenance: RAGProvenanceSchema,
    citation: z.string().min(1),
    promptInjectionDetected: z.boolean(),
    metadata: DocumentChunkMetadataSchema,
  })
  .strict();

export const RetrievalResultSchema = z
  .object({
    query: z.string().min(1),
    agentId: RAGAgentIdSchema,
    workspaceId: RAGWorkspaceIdSchema,
    status: z.enum(['SUCCESS', 'NO_DOCUMENTS', 'NO_RELEVANT_RESULTS', 'ERROR']),
    errorCode: RAGErrorCodeSchema.optional(),
    errorMessage: z.string().optional(),
    results: z.array(RetrievalResultItemSchema),
    totalCandidates: z.number().int().nonnegative(),
    retrievedAt: z.string().min(1),
  })
  .strict();

export const RAGCitationSchema = z
  .object({
    citationKey: z.string().min(1),
    documentId: z.string().min(1),
    chunkId: z.string().min(1),
    title: z.string().min(1),
    source: z.string().min(1),
    provenance: RAGProvenanceSchema,
    score: z.number().min(-1.0001).max(1.0001),
  })
  .strict();

export const RAGContextSchema = z
  .object({
    query: z.string().min(1),
    agentId: RAGAgentIdSchema,
    workspaceId: RAGWorkspaceIdSchema,
    hasEvidence: z.boolean(),
    status: z.enum(['SUCCESS', 'NO_DOCUMENTS', 'NO_RELEVANT_RESULTS', 'ERROR']),
    errorCode: RAGErrorCodeSchema.optional(),
    errorMessage: z.string().optional(),
    formattedContext: z.string(),
    insufficientEvidenceNotice: z.string().optional(),
    chunks: z.array(RetrievalResultItemSchema),
    citations: z.array(RAGCitationSchema),
    totalChars: z.number().int().nonnegative(),
    promptInjectionFiltered: z.boolean(),
  })
  .strict();
