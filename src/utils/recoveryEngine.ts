/**
 * STAGE 2.10 — RETRY, TIMEOUT, RECOVERY & CIRCUIT BREAKER ENGINE
 */

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class RecoveryEngine {
  private circuitState: CircuitState = 'CLOSED';
  private consecutiveFailures = 0;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private openedAtMs = 0;

  constructor(options?: { failureThreshold?: number; resetTimeoutMs?: number }) {
    this.failureThreshold = options?.failureThreshold ?? 4;
    this.resetTimeoutMs = options?.resetTimeoutMs ?? 15_000;
  }

  public getCircuitState(): CircuitState {
    if (
      this.circuitState === 'OPEN' &&
      Date.now() - this.openedAtMs >= this.resetTimeoutMs
    ) {
      this.circuitState = 'HALF_OPEN';
    }
    return this.circuitState;
  }

  public resetCircuit(): void {
    this.circuitState = 'CLOSED';
    this.consecutiveFailures = 0;
    this.openedAtMs = 0;
  }

  public async executeWithResilience<T>(
    operationName: string,
    fn: (attempt: number) => Promise<T>,
    options?: {
      maxAttempts?: number;
      baseDelayMs?: number;
      timeoutMs?: number;
      fallbackFn?: (error: Error) => Promise<T> | T;
    }
  ): Promise<{
    result: T;
    attemptsMade: number;
    fallbackUsed: boolean;
    durationMs: number;
  }> {
    const startMs = Date.now();
    const maxAttempts = Math.max(1, options?.maxAttempts ?? 3);
    const baseDelayMs = Math.max(10, options?.baseDelayMs ?? 30);
    const timeoutMs = Math.max(100, options?.timeoutMs ?? 10_000);

    if (this.getCircuitState() === 'OPEN') {
      const openErr = new Error(`Circuit breaker is OPEN for '${operationName}'`);
      if (options?.fallbackFn) {
        const fb = await Promise.resolve(options.fallbackFn(openErr));
        return {
          result: fb,
          attemptsMade: 0,
          fallbackUsed: true,
          durationMs: Math.max(1, Date.now() - startMs),
        };
      }
      throw openErr;
    }

    let lastError: Error = new Error(`Operation '${operationName}' failed`);
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let timer: ReturnType<typeof setTimeout> | null = null;
      try {
        const timeoutPromise = new Promise<T>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Operation '${operationName}' timed out after ${timeoutMs}ms`)),
            timeoutMs
          );
        });
        const res = await Promise.race([fn(attempt), timeoutPromise]);
        this.consecutiveFailures = 0;
        this.circuitState = 'CLOSED';
        return {
          result: res,
          attemptsMade: attempt,
          fallbackUsed: false,
          durationMs: Math.max(1, Date.now() - startMs),
        };
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
        this.consecutiveFailures += 1;
        if (this.consecutiveFailures >= this.failureThreshold) {
          this.circuitState = 'OPEN';
          this.openedAtMs = Date.now();
        }
        if (attempt < maxAttempts) {
          const delay = baseDelayMs * Math.pow(2, attempt - 1);
          await new Promise((r) => setTimeout(r, Math.min(150, delay)));
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    if (options?.fallbackFn) {
      const fb = await Promise.resolve(options.fallbackFn(lastError));
      return {
        result: fb,
        attemptsMade: maxAttempts,
        fallbackUsed: true,
        durationMs: Math.max(1, Date.now() - startMs),
      };
    }

    throw lastError;
  }
}

export const globalRecoveryEngine = new RecoveryEngine();
