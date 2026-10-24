/**
 * STAGE 2.5 — EMBEDDING PROVIDER ABSTRACTION
 *
 * Provides a clean, swappable abstraction (`EmbeddingProvider`) for generating
 * text and document embeddings:
 *   - `GeminiEmbeddingProvider`: Server-side provider backed by Google GenAI SDK
 *     (`ai.models.embedContent` with model `gemini-embedding-2-preview`).
 *     Never exposes API keys to the frontend and never fabricates embeddings on failure.
 *   - `DeterministicSemanticEmbeddingProvider`: Deterministic normalized vector
 *     embedding provider for reproducible testing and local fallback verification.
 *   - `FailingEmbeddingProvider`: Explicit failure simulator for testing
 *     `EMBEDDING_ERROR` handling and atomic ingestion rollback.
 */

import { RAGError } from './ragTypes';
import { EmbeddingVectorSchema } from './ragSchemas';

export interface EmbeddingProvider {
  readonly providerName: string;
  readonly modelName: string;
  readonly dimensions: number;
  embedText(text: string): Promise<number[]>;
  embedDocuments(texts: string[]): Promise<number[][]>;
}

export interface GeminiEmbedContentParams {
  model: string;
  contents: string | string[];
}

export type ServerEmbedContentFn = (params: GeminiEmbedContentParams) => Promise<any>;

/**
 * Normalizes a numeric vector to unit L2 norm (length = 1) for exact cosine similarity.
 */
export function normalizeVectorL2(vec: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    const v = vec[i];
    if (!Number.isFinite(v)) {
      throw new RAGError('EMBEDDING_ERROR', `Non-finite value at index ${i} in embedding vector.`);
    }
    sumSq += v * v;
  }
  const norm = Math.sqrt(sumSq);
  if (norm <= 1e-12) {
    throw new RAGError('EMBEDDING_ERROR', 'Zero-magnitude embedding vector cannot be normalized.');
  }
  return vec.map((v) => Number((v / norm).toFixed(8)));
}

/**
 * Production Server-Side Gemini Embedding Provider using `@google/genai`
 * (`gemini-embedding-2-preview`).
 *
 * Throws `RAGError('EMBEDDING_ERROR', ...)` if the API call fails or returns invalid vectors.
 * Never fabricates fake vectors when Gemini fails.
 */
export class GeminiEmbeddingProvider implements EmbeddingProvider {
  public readonly providerName = 'google-genai';
  public readonly modelName: string;
  public readonly dimensions: number;
  private readonly embedContentFn: ServerEmbedContentFn;
  private readonly batchSize: number;

  constructor(
    embedContentFn: ServerEmbedContentFn,
    options?: {
      modelName?: string;
      dimensions?: number;
      batchSize?: number;
    }
  ) {
    this.embedContentFn = embedContentFn;
    this.modelName = options?.modelName || 'gemini-embedding-2-preview';
    this.dimensions = options?.dimensions || 768;
    this.batchSize = Math.max(1, Math.min(options?.batchSize || 16, 64));
  }

  public async embedText(text: string): Promise<number[]> {
    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (!trimmed) {
      throw new RAGError('EMBEDDING_ERROR', 'Cannot generate embedding for empty text.');
    }

    try {
      const response = await this.embedContentFn({
        model: this.modelName,
        contents: trimmed,
      });

      const values: unknown =
        response?.embeddings?.[0]?.values ??
        response?.embedding?.values ??
        (Array.isArray(response?.values) ? response.values : undefined);

      const parsed = EmbeddingVectorSchema.safeParse(values);
      if (!parsed.success) {
        throw new RAGError(
          'EMBEDDING_ERROR',
          `Invalid embedding vector returned from ${this.modelName}: ${parsed.error.message}`
        );
      }

      return normalizeVectorL2(parsed.data);
    } catch (err: any) {
      if (err instanceof RAGError) throw err;
      throw new RAGError(
        'EMBEDDING_ERROR',
        `Gemini embedding generation failed (${this.modelName}): ${err?.message || String(err)}`
      );
    }
  }

  public async embedDocuments(texts: string[]): Promise<number[][]> {
    if (!Array.isArray(texts) || texts.length === 0) {
      throw new RAGError('EMBEDDING_ERROR', 'Cannot embed an empty document chunk list.');
    }

    const results: number[][] = [];
    for (let i = 0; i < texts.length; i += this.batchSize) {
      const batch = texts.slice(i, i + this.batchSize);
      for (const item of batch) {
        // Sequential or controlled batch embedding; if any chunk fails, abort atomically
        const vec = await this.embedText(item);
        results.push(vec);
      }
    }

    if (results.length !== texts.length) {
      throw new RAGError(
        'EMBEDDING_ERROR',
        `Partial embedding failure: expected ${texts.length} vectors, received ${results.length}.`
      );
    }

    return results;
  }
}

/**
 * Deterministic Semantic Embedding Provider (64-dimensional L2-normalized feature hashing
 * + semantic domain anchor projection).
 *
 * Used for deterministic testing and local server execution when external API calls
 * are not active. Produces consistent, cosine-comparable vectors where semantically
 * related business texts share high cosine similarity.
 */
export class DeterministicSemanticEmbeddingProvider implements EmbeddingProvider {
  public readonly providerName = 'deterministic-semantic-embedder';
  public readonly modelName = 'deterministic-b2b-embedding-64d';
  public readonly dimensions = 64;

  private static readonly DOMAIN_CONCEPT_CLUSTERS: string[][] = [
    ['market', 'research', 'competitor', 'gap', 'demand', 'trend', 'industry', 'benchmark', 'verdict'],
    ['product', 'offer', 'pricing', 'price', 'tier', 'deliverable', 'sla', 'package', 'retainer', 'setup', '2500', '500'],
    ['lead', 'prospect', 'icp', 'boolean', 'linkedin', 'clutch', 'crm', 'qualification', 'sourcing', 'buyer'],
    ['content', 'calendar', 'hook', 'carousel', 'post', 'video', 'newsletter', 'organic', 'authority'],
    ['ads', 'campaign', 'budget', 'roas', 'ctr', 'cpc', 'cpl', 'cpa', 'meta', 'creative', 'experiment', 'spend'],
    ['sales', 'outreach', 'objection', 'discovery', 'follow', 'pipeline', 'deal', 'conversion', 'pilot', 'call'],
    ['operations', 'task', 'blocker', 'milestone', 'velocity', 'sprint', 'deadline', 'dependency', 'owner', 'kpi'],
    ['audit', 'contradiction', 'feasibility', 'compliance', 'risk', 'verification', 'evidence', 'provenance'],
  ];

  private static readonly STOP_WORDS = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
    'have', 'has', 'had', 'not', 'but', 'you', 'your', 'our', 'can', 'will',
    'into', 'about', 'their', 'they', 'them', 'what', 'when', 'where', 'which',
  ]);

  public async embedText(text: string): Promise<number[]> {
    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (!trimmed) {
      throw new RAGError('EMBEDDING_ERROR', 'Cannot embed empty or whitespace-only text.');
    }

    const vector = new Array<number>(this.dimensions).fill(0);
    const cleaned = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9$%\s_-]/g, ' ');
    const rawTokens = cleaned
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !DeterministicSemanticEmbeddingProvider.STOP_WORDS.has(t));

    if (rawTokens.length === 0) {
      // Fallback character-level trigram hashing for symbolic strings
      for (let i = 0; i < trimmed.length; i++) {
        const code = trimmed.charCodeAt(i);
        vector[code % this.dimensions] += 1;
      }
      return normalizeVectorL2(vector);
    }

    // 1. Dimensions 0..15: Semantic domain concept cluster activations
    for (let c = 0; c < DeterministicSemanticEmbeddingProvider.DOMAIN_CONCEPT_CLUSTERS.length; c++) {
      const keywords = DeterministicSemanticEmbeddingProvider.DOMAIN_CONCEPT_CLUSTERS[c];
      let hits = 0;
      for (const tok of rawTokens) {
        if (keywords.some((kw) => tok.includes(kw) || kw.includes(tok))) {
          hits += 1;
        }
      }
      vector[c * 2] += hits * 2.5;
      vector[c * 2 + 1] += Math.min(hits, 4) * 1.5;
    }

    // 2. Dimensions 16..63: Signed FNV-1a unigram + bigram + stem feature hashing
    const hashToken = (str: string, seed: number): number => {
      let h = seed ^ 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    };

    for (let i = 0; i < rawTokens.length; i++) {
      const tok = rawTokens[i];
      // Stem approximation (first 5 chars for longer words)
      const stem = tok.length > 5 ? tok.slice(0, 5) : tok;

      const h1 = hashToken(tok, 17);
      const h2 = hashToken(stem, 31);
      const dim1 = 16 + (h1 % 48);
      const dim2 = 16 + (h2 % 48);
      const sign1 = (h1 & 1) === 0 ? 1 : -1;
      const sign2 = (h2 & 1) === 0 ? 1 : -1;

      vector[dim1] += sign1 * 1.8;
      vector[dim2] += sign2 * 1.4;

      // Bigram feature
      if (i + 1 < rawTokens.length) {
        const bigram = `${stem}_${rawTokens[i + 1].slice(0, 5)}`;
        const hb = hashToken(bigram, 53);
        const dimB = 16 + (hb % 48);
        vector[dimB] += ((hb & 1) === 0 ? 1 : -1) * 1.1;
      }
    }

    // Ensure non-zero norm
    const allZero = vector.every((v) => Math.abs(v) <= 1e-9);
    if (allZero) {
      vector[0] = 1;
    }

    return normalizeVectorL2(vector);
  }

  public async embedDocuments(texts: string[]): Promise<number[][]> {
    if (!Array.isArray(texts) || texts.length === 0) {
      throw new RAGError('EMBEDDING_ERROR', 'Cannot embed an empty list of documents.');
    }
    const vectors: number[][] = [];
    for (const t of texts) {
      vectors.push(await this.embedText(t));
    }
    return vectors;
  }
}

/**
 * Explicit Failing Embedding Provider for testing EMBEDDING_ERROR handling.
 */
export class FailingEmbeddingProvider implements EmbeddingProvider {
  public readonly providerName = 'failing-embedder';
  public readonly modelName = 'simulated-failure-model';
  public readonly dimensions = 64;
  private readonly failureMessage: string;

  constructor(failureMessage = 'Simulated embedding API failure (HTTP 503)') {
    this.failureMessage = failureMessage;
  }

  public async embedText(_text: string): Promise<number[]> {
    throw new RAGError('EMBEDDING_ERROR', this.failureMessage);
  }

  public async embedDocuments(_texts: string[]): Promise<number[][]> {
    throw new RAGError('EMBEDDING_ERROR', this.failureMessage);
  }
}
