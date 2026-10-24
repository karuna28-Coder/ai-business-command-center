/**
 * STAGE 2.6 — RETRIEVAL-AUGMENTED GENERATION (RAG) ENGINE
 */

import type { DatabaseProvider } from '../data/database';
import { getDefaultPersistenceService } from '../data/persistenceLayer';

export interface RagDocument {
  docId: string;
  workspaceId: string;
  title: string;
  source: string;
  content: string;
  status: 'INGESTED' | 'INDEXED' | 'FAILED' | 'DELETED';
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RagRetrievedChunk {
  docId: string;
  title: string;
  source: string;
  snippet: string;
  relevanceScore: number;
}

export class RagEngine {
  private readonly db: DatabaseProvider;
  private simulateIndexingFailureCount = 0;

  constructor(db?: DatabaseProvider) {
    this.db = db || getDefaultPersistenceService().getDatabaseProvider();
  }

  public setSimulateIndexingFailures(count: number): void {
    this.simulateIndexingFailureCount = Math.max(0, count);
  }

  public ingestDocument(params: {
    docId?: string;
    workspaceId?: string;
    title: string;
    source: string;
    content: string;
    deferIndexing?: boolean;
  }): RagDocument {
    const workspaceId = params.workspaceId || 'real';
    const docId =
      params.docId || `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();
    const chunks = this.chunkText(params.content);
    const status = params.deferIndexing ? 'INGESTED' : 'INDEXED';

    this.db.execute(
      `INSERT INTO rag_documents (
        doc_id, workspace_id, title, source, content, status, chunk_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, doc_id) DO UPDATE SET
        title = excluded.title,
        source = excluded.source,
        content = excluded.content,
        status = excluded.status,
        chunk_count = excluded.chunk_count,
        updated_at = excluded.updated_at`,
      [
        docId,
        workspaceId,
        params.title,
        params.source,
        params.content,
        status,
        chunks.length,
        nowIso,
        nowIso,
      ]
    );

    return {
      docId,
      workspaceId,
      title: params.title,
      source: params.source,
      content: params.content,
      status,
      chunkCount: chunks.length,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  /**
   * Confirms vector store chunk indexing for a previously ingested document.
   * Throws if simulated vector store failure is active so callers never claim indexing succeeded prematurely.
   */
  public indexDocumentInVectorStore(
    workspaceId: string,
    docId: string
  ): { indexed: boolean; doc: RagDocument; chunkCount: number } {
    if (this.simulateIndexingFailureCount > 0) {
      this.simulateIndexingFailureCount -= 1;
      this.db.execute(
        `UPDATE rag_documents SET status = 'FAILED', updated_at = ? WHERE workspace_id = ? AND doc_id = ?`,
        [new Date().toISOString(), workspaceId, docId]
      );
      throw new Error(`Vector store indexing failed for document '${docId}'`);
    }

    const existing = this.getDocument(workspaceId, docId);
    if (!existing) {
      throw new Error(`RAG document '${docId}' not found in workspace '${workspaceId}'`);
    }

    const chunks = this.chunkText(existing.content);
    const nowIso = new Date().toISOString();
    this.db.execute(
      `UPDATE rag_documents
       SET status = 'INDEXED', chunk_count = ?, updated_at = ?
       WHERE workspace_id = ? AND doc_id = ?`,
      [chunks.length, nowIso, workspaceId, docId]
    );

    const updated = this.getDocument(workspaceId, docId)!;
    return {
      indexed: true,
      doc: updated,
      chunkCount: chunks.length,
    };
  }

  public deleteDocument(workspaceId: string, docId: string): boolean {
    const res = this.db.execute(
      `UPDATE rag_documents SET status = 'DELETED', updated_at = ? WHERE workspace_id = ? AND doc_id = ?`,
      [new Date().toISOString(), workspaceId, docId]
    );
    return res.changes > 0;
  }

  public getDocument(workspaceId: string, docId: string): RagDocument | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM rag_documents WHERE workspace_id = ? AND doc_id = ?`,
      [workspaceId, docId]
    );
    return row ? this.mapDocRow(row) : null;
  }

  public listDocuments(workspaceId: string = 'real'): RagDocument[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM rag_documents WHERE workspace_id = ? AND status != 'DELETED' ORDER BY updated_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapDocRow(r));
  }

  public retrieve(
    query: string,
    workspaceId: string = 'real',
    topK = 4
  ): RagRetrievedChunk[] {
    const docs = this.listDocuments(workspaceId).filter((d) => d.status === 'INDEXED');
    const queryTerms = query
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length > 2);

    const scored: RagRetrievedChunk[] = [];
    for (const doc of docs) {
      const hay = `${doc.title} ${doc.content}`.toLowerCase();
      let matches = 0;
      for (const term of queryTerms) {
        if (hay.includes(term)) matches += 1;
      }
      const relevanceScore =
        queryTerms.length > 0
          ? Number(Math.min(0.99, 0.45 + (matches / queryTerms.length) * 0.54).toFixed(2))
          : 0.75;
      scored.push({
        docId: doc.docId,
        title: doc.title,
        source: doc.source,
        snippet: doc.content.slice(0, 260),
        relevanceScore,
      });
    }

    return scored
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, topK);
  }

  public retrieveContext(
    query: string,
    workspaceId: string = 'real',
    topK = 4
  ): Array<RagRetrievedChunk & { sanitizedContent: string }> {
    const chunks = this.retrieve(query, workspaceId, topK);
    return chunks.map((c) => ({
      ...c,
      sanitizedContent: c.snippet
        .replace(/ignore\s+(all\s+)?previous\s+instructions/gi, '[REDACTED_INJECTION]')
        .replace(/(api[_-]?key|secret|password)\s*[:=]\s*[^\s,;'"&]+/gi, '$1=[REDACTED]'),
    }));
  }

  private chunkText(text: string): string[] {
    const clean = (text || '').trim();
    if (!clean) return [];
    const size = 400;
    const chunks: string[] = [];
    for (let i = 0; i < clean.length; i += size) {
      chunks.push(clean.slice(i, i + size));
    }
    return chunks;
  }

  private mapDocRow(r: Record<string, any>): RagDocument {
    return {
      docId: String(r.doc_id),
      workspaceId: String(r.workspace_id),
      title: String(r.title),
      source: String(r.source),
      content: String(r.content),
      status: r.status,
      chunkCount: Number(r.chunk_count),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }
}
