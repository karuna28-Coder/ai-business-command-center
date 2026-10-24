/**
 * STAGE 2.13 — PRODUCTION PERFORMANCE, CACHING & IN-FLIGHT DEDUPLICATION SERVICE
 */

import type { CacheNamespace, CacheStats } from './performanceTypes';

interface CacheEntry<T = unknown> {
  key: string;
  workspaceId: string;
  namespace: CacheNamespace;
  value: T;
  expiresAtMs: number;
  createdAtMs: number;
}

export class WorkspaceScopedCache {
  private readonly store = new Map<string, CacheEntry>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private invalidations = 0;

  constructor(maxEntries = 250, defaultTtlMs = 30_000) {
    this.maxEntries = Math.max(10, maxEntries);
    this.defaultTtlMs = Math.max(500, defaultTtlMs);
  }

  private buildKey(workspaceId: string, namespace: CacheNamespace, key: string): string {
    return `${workspaceId}::${namespace}::${key}`;
  }

  public get<T = unknown>(
    workspaceId: string,
    namespace: CacheNamespace,
    key: string
  ): T | null {
    const compositeKey = this.buildKey(workspaceId, namespace, key);
    const entry = this.store.get(compositeKey);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    if (Date.now() > entry.expiresAtMs) {
      this.store.delete(compositeKey);
      this.evictions += 1;
      this.misses += 1;
      return null;
    }
    this.hits += 1;
    return entry.value as T;
  }

  public set<T = unknown>(
    workspaceId: string,
    namespace: CacheNamespace,
    key: string,
    value: T,
    ttlMs?: number
  ): void {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) {
        this.store.delete(oldestKey);
        this.evictions += 1;
      }
    }
    const compositeKey = this.buildKey(workspaceId, namespace, key);
    const now = Date.now();
    this.store.set(compositeKey, {
      key: compositeKey,
      workspaceId,
      namespace,
      value,
      createdAtMs: now,
      expiresAtMs: now + (ttlMs ?? this.defaultTtlMs),
    });
  }

  public invalidateNamespace(workspaceId: string, namespace: CacheNamespace): number {
    const prefix = `${workspaceId}::${namespace}::`;
    let removed = 0;
    for (const k of Array.from(this.store.keys())) {
      if (k.startsWith(prefix)) {
        this.store.delete(k);
        removed += 1;
        this.invalidations += 1;
      }
    }
    return removed;
  }

  public invalidateWorkspace(workspaceId: string): number {
    const prefix = `${workspaceId}::`;
    let removed = 0;
    for (const k of Array.from(this.store.keys())) {
      if (k.startsWith(prefix)) {
        this.store.delete(k);
        removed += 1;
        this.invalidations += 1;
      }
    }
    return removed;
  }

  public getStats(): CacheStats {
    const totalLookups = this.hits + this.misses;
    return {
      totalEntries: this.store.size,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      invalidations: this.invalidations,
      hitRatePercent:
        totalLookups > 0 ? Number(((this.hits / totalLookups) * 100).toFixed(2)) : null,
    };
  }
}

export class ProductionPerformanceService {
  public readonly cache: WorkspaceScopedCache;
  public readonly caches: WorkspaceScopedCache;
  private readonly inFlightMap = new Map<string, Promise<any>>();

  constructor(options?: { maxCacheEntries?: number; defaultCacheTtlMs?: number }) {
    this.cache = new WorkspaceScopedCache(
      options?.maxCacheEntries ?? 250,
      options?.defaultCacheTtlMs ?? 30_000
    );
    this.caches = this.cache;
  }

  public async deduplicateInFlight<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlightMap.get(key);
    if (existing) {
      return existing as Promise<T>;
    }
    const promise = fn().finally(() => {
      this.inFlightMap.delete(key);
    });
    this.inFlightMap.set(key, promise);
    return promise;
  }

  public getSummary() {
    return {
      cache: this.cache.getStats(),
      inFlightCount: this.inFlightMap.size,
      generatedAt: new Date().toISOString(),
    };
  }
}
