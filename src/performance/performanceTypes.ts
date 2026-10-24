/**
 * STAGE 2.13 — PERFORMANCE, CACHING & CONCURRENCY TYPES
 */

export type CacheNamespace =
  | 'business_state'
  | 'rag_query'
  | 'memory_context'
  | 'agent_output'
  | 'sre_summary';

export interface CacheStats {
  totalEntries: number;
  hits: number;
  misses: number;
  evictions: number;
  invalidations: number;
  hitRatePercent: number | null;
}
