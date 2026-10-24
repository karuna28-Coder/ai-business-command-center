/**
 * ENVIRONMENT & RUNTIME CONFIGURATION ADAPTER
 * Delegates to `src/config/environment.ts` so all optional EVENT_* and CLUSTER_*
 * variables use safe built-in defaults.
 */

import {
  loadServerEnvironment,
  readBooleanEnv,
  readEnumEnv,
  readEnvValue,
  readNumberEnv,
  SAFE_ENVIRONMENT_DEFAULTS,
  type ServerEnvironmentConfig,
} from './environment';

export {
  loadServerEnvironment,
  readBooleanEnv,
  readEnumEnv,
  readEnvValue,
  readNumberEnv,
  SAFE_ENVIRONMENT_DEFAULTS,
  type ServerEnvironmentConfig,
};

export interface RuntimeEnvConfig {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  geminiApiKeyPresent: boolean;
  databaseProvider: 'sqlite' | 'postgresql';
  sqliteDbPath: string;
  distributedMode: boolean;
  clusterExecutionMode:
    | 'LOCAL_SINGLE_NODE'
    | 'DISTRIBUTED_DB_COORDINATED'
    | 'DEGRADED_READ_ONLY';
  clusterNodeId: string;
  eventBusProvider: 'in_process' | 'database_durable';
  eventOutboxEnabled: boolean;
  eventOutboxPollIntervalMs: number;
  eventOutboxBatchSize: number;
  eventMaxDeliveryAttempts: number;
  eventBackpressureMaxQueueDepth: number;
  eventConsumerConcurrency: number;
  eventConsumerTimeoutMs: number;
  eventRetryBackoffMs: number;
  eventMaxPayloadBytes: number;
  eventOrderingEnabled: boolean;
  eventWorkerEnabled: boolean;
  eventWorkerConcurrency: number;
}

export function getRuntimeEnvConfig(
  envSource: Record<string, string | undefined> = process.env
): RuntimeEnvConfig {
  const env = loadServerEnvironment(envSource);
  return {
    nodeEnv: env.nodeEnv,
    port: env.port,
    geminiApiKeyPresent: env.geminiApiKeyConfigured,
    databaseProvider: env.databaseProvider,
    sqliteDbPath: env.sqliteDbPath,
    distributedMode: env.distributedMode,
    clusterExecutionMode: env.clusterExecutionMode,
    clusterNodeId: env.clusterNodeId,
    eventBusProvider: env.eventBusProvider,
    eventOutboxEnabled: env.eventOutboxEnabled,
    eventOutboxPollIntervalMs: env.eventOutboxPollIntervalMs,
    eventOutboxBatchSize: env.eventOutboxBatchSize,
    eventMaxDeliveryAttempts: env.eventMaxDeliveryAttempts,
    eventBackpressureMaxQueueDepth: env.eventBackpressureLimit,
    eventConsumerConcurrency: env.eventConsumerConcurrency,
    eventConsumerTimeoutMs: env.eventConsumerTimeoutMs,
    eventRetryBackoffMs: env.eventRetryBackoffMs,
    eventMaxPayloadBytes: env.eventMaxPayloadBytes,
    eventOrderingEnabled: env.eventOrderingEnabled,
    eventWorkerEnabled: env.eventWorkerEnabled,
    eventWorkerConcurrency: env.eventWorkerConcurrency,
  };
}
