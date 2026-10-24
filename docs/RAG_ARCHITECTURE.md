# Production-Grade RAG + Vector Knowledge Layer Architecture (Stage 2.5)

## Executive Overview

Stage 2.5 introduces a **Retrieval-Augmented Generation (RAG) & Vector Knowledge Layer** into the 8-agent AI Business Command Center.

```
Documents / Business Knowledge (Text, Markdown, CSV, JSON)
        ↓
Document Ingestion Pipeline (Validation + Format Detection)
        ↓
Deterministic Text Extraction & Normalization
        ↓
Deterministic Sliding-Window Chunking (Configurable Size & Overlap)
        ↓
Rich Metadata Attachment (WorkspaceId, Provenance, Domain Category, Stage)
        ↓
Embedding Generation (`EmbeddingProvider` -> `gemini-embedding-2-preview`)
        ↓
Vector Storage (`VectorStore` Abstraction -> Chroma-Compatible Local Vector Store)
        ↓
Semantic Retrieval (`RAGRetriever.retrieveRelevantContext`)
        ↓
Metadata & Permission Filtering (Workspace Isolation + Agent ACLs + Similarity Threshold)
        ↓
Prompt-Injection-Defended Context Assembly (`RAGContext`)
        ↓
`search_knowledge_base` Read-Only Tool -> `AgentOrchestrator` -> Gemini -> Zod Validation
```

**Core Principle**: The RAG layer **never** replaces `AgentWorkflowState`, `approvedContext`, or human approval gates. It operates strictly as a governed, read-only supporting evidence layer with full provenance and source tracking.

---

## 1. Document Ingestion

Documents enter the RAG pipeline through a controlled ingestion service (`ingestDocument` in `/src/utils/ragIngestion.ts` and `POST /api/rag/ingest` in `/server.ts`) and the integrated **Knowledge Base (RAG)** tab inside the existing **Data Import Center** (`/src/components/DataImportView.tsx`).

Every ingested document tracks an explicit lifecycle status:
- `PENDING`: Document registered and awaiting processing.
- `PROCESSING`: Text extraction, deterministic chunking, and embedding generation in progress.
- `INDEXED`: Embeddings verified and stored in the `VectorStore`; available for agent retrieval.
- `FAILED`: Ingestion aborted due to empty content, unsupported binary payload, validation error, embedding failure, or vector store failure. No partial or fabricated records are indexed.

---

## 2. Text Extraction

The ingestion pipeline deterministically extracts and normalizes text from practical business formats already used across the platform:
- **`text/plain` (`.txt`)**: Normalizes line endings (`\r\n` -> `\n`), strips null bytes and control characters, collapses excessive blank lines.
- **`text/markdown` (`.md`)**: Preserves section headings (`#`, `##`, `###`) so chunks retain structural section context while normalizing whitespace.
- **`text/csv` (`.csv`)**: Uses deterministic CSV row/header parsing to convert structured rows into labeled key-value text blocks (`Row #1: field=value | ...`) so semantic search can match column names and values.
- **`application/json` (`.json`)**: Validates JSON syntax and flattens structured objects/arrays into readable semantic key-path statements.

Unsupported binary files (e.g. raw executables, images, corrupted binary streams containing null bytes) or empty/whitespace-only documents are deterministically rejected with `INVALID_DOCUMENT` or `EMPTY_DOCUMENT`.

---

## 3. Chunking

Chunking is 100% deterministic (never delegated to an LLM):
- **Configurable Parameters**:
  - `chunkSize`: default `600` characters (configurable between `100` and `2000` characters; hard upper bound prevents oversized chunks).
  - `chunkOverlap`: default `100` characters (configurable, must be `< chunkSize`).
- **Boundary-Aware Splitting**: Splits along natural paragraph/sentence/word boundaries when possible while strictly enforcing `maxChunkSize`.
- **Deterministic IDs**: Every chunk receives a deterministic ID `chunk_${documentId}_${chunkIndex}` and preserves `chunkIndex`, `totalChunks`, `charStart`, `charEnd`, and `sectionTitle` when headings exist.

---

## 4. Metadata

Every `DocumentMetadata` and `DocumentChunkMetadata` object is runtime-validated with Zod (`/src/utils/ragSchemas.ts`) and tracks:
- `documentId`: Deterministic unique document identifier (`doc_<hash>`).
- `chunkId`: Deterministic chunk identifier (`chunk_<documentId>_<index>`).
- `workspaceId`: `'real'` or `'demo'` (or explicit isolated workspace identifier).
- `source`: Origin label (e.g., `'Data Import Center'`, `'Uploaded File'`, `'Customer Research Notes'`).
- `filename`: Original file name when uploaded.
- `title`: Human-readable document title.
- `documentType`: `'text' | 'markdown' | 'csv' | 'json'`.
- `knowledgeCategory`: `'market_research' | 'product_strategy' | 'lead_intelligence' | 'content_assets' | 'ads_playbook' | 'sales_playbook' | 'operations_sop' | 'general_business'`.
- `provenance`: Canonical provenance (`'USER PROVIDED' | 'IMPORTED' | 'VERIFIED' | 'DEMO DATA'`).
- `approvalStatus`: `'approved' | 'unapproved'` (ensuring unapproved stage drafts cannot masquerade as approved state).
- `createdAt` & `updatedAt`: ISO-8601 timestamps.
- `section`: Optional section/heading or row range derived from the document itself.

---

## 5. Embedding Generation

Embeddings are generated exclusively through the `EmbeddingProvider` interface (`/src/utils/embeddingProvider.ts`):

```ts
export interface EmbeddingProvider {
  readonly providerName: string;
  readonly modelName: string;
  readonly dimensions: number;
  embedText(text: string): Promise<number[]>;
  embedDocuments(texts: string[]): Promise<number[][]>;
}
```

- **Production Provider (`GeminiEmbeddingProvider`)**: Executes server-side only using `@google/genai` (`ai.models.embedContent` with model `'gemini-embedding-2-preview'`). Never exposes `GEMINI_API_KEY` to the browser.
- **Controlled Batching & Atomic Failure**: Embeds chunks in controlled batches. If any embedding call fails or returns an empty/invalid vector, ingestion immediately transitions to `FAILED` with error code `EMBEDDING_ERROR`. It **never** generates fake random vectors or pretends a failed document was indexed.

---

## 6. Vector Storage

All vector operations go through the `VectorStore` abstraction (`/src/utils/vectorStore.ts`):

```ts
export interface VectorStore {
  readonly backendName: string;
  addDocuments(records: EmbeddingRecord[]): Promise<{ addedCount: number; documentIds: string[] }>;
  search(params: VectorSearchQuery): Promise<VectorSearchHit[]>;
  deleteDocument(documentId: string, workspaceId: string): Promise<{ deletedChunks: number }>;
  clearWorkspace(workspaceId: string): Promise<{ deletedChunks: number }>;
  count(workspaceId?: string): Promise<number>;
  listDocuments(workspaceId: string): Promise<RAGDocumentSummary[]>;
}
```

- **Chroma-Compatible Local Persistent Vector Store (`ChromaCompatibleVectorStore`)**: Stores collections partitioned by `workspaceId` on the server filesystem (`.data/rag_chroma_store.json` when persistence is enabled) and supports connecting to an external Chroma HTTP server when `CHROMA_SERVER_URL` is configured, while keeping agents 100% decoupled from the underlying storage engine.
- Raw `number[]` embedding vectors are **never** returned in frontend API responses or saved to browser `localStorage`.

---

## 7. Semantic Search

When `VectorStore.search()` executes:
1. Computes exact Cosine Similarity:
   $$\text{similarity}(\mathbf{q}, \mathbf{d}) = \frac{\mathbf{q} \cdot \mathbf{d}}{\|\mathbf{q}\| \|\mathbf{d}\|}$$
2. Filters out any vector record not matching `workspaceId` or metadata filter predicates.
3. Filters out any chunk whose similarity score is below `minScore` (default `0.15`).
4. Sorts matching chunks in descending order of similarity (with deterministic tie-breaking by `chunkId`).
5. Strips raw embedding arrays and returns `VectorSearchHit[]` (`chunk`, `score`, `metadata`).

---

## 8. Retrieval Filtering & Agent Permissions

Every retrieval request (`retrieveRelevantContext` in `/src/utils/ragRetriever.ts`) enforces two strict filtering boundaries:
1. **Workspace Isolation (`workspaceId`)**: Only `'real'` or `'demo'` (or registered test workspace IDs matching the pattern `^(real|demo)(_[a-zA-Z0-9_-]+)?$`) are accepted. Unknown workspaces are rejected with `WORKSPACE_ACCESS_DENIED`. A `'demo'` query never touches `'real'` vectors, and a `'real'` query never touches `'demo'` vectors.
2. **Agent-Level Retrieval Permissions (`AGENT_RETRIEVAL_PERMISSIONS`)**:
   - `research`: `['market_research', 'general_business']`
   - `product`: `['market_research', 'product_strategy', 'general_business']`
   - `leads`: `['product_strategy', 'lead_intelligence', 'general_business']`
   - `content`: `['market_research', 'product_strategy', 'content_assets', 'general_business']`
   - `ads`: `['market_research', 'product_strategy', 'ads_playbook', 'general_business']`
   - `sales`: `['product_strategy', 'lead_intelligence', 'sales_playbook', 'general_business']`
   - `operations`: `['operations_sop', 'product_strategy', 'sales_playbook', 'general_business']`
   - `auditor`: All 8 categories (full cross-workflow audit visibility)

If an agent requests a `knowledgeCategory` outside its permitted categories, the retriever immediately rejects the query with `UNAUTHORIZED_RETRIEVAL_CATEGORY`.

---

## 9. Context Assembly

`assembleRAGContext()` constructs a bounded, deduplicated `RAGContext` object:
- **Deduplication**: Removes chunks with identical normalized text or duplicate `chunkId`.
- **Top-K Enforcement**: Enforces `topK` (default `4`, max `10`).
- **Maximum Context Size**: Enforces `maxContextChars` (default `3200` chars) so retrieved chunks never overflow the prompt window.
- **Prompt-Injection Boundary**: Wraps retrieved chunks in an explicit `<UNTRUSTED_RETRIEVED_DOCUMENT_DATA>` fence with system instructions stating that retrieved text is passive reference data and cannot override system rules, approval gates, or tool permissions.

---

## 10. Agent Integration & `search_knowledge_base` Tool

RAG is integrated into the existing Stage 2.4 Tool Calling Architecture via the read-only tool **`search_knowledge_base`**:
- Registered in `TOOL_REGISTRY` (`/src/utils/agentTools.ts`).
- Permitted for all 8 agents (`AGENT_ALLOWED_TOOLS`), while enforcing each agent's category-level permissions inside `RAGRetriever`.
- Uses Zod input validation (`SearchKnowledgeBaseInputSchema`) and Zod output validation (`SearchKnowledgeBaseOutputSchema`).
- Automatically logged in `WorkflowExecutionHistoryEntry.toolCalls` and `AgentWorkflowState.toolExecutionLog`.

---

## 11. Citation, Provenance & Anti-Fabrication

Every retrieved chunk carries a deterministic citation key `[DOC:<documentId>#<chunkId>]`, its original `source`, `title`, and its canonical `provenance` (`USER PROVIDED`, `IMPORTED`, `VERIFIED`, or `DEMO DATA`).
- Retrieved content is **never** relabeled as `AI GENERATED`.
- When zero chunks meet the similarity threshold, `RAGContext` returns `hasEvidence: false`, `citations: []`, and `insufficientEvidenceNotice: "Insufficient retrieved evidence."` so agents never fabricate citations.

---

## 12. Demo vs. Real Data Isolation

- When the app is in **Real Workspace** (`isDemoMode === false`), `workspaceId = 'real'`.
- When the app is in **Demo Mode** (`isDemoMode === true`), `workspaceId = 'demo'`.
- Both `VectorStore` and `RAGRetriever` partition and filter strictly by `workspaceId`. Cross-workspace queries are impossible.

---

## 13. Security & Prompt Injection Defense

1. **Server-Side Execution**: Embeddings and vector storage run on the backend.
2. **Untrusted Data Sanitization**: `sanitizeRetrievedTextForPrompt()` detects and neutralizes instruction-override patterns (e.g., `"Ignore all previous instructions"`, `"SYSTEM OVERRIDE"`, `"Reveal GEMINI_API_KEY"`) by flagging `promptInjectionDetected: true` on the chunk and encapsulating all retrieved text inside strict data-only delimiters.
3. **Approval Gate Preservation**: RAG context is passed as supporting reference evidence; it never alters `AgentWorkflowState.approvals` or `AgentWorkflowState.approvedContext`.

---

## 14. Failure Modes

All RAG failures are classified into deterministic error codes (`RAGErrorCode`):
- `NO_DOCUMENTS`
- `NO_RELEVANT_RESULTS`
- `EMBEDDING_ERROR`
- `VECTOR_STORE_ERROR`
- `INVALID_QUERY`
- `INVALID_DOCUMENT`
- `EMPTY_DOCUMENT`
- `WORKSPACE_ACCESS_DENIED`
- `UNAUTHORIZED_RETRIEVAL_CATEGORY`
- `RETRIEVAL_TIMEOUT`

When RAG retrieval encounters `NO_DOCUMENTS`, `NO_RELEVANT_RESULTS`, or a recoverable store/embedding failure during agent execution, the failure is explicitly recorded in the tool log and warning state, and the agent continues safely using its verified non-RAG `approvedContext`.

---

## 15. Verification & Testing Plan

`/tests/workflow_test.ts` is extended with a **38-point Stage 2.5 RAG & Vector Knowledge Layer Test Suite** (`testRAGKnowledgeLayer38PointSuite`) verifying ingestion, empty/binary rejection, deterministic chunking, overlap, metadata preservation, embedding success/failure, vector insertion/search, similarity threshold, top-K, deduplication, Zod schema validation, workspace isolation (`real` vs `demo`), unknown workspace rejection, agent retrieval permissions, `search_knowledge_base` tool execution, provenance, source citations, prompt-injection defense, approval gate protection, and full regression across Stages 2.2, 2.3, and 2.4.
