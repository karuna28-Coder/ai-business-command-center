/**
 * STAGE 2.5 — RAG + VECTOR KNOWLEDGE LAYER TYPES
 *
 * Defines strict TypeScript contracts for documents, chunks, metadata,
 * embeddings, vector search, retrieval queries/results, citations,
 * agent retrieval permissions, and browser-safe document status records.
 */

import { AgentId } from '../types';

export type RAGDocumentType = 'text' | 'markdown' | 'csv' | 'json';

export type RAGKnowledgeCategory =
  | 'market_research'
  | 'product_strategy'
  | 'lead_intelligence'
  | 'content_assets'
  | 'ads_playbook'
  | 'sales_playbook'
  | 'operations_sop'
  | 'general_business';

export type RAGProvenance =
  | 'USER PROVIDED'
  | 'IMPORTED'
  | 'VERIFIED'
  | 'DEMO DATA';

export type RAGIngestionStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'INDEXED'
  | 'FAILED';

export type RAGErrorCode =
  | 'NO_DOCUMENTS'
  | 'NO_RELEVANT_RESULTS'
  | 'EMBEDDING_ERROR'
  | 'VECTOR_STORE_ERROR'
  | 'INVALID_QUERY'
  | 'INVALID_DOCUMENT'
  | 'EMPTY_DOCUMENT'
  | 'WORKSPACE_ACCESS_DENIED'
  | 'UNAUTHORIZED_RETRIEVAL_CATEGORY'
  | 'RETRIEVAL_TIMEOUT'
  | 'RAG_UNAVAILABLE';

export class RAGError extends Error {
  public readonly code: RAGErrorCode;

  constructor(code: RAGErrorCode, message: string) {
    super(message);
    this.name = 'RAGError';
    this.code = code;
  }
}

export interface DocumentMetadata {
  documentId: string;
  workspaceId: string;
  source: string;
  filename?: string;
  title: string;
  documentType: RAGDocumentType;
  knowledgeCategory: RAGKnowledgeCategory;
  provenance: RAGProvenance;
  approvalStatus?: 'approved' | 'unapproved';
  createdAt: string;
  updatedAt: string;
  section?: string;
  page?: number;
}

export interface DocumentChunkMetadata extends DocumentMetadata {
  chunkId: string;
  chunkIndex: number;
  totalChunks: number;
  charStart: number;
  charEnd: number;
  promptInjectionDetected?: boolean;
}

export interface Document {
  documentId: string;
  content: string;
  metadata: DocumentMetadata;
  status: RAGIngestionStatus;
}

export interface DocumentChunk {
  chunkId: string;
  documentId: string;
  text: string;
  metadata: DocumentChunkMetadata;
}

export interface EmbeddingRecord {
  chunkId: string;
  documentId: string;
  workspaceId: string;
  text: string;
  embedding: number[];
  metadata: DocumentChunkMetadata;
}

export interface RetrievalFilterOptions {
  knowledgeCategories?: RAGKnowledgeCategory[];
  documentIds?: string[];
  provenance?: RAGProvenance[];
  onlyApproved?: boolean;
}

export interface RetrievalQuery {
  query: string;
  agentId: AgentId;
  workspaceId: string;
  topK?: number;
  minScore?: number;
  maxContextChars?: number;
  timeoutMs?: number;
  filters?: RetrievalFilterOptions;
}

export interface RetrievalResultItem {
  documentId: string;
  chunkId: string;
  source: string;
  title: string;
  text: string;
  sanitizedText: string;
  score: number;
  provenance: RAGProvenance;
  citation: string;
  promptInjectionDetected: boolean;
  metadata: DocumentChunkMetadata;
}

export interface RetrievalResult {
  query: string;
  agentId: AgentId;
  workspaceId: string;
  status: 'SUCCESS' | 'NO_DOCUMENTS' | 'NO_RELEVANT_RESULTS' | 'ERROR';
  errorCode?: RAGErrorCode;
  errorMessage?: string;
  results: RetrievalResultItem[];
  totalCandidates: number;
  retrievedAt: string;
}

export interface RAGCitation {
  citationKey: string;
  documentId: string;
  chunkId: string;
  title: string;
  source: string;
  provenance: RAGProvenance;
  score: number;
}

export interface RAGContext {
  query: string;
  agentId: AgentId;
  workspaceId: string;
  hasEvidence: boolean;
  status: 'SUCCESS' | 'NO_DOCUMENTS' | 'NO_RELEVANT_RESULTS' | 'ERROR';
  errorCode?: RAGErrorCode;
  errorMessage?: string;
  formattedContext: string;
  insufficientEvidenceNotice?: string;
  chunks: RetrievalResultItem[];
  citations: RAGCitation[];
  totalChars: number;
  promptInjectionFiltered: boolean;
}

/**
 * Browser-safe document summary (never contains raw vector arrays)
 */
export interface RAGDocumentRecord {
  documentId: string;
  title: string;
  filename?: string;
  source: string;
  documentType: RAGDocumentType;
  knowledgeCategory: RAGKnowledgeCategory;
  workspaceId: string;
  provenance: RAGProvenance;
  approvalStatus?: 'approved' | 'unapproved';
  status: RAGIngestionStatus;
  chunkCount: number;
  charCount: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChunkingOptions {
  chunkSize?: number;
  chunkOverlap?: number;
  maxChunks?: number;
}

export interface DocumentIngestionInput {
  documentId?: string;
  title: string;
  content: string;
  filename?: string;
  source?: string;
  documentType?: RAGDocumentType;
  knowledgeCategory?: RAGKnowledgeCategory;
  workspaceId: string;
  provenance?: RAGProvenance;
  approvalStatus?: 'approved' | 'unapproved';
  section?: string;
  page?: number;
  chunkingOptions?: ChunkingOptions;
}

export interface DocumentIngestionResult {
  success: boolean;
  status: RAGIngestionStatus;
  documentRecord: RAGDocumentRecord;
  chunksCreated: number;
  vectorsStored: number;
  errorCode?: RAGErrorCode;
  errorMessage?: string;
}
