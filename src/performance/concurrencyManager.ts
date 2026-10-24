/**
 * STAGE 2.13 — BOUNDED CONCURRENCY MANAGER & WORKLOAD SEMAPHORES
 *
 * Prevents resource exhaustion under spikes of concurrent agent workflows,
 * Gemini API requests, RAG retrievals, or evaluation runs.
 */

import type {
  ConcurrencyPoolConfig,
  ConcurrencyPoolName,
  ConcurrencyPoolStats,
  LatencyHistogram,
} from './performanceTypes';

export class ConcurrencyLimitError extends Error {
  public readonly code: 'CONCURRENCY_QUEUE_FULL' | 'CONCURRENCY_QUEUE_TIMEOUT';
  public readonly poolName: ConcurrencyPoolName;
  public readonly retryable = true;

  constructor(
    code: 'CONCURRENCY_QUEUE_FULL' | 'CONCURRENCY_QUEUE_TIMEOUT',
    poolName: ConcurrencyPoolName,
    message: string
  ) {
    super(`[${code}:${poolName}] ${message}`);
    this.name = 'ConcurrencyLimitError';
    this.code = code;
    this.poolName = poolName;
  }
}

interface QueuedWaiter {
  enqueuedAt: number;
  resolve: (release: () => void) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class BoundedSemaphorePool {
  private readonly config: ConcurrencyPoolConfig;
  private activeCount = 0;
  private maxObservedConcurrency = 0;
  private totalExecuted = 0;
  private totalRejectedQueueFull = 0;
  private totalTimedOutInQueue = 0;
  private totalWaitMs = 0;
  private readonly queue: QueuedWaiter[] = [];

  constructor(config: ConcurrencyPoolConfig) {
    this.config = {
      ...config,
      maxConcurrent: Math.max(1, config.maxConcurrent),
      maxQueueDepth: Math.max(0, config.maxQueueDepth),
      queueTimeoutMs: Math.max(10, config.queueTimeoutMs),
    };
  }

  public async acquire(customTimeoutMs?: number): Promise<() => void> {
    if (this.activeCount < this.config.maxConcurrent) {
      return this.grantSlot(0);
    }

    if (this.queue.length >= this.config.maxQueueDepth) {
      this.totalRejectedQueueFull += 1;
      throw new ConcurrencyLimitError(
        'CONCURRENCY_QUEUE_FULL',
        this.config.poolName,
        `Pool "${this.config.poolName}" queue depth (${this.config.maxQueueDepth}) exceeded.`
      );
    }

    const timeoutMs = Math.max(10, customTimeoutMs ?? this.config.queueTimeoutMs);
    const enqueuedAt = performance.now();

    return new Promise<() => void>((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.queue.findIndex((q) => q.timer === timer);
        if (idx !== -1) {
          this.queue.splice(idx, 1);
        }
        this.totalTimedOutInQueue += 1;
        reject(
          new ConcurrencyLimitError(
            'CONCURRENCY_QUEUE_TIMEOUT',
            this.config.poolName,
            `Timed out waiting ${timeoutMs}ms for concurrency slot in pool "${this.config.poolName}".`
          )
        );
      }, timeoutMs);

      this.queue.push({ enqueuedAt, resolve, reject, timer });
    });
  }

  private grantSlot(waitMs: number): () => void {
    this.activeCount += 1;
    if (this.activeCount > this.maxObservedConcurrency) {
      this.maxObservedConcurrency = this.activeCount;
    }
    this.totalExecuted += 1;
    this.totalWaitMs += waitMs;

    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activeCount = Math.max(0, this.activeCount - 1);
      if (this.queue.length > 0) {
        const next = this.queue.shift()!;
        clearTimeout(next.timer);
        const waited = Math.max(0, performance.now() - next.enqueuedAt);
        next.resolve(this.grantSlot(waited));
      }
    };
  }

  public async run<T>(work: () => Promise<T> | T, customTimeoutMs?: number): Promise<T> {
    const release = await this.acquire(customTimeoutMs);
    try {
      return await work();
    } finally {
      release();
    }
  }

  public getStats(): ConcurrencyPoolStats {
    return {
      poolName: this.config.poolName,
      activeCount: this.activeCount,
      queuedCount: this.queue.length,
      maxConcurrent: this.config.maxConcurrent,
      maxQueueDepth: this.config.maxQueueDepth,
      totalExecuted: this.totalExecuted,
      totalRejectedQueueFull: this.totalRejectedQueueFull,
      totalTimedOutInQueue: this.totalTimedOutInQueue,
      avgWaitMs:
        this.totalExecuted > 0
          ? Number((this.totalWaitMs / this.totalExecuted).toFixed(2))
          : 0,
      maxObservedConcurrency: this.maxObservedConcurrency,
    };
  }
}

export class ConcurrencyManager {
  private readonly pools: Record<ConcurrencyPoolName, BoundedSemaphorePool>;

  constructor(overrides?: Partial<Record<ConcurrencyPoolName, Partial<ConcurrencyPoolConfig>>>) {
    const defaults: Record<ConcurrencyPoolName, ConcurrencyPoolConfig> = {
      agent_execution: {
        poolName: 'agent_execution',
        maxConcurrent: 4,
        maxQueueDepth: 24,
        queueTimeoutMs: 15_000,
      },
      gemini_llm: {
        poolName: 'gemini_llm',
        maxConcurrent: 4,
        maxQueueDepth: 20,
        queueTimeoutMs: 15_000,
      },
      rag_retrieval: {
        poolName: 'rag_retrieval',
        maxConcurrent: 8,
        maxQueueDepth: 40,
        queueTimeoutMs: 5_000,
      },
      tool_execution: {
        poolName: 'tool_execution',
        maxConcurrent: 12,
        maxQueueDepth: 60,
        queueTimeoutMs: 5_000,
      },
      evaluation_runner: {
        poolName: 'evaluation_runner',
        maxConcurrent: 2,
        maxQueueDepth: 8,
        queueTimeoutMs: 20_000,
      },
      database_write: {
        poolName: 'database_write',
        maxConcurrent: 8,
        maxQueueDepth: 50,
        queueTimeoutMs: 5_000,
      },
    };

    this.pools = {
      agent_execution: new BoundedSemaphorePool({
        ...defaults.agent_execution,
        ...(overrides?.agent_execution || {}),
      }),
      gemini_llm: new BoundedSemaphorePool({
        ...defaults.gemini_llm,
        ...(overrides?.gemini_llm || {}),
      }),
      rag_retrieval: new BoundedSemaphorePool({
        ...defaults.rag_retrieval,
        ...(overrides?.rag_retrieval || {}),
      }),
      tool_execution: new BoundedSemaphorePool({
        ...defaults.tool_execution,
        ...(overrides?.tool_execution || {}),
      }),
      evaluation_runner: new BoundedSemaphorePool({
        ...defaults.evaluation_runner,
        ...(overrides?.evaluation_runner || {}),
      }),
      database_write: new BoundedSemaphorePool({
        ...defaults.database_write,
        ...(overrides?.database_write || {}),
      }),
    };
  }

  public getPool(poolName: ConcurrencyPoolName): BoundedSemaphorePool {
    return this.pools[poolName];
  }

  public async runInPool<T>(
    poolName: ConcurrencyPoolName,
    work: () => Promise<T> | T,
    timeoutMs?: number
  ): Promise<T> {
    return this.pools[poolName].run(work, timeoutMs);
  }

  public getAllPoolStats(): Record<ConcurrencyPoolName, ConcurrencyPoolStats> {
    return {
      agent_execution: this.pools.agent_execution.getStats(),
      gemini_llm: this.pools.gemini_llm.getStats(),
      rag_retrieval: this.pools.rag_retrieval.getStats(),
      tool_execution: this.pools.tool_execution.getStats(),
      evaluation_runner: this.pools.evaluation_runner.getStats(),
      database_write: this.pools.database_write.getStats(),
    };
  }
}

export class LatencyTracker {
  private readonly samples = new Map<string, number[]>();
  private readonly maxSamplesPerOp: number;

  constructor(maxSamplesPerOp = 500) {
    this.maxSamplesPerOp = Math.max(20, maxSamplesPerOp);
  }

  public record(operation: string, durationMs: number): void {
    const cleanDuration = Math.max(0, Number(durationMs) || 0);
    let list = this.samples.get(operation);
    if (!list) {
      list = [];
      this.samples.set(operation, list);
    }
    list.push(cleanDuration);
    if (list.length > this.maxSamplesPerOp) {
      list.shift();
    }
  }

  public getHistogram(operation: string): LatencyHistogram {
    const list = this.samples.get(operation) || [];
    if (list.length === 0) {
      return {
        operation,
        sampleCount: 0,
        minMs: 0,
        maxMs: 0,
        avgMs: 0,
        p50Ms: 0,
        p95Ms: 0,
        p99Ms: 0,
      };
    }

    const sorted = [...list].sort((a, b) => a - b);
    const sum = sorted.reduce((acc, v) => acc + v, 0);
    const pct = (p: number) => {
      const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
      return Number(sorted[idx].toFixed(2));
    };

    return {
      operation,
      sampleCount: sorted.length,
      minMs: Number(sorted[0].toFixed(2)),
      maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
      avgMs: Number((sum / sorted.length).toFixed(2)),
      p50Ms: pct(50),
      p95Ms: pct(95),
      p99Ms: pct(99),
    };
  }

  public getAllHistograms(): Record<string, LatencyHistogram> {
    const out: Record<string, LatencyHistogram> = {};
    for (const op of this.samples.keys()) {
      out[op] = this.getHistogram(op);
    }
    return out;
  }

  public reset(): void {
    this.samples.clear();
  }
}
