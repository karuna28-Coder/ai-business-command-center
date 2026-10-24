/**
 * STAGE 2.10 — PRODUCTION SERVER HARDENING, HEALTH/READINESS, LOGGING & GRACEFUL SHUTDOWN
 *
 * Provides:
 * - Structured API Error Envelope (no stack-trace or secret leakage)
 * - Structured Production Logger integrated with Stage 2.8 secret redaction
 * - Request ID / Correlation ID & Trace ID propagation
 * - Security Headers, CORS enforcement, Path Traversal guard, Request Timeouts
 * - Deterministic Health (/api/health) and Readiness (/api/ready) checks
 * - Graceful Shutdown Manager (SIGTERM / SIGINT) with bounded drain timeout
 */

import type { Request, Response, NextFunction } from 'express';
import type { Server } from 'http';
import { z } from 'zod';
import {
  type AppEnvironmentConfig,
  getEnvironmentConfig,
  loadEnvironmentConfig,
  sanitizeConfigForDiagnostics,
} from '../config/environment';
import { STAGE_ORDER } from './agentOrchestrator';
import { AGENT_RESPONSE_SCHEMAS } from './agentSchemas';
import { TOOL_REGISTRY } from './agentTools';
import { hasPathTraversalSequence } from './apiValidation';
import { getDefaultMemorySystem } from './memoryRetriever';
import {
  getDefaultObservabilityTracker,
  redactSensitiveData,
  redactSensitiveString,
} from './observability';
import {
  describeStatePersistenceArchitecture,
  getDefaultPersistenceProvider,
  type PersistenceProvider,
} from './persistenceProvider';
import { getDefaultRAGSystem } from './ragRetriever';
import { getDefaultRecoveryEngine } from './recoveryEngine';

// ============================================================================
// 1. STRUCTURED API ERROR CONTRACT
// ============================================================================

export const StructuredApiErrorObjectSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  requestId: z.string().min(1),
  traceId: z.string().optional(),
  retryable: z.boolean(),
});

export const StructuredApiErrorResponseSchema = z.object({
  success: z.literal(false),
  error: StructuredApiErrorObjectSchema,
  errorCode: z.string().min(1),
  errorMessage: z.string().min(1),
  requestId: z.string().min(1),
  timestamp: z.string().min(1),
});

export type StructuredApiErrorObject = z.infer<typeof StructuredApiErrorObjectSchema>;
export type StructuredApiErrorResponse = z.infer<typeof StructuredApiErrorResponseSchema>;

/**
 * Sanitizes an error message so stack traces, filesystem paths, and secrets
 * are never exposed to API consumers.
 */
export function sanitizeSafeErrorMessage(rawMessage: unknown): string {
  const str =
    typeof rawMessage === 'string'
      ? rawMessage
      : rawMessage instanceof Error
      ? rawMessage.message
      : String(rawMessage || 'An unexpected error occurred.');

  // Strip stack trace lines ("    at ...")
  const withoutStack = str
    .split('\n')
    .filter((line) => !/^\s*at\s+/.test(line))
    .join(' ')
    .trim();

  // Strip absolute Unix and Windows filesystem paths
  const withoutPaths = withoutStack
    .replace(/(?:\/[a-zA-Z0-9._-]+){2,}\/[a-zA-Z0-9._-]+\.[a-zA-Z0-9]+/g, '[REDACTED_PATH]')
    .replace(/[A-Za-z]:\\(?:[^\\/:*?"<>|\r\n]+\\)+[^\\/:*?"<>|\r\n]*/g, '[REDACTED_PATH]');

  // Redact API keys, Bearer tokens, and credentials via Stage 2.8 redactor
  const redacted = redactSensitiveString(withoutPaths);
  return redacted.slice(0, 500) || 'An unexpected error occurred.';
}

let requestSequenceCounter = 0;

export function generateRequestId(): string {
  requestSequenceCounter += 1;
  return `req_${Date.now()}_${requestSequenceCounter}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createStructuredApiError(params: {
  code: string;
  message: string;
  requestId?: string;
  traceId?: string;
  retryable?: boolean;
}): StructuredApiErrorResponse {
  const requestId = params.requestId || generateRequestId();
  const safeMessage = sanitizeSafeErrorMessage(params.message);
  const safeCode = (params.code || 'INTERNAL_SERVER_ERROR').trim().toUpperCase();
  const retryable = Boolean(params.retryable);

  return {
    success: false,
    error: {
      code: safeCode,
      message: safeMessage,
      requestId,
      ...(params.traceId ? { traceId: params.traceId } : {}),
      retryable,
    },
    errorCode: safeCode,
    errorMessage: safeMessage,
    requestId,
    timestamp: new Date().toISOString(),
  };
}

export function sendStructuredError(
  res: Response,
  statusCode: number,
  params: {
    code: string;
    message: string;
    requestId?: string;
    traceId?: string;
    retryable?: boolean;
    extraFields?: Record<string, unknown>;
  }
): Response {
  const reqId =
    params.requestId ||
    (res.locals && typeof res.locals.requestId === 'string' ? res.locals.requestId : undefined) ||
    generateRequestId();
  const traceId =
    params.traceId ||
    (res.locals && typeof res.locals.traceId === 'string' ? res.locals.traceId : undefined);

  const payload = createStructuredApiError({
    code: params.code,
    message: params.message,
    requestId: reqId,
    traceId,
    retryable: params.retryable,
  });

  if (!res.headersSent) {
    res.setHeader('X-Request-Id', reqId);
    if (traceId) {
      res.setHeader('X-Trace-Id', traceId);
    }
  }

  return res.status(statusCode).json({
    ...payload,
    ...(params.extraFields ? redactSensitiveData(params.extraFields) : {}),
  });
}

// ============================================================================
// 2. STRUCTURED PRODUCTION LOGGER (WITH STAGE 2.8 SECRET REDACTION)
// ============================================================================

export interface StructuredLogEntry {
  timestamp: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  service: string;
  environment: string;
  requestId?: string;
  traceId?: string;
  workspaceId?: string;
  agentId?: string;
  operation: string;
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  status: 'OK' | 'ERROR' | 'WARN' | 'SHUTDOWN' | 'STARTUP';
  errorCode?: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export class ProductionLogger {
  private readonly maxEntries: number;
  private readonly entries: StructuredLogEntry[] = [];
  private consoleOutputEnabled: boolean;

  constructor(options?: { maxEntries?: number; consoleOutputEnabled?: boolean }) {
    this.maxEntries = Math.max(20, options?.maxEntries ?? 500);
    this.consoleOutputEnabled = options?.consoleOutputEnabled ?? false;
  }

  public setConsoleOutputEnabled(enabled: boolean): void {
    this.consoleOutputEnabled = enabled;
  }

  public log(
    entry: Omit<StructuredLogEntry, 'timestamp' | 'service' | 'environment'> & {
      timestamp?: string;
      service?: string;
      environment?: string;
    }
  ): StructuredLogEntry {
    const cfg = getEnvironmentConfig();
    const sanitizedMessage = sanitizeSafeErrorMessage(entry.message);
    const sanitizedMetadata = entry.metadata
      ? (redactSensitiveData(entry.metadata) as Record<string, unknown>)
      : undefined;

    const record: StructuredLogEntry = {
      timestamp: entry.timestamp || new Date().toISOString(),
      level: entry.level,
      service: entry.service || cfg.serviceName,
      environment: entry.environment || cfg.nodeEnv,
      ...(entry.requestId ? { requestId: entry.requestId } : {}),
      ...(entry.traceId ? { traceId: entry.traceId } : {}),
      ...(entry.workspaceId ? { workspaceId: entry.workspaceId } : {}),
      ...(entry.agentId ? { agentId: entry.agentId } : {}),
      operation: entry.operation,
      ...(entry.method ? { method: entry.method } : {}),
      ...(entry.path ? { path: redactSensitiveString(entry.path) } : {}),
      ...(entry.statusCode !== undefined ? { statusCode: entry.statusCode } : {}),
      ...(entry.durationMs !== undefined ? { durationMs: entry.durationMs } : {}),
      status: entry.status,
      ...(entry.errorCode ? { errorCode: entry.errorCode } : {}),
      message: sanitizedMessage,
      ...(sanitizedMetadata ? { metadata: sanitizedMetadata } : {}),
    };

    this.entries.unshift(record);
    if (this.entries.length > this.maxEntries) {
      this.entries.length = this.maxEntries;
    }

    if (this.consoleOutputEnabled) {
      const line = JSON.stringify(record);
      if (record.level === 'error') {
        console.error(line);
      } else if (record.level === 'warn') {
        console.warn(line);
      } else {
        console.log(line);
      }
    }

    return record;
  }

  public getRecentLogs(limit = 100): StructuredLogEntry[] {
    return this.entries.slice(0, Math.max(1, limit));
  }

  public clear(): void {
    this.entries.length = 0;
  }
}

let defaultLogger: ProductionLogger | null = null;

export function getDefaultProductionLogger(): ProductionLogger {
  if (!defaultLogger) {
    defaultLogger = new ProductionLogger({ maxEntries: 500, consoleOutputEnabled: false });
  }
  return defaultLogger;
}

// ============================================================================
// 3. GRACEFUL SHUTDOWN COORDINATOR (SIGTERM / SIGINT)
// ============================================================================

export interface ShutdownResult {
  signal: string;
  shuttingDown: boolean;
  drainedCleanly: boolean;
  timedOut: boolean;
  activeRequestsAtStart: number;
  remainingRequestsAtExit: number;
  durationMs: number;
  flushedSubsystems: string[];
  startedAt: string;
  completedAt: string;
}

export class GracefulShutdownManager {
  private shuttingDown = false;
  private activeRequests = new Set<string>();
  private drainWaiters: Array<() => void> = [];
  private shutdownPromise: Promise<ShutdownResult> | null = null;
  private readonly defaultTimeoutMs: number;
  private readonly onFlushCallbacks: Array<() => Promise<void> | void> = [];

  constructor(options?: { timeoutMs?: number }) {
    this.defaultTimeoutMs = Math.max(20, options?.timeoutMs ?? 10000);
  }

  public isShuttingDown(): boolean {
    return this.shuttingDown;
  }

  public getActiveRequestCount(): number {
    return this.activeRequests.size;
  }

  public registerFlushCallback(cb: () => Promise<void> | void): void {
    this.onFlushCallbacks.push(cb);
  }

  public onRequestStart(requestId: string): boolean {
    if (this.shuttingDown) {
      return false;
    }
    this.activeRequests.add(requestId);
    return true;
  }

  public onRequestEnd(requestId: string): void {
    this.activeRequests.delete(requestId);
    if (this.activeRequests.size === 0 && this.drainWaiters.length > 0) {
      const waiters = this.drainWaiters.splice(0, this.drainWaiters.length);
      for (const w of waiters) {
        w();
      }
    }
  }

  public async initiateShutdown(
    signal: 'SIGTERM' | 'SIGINT' | 'MANUAL' = 'SIGTERM',
    options?: {
      timeoutMs?: number;
      server?: Server | null;
      persistenceProvider?: PersistenceProvider;
    }
  ): Promise<ShutdownResult> {
    if (this.shutdownPromise) {
      return this.shutdownPromise;
    }

    this.shuttingDown = true;
    const startedAtMs = Date.now();
    const startedAt = new Date(startedAtMs).toISOString();
    const activeRequestsAtStart = this.activeRequests.size;
    const timeoutMs = Math.max(20, options?.timeoutMs ?? this.defaultTimeoutMs);
    const logger = getDefaultProductionLogger();

    logger.log({
      level: 'info',
      operation: 'server.shutdown.start',
      status: 'SHUTDOWN',
      message: `Received ${signal}; stopping new requests and draining ${activeRequestsAtStart} active operation(s).`,
      metadata: { signal, activeRequestsAtStart, timeoutMs },
    });

    this.shutdownPromise = (async (): Promise<ShutdownResult> => {
      let timedOut = false;

      if (this.activeRequests.size > 0) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(() => {
            timedOut = true;
            resolve();
          }, timeoutMs);

          this.drainWaiters.push(() => {
            clearTimeout(timer);
            resolve();
          });
        });
      }

      const flushedSubsystems: string[] = [];

      // 1. Flush persistence provider
      try {
        const provider = options?.persistenceProvider || getDefaultPersistenceProvider();
        provider.flush();
        flushedSubsystems.push('persistence');
      } catch {
        // Ignore flush error during shutdown
      }

      // 2. Record observability & recovery flush marker
      try {
        const tracker = getDefaultObservabilityTracker();
        for (const ws of ['real', 'demo', 'demo_eval_sandbox'] as const) {
          tracker.getObservabilitySummary(ws);
        }
        flushedSubsystems.push('observability');
      } catch {
        // Ignore
      }

      try {
        const recovery = getDefaultRecoveryEngine();
        for (const ws of ['real', 'demo', 'demo_eval_sandbox'] as const) {
          recovery.getWorkspaceRecoverySummary(ws);
        }
        flushedSubsystems.push('recovery');
      } catch {
        // Ignore
      }

      // 3. Execute custom registered flush hooks
      for (const cb of this.onFlushCallbacks) {
        try {
          await cb();
        } catch {
          // Ignore hook error
        }
      }

      // 4. Close HTTP server if provided
      if (options?.server) {
        await new Promise<void>((resolve) => {
          try {
            options.server!.close(() => resolve());
          } catch {
            resolve();
          }
        });
        flushedSubsystems.push('http_server');
      }

      const completedAtMs = Date.now();
      const completedAt = new Date(completedAtMs).toISOString();
      const durationMs = Math.max(0, completedAtMs - startedAtMs);
      const remainingRequestsAtExit = this.activeRequests.size;
      const drainedCleanly = !timedOut && remainingRequestsAtExit === 0;

      logger.log({
        level: timedOut ? 'warn' : 'info',
        operation: 'server.shutdown.complete',
        status: 'SHUTDOWN',
        durationMs,
        message: drainedCleanly
          ? `Graceful shutdown completed cleanly in ${durationMs}ms.`
          : `Shutdown completed after timeout (${durationMs}ms) with ${remainingRequestsAtExit} remaining request(s).`,
        metadata: {
          signal,
          drainedCleanly,
          timedOut,
          activeRequestsAtStart,
          remainingRequestsAtExit,
          flushedSubsystems,
        },
      });

      return {
        signal,
        shuttingDown: true,
        drainedCleanly,
        timedOut,
        activeRequestsAtStart,
        remainingRequestsAtExit,
        durationMs,
        flushedSubsystems,
        startedAt,
        completedAt,
      };
    })();

    return this.shutdownPromise;
  }

  public resetForTesting(): void {
    this.shuttingDown = false;
    this.activeRequests.clear();
    this.drainWaiters.length = 0;
    this.shutdownPromise = null;
  }
}

let defaultShutdownManager: GracefulShutdownManager | null = null;

export function getDefaultShutdownManager(): GracefulShutdownManager {
  if (!defaultShutdownManager) {
    defaultShutdownManager = new GracefulShutdownManager();
  }
  return defaultShutdownManager;
}

// ============================================================================
// 4. HEALTH (/api/health) & READINESS (/api/ready) EVALUATORS
// ============================================================================

export const HealthResponseSchema = z.object({
  status: z.enum(['ok', 'shutting_down']),
  service: z.string().min(1),
  version: z.string().min(1),
  environment: z.enum(['development', 'production', 'test']),
  timestamp: z.string().min(1),
  uptimeSeconds: z.number().min(0),
  requestId: z.string().min(1),
  hasApiKey: z.boolean(),
});

export type HealthResponsePayload = z.infer<typeof HealthResponseSchema>;

export const ReadinessComponentStatusSchema = z.object({
  status: z.enum(['ready', 'degraded', 'not_ready']),
  healthy: z.boolean(),
  details: z.record(z.string(), z.unknown()).optional(),
});

export const ReadinessResponseSchema = z.object({
  status: z.enum(['ready', 'degraded', 'not_ready']),
  ready: z.boolean(),
  service: z.string().min(1),
  version: z.string().min(1),
  environment: z.enum(['development', 'production', 'test']),
  timestamp: z.string().min(1),
  requestId: z.string().min(1),
  components: z.object({
    api: ReadinessComponentStatusSchema,
    configuration: ReadinessComponentStatusSchema,
    orchestrator: ReadinessComponentStatusSchema,
    persistence: ReadinessComponentStatusSchema,
    rag: ReadinessComponentStatusSchema,
    memory: ReadinessComponentStatusSchema,
    observability: ReadinessComponentStatusSchema,
    recovery: ReadinessComponentStatusSchema,
    geminiConfiguration: ReadinessComponentStatusSchema,
  }),
  persistenceArchitecture: z.array(z.record(z.string(), z.unknown())).optional(),
});

export type ReadinessResponsePayload = z.infer<typeof ReadinessResponseSchema>;

/**
 * Evaluates liveness for GET /api/health without invoking any external network API.
 */
export function evaluateHealthStatus(options?: {
  env?: Record<string, string | undefined>;
  shutdownManager?: GracefulShutdownManager;
  requestId?: string;
}): { httpStatus: number; payload: HealthResponsePayload } {
  const cfg = options?.env
    ? loadEnvironmentConfig(options.env).config || getEnvironmentConfig()
    : getEnvironmentConfig();
  const shutdownMgr = options?.shutdownManager || getDefaultShutdownManager();
  const isShuttingDown = shutdownMgr.isShuttingDown();
  const requestId = options?.requestId || generateRequestId();

  const payload: HealthResponsePayload = {
    status: isShuttingDown ? 'shutting_down' : 'ok',
    service: cfg.serviceName,
    version: cfg.serviceVersion,
    environment: cfg.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.max(0, Math.floor(process.uptime())),
    requestId,
    hasApiKey: Boolean(cfg.geminiApiKey),
  };

  return {
    httpStatus: isShuttingDown ? 503 : 200,
    payload,
  };
}

/**
 * Evaluates subsystem readiness for GET /api/ready without invoking live external Gemini requests
 * and without exposing secrets.
 */
export function evaluateReadinessStatus(options?: {
  env?: Record<string, string | undefined>;
  enforceProductionSecrets?: boolean;
  shutdownManager?: GracefulShutdownManager;
  persistenceProvider?: PersistenceProvider;
  requestId?: string;
}): { httpStatus: number; payload: ReadinessResponsePayload } {
  const validation = loadEnvironmentConfig(options?.env || process.env, {
    enforceProductionSecrets: options?.enforceProductionSecrets,
    throwOnError: false,
  });
  const cfg = validation.config || getEnvironmentConfig();
  const shutdownMgr = options?.shutdownManager || getDefaultShutdownManager();
  const persistence = options?.persistenceProvider || getDefaultPersistenceProvider();
  const requestId = options?.requestId || generateRequestId();

  const isShuttingDown = shutdownMgr.isShuttingDown();
  const persistenceReport = persistence.healthCheck();

  // Check orchestrator & schemas
  const orchestratorHealthy =
    STAGE_ORDER.length === 8 &&
    Object.keys(AGENT_RESPONSE_SCHEMAS).length === 8 &&
    Object.keys(TOOL_REGISTRY).length >= 10;

  // Check RAG subsystem
  const ragSys = getDefaultRAGSystem();
  const ragHealthy = Boolean(ragSys && ragSys.vectorStore && ragSys.embeddingProvider);

  // Check Memory subsystem
  const memSys = getDefaultMemorySystem();
  const memoryHealthy = Boolean(memSys && memSys.memoryStore);

  // Check Observability subsystem
  const obsTracker = getDefaultObservabilityTracker();
  const obsHealthy = Boolean(obsTracker);

  // Check Recovery subsystem
  const recEngine = getDefaultRecoveryEngine();
  const recHealthy = Boolean(recEngine);

  // Gemini configuration status (never exposes key value)
  const hasGeminiKey = Boolean(cfg.geminiApiKey);
  const geminiRequiredButMissing =
    cfg.nodeEnv === 'production' && cfg.requireGeminiApiKeyInProd && !hasGeminiKey;

  const apiComponent = {
    status: (isShuttingDown ? 'not_ready' : 'ready') as 'ready' | 'degraded' | 'not_ready',
    healthy: !isShuttingDown,
    details: {
      shuttingDown: isShuttingDown,
      activeRequests: shutdownMgr.getActiveRequestCount(),
    },
  };

  const configComponent = {
    status: (validation.valid ? 'ready' : 'not_ready') as 'ready' | 'degraded' | 'not_ready',
    healthy: validation.valid,
    details: {
      valid: validation.valid,
      errorCount: validation.errors.length,
      warningCount: validation.warnings.length,
      sanitizedConfig: sanitizeConfigForDiagnostics(cfg),
    },
  };

  const orchestratorComponent = {
    status: (orchestratorHealthy ? 'ready' : 'not_ready') as 'ready' | 'degraded' | 'not_ready',
    healthy: orchestratorHealthy,
    details: {
      canonicalAgents: STAGE_ORDER.length,
      registeredSchemas: Object.keys(AGENT_RESPONSE_SCHEMAS).length,
      registeredTools: Object.keys(TOOL_REGISTRY).length,
    },
  };

  const persistenceComponent = {
    status: (persistenceReport.healthy ? 'ready' : 'not_ready') as 'ready' | 'degraded' | 'not_ready',
    healthy: persistenceReport.healthy,
    details: {
      providerType: persistenceReport.providerType,
      writable: persistenceReport.writable,
      workspacesPresent: persistenceReport.workspacesPresent,
    },
  };

  const ragComponent = {
    status: (ragHealthy ? 'ready' : 'not_ready') as 'ready' | 'degraded' | 'not_ready',
    healthy: ragHealthy,
    details: {
      embeddingProvider: ragSys?.embeddingProvider?.providerName || 'deterministic-semantic-v1',
      isolatedWorkspacesSupported: ['real', 'demo', 'demo_eval_sandbox'],
    },
  };

  const memoryComponent = {
    status: (memoryHealthy ? 'ready' : 'not_ready') as 'ready' | 'degraded' | 'not_ready',
    healthy: memoryHealthy,
    details: {
      realActiveCount: memSys.memoryStore.count('real', true),
      demoActiveCount: memSys.memoryStore.count('demo', true),
    },
  };

  const observabilityComponent = {
    status: (obsHealthy ? 'ready' : 'not_ready') as 'ready' | 'degraded' | 'not_ready',
    healthy: obsHealthy,
    details: {
      maxTracesPerWorkspace: cfg.observabilityMaxTracesPerWorkspace,
    },
  };

  const recoveryComponent = {
    status: (recHealthy ? 'ready' : 'not_ready') as 'ready' | 'degraded' | 'not_ready',
    healthy: recHealthy,
    details: {
      maxHistoryPerWorkspace: cfg.recoveryMaxHistoryPerWorkspace,
      circuitProtectionEnabled: true,
    },
  };

  const geminiComponent = {
    status: (geminiRequiredButMissing
      ? 'not_ready'
      : hasGeminiKey
      ? 'ready'
      : 'degraded') as 'ready' | 'degraded' | 'not_ready',
    healthy: !geminiRequiredButMissing,
    details: {
      configured: hasGeminiKey,
      mode: hasGeminiKey ? 'live_gemini_with_fallback' : 'deterministic_fallback_only',
      primaryModel: cfg.geminiPrimaryModel,
      fallbackModelsCount: cfg.geminiFallbackModels.length,
    },
  };

  const allCriticalHealthy =
    apiComponent.healthy &&
    configComponent.healthy &&
    orchestratorComponent.healthy &&
    persistenceComponent.healthy &&
    ragComponent.healthy &&
    memoryComponent.healthy &&
    observabilityComponent.healthy &&
    recoveryComponent.healthy &&
    geminiComponent.healthy;

  const overallStatus: 'ready' | 'degraded' | 'not_ready' = !allCriticalHealthy
    ? 'not_ready'
    : !hasGeminiKey
    ? 'degraded'
    : 'ready';

  const payload: ReadinessResponsePayload = {
    status: overallStatus,
    ready: allCriticalHealthy,
    service: cfg.serviceName,
    version: cfg.serviceVersion,
    environment: cfg.nodeEnv,
    timestamp: new Date().toISOString(),
    requestId,
    components: {
      api: apiComponent,
      configuration: configComponent,
      orchestrator: orchestratorComponent,
      persistence: persistenceComponent,
      rag: ragComponent,
      memory: memoryComponent,
      observability: observabilityComponent,
      recovery: recoveryComponent,
      geminiConfiguration: geminiComponent,
    },
    persistenceArchitecture: describeStatePersistenceArchitecture() as unknown as Array<
      Record<string, unknown>
    >,
  };

  return {
    httpStatus: allCriticalHealthy ? 200 : 503,
    payload,
  };
}

// ============================================================================
// 5. EXPRESS PRODUCTION HARDENING MIDDLEWARES
// ============================================================================

/**
 * Attaches X-Request-Id and X-Trace-Id correlation headers, tracks active requests
 * for graceful shutdown, and logs structured request telemetry on completion.
 */
export function createRequestCorrelationMiddleware(options?: {
  shutdownManager?: GracefulShutdownManager;
  logger?: ProductionLogger;
}) {
  const shutdownMgr = options?.shutdownManager || getDefaultShutdownManager();
  const logger = options?.logger || getDefaultProductionLogger();

  return (req: Request, res: Response, next: NextFunction) => {
    const incomingReqId = req.headers['x-request-id'];
    const rawReqId =
      typeof incomingReqId === 'string' && incomingReqId.trim()
        ? incomingReqId.trim().slice(0, 128)
        : generateRequestId();

    const incomingTraceId = req.headers['x-trace-id'];
    const activeCtx = getDefaultObservabilityTracker().getActiveContext();
    const rawTraceId =
      typeof incomingTraceId === 'string' && incomingTraceId.trim()
        ? incomingTraceId.trim().slice(0, 128)
        : activeCtx?.traceId;

    res.locals.requestId = rawReqId;
    if (rawTraceId) {
      res.locals.traceId = rawTraceId;
    }

    res.setHeader('X-Request-Id', rawReqId);
    if (rawTraceId) {
      res.setHeader('X-Trace-Id', rawTraceId);
    }

    // Reject new requests (except /api/health) if server is shutting down
    if (shutdownMgr.isShuttingDown() && req.path !== '/api/health') {
      return sendStructuredError(res, 503, {
        code: 'SERVICE_SHUTTING_DOWN',
        message: 'Server is currently shutting down and not accepting new requests.',
        requestId: rawReqId,
        traceId: rawTraceId,
        retryable: true,
      });
    }

    shutdownMgr.onRequestStart(rawReqId);
    const startedAtMs = Date.now();

    let finalized = false;
    const finalizeRequest = () => {
      if (finalized) return;
      finalized = true;
      shutdownMgr.onRequestEnd(rawReqId);

      const durationMs = Math.max(0, Date.now() - startedAtMs);
      const statusCode = res.statusCode || 200;
      const isApiRoute = req.path.startsWith('/api');

      if (isApiRoute) {
        const finalTraceId =
          typeof res.locals.traceId === 'string' ? res.locals.traceId : rawTraceId;
        const workspaceId =
          (typeof req.query?.workspaceId === 'string' ? req.query.workspaceId : undefined) ||
          (req.body && typeof req.body.workspaceId === 'string' ? req.body.workspaceId : undefined);
        const agentId =
          (req.body && typeof req.body.agentId === 'string' ? req.body.agentId : undefined) ||
          (typeof req.query?.agentId === 'string' ? req.query.agentId : undefined);

        logger.log({
          level: statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info',
          requestId: rawReqId,
          traceId: finalTraceId,
          workspaceId,
          agentId,
          operation: `http.${req.method.toLowerCase()}.${req.path}`,
          method: req.method,
          path: req.path,
          statusCode,
          durationMs,
          status: statusCode >= 400 ? 'ERROR' : 'OK',
          message: `${req.method} ${req.path} completed with HTTP ${statusCode} in ${durationMs}ms`,
        });
      }
    };

    res.on('finish', finalizeRequest);
    res.on('close', finalizeRequest);

    next();
  };
}

/**
 * Applies production HTTP security headers to every response.
 */
export function createSecurityHeadersMiddleware() {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    next();
  };
}

/**
 * Evaluates whether a request Origin is allowed by the configured CORS policy.
 */
export function isOriginAllowedByCors(
  originHeader: string | undefined,
  config: Pick<AppEnvironmentConfig, 'corsAllowedOrigins' | 'strictCorsInProduction' | 'nodeEnv'>
): boolean {
  // Same-origin or non-browser requests without an Origin header are always allowed
  if (!originHeader || !originHeader.trim()) {
    return true;
  }
  const normalizedOrigin = originHeader.trim();
  if (config.corsAllowedOrigins.includes('*')) {
    return true;
  }
  if (config.corsAllowedOrigins.includes(normalizedOrigin)) {
    return true;
  }
  if (!config.strictCorsInProduction && config.nodeEnv !== 'production') {
    if (
      normalizedOrigin.startsWith('http://localhost:') ||
      normalizedOrigin.startsWith('http://127.0.0.1:')
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Enforces CORS headers and rejects unauthorized cross-origin requests.
 */
export function createCorsPolicyMiddleware(
  configProvider: () => AppEnvironmentConfig = getEnvironmentConfig
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const config = configProvider();
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;

    if (!isOriginAllowedByCors(origin, config)) {
      return sendStructuredError(res, 403, {
        code: 'CORS_ORIGIN_FORBIDDEN',
        message: `Origin "${origin}" is not permitted by CORS policy.`,
        retryable: false,
      });
    }

    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Request-Id, X-Trace-Id, X-Workspace-Id'
      );
      res.setHeader('Access-Control-Expose-Headers', 'X-Request-Id, X-Trace-Id');
    }

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }

    next();
  };
}

/**
 * Rejects any request containing raw or URL-encoded path traversal sequences (`..`, `%2e%2e`, `\0`, `\\`).
 */
export function createPathTraversalGuardMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const rawUrl = req.originalUrl || req.url || '';
    const pathPart = rawUrl.split('?')[0] || '';
    if (hasPathTraversalSequence(pathPart) || hasPathTraversalSequence(req.path || '')) {
      return sendStructuredError(res, 400, {
        code: 'PATH_TRAVERSAL_BLOCKED',
        message: 'Path traversal sequences are prohibited.',
        retryable: false,
      });
    }
    next();
  };
}

/**
 * Enforces a bounded timeout on HTTP requests so hung operations cannot block connections indefinitely.
 */
export function createRequestTimeoutMiddleware(
  timeoutMsProvider: () => number = () => getEnvironmentConfig().apiRequestTimeoutMs
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const timeoutMs = Math.max(50, timeoutMsProvider());
    const timer = setTimeout(() => {
      if (!res.headersSent) {
        sendStructuredError(res, 504, {
          code: 'REQUEST_TIMEOUT',
          message: `Request "${req.method} ${req.path}" timed out after ${timeoutMs}ms.`,
          retryable: true,
        });
      }
    }, timeoutMs);

    const clearTimer = () => clearTimeout(timer);
    res.on('finish', clearTimer);
    res.on('close', clearTimer);

    next();
  };
}

/**
 * Centralized Express error-handling middleware.
 * Handles payload size errors (413), malformed JSON (400), and unexpected errors (500)
 * without ever exposing stack traces, filesystem paths, or secrets.
 */
export function createCentralizedErrorMiddleware() {
  return (err: any, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }

    // Body-parser payload too large
    if (
      err?.type === 'entity.too.large' ||
      err?.status === 413 ||
      err?.statusCode === 413 ||
      String(err?.message || '').toLowerCase().includes('request entity too large')
    ) {
      return sendStructuredError(res, 413, {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds maximum allowed size limit.',
        retryable: false,
      });
    }

    // Body-parser malformed JSON
    if (err instanceof SyntaxError && 'body' in err) {
      return sendStructuredError(res, 400, {
        code: 'INVALID_JSON_BODY',
        message: 'Malformed JSON in request body.',
        retryable: false,
      });
    }

    const statusCode =
      typeof err?.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600
        ? err.statusCode
        : 500;
    const errorCode =
      typeof err?.code === 'string' && err.code.trim()
        ? err.code.trim().toUpperCase()
        : statusCode === 500
        ? 'INTERNAL_SERVER_ERROR'
        : 'REQUEST_ERROR';

    return sendStructuredError(res, statusCode, {
      code: errorCode,
      message: sanitizeSafeErrorMessage(err?.message || 'Internal server error'),
      retryable: statusCode >= 500,
    });
  };
}
