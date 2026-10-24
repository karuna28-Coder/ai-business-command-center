/**
 * STAGE 2.13 — WORKSPACE-SCOPED LRU CACHE & IN-FLIGHT REQUEST DEDUPLICATOR
 *
 * Enforces:
 * - Strict workspace isolation (`workspaceId` prefix on every cache & deduplication key)
 * - Bounded LRU capacity with TTL expiration
 * - Explicit invalidation on business state, approval, RAG, or memory mutations
 * - In-flight promise coalescing to prevent stampedes on identical concurrent requests
 */

import crypto from 'crypto';
import type {
  CacheEntryMetadata,
  CacheNamespace,
  CacheStats,
  DeduplicationStats,
} from './performanceTypes';

const ALL_NAMESPACES: CacheNamespace[] = [
  'business_state',
  'rag_retrieval',
  'memory_retrieval',
  'deterministic_tool',
  'readiness_score',
  'intelligence_summary',
  'api_response',
  'sre_snapshot',
];

interface InternalCacheNode<T = unknown> {
  value: T;
  meta: CacheEntryMetadata;
}

export interface CacheProvider {
  get<T>(workspaceId: string, namespace: CacheNamespace, rawKey: string): T | undefined;
  set<T>(
    workspaceId: string,
    namespace: CacheNamespace,
    rawKey: string,
    value: T,
    options?: { ttlMs?: number; versionTag?: string }
  ): void;
  invalidateKey(workspaceId: string, namespace: CacheNamespace, rawKey: string): boolean;
  invalidateNamespace(workspaceId: string, namespace: CacheNamespace): number;
  invalidateWorkspace(workspaceId: string): number;
  clearAll(): void;
  getStats(): CacheStats;
}

export class WorkspaceScopedLRUCache implements CacheProvider {
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private readonly store = new Map<string, InternalCacheNode>();
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private invalidations = 0;

  constructor(options?: { maxEntries?: number; defaultTtlMs?: number }) {
    this.maxEntries = Math.max(16, Math.min(10000, options?.maxEntries ?? 500));
    this.defaultTtlMs = Math.max(500, options?.defaultTtlMs ?? 60_000);
  }

  public static buildScopedKey(
    workspaceId: string,
    namespace: CacheNamespace,
    rawKey: string
  ): string {
    const safeWs = (workspaceId || 'real').trim();
    return `ws:${safeWs}::ns:${namespace}::k:${rawKey}`;
  }

  public static hashPayload(payload: unknown): string {
    return crypto
      .createHash('sha256')
      .update(JSON.stringify(payload ?? {}))
      .digest('hex')
      .slice(0, 24);
  }

  public get<T>(workspaceId: string, namespace: CacheNamespace, rawKey: string): T | undefined {
    const fullKey = WorkspaceScopedLRUCache.buildScopedKey(workspaceId, namespace, rawKey);
    const node = this.store.get(fullKey);
    if (!node) {
      this.misses += 1;
      return undefined;
    }

    const now = Date.now();
    if (now >= node.meta.expiresAt) {
      this.store.delete(fullKey);
      this.misses += 1;
      return undefined;
    }

    // Refresh LRU order
    this.store.delete(fullKey);
    node.meta.lastAccessedAt = now;
    node.meta.accessCount += 1;
    this.store.set(fullKey, node);
    this.hits += 1;
    return structuredClone(node.value) as T;
  }

  public set<T>(
    workspaceId: string,
    namespace: CacheNamespace,
    rawKey: string,
    value: T,
    options?: { ttlMs?: number; versionTag?: string }
  ): void {
    const fullKey = WorkspaceScopedLRUCache.buildScopedKey(workspaceId, namespace, rawKey);
    const now = Date.now();
    const ttl = Math.max(100, options?.ttlMs ?? this.defaultTtlMs);

    if (this.store.has(fullKey)) {
      this.store.delete(fullKey);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
        this.evictions += 1;
      }
    }

    const serialized = JSON.stringify(value ?? null);
    const meta: CacheEntryMetadata = {
      key: fullKey,
      namespace,
      workspaceId,
      createdAt: now,
      expiresAt: now + ttl,
      lastAccessedAt: now,
      accessCount: 0,
      sizeBytes: Buffer.byteLength(serialized, 'utf8'),
      versionTag: options?.versionTag,
    };

    this.store.set(fullKey, {
      value: structuredClone(value),
      meta,
    });
  }

  public invalidateKey(workspaceId: string, namespace: CacheNamespace, rawKey: string): boolean {
    const fullKey = WorkspaceScopedLRUCache.buildScopedKey(workspaceId, namespace, rawKey);
    const existed = this.store.delete(fullKey);
    if (existed) {
      this.invalidations += 1;
    }
    return existed;
  }

  public invalidateNamespace(workspaceId: string, namespace: CacheNamespace): number {
    const prefix = `ws:${workspaceId.trim()}::ns:${namespace}::`;
    let removed = 0;
    for (const key of Array.from(this.store.keys())) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    this.invalidations += removed;
    return removed;
  }

  public invalidateWorkspace(workspaceId: string): number {
    const prefix = `ws:${workspaceId.trim()}::`;
    let removed = 0;
    for (const key of Array.from(this.store.keys())) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    this.invalidations += removed;
    return removed;
  }

  public clearAll(): void {
    const count = this.store.size;
    this.store.clear();
    this.invalidations += count;
  }

  public getStats(): CacheStats {
    const entriesByNamespace: Record<CacheNamespace, number> = {
      business_state: 0,
      rag_retrieval: 0,
      memory_retrieval: 0,
      deterministic_tool: 0,
      readiness_score: 0,
      intelligence_summary: 0,
      api_response: 0,
      sre_snapshot: 0,
    };

    let totalBytesEstimate = 0;
    const now = Date.now();
    for (const [k, node] of this.store.entries()) {
      if (now >= node.meta.expiresAt) {
        this.store.delete(k);
        continue;
      }
      entriesByNamespace[node.meta.namespace] =
        (entriesByNamespace[node.meta.namespace] || 0) + 1;
      totalBytesEstimate += node.meta.sizeBytes;
    }

    const totalLookups = this.hits + this.misses;
    const hitRatePercent =
      totalLookups > 0 ? Number(((this.hits / totalLookups) * 100).toFixed(2)) : 0;

    for (const ns of ALL_NAMESPACES) {
      entriesByNamespace[ns] = entriesByNamespace[ns] || 0;
    }

    return {
      provider: 'in_memory_lru',
      totalEntries: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      invalidations: this.invalidations,
      hitRatePercent,
      totalBytesEstimate,
      entriesByNamespace,
    };
  }
}

export class RequestDeduplicator {
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private totalRequests = 0;
  private deduplicatedJoins = 0;
  private completedLeaders = 0;
  private failedLeaders = 0;

  public async executeDeduplicated<T>(
    workspaceId: string,
    operationKey: string,
    work: () => Promise<T>
  ): Promise<{ value: T; deduplicated: boolean }> {
    const scopedKey = `ws:${workspaceId.trim()}::op:${operationKey}`;
    this.totalRequests += 1;

    const existing = this.inFlight.get(scopedKey) as Promise<T> | undefined;
    if (existing) {
      this.deduplicatedJoins += 1;
      const val = await existing;
      return { value: structuredClone(val), deduplicated: true };
    }

    const promise = (async () => {
      try {
        const res = await work();
        this.completedLeaders += 1;
        return res;
      } catch (err) {
        this.failedLeaders += 1;
        throw err;
      } finally {
        this.inFlight.delete(scopedKey);
      }
    })();

    this.inFlight.set(scopedKey, promise);
    const value = await promise;
    return { value: structuredClone(value), deduplicated: false };
  }

  public getStats(): DeduplicationStats {
    return {
      inFlightCount: this.inFlight.size,
      totalRequests: this.totalRequests,
      deduplicatedJoins: this.deduplicatedJoins,
      completedLeaders: this.completedLeaders,
      failedLeaders: this.failedLeaders,
    };
  }
}
