/**
 * SAFE ENVIRONMENT READER & CONFIGURATION POLICY (STAGES 2.11 - 2.16)
 *
 * Policy:
 * - Secret: GEMINI_API_KEY (server-side only; never exposed to browser/client)
 * - All other EVENT_*, CLUSTER_*, QUEUE_*, CONSUMER_*, OUTBOX_*, WORKER_*, SHUTDOWN_*,
 *   and distributed/runtime settings are optional configuration with safe built-in defaults.
 * - Never throws on missing, empty, whitespace-only, placeholder, or invalid optional env vars.
 */

const PLACEHOLDER_PATTERNS = [
  /^your[_-]/i,
  /^replace[_-]/i,
  /^change[_-]?me$/i,
  /^todo$/i,
  /^tbd$/i,
  /^<.*>$/,
  /^\$\{.*\}$/,
  /^placeholder$/i,
  /^none$/i,
  /^null$/i,
  /^undefined$/i,
];

export function isPlaceholderOrEmpty(raw: string | undefined | null): boolean {
  if (raw === undefined || raw === null) return true;
  const trimmed = String(raw).trim();
  if (trimmed.length === 0) return true;
  return PLACEHOLDER_PATTERNS.some((re) => re.test(trimmed));
}

/**
 * Reads a string environment variable, returning `defaultValue` when missing,
 * empty, whitespace-only, or set to a placeholder string.
 */
export function readEnvValue(
  key: string,
  defaultValue: string,
  envSource: Record<string, string | undefined> = process.env
): string {
  const raw = envSource[key];
  if (isPlaceholderOrEmpty(raw)) {
    return defaultValue;
  }
  return String(raw).trim();
}

/**
 * Reads a boolean environment variable (`true`/`1`/`yes`/`on` vs `false`/`0`/`no`/`off`),
 * returning `defaultValue` when missing, empty, placeholder, or invalid.
 */
export function readBooleanEnv(
  key: string,
  defaultValue: boolean,
  envSource: Record<string, string | undefined> = process.env
): boolean {
  const raw = envSource[key];
  if (isPlaceholderOrEmpty(raw)) {
    return defaultValue;
  }
  const normalized = String(raw).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return defaultValue;
}

/**
 * Reads a numeric environment variable with optional min/max bounds,
 * returning `defaultValue` when missing, empty, placeholder, NaN, or out of range.
 */
export function readNumberEnv(
  key: string,
  defaultValue: number,
  options?: { min?: number; max?: number; integer?: boolean },
  envSource: Record<string, string | undefined> = process.env
): number {
  const raw = envSource[key];
  if (isPlaceholderOrEmpty(raw)) {
    return defaultValue;
  }
  const parsed = Number(String(raw).trim());
  if (!Number.isFinite(parsed)) {
    return defaultValue;
  }
  const value = options?.integer !== false ? Math.trunc(parsed) : parsed;
  if (options?.min !== undefined && value < options.min) {
    return defaultValue;
  }
  if (options?.max !== undefined && value > options.max) {
    return defaultValue;
  }
  return value;
}

/**
 * Reads an enum environment variable from an allowed list of values,
 * returning `defaultValue` when missing, empty, placeholder, or not in `allowedValues`.
 */
export function readEnumEnv<T extends string>(
  key: string,
  allowedValues: ReadonlyArray<T>,
  defaultValue: T,
  envSource: Record<string, string | undefined> = process.env
): T {
  const raw = envSource[key];
  if (isPlaceholderOrEmpty(raw)) {
    return defaultValue;
  }
  const trimmed = String(raw).trim() as T;
  if (allowedValues.includes(trimmed)) {
    return trimmed;
  }
  const lowerMatch = allowedValues.find(
    (item) => item.toLowerCase() === trimmed.toLowerCase()
  );
  return lowerMatch !== undefined ? lowerMatch : defaultValue;
}

export interface ServerEnvironmentConfig {
  // Server-only secret status (never expose actual key value to client payloads)
  readonly geminiApiKeyConfigured: boolean;
  readonly nodeEnv: 'development' | 'production' | 'test';
  readonly port: number;

  // Database configuration
  readonly databaseProvider: 'sqlite' | 'postgresql';
  readonly sqliteDbPath: string;

  // Stage 2.15 Distributed Coordination configuration (all optional with safe defaults)
  readonly distributedMode: boolean;
  readonly nodeId: string;
  readonly clusterNodeId: string;
  readonly clusterExecutionMode:
    | 'LOCAL_SINGLE_NODE'
    | 'DISTRIBUTED_DB_COORDINATED'
    | 'DEGRADED_READ_ONLY';
  readonly clusterHeartbeatIntervalMs: number;
  readonly clusterNodeStaleTimeoutMs: number;

  // Stage 2.16 Event-Driven Architecture configuration (all optional with safe defaults)
  readonly eventBusProvider: 'in_process' | 'database_durable';
  readonly eventOutboxEnabled: boolean;
  readonly eventOutboxPollIntervalMs: number;
  readonly eventOutboxBatchSize: number;
  readonly eventOutboxLeaseDurationMs: number;
  readonly eventMaxDeliveryAttempts: number;
  readonly eventBackpressureLimit: number;
  readonly eventConsumerConcurrency: number;
  readonly eventConsumerTimeoutMs: number;
  readonly eventRetryBackoffMs: number;
  readonly eventMaxPayloadBytes: number;
  readonly eventOrderingEnabled: boolean;
  readonly eventWorkerEnabled: boolean;
  readonly eventWorkerConcurrency: number;
}

export const SAFE_ENVIRONMENT_DEFAULTS = Object.freeze({
  NODE_ENV: 'development' as const,
  PORT: 3000,
  DATABASE_PROVIDER: 'sqlite' as const,
  SQLITE_DB_PATH: './data/command_center.sqlite',
  DISTRIBUTED_MODE: false,
  NODE_ID: 'node-primary-1',
  CLUSTER_NODE_ID: 'node-primary-1',
  CLUSTER_EXECUTION_MODE: 'LOCAL_SINGLE_NODE' as const,
  CLUSTER_HEARTBEAT_INTERVAL_MS: 15_000,
  CLUSTER_NODE_STALE_TIMEOUT_MS: 45_000,
  EVENT_BUS_PROVIDER: 'in_process' as const,
  EVENT_OUTBOX_ENABLED: true,
  EVENT_OUTBOX_POLL_INTERVAL_MS: 1_000,
  EVENT_OUTBOX_BATCH_SIZE: 50,
  EVENT_OUTBOX_LEASE_DURATION_MS: 30_000,
  EVENT_MAX_DELIVERY_ATTEMPTS: 5,
  EVENT_BACKPRESSURE_LIMIT: 1_000,
  EVENT_CONSUMER_CONCURRENCY: 4,
  EVENT_CONSUMER_TIMEOUT_MS: 30_000,
  EVENT_RETRY_BACKOFF_MS: 1_000,
  EVENT_MAX_PAYLOAD_BYTES: 1_048_576,
  EVENT_ORDERING_ENABLED: true,
  EVENT_WORKER_ENABLED: false,
  EVENT_WORKER_CONCURRENCY: 4,
});

export function loadServerEnvironment(
  envSource: Record<string, string | undefined> = process.env
): ServerEnvironmentConfig {
  const rawApiKey = envSource.GEMINI_API_KEY;
  const geminiApiKeyConfigured =
    !isPlaceholderOrEmpty(rawApiKey) && String(rawApiKey).trim().length >= 6;

  const distributedMode = readBooleanEnv(
    'DISTRIBUTED_MODE',
    SAFE_ENVIRONMENT_DEFAULTS.DISTRIBUTED_MODE,
    envSource
  );

  const explicitClusterMode = readEnumEnv(
    'CLUSTER_EXECUTION_MODE',
    ['LOCAL_SINGLE_NODE', 'DISTRIBUTED_DB_COORDINATED', 'DEGRADED_READ_ONLY'] as const,
    distributedMode
      ? 'DISTRIBUTED_DB_COORDINATED'
      : SAFE_ENVIRONMENT_DEFAULTS.CLUSTER_EXECUTION_MODE,
    envSource
  );

  const nodeId = readEnvValue(
    'CLUSTER_NODE_ID',
    readEnvValue('NODE_ID', SAFE_ENVIRONMENT_DEFAULTS.CLUSTER_NODE_ID, envSource),
    envSource
  );

  const eventOutboxBatchSize = readNumberEnv(
    'EVENT_OUTBOX_BATCH_SIZE',
    SAFE_ENVIRONMENT_DEFAULTS.EVENT_OUTBOX_BATCH_SIZE,
    { min: 1, max: 1_000 },
    envSource
  );

  const eventBackpressureLimit = readNumberEnv(
    'EVENT_BACKPRESSURE_LIMIT',
    readNumberEnv(
      'EVENT_BACKPRESSURE_MAX_QUEUE_DEPTH',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_BACKPRESSURE_LIMIT,
      { min: 10, max: 100_000 },
      envSource
    ),
    { min: 10, max: 100_000 },
    envSource
  );

  const eventConsumerConcurrency = readNumberEnv(
    'EVENT_CONSUMER_CONCURRENCY',
    readNumberEnv(
      'EVENT_CONSUMER_DEFAULT_CONCURRENCY',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_CONSUMER_CONCURRENCY,
      { min: 1, max: 128 },
      envSource
    ),
    { min: 1, max: 128 },
    envSource
  );

  return Object.freeze({
    geminiApiKeyConfigured,
    nodeEnv: readEnumEnv(
      'NODE_ENV',
      ['development', 'production', 'test'] as const,
      SAFE_ENVIRONMENT_DEFAULTS.NODE_ENV,
      envSource
    ),
    port: readNumberEnv(
      'PORT',
      SAFE_ENVIRONMENT_DEFAULTS.PORT,
      { min: 1, max: 65535 },
      envSource
    ),
    databaseProvider: readEnumEnv(
      'DATABASE_PROVIDER',
      ['sqlite', 'postgresql'] as const,
      SAFE_ENVIRONMENT_DEFAULTS.DATABASE_PROVIDER,
      envSource
    ),
    sqliteDbPath: readEnvValue(
      'SQLITE_DB_PATH',
      SAFE_ENVIRONMENT_DEFAULTS.SQLITE_DB_PATH,
      envSource
    ),
    distributedMode,
    nodeId,
    clusterNodeId: nodeId,
    clusterExecutionMode: explicitClusterMode,
    clusterHeartbeatIntervalMs: readNumberEnv(
      'CLUSTER_HEARTBEAT_INTERVAL_MS',
      SAFE_ENVIRONMENT_DEFAULTS.CLUSTER_HEARTBEAT_INTERVAL_MS,
      { min: 500, max: 300_000 },
      envSource
    ),
    clusterNodeStaleTimeoutMs: readNumberEnv(
      'CLUSTER_NODE_STALE_TIMEOUT_MS',
      SAFE_ENVIRONMENT_DEFAULTS.CLUSTER_NODE_STALE_TIMEOUT_MS,
      { min: 1_000, max: 600_000 },
      envSource
    ),
    eventBusProvider: readEnumEnv(
      'EVENT_BUS_PROVIDER',
      ['in_process', 'database_durable'] as const,
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_BUS_PROVIDER,
      envSource
    ),
    eventOutboxEnabled: readBooleanEnv(
      'EVENT_OUTBOX_ENABLED',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_OUTBOX_ENABLED,
      envSource
    ),
    eventOutboxPollIntervalMs: readNumberEnv(
      'EVENT_OUTBOX_POLL_INTERVAL_MS',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_OUTBOX_POLL_INTERVAL_MS,
      { min: 50, max: 300_000 },
      envSource
    ),
    eventOutboxBatchSize,
    eventOutboxLeaseDurationMs: readNumberEnv(
      'EVENT_OUTBOX_LEASE_DURATION_MS',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_OUTBOX_LEASE_DURATION_MS,
      { min: 1_000, max: 300_000 },
      envSource
    ),
    eventMaxDeliveryAttempts: readNumberEnv(
      'EVENT_MAX_DELIVERY_ATTEMPTS',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_MAX_DELIVERY_ATTEMPTS,
      { min: 1, max: 20 },
      envSource
    ),
    eventBackpressureLimit,
    eventConsumerConcurrency,
    eventConsumerTimeoutMs: readNumberEnv(
      'EVENT_CONSUMER_TIMEOUT_MS',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_CONSUMER_TIMEOUT_MS,
      { min: 100, max: 300_000 },
      envSource
    ),
    eventRetryBackoffMs: readNumberEnv(
      'EVENT_RETRY_BACKOFF_MS',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_RETRY_BACKOFF_MS,
      { min: 10, max: 60_000 },
      envSource
    ),
    eventMaxPayloadBytes: readNumberEnv(
      'EVENT_MAX_PAYLOAD_BYTES',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_MAX_PAYLOAD_BYTES,
      { min: 1_024, max: 50_000_000 },
      envSource
    ),
    eventOrderingEnabled: readBooleanEnv(
      'EVENT_ORDERING_ENABLED',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_ORDERING_ENABLED,
      envSource
    ),
    eventWorkerEnabled: readBooleanEnv(
      'EVENT_WORKER_ENABLED',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_WORKER_ENABLED,
      envSource
    ),
    eventWorkerConcurrency: readNumberEnv(
      'EVENT_WORKER_CONCURRENCY',
      SAFE_ENVIRONMENT_DEFAULTS.EVENT_WORKER_CONCURRENCY,
      { min: 1, max: 128 },
      envSource
    ),
  });
}

/**
 * Returns the server-side GEMINI_API_KEY only to server-side callers.
 * Never include the return value in any HTTP response or client config.
 */
export function getServerGeminiApiKey(
  envSource: Record<string, string | undefined> = process.env
): string | null {
  const raw = envSource.GEMINI_API_KEY;
  if (isPlaceholderOrEmpty(raw)) return null;
  return String(raw).trim();
}
