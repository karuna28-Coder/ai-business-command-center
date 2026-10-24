/**
 * STAGE 2.5 — DETERMINISTIC DOCUMENT INGESTION & CHUNKING PIPELINE
 *
 * Implements:
 *   Document
 *     ↓
 *   Extract & validate text (rejects empty or binary files)
 *     ↓
 *   Normalize text (Text, Markdown, CSV, JSON)
 *     ↓
 *   Deterministic chunking (configurable chunkSize & chunkOverlap, never LLM-based)
 *     ↓
 *   Attach & validate metadata (DocumentMetadata & DocumentChunkMetadata)
 *     ↓
 *   Generate embeddings via EmbeddingProvider
 *     ↓
 *   Store vectors atomically in VectorStore
 */

import {
  ChunkingOptions,
  DocumentChunk,
  DocumentChunkMetadata,
  DocumentIngestionInput,
  DocumentIngestionResult,
  DocumentMetadata,
  EmbeddingRecord,
  RAGDocumentRecord,
  RAGDocumentType,
  RAGError,
  RAGErrorCode,
  RAGKnowledgeCategory,
  RAGProvenance,
} from './ragTypes';
import {
  DocumentChunkSchema,
  DocumentMetadataSchema,
  isValidWorkspaceId,
} from './ragSchemas';
import { EmbeddingProvider } from './embeddingProvider';
import { VectorStore } from './vectorStore';
import { getDefaultObservabilityTracker } from './observability';
import { getDefaultRecoveryEngine } from './recoveryEngine';

export const DEFAULT_CHUNK_SIZE = 500;
export const DEFAULT_CHUNK_OVERLAP = 80;
export const MIN_CHUNK_SIZE = 60;
export const MAX_CHUNK_SIZE = 2000;

const UNSUPPORTED_BINARY_EXTENSIONS = /\.(png|jpg|jpeg|gif|webp|mp4|mp3|wav|exe|dll|bin|zip|tar|gz|woff|woff2|ttf|eot)$/i;

/**
 * Deterministic FNV-1a 32-bit hex hash for generating reproducible document & chunk IDs.
 */
export function deterministicHashHex(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function generateDeterministicDocumentId(
  workspaceId: string,
  title: string,
  content: string
): string {
  const hash = deterministicHashHex(`${workspaceId}::${title.trim()}::${content.trim()}`);
  return `doc_${workspaceId}_${hash}`;
}

/**
 * Inspects filename and raw content to determine documentType or reject unsupported binary payloads.
 */
export function detectAndValidateDocumentType(
  content: unknown,
  documentType?: RAGDocumentType,
  filename?: string
): RAGDocumentType {
  if (typeof content !== 'string') {
    throw new RAGError('INVALID_DOCUMENT', 'Document content must be a valid UTF-8 string.');
  }

  if (filename && UNSUPPORTED_BINARY_EXTENSIONS.test(filename.trim())) {
    throw new RAGError(
      'INVALID_DOCUMENT',
      `Unsupported binary file extension in "${filename}". Supported formats: text (.txt), markdown (.md), csv (.csv), json (.json).`
    );
  }

  // Reject binary streams containing null bytes or PDF/PNG magic headers
  if (
    content.includes('\u0000') ||
    content.startsWith('%PDF-') ||
    content.startsWith('\u0089PNG')
  ) {
    throw new RAGError(
      'INVALID_DOCUMENT',
      'Binary or non-text file payload detected. Only text, markdown, CSV, and JSON documents can be ingested.'
    );
  }

  if (documentType) {
    if (!['text', 'markdown', 'csv', 'json'].includes(documentType)) {
      throw new RAGError('INVALID_DOCUMENT', `Unsupported documentType "${documentType}".`);
    }
    return documentType;
  }

  if (filename) {
    const lower = filename.toLowerCase().trim();
    if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown';
    if (lower.endsWith('.csv')) return 'csv';
    if (lower.endsWith('.json')) return 'json';
  }

  return 'text';
}

function flattenJsonToText(val: unknown, prefix = ''): string[] {
  if (val === null || val === undefined) return [];
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return [prefix ? `${prefix}: ${String(val)}` : String(val)];
  }
  if (Array.isArray(val)) {
    const lines: string[] = [];
    val.forEach((item, idx) => {
      const nextPrefix = prefix ? `${prefix}[${idx}]` : `Item ${idx + 1}`;
      lines.push(...flattenJsonToText(item, nextPrefix));
    });
    return lines;
  }
  if (typeof val === 'object') {
    const lines: string[] = [];
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      const nextPrefix = prefix ? `${prefix}.${k}` : k;
      lines.push(...flattenJsonToText(v, nextPrefix));
    }
    return lines;
  }
  return [];
}

function normalizeCsvToText(rawCsv: string): string {
  const lines = rawCsv
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return '';
  if (lines.length === 1) return lines[0];

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const formattedRows: string[] = [`CSV Columns: ${headers.join(', ')}`];

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const pairs = headers
      .map((h, colIdx) => {
        const val = cells[colIdx] ?? '';
        return val ? `${h}: ${val}` : null;
      })
      .filter(Boolean);
    if (pairs.length > 0) {
      formattedRows.push(`Row ${i} — ${pairs.join(' | ')}`);
    }
  }

  return formattedRows.join('\n');
}

/**
 * Extracts and normalizes text according to documentType.
 * Throws `EMPTY_DOCUMENT` if the normalized text is empty.
 */
export function extractAndNormalizeText(
  rawContent: string,
  documentType: RAGDocumentType
): string {
  if (typeof rawContent !== 'string') {
    throw new RAGError('INVALID_DOCUMENT', 'Document content must be a string.');
  }

  const trimmedRaw = rawContent.trim();
  if (!trimmedRaw) {
    throw new RAGError('EMPTY_DOCUMENT', 'Cannot ingest an empty or whitespace-only document.');
  }

  let normalized = '';

  if (documentType === 'json') {
    try {
      const parsed = JSON.parse(trimmedRaw);
      const flattened = flattenJsonToText(parsed);
      normalized = flattened.join('\n');
    } catch (err: any) {
      throw new RAGError(
        'INVALID_DOCUMENT',
        `Invalid JSON document content: ${err?.message || 'Syntax error'}`
      );
    }
  } else if (documentType === 'csv') {
    normalized = normalizeCsvToText(trimmedRaw);
  } else {
    // text or markdown
    normalized = trimmedRaw
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  if (!normalized || normalized.trim().length === 0) {
    throw new RAGError('EMPTY_DOCUMENT', 'Extracted document text is empty after normalization.');
  }

  return normalized;
}

/**
 * Extracts the nearest preceding Markdown heading (`# Heading`) before `charPos` if present.
 */
function findActiveSectionHeading(fullText: string, charPos: number): string | undefined {
  const prefix = fullText.slice(0, charPos + 1);
  const headingMatches = prefix.match(/^(#{1,3})\s+(.+)$/gm);
  if (!headingMatches || headingMatches.length === 0) return undefined;
  const lastMatch = headingMatches[headingMatches.length - 1];
  return lastMatch.replace(/^#{1,3}\s+/, '').trim();
}

/**
 * STEP 7: Deterministic Sliding-Window Chunker
 *
 * Splits normalized document text into deterministic chunks with configurable
 * `chunkSize` and `chunkOverlap`. Never uses an LLM.
 */
export function chunkDocumentDeterministically(
  documentId: string,
  normalizedText: string,
  baseMetadata: DocumentMetadata,
  options?: ChunkingOptions
): DocumentChunk[] {
  const cleanText = typeof normalizedText === 'string' ? normalizedText.trim() : '';
  if (!cleanText) {
    throw new RAGError('EMPTY_DOCUMENT', 'Cannot chunk empty text.');
  }

  const rawChunkSize = options?.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const chunkSize = Math.max(MIN_CHUNK_SIZE, Math.min(rawChunkSize, MAX_CHUNK_SIZE));
  const rawOverlap = options?.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP;
  const chunkOverlap = Math.max(0, Math.min(rawOverlap, Math.floor(chunkSize * 0.5)));

  const rawSpans: Array<{ text: string; charStart: number; charEnd: number }> = [];

  if (cleanText.length <= chunkSize) {
    rawSpans.push({
      text: cleanText,
      charStart: 0,
      charEnd: cleanText.length,
    });
  } else {
    let start = 0;
    const textLen = cleanText.length;

    while (start < textLen) {
      let end = Math.min(start + chunkSize, textLen);

      if (end < textLen) {
        // Attempt to break at a natural paragraph, line, sentence, or word boundary
        // within the last 25% of the chunk window
        const minBreakSearchPos = start + Math.floor(chunkSize * 0.65);
        const windowSlice = cleanText.slice(minBreakSearchPos, end);

        const paraBreak = windowSlice.lastIndexOf('\n\n');
        const lineBreak = windowSlice.lastIndexOf('\n');
        const sentenceBreak = Math.max(
          windowSlice.lastIndexOf('. '),
          windowSlice.lastIndexOf('! '),
          windowSlice.lastIndexOf('? ')
        );
        const spaceBreak = windowSlice.lastIndexOf(' ');

        if (paraBreak !== -1) {
          end = minBreakSearchPos + paraBreak + 2;
        } else if (lineBreak !== -1) {
          end = minBreakSearchPos + lineBreak + 1;
        } else if (sentenceBreak !== -1) {
          end = minBreakSearchPos + sentenceBreak + 2;
        } else if (spaceBreak !== -1) {
          end = minBreakSearchPos + spaceBreak + 1;
        }
      }

      const sliceText = cleanText.slice(start, end).trim();
      if (sliceText.length > 0) {
        rawSpans.push({
          text: sliceText,
          charStart: start,
          charEnd: end,
        });
      }

      if (end >= textLen) {
        break;
      }

      const nextStart = end - chunkOverlap;
      // Guarantee strict forward progress even on repeated strings without spaces
      start = nextStart > start ? nextStart : end;
    }
  }

  const totalChunks = rawSpans.length;
  const chunks: DocumentChunk[] = [];

  for (let idx = 0; idx < totalChunks; idx++) {
    const span = rawSpans[idx];
    const chunkId = `chunk_${documentId}_${idx}`;
    const detectedSection =
      baseMetadata.section ||
      (baseMetadata.documentType === 'markdown'
        ? findActiveSectionHeading(cleanText, span.charStart)
        : undefined);

    const chunkMetadata: DocumentChunkMetadata = {
      ...baseMetadata,
      ...(detectedSection ? { section: detectedSection } : {}),
      chunkId,
      chunkIndex: idx,
      totalChunks,
      charStart: span.charStart,
      charEnd: span.charEnd,
    };

    const chunkObj: DocumentChunk = {
      chunkId,
      documentId,
      text: span.text,
      metadata: chunkMetadata,
    };

    const validated = DocumentChunkSchema.safeParse(chunkObj);
    if (!validated.success) {
      throw new RAGError(
        'INVALID_DOCUMENT',
        `Chunk validation failed for ${chunkId}: ${validated.error.message}`
      );
    }

    chunks.push(validated.data);
  }

  return chunks;
}

/**
 * Full Controlled Document Ingestion Pipeline:
 *   Document -> Extract -> Normalize -> Chunk -> Metadata -> Embed -> VectorStore
 *
 * Never creates fake embeddings or partial index entries if any step fails.
 */
export async function ingestDocument(
  input: DocumentIngestionInput,
  vectorStore: VectorStore,
  embeddingProvider: EmbeddingProvider
): Promise<DocumentIngestionResult> {
  const startedAtMs = Date.now();
  const now = new Date(startedAtMs).toISOString();
  const workspaceId = typeof input?.workspaceId === 'string' ? input.workspaceId.trim() : '';
  const title = typeof input?.title === 'string' && input.title.trim() ? input.title.trim() : 'Untitled Document';
  const source = typeof input?.source === 'string' && input.source.trim() ? input.source.trim() : 'Data Import Center';
  const knowledgeCategory: RAGKnowledgeCategory = input?.knowledgeCategory || 'general_business';
  const provenance: RAGProvenance =
    input?.provenance || (workspaceId.startsWith('demo') ? 'DEMO DATA' : 'USER PROVIDED');
  const approvalStatus = input?.approvalStatus || 'approved';

  const buildFailedResult = (
    errorCode: RAGErrorCode,
    errorMessage: string,
    docType: RAGDocumentType = 'text',
    docId = input?.documentId || `doc_failed_${Date.now()}`
  ): DocumentIngestionResult => {
    try {
      getDefaultObservabilityTracker().recordSpan({
        workspaceId: workspaceId || 'real',
        name: `rag.ingest: ${title}`,
        kind: 'RAG_INGEST',
        startTime: now,
        durationMs: Math.max(1, Date.now() - startedAtMs),
        status: 'ERROR',
        attributes: {
          documentId: docId,
          title,
          knowledgeCategory,
          documentType: docType,
          chunkCount: 0,
          provenance,
          errorCode,
        },
        error: {
          code: errorCode,
          category: 'RAG_INGESTION_ERROR',
          message: errorMessage,
        },
      });
    } catch {
      // Never allow observability to interrupt RAG ingestion
    }
    return {
      success: false,
      status: 'FAILED',
      documentRecord: {
        documentId: docId,
        title,
        ...(input?.filename ? { filename: input.filename } : {}),
        source,
        documentType: docType,
        knowledgeCategory,
        workspaceId: workspaceId || 'invalid',
        provenance,
        approvalStatus,
        status: 'FAILED',
        chunkCount: 0,
        charCount: typeof input?.content === 'string' ? input.content.length : 0,
        errorMessage,
        createdAt: now,
        updatedAt: now,
      },
      chunksCreated: 0,
      vectorsStored: 0,
      errorCode,
      errorMessage,
    };
  };

  // 1. Validate Workspace ID
  if (!isValidWorkspaceId(workspaceId)) {
    return buildFailedResult(
      'WORKSPACE_ACCESS_DENIED',
      `Workspace "${workspaceId}" is not valid. Must be "real" or "demo".`
    );
  }

  // 2. Enforce demo/real provenance alignment
  const resolvedProvenance: RAGProvenance = workspaceId.startsWith('demo')
    ? 'DEMO DATA'
    : provenance === 'DEMO DATA'
    ? 'USER PROVIDED'
    : provenance;

  let detectedType: RAGDocumentType = 'text';
  let documentId = input?.documentId || '';

  try {
    // 3. Detect & validate document type (rejects binary extensions & null bytes)
    detectedType = detectAndValidateDocumentType(
      input.content,
      input.documentType,
      input.filename
    );

    // 4. Extract & normalize text (rejects empty or whitespace-only content)
    const normalizedText = extractAndNormalizeText(input.content, detectedType);

    documentId =
      input.documentId?.trim() ||
      generateDeterministicDocumentId(workspaceId, title, normalizedText);

    // 5. Build & validate DocumentMetadata
    const baseMetadata: DocumentMetadata = {
      documentId,
      workspaceId,
      source,
      ...(input.filename ? { filename: input.filename.trim() } : {}),
      title,
      documentType: detectedType,
      knowledgeCategory,
      provenance: resolvedProvenance,
      approvalStatus,
      createdAt: now,
      updatedAt: now,
      ...(input.section ? { section: input.section } : {}),
      ...(input.page ? { page: input.page } : {}),
    };

    const metaValidation = DocumentMetadataSchema.safeParse(baseMetadata);
    if (!metaValidation.success) {
      throw new RAGError(
        'INVALID_DOCUMENT',
        `Invalid document metadata: ${metaValidation.error.message}`
      );
    }

    // 6. Deterministic Chunking
    const chunks = chunkDocumentDeterministically(
      documentId,
      normalizedText,
      metaValidation.data,
      input.chunkingOptions
    );

    // 7. Embedding Generation with Stage 2.9 bounded retry & timeout (never fabricates embeddings)
    const chunkTexts = chunks.map((c) => c.text);
    const recoveryEngine = getDefaultRecoveryEngine();
    const embedRecovery = await recoveryEngine.executeWithRecovery<number[][]>({
      workspaceId,
      domain: 'RAG_EMBEDDING',
      operationName: `rag.embed_documents.${documentId}`,
      useCircuitBreaker: false,
      operationFn: async () => {
        const result = await embeddingProvider.embedDocuments(chunkTexts);
        if (!Array.isArray(result) || result.length !== chunks.length) {
          throw new RAGError(
            'EMBEDDING_ERROR',
            `Embedding count mismatch: expected ${chunks.length}, received ${result?.length ?? 0}.`
          );
        }
        return result;
      },
    });

    if (!embedRecovery.success || !embedRecovery.data) {
      throw new RAGError(
        'EMBEDDING_ERROR',
        embedRecovery.error || 'Failed to generate document embeddings after recovery attempts.'
      );
    }
    const embeddings = embedRecovery.data;

    const records: EmbeddingRecord[] = chunks.map((chunk, i) => ({
      chunkId: chunk.chunkId,
      documentId: chunk.documentId,
      workspaceId,
      text: chunk.text,
      embedding: embeddings[i],
      metadata: chunk.metadata,
    }));

    // 8. Store Vectors Atomically in VectorStore with Stage 2.9 recovery
    const storeRecovery = await recoveryEngine.executeWithRecovery<{ addedCount: number }>({
      workspaceId,
      domain: 'RAG_INGESTION',
      operationName: `rag.store_vectors.${documentId}`,
      useCircuitBreaker: false,
      operationFn: async () => await vectorStore.addDocuments(records),
    });

    if (!storeRecovery.success || !storeRecovery.data) {
      throw new RAGError(
        'VECTOR_STORE_ERROR',
        storeRecovery.error || 'Failed to store vector embeddings in VectorStore.'
      );
    }
    const insertRes = storeRecovery.data;

    const documentRecord: RAGDocumentRecord = {
      documentId,
      title,
      ...(input.filename ? { filename: input.filename.trim() } : {}),
      source,
      documentType: detectedType,
      knowledgeCategory,
      workspaceId,
      provenance: resolvedProvenance,
      approvalStatus,
      status: 'INDEXED',
      chunkCount: chunks.length,
      charCount: normalizedText.length,
      createdAt: now,
      updatedAt: now,
    };

    try {
      getDefaultObservabilityTracker().recordSpan({
        workspaceId,
        name: `rag.ingest: ${title}`,
        kind: 'RAG_INGEST',
        startTime: now,
        durationMs: Math.max(1, Date.now() - startedAtMs),
        status: 'OK',
        attributes: {
          documentId,
          title,
          knowledgeCategory,
          documentType: detectedType,
          chunkCount: chunks.length,
          charCount: normalizedText.length,
          vectorsStored: insertRes.addedCount,
          provenance: resolvedProvenance,
          approvalStatus,
        },
      });
    } catch {
      // Never allow observability to interrupt RAG ingestion
    }

    return {
      success: true,
      status: 'INDEXED',
      documentRecord,
      chunksCreated: chunks.length,
      vectorsStored: insertRes.addedCount,
    };
  } catch (err: any) {
    const code: RAGErrorCode =
      err instanceof RAGError ? err.code : 'INVALID_DOCUMENT';
    const message = err?.message || String(err);
    return buildFailedResult(
      code,
      message,
      detectedType,
      documentId || `doc_failed_${Date.now()}`
    );
  }
}
