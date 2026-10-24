/**
 * STAGE 2.5 — VECTOR STORE ABSTRACTION & CHROMA-COMPATIBLE LOCAL ENGINE
 *
 * Provides the `VectorStore` interface so agents and the RAG retriever remain
 * decoupled from the underlying vector storage implementation.
 *
 * Operations:
 *   - `addDocuments(records)`
 *   - `search(params)`
 *   - `deleteDocument(documentId, workspaceId)` / `delete(documentId, workspaceId)`
 *   - `clearWorkspace(workspaceId)` / `clear(workspaceId)`
 *   - `count(workspaceId?)`
 *   - `listDocuments(workspaceId)`
 *
 * Security & Isolation:
 *   - Enforces strict workspace partitioning (`real` vs `demo`).
 *   - Validates every `EmbeddingRecord` with Zod before insertion.
 *   - Never returns raw `number[]` embedding arrays in search results or summaries.
 */

import {
  DocumentChunk,
  DocumentChunkMetadata,
  EmbeddingRecord,
  RAGDocumentRecord,
  RAGError,
  RAGKnowledgeCategory,
  RAGProvenance,
} from './ragTypes';
import {
  EmbeddingRecordSchema,
  isValidWorkspaceId,
} from './ragSchemas';

export interface VectorSearchQuery {
  queryEmbedding: number[];
  workspaceId: string;
  topK?: number;
  minScore?: number;
  allowedCategories?: RAGKnowledgeCategory[];
  documentIds?: string[];
  provenances?: RAGProvenance[];
  onlyApproved?: boolean;
}

export interface VectorSearchHit {
  chunk: DocumentChunk;
  score: number;
  metadata: DocumentChunkMetadata;
}

export interface VectorStorePersistenceAdapter {
  load(): Record<string, EmbeddingRecord[]> | null;
  save(collections: Record<string, EmbeddingRecord[]>): void;
}

export interface VectorStore {
  readonly backendName: string;
  addDocuments(records: EmbeddingRecord[]): Promise<{ addedCount: number; documentIds: string[] }>;
  search(params: VectorSearchQuery): Promise<VectorSearchHit[]>;
  deleteDocument(documentId: string, workspaceId: string): Promise<{ deletedChunks: number }>;
  delete(documentId: string, workspaceId: string): Promise<{ deletedChunks: number }>;
  clearWorkspace(workspaceId: string): Promise<{ deletedChunks: number }>;
  clear(workspaceId: string): Promise<{ deletedChunks: number }>;
  count(workspaceId?: string): Promise<number>;
  listDocuments(workspaceId: string): Promise<RAGDocumentRecord[]>;
}

/**
 * Exact Cosine Similarity between two numeric vectors.
 */
export function computeCosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecB.length === 0) {
    throw new RAGError('VECTOR_STORE_ERROR', 'Cannot compute cosine similarity on empty vectors.');
  }
  if (vecA.length !== vecB.length) {
    throw new RAGError(
      'VECTOR_STORE_ERROR',
      `Vector dimension mismatch: query has ${vecA.length} dimensions, stored record has ${vecB.length}.`
    );
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    const a = vecA[i];
    const b = vecB[i];
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom <= 1e-12) return 0;
  const rawSim = dot / denom;
  return Number(Math.max(-1, Math.min(1, rawSim)).toFixed(6));
}

/**
 * Chroma-Compatible Local Vector Store with Workspace Collection Isolation.
 * Each `workspaceId` maps to an isolated collection (`chroma_ws_<workspaceId>`).
 */
export class ChromaCompatibleVectorStore implements VectorStore {
  public readonly backendName = 'chroma-local-vector-store';
  private collections: Map<string, Map<string, EmbeddingRecord>> = new Map();
  private persistenceAdapter?: VectorStorePersistenceAdapter;
  private simulatedFailureReason: string | null = null;

  constructor(options?: { persistenceAdapter?: VectorStorePersistenceAdapter }) {
    this.persistenceAdapter = options?.persistenceAdapter;
    if (this.persistenceAdapter) {
      try {
        const loaded = this.persistenceAdapter.load();
        if (loaded && typeof loaded === 'object') {
          for (const [wsId, records] of Object.entries(loaded)) {
            if (isValidWorkspaceId(wsId) && Array.isArray(records)) {
              const map = new Map<string, EmbeddingRecord>();
              for (const rec of records) {
                const check = EmbeddingRecordSchema.safeParse(rec);
                if (check.success && check.data.workspaceId === wsId) {
                  map.set(check.data.chunkId, check.data);
                }
              }
              this.collections.set(wsId, map);
            }
          }
        }
      } catch {
        // Ignore corrupt initial cache; start fresh
      }
    }
  }

  /**
   * Used in automated test suites to verify `VECTOR_STORE_ERROR` handling.
   */
  public setSimulatedFailure(reason: string | null): void {
    this.simulatedFailureReason = reason;
  }

  private checkOperational(): void {
    if (this.simulatedFailureReason) {
      throw new RAGError('VECTOR_STORE_ERROR', this.simulatedFailureReason);
    }
  }

  private assertValidWorkspace(workspaceId: string): string {
    const trimmed = typeof workspaceId === 'string' ? workspaceId.trim() : '';
    if (!isValidWorkspaceId(trimmed)) {
      throw new RAGError(
        'WORKSPACE_ACCESS_DENIED',
        `Access denied for unknown or invalid workspaceId "${workspaceId}". Allowed: "real" or "demo".`
      );
    }
    return trimmed;
  }

  private getOrCreateCollection(workspaceId: string): Map<string, EmbeddingRecord> {
    const ws = this.assertValidWorkspace(workspaceId);
    let col = this.collections.get(ws);
    if (!col) {
      col = new Map<string, EmbeddingRecord>();
      this.collections.set(ws, col);
    }
    return col;
  }

  private persistIfNeeded(): void {
    if (!this.persistenceAdapter) return;
    const serialized: Record<string, EmbeddingRecord[]> = {};
    for (const [wsId, col] of this.collections.entries()) {
      serialized[wsId] = Array.from(col.values());
    }
    this.persistenceAdapter.save(serialized);
  }

  public async addDocuments(
    records: EmbeddingRecord[]
  ): Promise<{ addedCount: number; documentIds: string[] }> {
    this.checkOperational();

    if (!Array.isArray(records) || records.length === 0) {
      throw new RAGError('VECTOR_STORE_ERROR', 'Cannot insert an empty list of embedding records.');
    }

    // Validate all records first so insertion is atomic (no partial ingestion)
    const validatedRecords: EmbeddingRecord[] = [];
    const docIdSet = new Set<string>();

    for (const rec of records) {
      if (!isValidWorkspaceId(rec?.workspaceId)) {
        throw new RAGError(
          'WORKSPACE_ACCESS_DENIED',
          `Invalid workspaceId "${rec?.workspaceId}" on embedding record.`
        );
      }
      const parsed = EmbeddingRecordSchema.safeParse(rec);
      if (!parsed.success) {
        throw new RAGError(
          'VECTOR_STORE_ERROR',
          `Invalid EmbeddingRecord for chunk "${rec?.chunkId}": ${parsed.error.message}`
        );
      }
      if (parsed.data.workspaceId !== parsed.data.metadata.workspaceId) {
        throw new RAGError(
          'WORKSPACE_ACCESS_DENIED',
          'Workspace mismatch between EmbeddingRecord and chunk metadata.'
        );
      }
      validatedRecords.push(parsed.data);
      docIdSet.add(parsed.data.documentId);
    }

    for (const validRec of validatedRecords) {
      const col = this.getOrCreateCollection(validRec.workspaceId);
      col.set(validRec.chunkId, validRec);
    }

    this.persistIfNeeded();

    return {
      addedCount: validatedRecords.length,
      documentIds: Array.from(docIdSet),
    };
  }

  public async search(params: VectorSearchQuery): Promise<VectorSearchHit[]> {
    this.checkOperational();

    const ws = this.assertValidWorkspace(params.workspaceId);
    if (!Array.isArray(params.queryEmbedding) || params.queryEmbedding.length < 4) {
      throw new RAGError('VECTOR_STORE_ERROR', 'Invalid queryEmbedding supplied to VectorStore.search().');
    }

    const col = this.collections.get(ws);
    if (!col || col.size === 0) {
      return [];
    }

    const topK = Math.max(1, Math.min(params.topK ?? 4, 20));
    const minScore = params.minScore ?? 0.15;
    const allowedCategories = params.allowedCategories;
    const documentIds = params.documentIds;
    const provenances = params.provenances;
    const onlyApproved = Boolean(params.onlyApproved);

    const hits: VectorSearchHit[] = [];

    for (const rec of col.values()) {
      // Strict double-check on workspace isolation
      if (rec.workspaceId !== ws || rec.metadata.workspaceId !== ws) {
        continue;
      }

      // Filter by allowed knowledge categories
      if (
        Array.isArray(allowedCategories) &&
        allowedCategories.length > 0 &&
        !allowedCategories.includes(rec.metadata.knowledgeCategory)
      ) {
        continue;
      }

      // Filter by specific documentIds if provided
      if (
        Array.isArray(documentIds) &&
        documentIds.length > 0 &&
        !documentIds.includes(rec.documentId)
      ) {
        continue;
      }

      // Filter by provenance if provided
      if (
        Array.isArray(provenances) &&
        provenances.length > 0 &&
        !provenances.includes(rec.metadata.provenance)
      ) {
        continue;
      }

      // Filter out unapproved documents when onlyApproved is requested
      if (onlyApproved && rec.metadata.approvalStatus === 'unapproved') {
        continue;
      }

      const score = computeCosineSimilarity(params.queryEmbedding, rec.embedding);
      if (score >= minScore) {
        // Construct clean DocumentChunk WITHOUT raw embedding vector
        const chunk: DocumentChunk = {
          chunkId: rec.chunkId,
          documentId: rec.documentId,
          text: rec.text,
          metadata: { ...rec.metadata },
        };
        hits.push({
          chunk,
          score,
          metadata: { ...rec.metadata },
        });
      }
    }

    // Sort by descending similarity score, tie-break deterministically by chunkId
    hits.sort((a, b) => {
      if (Math.abs(b.score - a.score) > 1e-6) {
        return b.score - a.score;
      }
      return a.chunk.chunkId.localeCompare(b.chunk.chunkId);
    });

    return hits.slice(0, topK);
  }

  public async deleteDocument(
    documentId: string,
    workspaceId: string
  ): Promise<{ deletedChunks: number }> {
    this.checkOperational();
    const ws = this.assertValidWorkspace(workspaceId);
    const col = this.collections.get(ws);
    if (!col) return { deletedChunks: 0 };

    let deletedChunks = 0;
    for (const [chunkId, rec] of col.entries()) {
      if (rec.documentId === documentId && rec.workspaceId === ws) {
        col.delete(chunkId);
        deletedChunks += 1;
      }
    }

    if (deletedChunks > 0) {
      this.persistIfNeeded();
    }

    return { deletedChunks };
  }

  public async delete(
    documentId: string,
    workspaceId: string
  ): Promise<{ deletedChunks: number }> {
    return this.deleteDocument(documentId, workspaceId);
  }

  public async clearWorkspace(workspaceId: string): Promise<{ deletedChunks: number }> {
    this.checkOperational();
    const ws = this.assertValidWorkspace(workspaceId);
    const col = this.collections.get(ws);
    const deletedChunks = col ? col.size : 0;
    this.collections.set(ws, new Map());
    this.persistIfNeeded();
    return { deletedChunks };
  }

  public async clear(workspaceId: string): Promise<{ deletedChunks: number }> {
    return this.clearWorkspace(workspaceId);
  }

  public async count(workspaceId?: string): Promise<number> {
    this.checkOperational();
    if (workspaceId !== undefined) {
      const ws = this.assertValidWorkspace(workspaceId);
      const col = this.collections.get(ws);
      return col ? col.size : 0;
    }
    let total = 0;
    for (const col of this.collections.values()) {
      total += col.size;
    }
    return total;
  }

  public async listDocuments(workspaceId: string): Promise<RAGDocumentRecord[]> {
    this.checkOperational();
    const ws = this.assertValidWorkspace(workspaceId);
    const col = this.collections.get(ws);
    if (!col || col.size === 0) return [];

    const docMap = new Map<string, RAGDocumentRecord>();

    for (const rec of col.values()) {
      if (rec.workspaceId !== ws) continue;
      const existing = docMap.get(rec.documentId);
      if (!existing) {
        docMap.set(rec.documentId, {
          documentId: rec.documentId,
          title: rec.metadata.title,
          ...(rec.metadata.filename ? { filename: rec.metadata.filename } : {}),
          source: rec.metadata.source,
          documentType: rec.metadata.documentType,
          knowledgeCategory: rec.metadata.knowledgeCategory,
          workspaceId: rec.workspaceId,
          provenance: rec.metadata.provenance,
          ...(rec.metadata.approvalStatus ? { approvalStatus: rec.metadata.approvalStatus } : {}),
          status: 'INDEXED',
          chunkCount: 1,
          charCount: rec.text.length,
          createdAt: rec.metadata.createdAt,
          updatedAt: rec.metadata.updatedAt,
        });
      } else {
        existing.chunkCount += 1;
        existing.charCount += rec.text.length;
      }
    }

    return Array.from(docMap.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }
}
