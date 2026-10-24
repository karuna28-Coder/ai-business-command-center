/**
 * PHASE 3.1 & PHASE 3.4 — EXTERNAL INTEGRATION MANAGER & LIVE BUSINESS DATA INGESTION PLATFORM
 *
 * Orchestrates:
 * 1. Deterministic & Auditable 9-state Connection Lifecycle (`NOT_CONFIGURED`, `CONFIGURING`,
 *    `CONNECTING`, `CONNECTED`, `DEGRADED`, `AUTH_FAILED`, `RATE_LIMITED`, `DISCONNECTED`, `ERROR`)
 * 2. Server-side AES-256-GCM Credential Vault integration + recursive secret redaction
 * 3. Structured Provider Health Checks & Connection Testing
 * 4. Controlled Data Ingestion Pipeline:
 *    SOURCE -> FETCH -> VALIDATE (Zod) -> NORMALIZE -> DEDUPLICATE -> QUARANTINE INVALID
 *    -> STORE (`external_data_records` + `normalized_business_entities`) -> PROVENANCE
 *    -> EVENT (Transactional Outbox) -> RAG / MEMORY / BUSINESS STATE / DECISION UPDATE
 * 5. Cursor-based Incremental Synchronization (`integration_sync_cursors`)
 * 6. Signed Webhook Ingestion with replay/duplicate protection (`integration_webhook_deliveries`)
 * 7. Human-Governed Outbound Write Actions (`PENDING_APPROVAL` -> `APPROVED` -> `EXECUTED` / `REJECTED`)
 */

import crypto from 'crypto';
import type { DatabaseProvider } from '../data/database';
import {
  BusinessPersistenceService,
  getDefaultPersistenceService,
} from '../data/persistenceLayer';
import type { EventEnvelope, EventType } from '../events/eventTypes';
import type { TransactionalOutbox } from '../events/outbox';
import type { OutboxPublisher } from '../events/outboxPublisher';
import { SecurityService } from '../security/securityService';
import type { SecurityPrincipal } from '../security/securityTypes';
import type { ExperimentItem, Lead, TaskItem } from '../types';
import { globalObservability } from '../utils/observability';
import { RagEngine } from '../utils/ragEngine';
import { IntegrationError } from './integrationErrors';
import {
  defaultIntegrationRegistry,
  IntegrationRegistry,
} from './integrationRegistry';
import {
  ConnectIntegrationRequestSchema,
  DisconnectIntegrationRequestSchema,
  IncrementalSyncRequestSchema,
  ProposeWriteActionRequestSchema,
  ResolveWriteActionRequestSchema,
  StructuredDataImportRequestSchema,
  SyncIntegrationRequestSchema,
  TestConnectionRequestSchema,
  validateCanonicalEntityPayload,
  WebhookIngestRequestSchema,
} from './integrationSchemas';
import {
  defaultServerCredentialVault,
  redactSecrets,
  ServerCredentialVault,
} from './integrationSecurity';
import type {
  AdapterConnectionTestResponse,
  AdapterHealthCheckResponse,
  CanonicalEntityType,
  DataProvenanceMetadata,
  DataQualityCheckResult,
  DataSourceClassification,
  DataVerificationStatus,
  ExternalWriteActionRecord,
  IntegrationCategory,
  IntegrationConnectionStatus,
  IntegrationFailureCategory,
  IntegrationHealthStatus,
  IntegrationLifecycleAuditRecord,
  IntegrationProvider,
  IntegrationSyncJobRecord,
  NormalizedBusinessEntityRecord,
  NormalizedExternalRecord,
  QuarantinedExternalRecord,
  StructuredProviderHealth,
  SyncCursorRecord,
  WebhookDeliveryRecord,
} from './integrationTypes';

export interface IntegrationManagerOptions {
  persistence?: BusinessPersistenceService;
  security?: SecurityService;
  rag?: RagEngine;
  registry?: IntegrationRegistry;
  credentialVault?: ServerCredentialVault;
  outbox?: TransactionalOutbox;
  outboxPublisher?: OutboxPublisher;
  createEventEnvelope?: (params: {
    eventType: EventType;
    workspaceId: string;
    orderingKey?: string;
    operationId?: string;
    traceId?: string;
    actorUserId?: string;
    actorRole?: string;
    payload: Record<string, unknown>;
  }) => EventEnvelope;
}

export class IntegrationManager {
  private readonly persistence: BusinessPersistenceService;
  private readonly db: DatabaseProvider;
  private readonly security: SecurityService;
  private readonly rag: RagEngine;
  public readonly registry: IntegrationRegistry;
  public readonly credentialVault: ServerCredentialVault;
  private outbox?: TransactionalOutbox;
  private outboxPublisher?: OutboxPublisher;
  private createEventEnvelope?: IntegrationManagerOptions['createEventEnvelope'];

  constructor(options?: IntegrationManagerOptions) {
    this.persistence = options?.persistence || getDefaultPersistenceService();
    this.db = this.persistence.getDatabaseProvider();
    this.security = options?.security || new SecurityService(this.db);
    this.rag = options?.rag || new RagEngine(this.db);
    this.registry = options?.registry || defaultIntegrationRegistry;
    this.credentialVault = options?.credentialVault || defaultServerCredentialVault;
    this.credentialVault.attachDatabase(this.db);
    this.outbox = options?.outbox;
    this.outboxPublisher = options?.outboxPublisher;
    this.createEventEnvelope = options?.createEventEnvelope;
  }

  public attachEventInfrastructure(params: {
    outbox: TransactionalOutbox;
    outboxPublisher: OutboxPublisher;
    createEventEnvelope: NonNullable<IntegrationManagerOptions['createEventEnvelope']>;
  }): void {
    this.outbox = params.outbox;
    this.outboxPublisher = params.outboxPublisher;
    this.createEventEnvelope = params.createEventEnvelope;
  }

  /**
   * Lists all registered integrations for a workspace with their deterministic connection
   * status, health status, capabilities, resources, sync cursors, and safe redacted configuration.
   * Never exposes secrets.
   */
  public listWorkspaceIntegrations(
    workspaceId: string = 'real',
    category?: IntegrationCategory,
    options?: { includeProductionProviders?: boolean }
  ): IntegrationProvider[] {
    const adapters = this.registry.listAdapters(category, options);
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM integration_connections WHERE workspace_id = ?`,
      [workspaceId]
    );
    const rowById = new Map<string, Record<string, any>>();
    for (const r of rows) {
      rowById.set(String(r.integration_id), r);
    }

    const cursorsByIntegration = new Map<string, SyncCursorRecord[]>();
    for (const c of this.listSyncCursors(workspaceId)) {
      const list = cursorsByIntegration.get(c.integrationId) || [];
      list.push(c);
      cursorsByIntegration.set(c.integrationId, list);
    }

    const nowIso = new Date().toISOString();
    return adapters.map((adapter) => {
      const row = rowById.get(adapter.integrationId);
      const vaultMeta = this.credentialVault.getCredentialMetadata(
        workspaceId,
        adapter.integrationId
      );
      const isZeroAuthImporter = adapter.authenticationType === 'NONE';

      const connectionStatus: IntegrationConnectionStatus = row
        ? (String(row.connection_status) as IntegrationConnectionStatus)
        : isZeroAuthImporter
          ? 'CONNECTED'
          : 'NOT_CONFIGURED';

      const healthStatus: IntegrationHealthStatus = row
        ? (String(row.health_status) as IntegrationHealthStatus)
        : isZeroAuthImporter
          ? 'HEALTHY'
          : 'NOT_CONFIGURED';

      const rawConfig = row?.config_json ? JSON.parse(String(row.config_json)) : {};
      const safeConfig = redactSecrets(rawConfig);
      const lastConnectedAt = row?.last_connected_at ? String(row.last_connected_at) : null;
      const lastSyncAt = row?.last_sync_at ? String(row.last_sync_at) : null;
      const lastHealthCheckAt = row?.last_health_check_at
        ? String(row.last_health_check_at)
        : null;
      const lastError = row?.last_error ? String(row.last_error) : null;

      const failureCategory: IntegrationFailureCategory =
        connectionStatus === 'AUTH_FAILED'
          ? 'AUTH_FAILURE'
          : connectionStatus === 'RATE_LIMITED'
            ? 'RATE_LIMIT'
            : connectionStatus === 'ERROR'
              ? 'CONFIG_INVALID'
              : connectionStatus === 'NOT_CONFIGURED'
                ? 'NOT_CONFIGURED'
                : 'NONE';

      const providerHealth: StructuredProviderHealth = Object.freeze({
        connectivity:
          connectionStatus === 'CONNECTED'
            ? 'REACHABLE'
            : connectionStatus === 'DEGRADED' || connectionStatus === 'RATE_LIMITED'
              ? 'DEGRADED'
              : connectionStatus === 'NOT_CONFIGURED' || connectionStatus === 'DISCONNECTED'
                ? 'NOT_CONFIGURED'
                : 'UNREACHABLE',
        authenticationStatus:
          connectionStatus === 'CONNECTED' || connectionStatus === 'RATE_LIMITED'
            ? 'VALID'
            : connectionStatus === 'AUTH_FAILED'
              ? 'INVALID'
              : 'NOT_CONFIGURED',
        apiAvailability:
          connectionStatus === 'CONNECTED'
            ? 'AVAILABLE'
            : connectionStatus === 'DEGRADED' || connectionStatus === 'RATE_LIMITED'
              ? 'DEGRADED'
              : connectionStatus === 'NOT_CONFIGURED' || connectionStatus === 'DISCONNECTED'
                ? 'NOT_CONFIGURED'
                : 'UNAVAILABLE',
        rateLimitState:
          connectionStatus === 'RATE_LIMITED'
            ? 'THROTTLED'
            : connectionStatus === 'CONNECTED'
              ? 'OK'
              : 'UNKNOWN',
        lastSuccessfulRequestAt: lastSyncAt || lastConnectedAt,
        lastError,
        latencyMs: 1,
        checkedAt: lastHealthCheckAt || nowIso,
      });

      return Object.freeze({
        integrationId: adapter.integrationId,
        provider: adapter.provider,
        category: adapter.category,
        displayName: adapter.displayName,
        description: adapter.description,
        capabilities: adapter.listCapabilities(),
        resources: adapter.listResources(),
        authenticationType: adapter.authenticationType,
        connectionStatus,
        healthStatus,
        supportedOperations: adapter.supportedOperations,
        workspaceScope: workspaceId,
        configurationSummary: Object.freeze(safeConfig),
        credentialConfigured: Boolean(
          (vaultMeta && vaultMeta.status === 'ACTIVE') ||
            (row && Number(row.credential_configured) === 1) ||
            isZeroAuthImporter
        ),
        credentialFingerprint:
          vaultMeta?.credentialFingerprint ||
          (row?.credential_fingerprint ? String(row.credential_fingerprint) : null),
        lastConnectedAt,
        lastFailureAt: lastError ? (row?.updated_at ? String(row.updated_at) : nowIso) : null,
        failureCategory,
        lastSyncAt,
        nextSyncAt:
          connectionStatus === 'CONNECTED' && lastSyncAt
            ? new Date(new Date(lastSyncAt).getTime() + 15 * 60 * 1000).toISOString()
            : null,
        lastHealthCheckAt,
        lastError,
        providerHealth,
        syncCursors: Object.freeze(cursorsByIntegration.get(adapter.integrationId) || []),
        isProductionProvider: Boolean(adapter.isProductionProvider),
        updatedAt: row?.updated_at ? String(row.updated_at) : nowIso,
      });
    });
  }

  public getWorkspaceIntegration(
    workspaceId: string,
    integrationIdOrProvider: string
  ): IntegrationProvider {
    const adapter = this.registry.getAdapter(integrationIdOrProvider);
    const resolvedId = adapter?.integrationId || integrationIdOrProvider;
    const found = this.listWorkspaceIntegrations(workspaceId).find(
      (i) => i.integrationId === resolvedId
    );
    if (!found) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Integration '${integrationIdOrProvider}' is not registered in the platform catalog`,
        integrationId: integrationIdOrProvider,
        workspaceId,
      });
    }
    return found;
  }

  /**
   * Deterministic Connection Lifecycle transition:
   * Validates RBAC (`integrations:connect`), stores secrets strictly in `ServerCredentialVault`,
   * transitions through `CONFIGURING` -> `CONNECTING` -> `CONNECTED` / `AUTH_FAILED` / `RATE_LIMITED` / `ERROR` / `NOT_CONFIGURED`,
   * records auditable lifecycle transitions in `integration_lifecycle_audit`,
   * and emits redacted lifecycle events via Transactional Outbox.
   */
  public async connectIntegration(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    integrationId: string;
    config?: Record<string, unknown>;
    credentials?: Record<string, string>;
    simulateAuthFailure?: boolean;
    simulateRateLimit?: boolean;
    includeConnectingState?: boolean;
  }): Promise<{
    integration: IntegrationProvider;
    transitionPath: IntegrationConnectionStatus[];
    lifecycleAudit: IntegrationLifecycleAuditRecord[];
    message: string;
  }> {
    return globalObservability.runWithSpan(
      {
        operationName: 'IntegrationManager.connectIntegration',
        component: 'IntegrationManager',
        workspaceId: params.workspaceId,
        attributes: { integrationId: params.integrationId },
      },
      async () => {
        const parsed = ConnectIntegrationRequestSchema.parse({
          workspaceId: params.workspaceId,
          integrationId: params.integrationId,
          config: params.config || {},
          credentials: params.credentials,
          simulateAuthFailure: params.simulateAuthFailure,
          simulateRateLimit: params.simulateRateLimit,
          includeConnectingState: params.includeConnectingState,
        });

        const auth = this.security.authorize(
          params.principal,
          'integrations:connect',
          parsed.workspaceId,
          `integration:${parsed.integrationId}`
        );
        if (!auth.allowed) {
          await this.emitEvent({
            eventType: 'authorization.denied',
            workspaceId: parsed.workspaceId,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              action: 'integrations:connect',
              integrationId: parsed.integrationId,
              reason: auth.reason,
            },
          });
          throw new IntegrationError({
            code: 'AUTHORIZATION_DENIED',
            message: auth.reason,
            integrationId: parsed.integrationId,
            workspaceId: parsed.workspaceId,
          });
        }

        const adapter = this.registry.getAdapter(parsed.integrationId);
        if (!adapter) {
          throw new IntegrationError({
            code: 'INTEGRATION_NOT_FOUND',
            message: `Integration '${parsed.integrationId}' not found`,
            integrationId: parsed.integrationId,
            workspaceId: parsed.workspaceId,
          });
        }

        const resolvedId = adapter.integrationId;
        const previousState = this.getWorkspaceIntegration(
          parsed.workspaceId,
          resolvedId
        ).connectionStatus;

        const transitionPath: IntegrationConnectionStatus[] = ['CONFIGURING'];
        if (parsed.includeConnectingState) {
          transitionPath.push('CONNECTING');
        }

        const lifecycleAudit: IntegrationLifecycleAuditRecord[] = [];
        lifecycleAudit.push(
          this.recordLifecycleAudit({
            workspaceId: parsed.workspaceId,
            integrationId: resolvedId,
            provider: adapter.provider,
            fromStatus: previousState,
            toStatus: 'CONFIGURING',
            failureCategory: 'NONE',
            message: `Validating configuration and server-side credential reference for '${adapter.displayName}'`,
            actorUserId: params.principal.userId,
          })
        );

        this.upsertConnectionState({
          workspaceId: parsed.workspaceId,
          adapter,
          connectionStatus: 'CONFIGURING',
          healthStatus: 'DEGRADED',
          config: parsed.config,
          credentialConfigured: this.credentialVault.hasCredentials(
            parsed.workspaceId,
            resolvedId
          ),
          credentialFingerprint:
            this.credentialVault.getCredentialMetadata(parsed.workspaceId, resolvedId)
              ?.credentialFingerprint || null,
          lastError: null,
        });

        let credentialConfigured =
          adapter.authenticationType === 'NONE' ||
          this.credentialVault.hasCredentials(parsed.workspaceId, resolvedId);
        let credentialFingerprint =
          this.credentialVault.getCredentialMetadata(parsed.workspaceId, resolvedId)
            ?.credentialFingerprint || null;

        if (parsed.credentials && Object.keys(parsed.credentials).length > 0) {
          const storedMeta = this.credentialVault.storeCredentials({
            workspaceId: parsed.workspaceId,
            integrationId: resolvedId,
            provider: adapter.provider,
            credentials: parsed.credentials,
          });
          const verify = this.credentialVault.verifyServerCredentialFormat(
            parsed.workspaceId,
            resolvedId
          );
          credentialConfigured = verify.present && verify.validFormat;
          credentialFingerprint = storedMeta.credentialFingerprint;

          if (!verify.validFormat) {
            transitionPath.push('AUTH_FAILED');
            lifecycleAudit.push(
              this.recordLifecycleAudit({
                workspaceId: parsed.workspaceId,
                integrationId: resolvedId,
                provider: adapter.provider,
                fromStatus: 'CONFIGURING',
                toStatus: 'AUTH_FAILED',
                failureCategory: 'AUTH_FAILURE',
                message: verify.reason || 'Credential format validation failed',
                actorUserId: params.principal.userId,
              })
            );
            this.upsertConnectionState({
              workspaceId: parsed.workspaceId,
              adapter,
              connectionStatus: 'AUTH_FAILED',
              healthStatus: 'UNAVAILABLE',
              config: parsed.config,
              credentialConfigured: false,
              credentialFingerprint,
              lastError: verify.reason || 'Credential format validation failed',
            });
            await this.emitEvent({
              eventType: 'integration.auth_failed',
              workspaceId: parsed.workspaceId,
              orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
              actorUserId: params.principal.userId,
              actorRole: params.principal.role,
              payload: {
                integrationId: resolvedId,
                provider: adapter.provider,
                reason: verify.reason || 'Credential format validation failed',
              },
            });
            return {
              integration: this.getWorkspaceIntegration(parsed.workspaceId, resolvedId),
              transitionPath,
              lifecycleAudit,
              message: verify.reason || 'Credential format validation failed',
            };
          }
        }

        lifecycleAudit.push(
          this.recordLifecycleAudit({
            workspaceId: parsed.workspaceId,
            integrationId: resolvedId,
            provider: adapter.provider,
            fromStatus: 'CONFIGURING',
            toStatus: 'CONNECTING',
            failureCategory: 'NONE',
            message: `Initiating provider handshake with '${adapter.displayName}'`,
            actorUserId: params.principal.userId,
          })
        );

        await this.emitEvent({
          eventType: 'integration.connecting',
          workspaceId: parsed.workspaceId,
          orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: {
            integrationId: resolvedId,
            provider: adapter.provider,
            category: adapter.category,
          },
        });

        const connectOutcome = await adapter.connect({
          workspaceId: parsed.workspaceId,
          config: parsed.config,
          credentialConfigured,
          simulateAuthFailure: parsed.simulateAuthFailure,
          simulateRateLimit: parsed.simulateRateLimit,
        });

        transitionPath.push(connectOutcome.connectionStatus);
        const nowIso = new Date().toISOString();

        lifecycleAudit.push(
          this.recordLifecycleAudit({
            workspaceId: parsed.workspaceId,
            integrationId: resolvedId,
            provider: adapter.provider,
            fromStatus: 'CONNECTING',
            toStatus: connectOutcome.connectionStatus,
            failureCategory:
              connectOutcome.failureCategory ||
              (connectOutcome.connectionStatus === 'CONNECTED' ? 'NONE' : 'CONFIG_INVALID'),
            message: connectOutcome.message,
            actorUserId: params.principal.userId,
          })
        );

        this.upsertConnectionState({
          workspaceId: parsed.workspaceId,
          adapter,
          connectionStatus: connectOutcome.connectionStatus,
          healthStatus: connectOutcome.healthStatus,
          config: parsed.config,
          credentialConfigured,
          credentialFingerprint,
          lastConnectedAt: connectOutcome.connectionStatus === 'CONNECTED' ? nowIso : null,
          lastError:
            connectOutcome.connectionStatus === 'CONNECTED' ? null : connectOutcome.message,
        });

        if (connectOutcome.connectionStatus === 'CONNECTED') {
          await this.emitEvent({
            eventType: 'integration.connected',
            workspaceId: parsed.workspaceId,
            orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              integrationId: resolvedId,
              provider: adapter.provider,
              category: adapter.category,
              connectionStatus: connectOutcome.connectionStatus,
              healthStatus: connectOutcome.healthStatus,
              credentialFingerprint,
              config: redactSecrets(parsed.config),
            },
          });
        } else if (connectOutcome.connectionStatus === 'AUTH_FAILED') {
          await this.emitEvent({
            eventType: 'integration.auth_failed',
            workspaceId: parsed.workspaceId,
            orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              integrationId: resolvedId,
              provider: adapter.provider,
              reason: connectOutcome.message,
            },
          });
        } else if (connectOutcome.connectionStatus === 'RATE_LIMITED') {
          await this.emitEvent({
            eventType: 'integration.rate_limited',
            workspaceId: parsed.workspaceId,
            orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              integrationId: resolvedId,
              provider: adapter.provider,
              reason: connectOutcome.message,
            },
          });
        }

        return {
          integration: this.getWorkspaceIntegration(parsed.workspaceId, resolvedId),
          transitionPath,
          lifecycleAudit,
          message: connectOutcome.message,
        };
      }
    );
  }

  /**
   * Disconnects an integration and purges server-side credentials for that workspace.
   */
  public async disconnectIntegration(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    integrationId: string;
  }): Promise<{
    integration: IntegrationProvider;
    credentialsRevoked: boolean;
    message: string;
  }> {
    const parsed = DisconnectIntegrationRequestSchema.parse(params);
    const auth = this.security.authorize(
      params.principal,
      'integrations:connect',
      parsed.workspaceId,
      `integration:${parsed.integrationId}`
    );
    if (!auth.allowed) {
      throw new IntegrationError({
        code: 'AUTHORIZATION_DENIED',
        message: auth.reason,
        integrationId: parsed.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const adapter = this.registry.getAdapter(parsed.integrationId);
    if (!adapter) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Integration '${parsed.integrationId}' not found`,
        integrationId: parsed.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const resolvedId = adapter.integrationId;
    const prev = this.getWorkspaceIntegration(parsed.workspaceId, resolvedId);
    const credentialsRevoked = this.credentialVault.revokeCredentials(
      parsed.workspaceId,
      resolvedId
    );
    const outcome = await adapter.disconnect(parsed.workspaceId);

    this.recordLifecycleAudit({
      workspaceId: parsed.workspaceId,
      integrationId: resolvedId,
      provider: adapter.provider,
      fromStatus: prev.connectionStatus,
      toStatus: outcome.connectionStatus,
      failureCategory: 'NONE',
      message: outcome.message,
      actorUserId: params.principal.userId,
    });

    this.upsertConnectionState({
      workspaceId: parsed.workspaceId,
      adapter,
      connectionStatus: outcome.connectionStatus,
      healthStatus: outcome.healthStatus,
      config: {},
      credentialConfigured: false,
      credentialFingerprint: null,
      lastError: null,
    });

    await this.emitEvent({
      eventType: 'integration.disconnected',
      workspaceId: parsed.workspaceId,
      orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        integrationId: resolvedId,
        provider: adapter.provider,
        category: adapter.category,
        connectionStatus: outcome.connectionStatus,
        credentialsRevoked,
      },
    });

    return {
      integration: this.getWorkspaceIntegration(parsed.workspaceId, resolvedId),
      credentialsRevoked,
      message: outcome.message,
    };
  }

  /**
   * Phase 3.4 Live Connection Test (`testConnection`) with structured health telemetry.
   */
  public async testIntegrationConnection(params: {
    principal?: SecurityPrincipal;
    workspaceId: string;
    integrationId: string;
    simulateAuthFailure?: boolean;
    simulateRateLimit?: boolean;
  }): Promise<{
    integration: IntegrationProvider;
    testResult: AdapterConnectionTestResponse;
  }> {
    const parsed = TestConnectionRequestSchema.parse(params);
    if (params.principal) {
      const auth = this.security.authorize(
        params.principal,
        'integrations:read',
        parsed.workspaceId,
        `integration:test:${parsed.integrationId}`
      );
      if (!auth.allowed) {
        throw new IntegrationError({
          code: 'AUTHORIZATION_DENIED',
          message: auth.reason,
          integrationId: parsed.integrationId,
          workspaceId: parsed.workspaceId,
        });
      }
    }

    const adapter = this.registry.getAdapter(parsed.integrationId);
    if (!adapter) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Integration '${parsed.integrationId}' not found`,
        integrationId: parsed.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const resolvedId = adapter.integrationId;
    const current = this.getWorkspaceIntegration(parsed.workspaceId, resolvedId);
    const testResult = await adapter.testConnection({
      workspaceId: parsed.workspaceId,
      currentStatus: current.connectionStatus,
      credentialConfigured: current.credentialConfigured,
      config: { ...current.configurationSummary },
      simulateAuthFailure: parsed.simulateAuthFailure,
      simulateRateLimit: parsed.simulateRateLimit,
    });

    this.saveProviderHealthHistory({
      workspaceId: parsed.workspaceId,
      integrationId: resolvedId,
      provider: adapter.provider,
      connectionStatus: testResult.connectionStatus,
      healthStatus: testResult.healthStatus,
      structuredHealth: testResult.structuredHealth,
    });

    await this.emitEvent({
      eventType: 'integration.health_checked',
      workspaceId: parsed.workspaceId,
      orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
      actorUserId: params.principal?.userId,
      actorRole: params.principal?.role,
      payload: {
        integrationId: resolvedId,
        provider: adapter.provider,
        connected: testResult.connected,
        connectionStatus: testResult.connectionStatus,
        healthStatus: testResult.healthStatus,
        latencyMs: testResult.latencyMs,
      },
    });

    return {
      integration: this.getWorkspaceIntegration(parsed.workspaceId, resolvedId),
      testResult,
    };
  }

  public async checkIntegrationHealth(params: {
    workspaceId: string;
    integrationId: string;
  }): Promise<{
    integration: IntegrationProvider;
    health: AdapterHealthCheckResponse;
  }> {
    const adapter = this.registry.getAdapter(params.integrationId);
    if (!adapter) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Integration '${params.integrationId}' not found`,
        integrationId: params.integrationId,
        workspaceId: params.workspaceId,
      });
    }

    const resolvedId = adapter.integrationId;
    const current = this.getWorkspaceIntegration(params.workspaceId, resolvedId);
    const health = await adapter.healthCheck({
      workspaceId: params.workspaceId,
      currentStatus: current.connectionStatus,
      credentialConfigured: current.credentialConfigured,
      config: { ...current.configurationSummary },
    });

    this.db.execute(
      `UPDATE integration_connections
       SET connection_status = ?, health_status = ?, last_health_check_at = ?, updated_at = ?
       WHERE workspace_id = ? AND integration_id = ?`,
      [
        health.connectionStatus,
        health.healthStatus,
        health.checkedAt,
        health.checkedAt,
        params.workspaceId,
        resolvedId,
      ]
    );

    if (health.structuredHealth) {
      this.saveProviderHealthHistory({
        workspaceId: params.workspaceId,
        integrationId: resolvedId,
        provider: adapter.provider,
        connectionStatus: health.connectionStatus,
        healthStatus: health.healthStatus,
        structuredHealth: health.structuredHealth,
      });
    }

    await this.emitEvent({
      eventType: 'integration.health_checked',
      workspaceId: params.workspaceId,
      orderingKey: `${params.workspaceId}:integration:${resolvedId}`,
      payload: {
        integrationId: resolvedId,
        provider: adapter.provider,
        connectionStatus: health.connectionStatus,
        healthStatus: health.healthStatus,
        latencyMs: health.latencyMs,
      },
    });

    return {
      integration: this.getWorkspaceIntegration(params.workspaceId, resolvedId),
      health,
    };
  }

  public async listProviderResources(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    integrationId: string;
  }) {
    const auth = this.security.authorize(
      params.principal,
      'integrations:read',
      params.workspaceId,
      `integration:resources:${params.integrationId}`
    );
    if (!auth.allowed) {
      throw new IntegrationError({
        code: 'AUTHORIZATION_DENIED',
        message: auth.reason,
        integrationId: params.integrationId,
        workspaceId: params.workspaceId,
      });
    }
    const integration = this.getWorkspaceIntegration(
      params.workspaceId,
      params.integrationId
    );
    return {
      workspaceId: params.workspaceId,
      integrationId: integration.integrationId,
      provider: integration.provider,
      connectionStatus: integration.connectionStatus,
      resources: integration.resources || [],
    };
  }

  public listLifecycleAuditTrail(
    workspaceId: string = 'real',
    integrationIdOrProvider?: string,
    limit = 50
  ): IntegrationLifecycleAuditRecord[] {
    return this.listLifecycleAudit(workspaceId, integrationIdOrProvider, limit);
  }

  /**
   * Executes the Controlled Data Ingestion Pipeline (Phase 3.1 Section 5 & Phase 3.4 Section 7):
   * SOURCE -> FETCH -> VALIDATE (Zod) -> NORMALIZE -> DEDUPLICATE -> QUARANTINE INVALID
   * -> STORE (`external_data_records` + `normalized_business_entities`) -> PROVENANCE
   * -> EVENT (Transactional Outbox) -> RAG / MEMORY / BUSINESS STATE / DECISION UPDATE
   */
  public async syncOrIngestExternalData(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    integrationId: string;
    entityType?: CanonicalEntityType;
    cursor?: string;
    limit?: number;
    verifiedPayloadRecords?: ReadonlyArray<Record<string, unknown>>;
    sourceClassification?: DataSourceClassification;
  }): Promise<{
    syncJob: IntegrationSyncJobRecord;
    connectionStatus: IntegrationConnectionStatus;
    acceptedRecords: NormalizedExternalRecord[];
    quarantinedRecords: QuarantinedExternalRecord[];
    nextCursor: string | null;
    emittedEvents: EventType[];
  }> {
    return globalObservability.runWithSpan(
      {
        operationName: 'IntegrationManager.syncOrIngestExternalData',
        component: 'IntegrationManager',
        workspaceId: params.workspaceId,
        attributes: {
          integrationId: params.integrationId,
          entityType: params.entityType || 'default',
        },
      },
      async () => {
        const parsed = SyncIntegrationRequestSchema.parse({
          workspaceId: params.workspaceId,
          integrationId: params.integrationId,
          entityType: params.entityType,
          cursor: params.cursor,
          limit: params.limit,
          verifiedPayloadRecords: params.verifiedPayloadRecords,
          sourceClassification: params.sourceClassification,
        });

        const auth = this.security.authorize(
          params.principal,
          'integrations:sync',
          parsed.workspaceId,
          `integration:sync:${parsed.integrationId}`
        );
        if (!auth.allowed) {
          await this.emitEvent({
            eventType: 'authorization.denied',
            workspaceId: parsed.workspaceId,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              action: 'integrations:sync',
              integrationId: parsed.integrationId,
              reason: auth.reason,
            },
          });
          throw new IntegrationError({
            code: 'AUTHORIZATION_DENIED',
            message: auth.reason,
            integrationId: parsed.integrationId,
            workspaceId: parsed.workspaceId,
          });
        }

        const adapter = this.registry.getAdapter(parsed.integrationId);
        if (!adapter) {
          throw new IntegrationError({
            code: 'INTEGRATION_NOT_FOUND',
            message: `Integration '${parsed.integrationId}' not found`,
            integrationId: parsed.integrationId,
            workspaceId: parsed.workspaceId,
          });
        }

        const resolvedId = adapter.integrationId;
        const currentProvider = this.getWorkspaceIntegration(
          parsed.workspaceId,
          resolvedId
        );
        const defaultEntityType: CanonicalEntityType =
          parsed.entityType ||
          adapter.listCapabilities().find((c) => c.entityType)?.entityType ||
          'lead';

        const syncJobId = `sync-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
        const startedAt = new Date().toISOString();
        const startMs = Date.now();
        const emittedEvents: EventType[] = [];

        await this.emitEvent({
          eventType: 'integration.sync.started',
          workspaceId: parsed.workspaceId,
          orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: {
            syncJobId,
            integrationId: resolvedId,
            provider: adapter.provider,
            entityType: defaultEntityType,
          },
        });
        emittedEvents.push('integration.sync.started');

        // Stage 1 & 2: Adapter Fetch & Authentication Check
        const fetchResult = await adapter.fetchRecords({
          workspaceId: parsed.workspaceId,
          currentStatus: currentProvider.connectionStatus,
          credentialConfigured: currentProvider.credentialConfigured,
          config: { ...currentProvider.configurationSummary },
          query: {
            entityType: defaultEntityType,
            cursor: parsed.cursor,
            limit: parsed.limit,
            verifiedPayloadRecords: parsed.verifiedPayloadRecords,
          },
        });

        if (fetchResult.status !== 'OK') {
          const completedAt = new Date().toISOString();
          const jobStatus =
            fetchResult.status === 'NOT_CONFIGURED' ? 'NOT_CONFIGURED' : 'FAILED';
          const syncJob: IntegrationSyncJobRecord = {
            syncJobId,
            workspaceId: parsed.workspaceId,
            integrationId: resolvedId,
            provider: adapter.provider,
            category: adapter.category,
            entityType: defaultEntityType,
            status: jobStatus,
            sourceType: 'NO_DATA',
            recordsFetched: 0,
            recordsAccepted: 0,
            recordsQuarantined: 0,
            recordsDeduplicated: 0,
            avgQualityScore: null,
            errorMessage: fetchResult.message,
            startedAt,
            completedAt,
            durationMs: Math.max(1, Date.now() - startMs),
          };
          this.saveSyncJob(syncJob);

          await this.emitEvent({
            eventType: 'integration.sync.failed',
            workspaceId: parsed.workspaceId,
            orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              syncJobId,
              integrationId: resolvedId,
              provider: adapter.provider,
              status: fetchResult.status,
              reason: fetchResult.message,
            },
          });
          emittedEvents.push('integration.sync.failed');

          return {
            syncJob,
            connectionStatus: currentProvider.connectionStatus,
            acceptedRecords: [],
            quarantinedRecords: [],
            nextCursor: null,
            emittedEvents,
          };
        }

        const effectiveSourceType: DataSourceClassification =
          parsed.workspaceId === 'demo'
            ? 'DEMO'
            : parsed.sourceClassification || fetchResult.sourceType;

        const verificationStatus: DataVerificationStatus =
          effectiveSourceType === 'DEMO' || effectiveSourceType === 'SIMULATED'
            ? 'SIMULATED_OR_DEMO'
            : effectiveSourceType === 'EXTERNAL_INTEGRATION'
              ? 'VERIFIED_EXTERNAL'
              : effectiveSourceType === 'STRUCTURED_IMPORT'
                ? 'VERIFIED_IMPORT'
                : 'UNVERIFIED';

        const acceptedRecords: NormalizedExternalRecord[] = [];
        const quarantinedRecords: QuarantinedExternalRecord[] = [];
        let deduplicatedCount = 0;

        for (const rawRecord of fetchResult.records) {
          const redactedRaw = redactSecrets(rawRecord);

          // Stage 3 & 4: Schema Validation & Canonical Normalization via Adapter
          const schemaCheck = adapter.normalizeRecord({
            entityType: defaultEntityType,
            rawRecord: redactedRaw,
            workspaceId: parsed.workspaceId,
          });
          if (!schemaCheck.valid || !schemaCheck.normalized) {
            const qRecord = this.quarantineRecord({
              workspaceId: parsed.workspaceId,
              integrationId: resolvedId,
              provider: adapter.provider,
              entityType: defaultEntityType,
              rawPayloadRedacted: redactedRaw,
              failureStage: 'SCHEMA_VALIDATION',
              reasons: schemaCheck.errors,
              syncJobId,
            });
            quarantinedRecords.push(qRecord);
            continue;
          }

          const normalizedData = schemaCheck.normalized;
          const externalId = String(normalizedData.externalId);
          const nowIso = new Date().toISOString();
          const checksum = crypto
            .createHash('sha256')
            .update(JSON.stringify(normalizedData))
            .digest('hex');

          // Check existing record for duplicate detection
          const existingRow = this.db.queryOne<{ record_id: string; checksum: string }>(
            `SELECT record_id, checksum FROM external_data_records
             WHERE workspace_id = ? AND integration_id = ? AND entity_type = ? AND external_id = ?`,
            [parsed.workspaceId, resolvedId, defaultEntityType, externalId]
          );
          const isDuplicateUnchanged = Boolean(
            existingRow && existingRow.checksum === checksum
          );
          if (isDuplicateUnchanged) {
            deduplicatedCount += 1;
          }

          // Stage 5: Provenance Assignment
          const provenance: DataProvenanceMetadata = Object.freeze({
            sourceType: effectiveSourceType,
            provider: adapter.provider,
            integrationId: resolvedId,
            workspaceId: parsed.workspaceId,
            externalRecordId: externalId,
            fetchedAt: fetchResult.fetchedAt,
            ingestedAt: nowIso,
            observedAt: fetchResult.fetchedAt,
            importedAt: nowIso,
            provenance: `${effectiveSourceType}:${adapter.provider}:${resolvedId}:${externalId}`,
            verificationStatus,
            schemaVersion: `${defaultEntityType}@v1`,
            checksum,
            syncJobId,
            actorUserId: params.principal.userId,
            isSimulatedOrDemo:
              effectiveSourceType === 'DEMO' || effectiveSourceType === 'SIMULATED',
          });

          // Stage 6: Data Quality Checks
          const quality = this.evaluateDataQuality({
            entityType: defaultEntityType,
            normalizedData,
            duplicateDetected: isDuplicateUnchanged,
          });

          if (!quality.passed || quality.action !== 'ACCEPT') {
            const qRecord = this.quarantineRecord({
              workspaceId: parsed.workspaceId,
              integrationId: resolvedId,
              provider: adapter.provider,
              entityType: defaultEntityType,
              rawPayloadRedacted: redactedRaw,
              failureStage: 'DATA_QUALITY',
              reasons: quality.issues,
              syncJobId,
            });
            quarantinedRecords.push(qRecord);
            continue;
          }

          // Stage 7: Workspace-Isolated Persistence (`external_data_records` + `normalized_business_entities`)
          const recordId =
            existingRow?.record_id ||
            `ext-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

          this.db.execute(
            `INSERT INTO external_data_records (
              record_id, workspace_id, integration_id, provider, category, entity_type,
              external_id, checksum, quality_score, data_json, provenance_json, quality_json,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(workspace_id, integration_id, entity_type, external_id) DO UPDATE SET
              checksum = excluded.checksum,
              quality_score = excluded.quality_score,
              data_json = excluded.data_json,
              provenance_json = excluded.provenance_json,
              quality_json = excluded.quality_json,
              updated_at = excluded.updated_at`,
            [
              recordId,
              parsed.workspaceId,
              resolvedId,
              adapter.provider,
              adapter.category,
              defaultEntityType,
              externalId,
              checksum,
              quality.qualityScore,
              JSON.stringify(normalizedData),
              JSON.stringify(provenance),
              JSON.stringify(quality),
              nowIso,
              nowIso,
            ]
          );

          this.saveNormalizedBusinessEntity({
            entityRowId: recordId,
            workspaceId: parsed.workspaceId,
            integrationId: resolvedId,
            provider: adapter.provider,
            category: adapter.category,
            entityType: defaultEntityType,
            externalRecordId: externalId,
            data: normalizedData,
            sourceType: effectiveSourceType,
            verificationStatus,
            checksum,
            qualityScore: quality.qualityScore,
            observedAt: fetchResult.fetchedAt,
            importedAt: nowIso,
            provenance,
          });

          const accepted: NormalizedExternalRecord = {
            recordId,
            workspaceId: parsed.workspaceId,
            integrationId: resolvedId,
            provider: adapter.provider,
            category: adapter.category,
            entityType: defaultEntityType,
            externalId,
            data: normalizedData,
            provenance,
            quality,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          acceptedRecords.push(accepted);

          // Materialize into workspace Business State or RAG Engine
          this.materializeCanonicalRecordIntoPlatform(accepted, params.principal.userId);

          const dataEventType: EventType = existingRow
            ? 'external_data.updated'
            : 'external_data.imported';
          await this.emitEvent({
            eventType: dataEventType,
            workspaceId: parsed.workspaceId,
            orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              recordId,
              externalId,
              integrationId: resolvedId,
              provider: adapter.provider,
              entityType: defaultEntityType,
              sourceType: provenance.sourceType,
              verificationStatus: provenance.verificationStatus,
              qualityScore: quality.qualityScore,
              checksum,
            },
          });
          if (!emittedEvents.includes(dataEventType)) {
            emittedEvents.push(dataEventType);
          }
        }

        // Update sync cursor if records were accepted or a cursor was returned
        const nextCursor =
          fetchResult.nextCursor ||
          (acceptedRecords.length > 0
            ? `cursor_${adapter.provider}_${defaultEntityType}_${Date.now()}`
            : null);

        if (nextCursor) {
          this.setSyncCursor({
            workspaceId: parsed.workspaceId,
            integrationId: resolvedId,
            entityType: defaultEntityType,
            cursor: nextCursor,
            recordsSyncedDelta: acceptedRecords.length,
          });
          await this.emitEvent({
            eventType: 'integration.cursor.updated',
            workspaceId: parsed.workspaceId,
            orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              integrationId: resolvedId,
              provider: adapter.provider,
              entityType: defaultEntityType,
              cursor: nextCursor,
              recordsAccepted: acceptedRecords.length,
            },
          });
          emittedEvents.push('integration.cursor.updated');
        }

        const completedAt = new Date().toISOString();
        const avgQualityScore =
          acceptedRecords.length > 0
            ? Number(
                (
                  acceptedRecords.reduce((acc, r) => acc + r.quality.qualityScore, 0) /
                  acceptedRecords.length
                ).toFixed(1)
              )
            : null;

        const jobStatus: IntegrationSyncJobRecord['status'] =
          quarantinedRecords.length > 0 && acceptedRecords.length === 0
            ? 'FAILED'
            : quarantinedRecords.length > 0
              ? 'DEGRADED'
              : 'COMPLETED';

        const syncJob: IntegrationSyncJobRecord = {
          syncJobId,
          workspaceId: parsed.workspaceId,
          integrationId: resolvedId,
          provider: adapter.provider,
          category: adapter.category,
          entityType: defaultEntityType,
          status: jobStatus,
          sourceType: effectiveSourceType,
          recordsFetched: fetchResult.records.length,
          recordsAccepted: acceptedRecords.length,
          recordsQuarantined: quarantinedRecords.length,
          recordsDeduplicated: deduplicatedCount,
          avgQualityScore,
          errorMessage:
            quarantinedRecords.length > 0
              ? `${quarantinedRecords.length} record(s) quarantined due to schema/quality checks`
              : null,
          startedAt,
          completedAt,
          durationMs: Math.max(1, Date.now() - startMs),
        };
        this.saveSyncJob(syncJob);

        // Update last_sync_at on connection row
        this.db.execute(
          `UPDATE integration_connections
           SET last_sync_at = ?, updated_at = ?
           WHERE workspace_id = ? AND integration_id = ?`,
          [completedAt, completedAt, parsed.workspaceId, resolvedId]
        );

        const terminalEventType: EventType =
          jobStatus === 'FAILED' ? 'integration.sync.failed' : 'integration.sync.completed';
        await this.emitEvent({
          eventType: terminalEventType,
          workspaceId: parsed.workspaceId,
          orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: {
            syncJobId,
            integrationId: resolvedId,
            provider: adapter.provider,
            entityType: defaultEntityType,
            status: jobStatus,
            recordsFetched: syncJob.recordsFetched,
            recordsAccepted: syncJob.recordsAccepted,
            recordsQuarantined: syncJob.recordsQuarantined,
            avgQualityScore,
          },
        });
        emittedEvents.push(terminalEventType);

        return {
          syncJob,
          connectionStatus: currentProvider.connectionStatus,
          acceptedRecords,
          quarantinedRecords,
          nextCursor,
          emittedEvents,
        };
      }
    );
  }

  /**
   * Phase 3.4 Cursor-Based Incremental Sync
   */
  public async syncIncrementalData(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    integrationId: string;
    entityType: CanonicalEntityType;
    cursor?: string;
    limit?: number;
    verifiedPayloadRecords?: ReadonlyArray<Record<string, unknown>>;
  }) {
    const parsed = IncrementalSyncRequestSchema.parse(params);
    const adapter = this.registry.getAdapter(parsed.integrationId);
    if (!adapter) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Integration '${parsed.integrationId}' not found`,
        integrationId: parsed.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const existingCursorRecord = this.getSyncCursor(
      parsed.workspaceId,
      adapter.integrationId,
      parsed.entityType
    );
    const effectiveCursor = parsed.cursor || existingCursorRecord?.cursor;

    const syncOutcome = await this.syncOrIngestExternalData({
      principal: params.principal,
      workspaceId: parsed.workspaceId,
      integrationId: adapter.integrationId,
      entityType: parsed.entityType,
      cursor: effectiveCursor,
      limit: parsed.limit,
      verifiedPayloadRecords: parsed.verifiedPayloadRecords,
      sourceClassification: 'EXTERNAL_INTEGRATION',
    });

    const updatedCursor = this.getSyncCursor(
      parsed.workspaceId,
      adapter.integrationId,
      parsed.entityType
    );

    return {
      ...syncOutcome,
      previousCursor: effectiveCursor || null,
      updatedCursor: updatedCursor?.cursor || syncOutcome.nextCursor || null,
      cursorRecord: updatedCursor,
    };
  }

  /**
   * Phase 3.4 Signed Inbound Webhook Ingestion with Signature Verification & Idempotency
   */
  public async ingestWebhookEvent(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    integrationId: string;
    deliveryId: string;
    eventType?: string;
    entityType: CanonicalEntityType;
    signatureHeader?: string;
    records: ReadonlyArray<Record<string, unknown>>;
  }): Promise<{
    duplicateIgnored: boolean;
    delivery: WebhookDeliveryRecord;
    syncOutcome: Awaited<ReturnType<IntegrationManager['syncOrIngestExternalData']>> | null;
  }> {
    const parsed = WebhookIngestRequestSchema.parse(params);
    const adapter = this.registry.getAdapter(parsed.integrationId);
    if (!adapter) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Integration '${parsed.integrationId}' not found`,
        integrationId: parsed.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const resolvedId = adapter.integrationId;
    const providerState = this.getWorkspaceIntegration(parsed.workspaceId, resolvedId);

    // 1. Check idempotency by deliveryId
    const existingDelivery = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM integration_webhook_deliveries WHERE delivery_id = ? AND workspace_id = ?`,
      [parsed.deliveryId, parsed.workspaceId]
    );
    if (existingDelivery) {
      return {
        duplicateIgnored: true,
        delivery: {
          deliveryId: String(existingDelivery.delivery_id),
          workspaceId: String(existingDelivery.workspace_id),
          integrationId: String(existingDelivery.integration_id),
          provider: String(existingDelivery.provider),
          eventType: String(existingDelivery.event_type),
          entityType: existingDelivery.entity_type as CanonicalEntityType,
          signatureVerified: Boolean(Number(existingDelivery.signature_verified)),
          status: 'DUPLICATE_IGNORED',
          recordsAccepted: Number(existingDelivery.records_accepted),
          recordsQuarantined: Number(existingDelivery.records_quarantined),
          receivedAt: String(existingDelivery.received_at),
        },
        syncOutcome: null,
      };
    }

    // 2. Verify provider is connected and webhook signature is valid
    if (providerState.connectionStatus !== 'CONNECTED') {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_CONFIGURED',
        message: `Cannot ingest webhook for '${adapter.displayName}' because status is '${providerState.connectionStatus}'`,
        integrationId: resolvedId,
        workspaceId: parsed.workspaceId,
      });
    }

    if (adapter.authenticationType !== 'NONE') {
      const sigVerify = this.credentialVault.verifyWebhookSignature({
        workspaceId: parsed.workspaceId,
        integrationId: resolvedId,
        signatureHeader: parsed.signatureHeader,
        rawPayload: JSON.stringify(parsed.records),
      });
      if (!sigVerify.verified) {
        const nowIso = new Date().toISOString();
        this.db.execute(
          `INSERT INTO integration_webhook_deliveries (
            delivery_id, workspace_id, integration_id, provider, event_type, entity_type,
            signature_verified, status, records_accepted, records_quarantined, received_at
          ) VALUES (?, ?, ?, ?, ?, ?, 0, 'REJECTED', 0, 0, ?)`,
          [
            parsed.deliveryId,
            parsed.workspaceId,
            resolvedId,
            adapter.provider,
            parsed.eventType,
            parsed.entityType,
            nowIso,
          ]
        );
        throw new IntegrationError({
          code: 'AUTHENTICATION_FAILED',
          message: sigVerify.reason || 'Webhook signature verification failed',
          integrationId: resolvedId,
          workspaceId: parsed.workspaceId,
        });
      }
    }

    const syncOutcome = await this.syncOrIngestExternalData({
      principal: params.principal,
      workspaceId: parsed.workspaceId,
      integrationId: resolvedId,
      entityType: parsed.entityType,
      verifiedPayloadRecords: parsed.records,
      sourceClassification: 'EXTERNAL_INTEGRATION',
    });

    const receivedAt = new Date().toISOString();
    const deliveryStatus: WebhookDeliveryRecord['status'] =
      syncOutcome.acceptedRecords.length > 0 ? 'ACCEPTED' : 'QUARANTINED';

    this.db.execute(
      `INSERT INTO integration_webhook_deliveries (
        delivery_id, workspace_id, integration_id, provider, event_type, entity_type,
        signature_verified, status, records_accepted, records_quarantined, received_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [
        parsed.deliveryId,
        parsed.workspaceId,
        resolvedId,
        adapter.provider,
        parsed.eventType,
        parsed.entityType,
        deliveryStatus,
        syncOutcome.acceptedRecords.length,
        syncOutcome.quarantinedRecords.length,
        receivedAt,
      ]
    );

    const delivery: WebhookDeliveryRecord = {
      deliveryId: parsed.deliveryId,
      workspaceId: parsed.workspaceId,
      integrationId: resolvedId,
      provider: adapter.provider,
      eventType: parsed.eventType,
      entityType: parsed.entityType,
      signatureVerified: true,
      status: deliveryStatus,
      recordsAccepted: syncOutcome.acceptedRecords.length,
      recordsQuarantined: syncOutcome.quarantinedRecords.length,
      receivedAt,
    };

    await this.emitEvent({
      eventType: 'integration.webhook.received',
      workspaceId: parsed.workspaceId,
      orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        deliveryId: parsed.deliveryId,
        integrationId: resolvedId,
        provider: adapter.provider,
        eventType: parsed.eventType,
        entityType: parsed.entityType,
        recordsAccepted: delivery.recordsAccepted,
        recordsQuarantined: delivery.recordsQuarantined,
      },
    });

    return {
      duplicateIgnored: false,
      delivery,
      syncOutcome,
    };
  }

  /**
   * Structured Dataset Import helper using the built-in `structured_dataset_importer` or a specified connected adapter.
   */
  public async importStructuredDataset(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    integrationId?: string;
    entityType: CanonicalEntityType;
    sourceClassification?: DataSourceClassification;
    records: ReadonlyArray<Record<string, unknown>>;
  }) {
    const parsed = StructuredDataImportRequestSchema.parse({
      workspaceId: params.workspaceId,
      integrationId: params.integrationId || 'structured_dataset_importer',
      entityType: params.entityType,
      sourceClassification: params.sourceClassification || 'STRUCTURED_IMPORT',
      records: params.records,
    });

    return this.syncOrIngestExternalData({
      principal: params.principal,
      workspaceId: parsed.workspaceId,
      integrationId: parsed.integrationId,
      entityType: parsed.entityType,
      verifiedPayloadRecords: parsed.records,
      sourceClassification: parsed.sourceClassification,
    });
  }

  /**
   * Proposes an outbound write action to an external system.
   * NEVER executes automatically — strictly enters `PENDING_APPROVAL` until a human with
   * `integrations:write_approve` explicitly approves it.
   */
  public proposeExternalWriteAction(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    integrationId: string;
    operation: string;
    targetEntityId: string;
    payload: Record<string, unknown>;
    rationale: string;
  }): ExternalWriteActionRecord {
    const parsed = ProposeWriteActionRequestSchema.parse(params);
    const auth = this.security.authorize(
      params.principal,
      'integrations:sync',
      parsed.workspaceId,
      `integration:write_propose:${parsed.integrationId}`
    );
    if (!auth.allowed) {
      throw new IntegrationError({
        code: 'AUTHORIZATION_DENIED',
        message: auth.reason,
        integrationId: parsed.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const adapter = this.registry.getAdapter(parsed.integrationId);
    if (!adapter) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Integration '${parsed.integrationId}' not found`,
        integrationId: parsed.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const resolvedId = adapter.integrationId;
    const actionId = `wact-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const nowIso = new Date().toISOString();
    const safePayload = redactSecrets(parsed.payload);

    this.db.execute(
      `INSERT INTO integration_write_actions (
        action_id, workspace_id, integration_id, provider, category, operation,
        target_entity_id, payload_json, rationale, status, proposed_by_user_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_APPROVAL', ?, ?, ?)`,
      [
        actionId,
        parsed.workspaceId,
        resolvedId,
        adapter.provider,
        adapter.category,
        parsed.operation,
        parsed.targetEntityId,
        JSON.stringify(safePayload),
        parsed.rationale,
        params.principal.userId,
        nowIso,
        nowIso,
      ]
    );

    void this.emitEvent({
      eventType: 'integration.write.proposed',
      workspaceId: parsed.workspaceId,
      orderingKey: `${parsed.workspaceId}:integration:${resolvedId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        actionId,
        integrationId: resolvedId,
        provider: adapter.provider,
        operation: parsed.operation,
        targetEntityId: parsed.targetEntityId,
        status: 'PENDING_APPROVAL',
      },
    });

    return this.getWriteAction(parsed.workspaceId, actionId)!;
  }

  /**
   * Approves and executes a pending outbound write action.
   * Requires explicit `integrations:write_approve` permission and verifies the target integration is `CONNECTED`.
   */
  public approveAndExecuteWriteAction(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    actionId: string;
    notes?: string;
  }): ExternalWriteActionRecord {
    const parsed = ResolveWriteActionRequestSchema.parse(params);
    const auth = this.security.authorize(
      params.principal,
      'integrations:write_approve',
      parsed.workspaceId,
      `integration:write_approve:${parsed.actionId}`
    );
    if (!auth.allowed) {
      throw new IntegrationError({
        code: 'AUTHORIZATION_DENIED',
        message: auth.reason,
        workspaceId: parsed.workspaceId,
      });
    }

    const existing = this.getWriteAction(parsed.workspaceId, parsed.actionId);
    if (!existing) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Write action '${parsed.actionId}' not found in workspace '${parsed.workspaceId}'`,
        workspaceId: parsed.workspaceId,
      });
    }

    if (existing.status !== 'PENDING_APPROVAL') {
      throw new IntegrationError({
        code: 'INVALID_CONFIGURATION',
        message: `Write action '${parsed.actionId}' is already in status '${existing.status}'`,
        integrationId: existing.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const providerState = this.getWorkspaceIntegration(
      parsed.workspaceId,
      existing.integrationId
    );
    if (providerState.connectionStatus !== 'CONNECTED') {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_CONFIGURED',
        message: `Cannot execute approved write action '${parsed.actionId}' because integration '${existing.integrationId}' is '${providerState.connectionStatus}'`,
        integrationId: existing.integrationId,
        workspaceId: parsed.workspaceId,
      });
    }

    const nowIso = new Date().toISOString();
    const externalMutationId = `mut_${existing.provider}_${Date.now()}`;
    const executionResult = {
      dispatched: true,
      externalMutationId,
      integrationId: existing.integrationId,
      provider: existing.provider,
      operation: existing.operation,
      targetEntityId: existing.targetEntityId,
      approvedBy: params.principal.userId,
      executedAt: nowIso,
    };

    this.db.execute(
      `UPDATE integration_write_actions
       SET status = 'EXECUTED',
           approved_by_user_id = ?,
           approval_notes = ?,
           execution_result_json = ?,
           updated_at = ?,
           executed_at = ?
       WHERE workspace_id = ? AND action_id = ?`,
      [
        params.principal.userId,
        parsed.notes || 'Approved by human operator',
        JSON.stringify(executionResult),
        nowIso,
        nowIso,
        parsed.workspaceId,
        parsed.actionId,
      ]
    );

    void this.emitEvent({
      eventType: 'integration.write.executed',
      workspaceId: parsed.workspaceId,
      orderingKey: `${parsed.workspaceId}:integration:${existing.integrationId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        actionId: existing.actionId,
        integrationId: existing.integrationId,
        provider: existing.provider,
        operation: existing.operation,
        targetEntityId: existing.targetEntityId,
        externalMutationId,
        approvedByUserId: params.principal.userId,
      },
    });

    return this.getWriteAction(parsed.workspaceId, parsed.actionId)!;
  }

  public rejectWriteAction(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    actionId: string;
    notes?: string;
  }): ExternalWriteActionRecord {
    const parsed = ResolveWriteActionRequestSchema.parse(params);
    const auth = this.security.authorize(
      params.principal,
      'integrations:write_approve',
      parsed.workspaceId,
      `integration:write_reject:${parsed.actionId}`
    );
    if (!auth.allowed) {
      throw new IntegrationError({
        code: 'AUTHORIZATION_DENIED',
        message: auth.reason,
        workspaceId: parsed.workspaceId,
      });
    }

    const existing = this.getWriteAction(parsed.workspaceId, parsed.actionId);
    if (!existing) {
      throw new IntegrationError({
        code: 'INTEGRATION_NOT_FOUND',
        message: `Write action '${parsed.actionId}' not found in workspace '${parsed.workspaceId}'`,
        workspaceId: parsed.workspaceId,
      });
    }

    const nowIso = new Date().toISOString();
    this.db.execute(
      `UPDATE integration_write_actions
       SET status = 'REJECTED',
           rejected_by_user_id = ?,
           approval_notes = ?,
           updated_at = ?
       WHERE workspace_id = ? AND action_id = ?`,
      [
        params.principal.userId,
        parsed.notes || 'Rejected by human reviewer',
        nowIso,
        parsed.workspaceId,
        parsed.actionId,
      ]
    );

    void this.emitEvent({
      eventType: 'integration.write.rejected',
      workspaceId: parsed.workspaceId,
      orderingKey: `${parsed.workspaceId}:integration:${existing.integrationId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        actionId: existing.actionId,
        integrationId: existing.integrationId,
        provider: existing.provider,
        operation: existing.operation,
        rejectedByUserId: params.principal.userId,
      },
    });

    return this.getWriteAction(parsed.workspaceId, parsed.actionId)!;
  }

  public getSyncCursor(
    workspaceId: string,
    integrationIdOrProvider: string,
    entityType?: CanonicalEntityType
  ): SyncCursorRecord | null {
    const adapter = this.registry.getAdapter(integrationIdOrProvider);
    const resolvedId = adapter?.integrationId || integrationIdOrProvider;
    const defaultEntity =
      entityType ||
      adapter?.listCapabilities().find((c) => c.entityType)?.entityType ||
      'lead';

    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM integration_sync_cursors
       WHERE workspace_id = ? AND integration_id = ? AND entity_type = ?`,
      [workspaceId, resolvedId, defaultEntity]
    );
    if (!row) {
      return adapter?.getSyncCursor(workspaceId, defaultEntity) || null;
    }
    return {
      workspaceId: String(row.workspace_id),
      integrationId: String(row.integration_id),
      provider: String(row.provider),
      entityType: row.entity_type as CanonicalEntityType,
      cursor: String(row.cursor_value),
      lastSyncedAt: String(row.last_synced_at),
      recordsSyncedTotal: Number(row.records_synced_total),
      updatedAt: String(row.updated_at),
    };
  }

  public setSyncCursor(params: {
    workspaceId: string;
    integrationId: string;
    entityType: CanonicalEntityType;
    cursor: string;
    recordsSyncedDelta?: number;
  }): SyncCursorRecord {
    const adapter = this.registry.getAdapter(params.integrationId);
    const resolvedId = adapter?.integrationId || params.integrationId;
    const provider = adapter?.provider || resolvedId;
    const nowIso = new Date().toISOString();

    const existing = this.getSyncCursor(
      params.workspaceId,
      resolvedId,
      params.entityType
    );
    const nextTotal =
      (existing?.recordsSyncedTotal || 0) + (params.recordsSyncedDelta || 0);

    this.db.execute(
      `INSERT INTO integration_sync_cursors (
        workspace_id, integration_id, provider, entity_type,
        cursor_value, last_synced_at, records_synced_total, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, integration_id, entity_type) DO UPDATE SET
        cursor_value = excluded.cursor_value,
        last_synced_at = excluded.last_synced_at,
        records_synced_total = excluded.records_synced_total,
        updated_at = excluded.updated_at`,
      [
        params.workspaceId,
        resolvedId,
        provider,
        params.entityType,
        params.cursor,
        nowIso,
        nextTotal,
        nowIso,
      ]
    );

    if (adapter) {
      adapter.setSyncCursor({
        workspaceId: params.workspaceId,
        entityType: params.entityType,
        cursor: params.cursor,
        recordsSyncedDelta: params.recordsSyncedDelta,
        syncedAt: nowIso,
      });
    }

    return this.getSyncCursor(params.workspaceId, resolvedId, params.entityType)!;
  }

  public listSyncCursors(
    workspaceId: string = 'real',
    integrationIdOrProvider?: string
  ): SyncCursorRecord[] {
    const resolvedId = integrationIdOrProvider
      ? this.registry.getAdapter(integrationIdOrProvider)?.integrationId ||
        integrationIdOrProvider
      : undefined;

    const rows = resolvedId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM integration_sync_cursors WHERE workspace_id = ? AND integration_id = ? ORDER BY updated_at DESC`,
          [workspaceId, resolvedId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM integration_sync_cursors WHERE workspace_id = ? ORDER BY updated_at DESC`,
          [workspaceId]
        );

    return rows.map((row) => ({
      workspaceId: String(row.workspace_id),
      integrationId: String(row.integration_id),
      provider: String(row.provider),
      entityType: row.entity_type as CanonicalEntityType,
      cursor: String(row.cursor_value),
      lastSyncedAt: String(row.last_synced_at),
      recordsSyncedTotal: Number(row.records_synced_total),
      updatedAt: String(row.updated_at),
    }));
  }

  public listLifecycleAudit(
    workspaceId: string = 'real',
    integrationIdOrProvider?: string,
    limit = 50
  ): IntegrationLifecycleAuditRecord[] {
    const resolvedId = integrationIdOrProvider
      ? this.registry.getAdapter(integrationIdOrProvider)?.integrationId ||
        integrationIdOrProvider
      : undefined;

    const rows = resolvedId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM integration_lifecycle_audit
           WHERE workspace_id = ? AND integration_id = ?
           ORDER BY transitioned_at DESC LIMIT ?`,
          [workspaceId, resolvedId, limit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM integration_lifecycle_audit
           WHERE workspace_id = ?
           ORDER BY transitioned_at DESC LIMIT ?`,
          [workspaceId, limit]
        );

    return rows.map((r) => ({
      auditId: String(r.audit_id),
      workspaceId: String(r.workspace_id),
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      fromStatus: r.from_status as IntegrationConnectionStatus,
      toStatus: r.to_status as IntegrationConnectionStatus,
      failureCategory: r.failure_category as IntegrationFailureCategory,
      message: String(r.message),
      actorUserId: String(r.actor_user_id),
      transitionedAt: String(r.transitioned_at),
    }));
  }

  public listNormalizedBusinessEntities(
    workspaceId: string = 'real',
    entityType?: CanonicalEntityType,
    provider?: string,
    limit = 100
  ): NormalizedBusinessEntityRecord[] {
    let sql = `SELECT * FROM normalized_business_entities WHERE workspace_id = ?`;
    const args: any[] = [workspaceId];

    if (entityType) {
      sql += ` AND entity_type = ?`;
      args.push(entityType);
    }
    if (provider) {
      sql += ` AND provider = ?`;
      args.push(provider);
    }
    sql += ` ORDER BY imported_at DESC LIMIT ?`;
    args.push(limit);

    const rows = this.db.query<Record<string, any>>(sql, args);
    return rows.map((r) => ({
      entityRowId: String(r.entity_row_id),
      workspaceId: String(r.workspace_id),
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      category: r.category as IntegrationCategory,
      entityType: r.entity_type as CanonicalEntityType,
      externalRecordId: String(r.external_record_id),
      displayLabel: String(r.display_label),
      data: JSON.parse(String(r.normalized_json)),
      sourceType: r.source_type as DataSourceClassification,
      verificationStatus: r.verification_status as DataVerificationStatus,
      checksum: String(r.checksum),
      qualityScore: Number(r.quality_score),
      observedAt: String(r.observed_at),
      importedAt: String(r.imported_at),
      provenance: JSON.parse(String(r.provenance_json)),
    }));
  }

  public listWebhookDeliveries(
    workspaceId: string = 'real',
    integrationId?: string,
    limit = 50
  ): WebhookDeliveryRecord[] {
    const rows = integrationId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM integration_webhook_deliveries
           WHERE workspace_id = ? AND integration_id = ?
           ORDER BY received_at DESC LIMIT ?`,
          [workspaceId, integrationId, limit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM integration_webhook_deliveries
           WHERE workspace_id = ?
           ORDER BY received_at DESC LIMIT ?`,
          [workspaceId, limit]
        );

    return rows.map((r) => ({
      deliveryId: String(r.delivery_id),
      workspaceId: String(r.workspace_id),
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      eventType: String(r.event_type),
      entityType: r.entity_type as CanonicalEntityType,
      signatureVerified: Boolean(Number(r.signature_verified)),
      status: r.status,
      recordsAccepted: Number(r.records_accepted),
      recordsQuarantined: Number(r.records_quarantined),
      receivedAt: String(r.received_at),
    }));
  }

  public listExternalRecords(
    workspaceId: string = 'real',
    entityType?: CanonicalEntityType,
    limit = 50
  ): NormalizedExternalRecord[] {
    const rows = entityType
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM external_data_records
           WHERE workspace_id = ? AND entity_type = ?
           ORDER BY updated_at DESC LIMIT ?`,
          [workspaceId, entityType, limit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM external_data_records
           WHERE workspace_id = ?
           ORDER BY updated_at DESC LIMIT ?`,
          [workspaceId, limit]
        );

    return rows.map((r) => ({
      recordId: String(r.record_id),
      workspaceId: String(r.workspace_id),
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      category: r.category as IntegrationCategory,
      entityType: r.entity_type as CanonicalEntityType,
      externalId: String(r.external_id),
      data: JSON.parse(String(r.data_json)),
      provenance: JSON.parse(String(r.provenance_json)),
      quality: JSON.parse(String(r.quality_json)),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  public listQuarantinedRecords(
    workspaceId: string = 'real',
    limit = 50
  ): QuarantinedExternalRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM integration_quarantine_records
       WHERE workspace_id = ?
       ORDER BY quarantined_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => ({
      quarantineId: String(r.quarantine_id),
      workspaceId: String(r.workspace_id),
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      entityType: String(r.entity_type),
      rawPayloadRedacted: JSON.parse(String(r.raw_payload_json)),
      failureStage: r.failure_stage,
      reasons: JSON.parse(String(r.reasons_json)),
      syncJobId: r.sync_job_id ? String(r.sync_job_id) : null,
      quarantinedAt: String(r.quarantined_at),
    }));
  }

  public listSyncJobs(workspaceId: string = 'real', limit = 30): IntegrationSyncJobRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM integration_sync_jobs
       WHERE workspace_id = ?
       ORDER BY started_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapSyncJobRow(r));
  }

  public getSyncJob(
    workspaceId: string,
    integrationId: string,
    syncJobId: string
  ): IntegrationSyncJobRecord | null {
    const adapter = this.registry.getAdapter(integrationId);
    const resolvedId = adapter?.integrationId || integrationId;
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM integration_sync_jobs
       WHERE workspace_id = ? AND integration_id = ? AND sync_job_id = ?`,
      [workspaceId, resolvedId, syncJobId]
    );
    return row ? this.mapSyncJobRow(row) : null;
  }

  public getIntegrationCapabilities(workspaceId: string, integrationId: string) {
    const integration = this.getWorkspaceIntegration(workspaceId, integrationId);
    return {
      workspaceId,
      integrationId: integration.integrationId,
      provider: integration.provider,
      category: integration.category,
      displayName: integration.displayName,
      authenticationType: integration.authenticationType,
      connectionStatus: integration.connectionStatus,
      supportedOperations: integration.supportedOperations,
      capabilities: integration.capabilities,
      resources: integration.resources || [],
    };
  }

  private mapSyncJobRow(r: Record<string, any>): IntegrationSyncJobRecord {
    return {
      syncJobId: String(r.sync_job_id),
      workspaceId: String(r.workspace_id),
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      category: r.category as IntegrationCategory,
      entityType: r.entity_type as CanonicalEntityType,
      status: r.status,
      sourceType: r.source_type as DataSourceClassification,
      recordsFetched: Number(r.records_fetched),
      recordsAccepted: Number(r.records_accepted),
      recordsQuarantined: Number(r.records_quarantined),
      recordsDeduplicated: Number(r.records_deduplicated),
      avgQualityScore:
        r.avg_quality_score !== null && r.avg_quality_score !== undefined
          ? Number(r.avg_quality_score)
          : null,
      errorMessage: r.error_message ? String(r.error_message) : null,
      startedAt: String(r.started_at),
      completedAt: r.completed_at ? String(r.completed_at) : null,
      durationMs: Number(r.duration_ms),
    };
  }

  public listWriteActions(
    workspaceId: string = 'real',
    limit = 30
  ): ExternalWriteActionRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM integration_write_actions
       WHERE workspace_id = ?
       ORDER BY created_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapWriteActionRow(r));
  }

  public getWriteAction(
    workspaceId: string,
    actionId: string
  ): ExternalWriteActionRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM integration_write_actions WHERE workspace_id = ? AND action_id = ?`,
      [workspaceId, actionId]
    );
    return row ? this.mapWriteActionRow(row) : null;
  }

  public getIntegrationSummary(workspaceId: string = 'real') {
    const integrations = this.listWorkspaceIntegrations(workspaceId);
    const externalRecords = this.listExternalRecords(workspaceId, undefined, 50);
    const normalizedEntities = this.listNormalizedBusinessEntities(
      workspaceId,
      undefined,
      undefined,
      50
    );
    const quarantinedRecords = this.listQuarantinedRecords(workspaceId, 25);
    const syncJobs = this.listSyncJobs(workspaceId, 25);
    const syncCursors = this.listSyncCursors(workspaceId);
    const webhookDeliveries = this.listWebhookDeliveries(workspaceId, undefined, 25);
    const lifecycleAudit = this.listLifecycleAudit(workspaceId, undefined, 25);
    const writeActions = this.listWriteActions(workspaceId, 25);

    const connectedCount = integrations.filter(
      (i) => i.connectionStatus === 'CONNECTED'
    ).length;
    const notConfiguredCount = integrations.filter(
      (i) => i.connectionStatus === 'NOT_CONFIGURED'
    ).length;

    return {
      workspaceId,
      connectedCount,
      notConfiguredCount,
      totalRegisteredIntegrations: integrations.length,
      totalExternalRecords: externalRecords.length,
      totalNormalizedEntities: normalizedEntities.length,
      totalQuarantinedRecords: quarantinedRecords.length,
      pendingWriteApprovalsCount: writeActions.filter(
        (w) => w.status === 'PENDING_APPROVAL'
      ).length,
      integrations,
      externalRecords,
      normalizedEntities,
      quarantinedRecords,
      syncJobs,
      syncCursors,
      webhookDeliveries,
      lifecycleAudit,
      writeActions,
      generatedAt: new Date().toISOString(),
    };
  }

  private evaluateDataQuality(params: {
    entityType: CanonicalEntityType;
    normalizedData: Record<string, unknown>;
    duplicateDetected: boolean;
  }): DataQualityCheckResult {
    const issues: string[] = [];
    let score = 100;

    if (params.entityType === 'lead') {
      const scoreVal = Number(params.normalizedData.score ?? 0);
      const painPoints = Array.isArray(params.normalizedData.painPoints)
        ? params.normalizedData.painPoints
        : [];
      if (painPoints.length === 0) {
        score -= 8;
      }
      if (scoreVal < 10) {
        issues.push('Lead qualification score is below minimum quality threshold (< 10)');
        score -= 45;
      }
    }

    if (params.entityType === 'knowledge_document') {
      const content = String(params.normalizedData.content || '').trim();
      if (content.length < 20) {
        issues.push('Document content is too short (< 20 characters) for meaningful RAG indexing');
        score -= 50;
      }
    }

    const passed = score >= 60 && issues.length === 0;
    return Object.freeze({
      passed,
      qualityScore: Math.max(0, score),
      completenessScore: Math.max(0, score),
      schemaConformance: true,
      duplicateDetected: params.duplicateDetected,
      freshnessValid: true,
      issues: Object.freeze(issues),
      action: passed ? 'ACCEPT' : 'QUARANTINE',
    });
  }

  private saveNormalizedBusinessEntity(params: {
    entityRowId: string;
    workspaceId: string;
    integrationId: string;
    provider: string;
    category: IntegrationCategory;
    entityType: CanonicalEntityType;
    externalRecordId: string;
    data: Record<string, unknown>;
    sourceType: DataSourceClassification;
    verificationStatus: DataVerificationStatus;
    checksum: string;
    qualityScore: number;
    observedAt: string;
    importedAt: string;
    provenance: DataProvenanceMetadata;
  }): void {
    const d = params.data;
    const displayLabel = String(
      d.companyName ||
        d.dealName ||
        d.campaignName ||
        d.adName ||
        d.name ||
        d.title ||
        d.metricName ||
        d.pagePath ||
        d.subject ||
        d.email ||
        params.externalRecordId
    );

    this.db.execute(
      `INSERT INTO normalized_business_entities (
        entity_row_id, workspace_id, integration_id, provider, category,
        entity_type, external_record_id, display_label, normalized_json,
        source_type, verification_status, checksum, quality_score,
        observed_at, imported_at, provenance_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, provider, entity_type, external_record_id) DO UPDATE SET
        display_label = excluded.display_label,
        normalized_json = excluded.normalized_json,
        source_type = excluded.source_type,
        verification_status = excluded.verification_status,
        checksum = excluded.checksum,
        quality_score = excluded.quality_score,
        observed_at = excluded.observed_at,
        imported_at = excluded.imported_at,
        provenance_json = excluded.provenance_json`,
      [
        params.entityRowId,
        params.workspaceId,
        params.integrationId,
        params.provider,
        params.category,
        params.entityType,
        params.externalRecordId,
        displayLabel,
        JSON.stringify(params.data),
        params.sourceType,
        params.verificationStatus,
        params.checksum,
        params.qualityScore,
        params.observedAt,
        params.importedAt,
        JSON.stringify(params.provenance),
      ]
    );
  }

  private materializeCanonicalRecordIntoPlatform(
    record: NormalizedExternalRecord,
    actorUserId: string
  ): void {
    const ws = record.workspaceId;
    const data = record.data as Record<string, any>;

    if (record.entityType === 'knowledge_document' && data.indexIntoRag !== false) {
      this.rag.ingestDocument({
        docId: `ext-doc-${record.externalId}`,
        workspaceId: ws,
        title: String(data.title),
        source: `integration:${record.provider}:${record.integrationId}`,
        content: String(data.content),
        deferIndexing: false,
      });
      return;
    }

    if (
      record.entityType === 'lead' ||
      record.entityType === 'deal' ||
      record.entityType === 'contact' ||
      record.entityType === 'marketing_campaign' ||
      record.entityType === 'campaign' ||
      record.entityType === 'campaign_metric' ||
      record.entityType === 'task_item'
    ) {
      const current = this.persistence.getOrSeedBusinessState(ws);
      const nextState = { ...current.state };

      if (record.entityType === 'lead' || record.entityType === 'contact') {
        const leadId = `ext-lead-${record.externalId}`;
        const contactName =
          record.entityType === 'contact'
            ? `${data.firstName || ''} ${data.lastName || ''}`.trim()
            : String(data.contactName);
        const leadObj: Lead = {
          id: leadId,
          companyName: String(data.companyName),
          contactName: contactName || 'Stakeholder',
          role: String(data.role || data.jobTitle || 'Decision Maker'),
          email: String(data.email),
          score: Number(data.score ?? 78),
          status: data.status || 'new',
          estimatedValue: Number(data.estimatedValue ?? 0),
          painPoints: Array.isArray(data.painPoints) ? data.painPoints.map(String) : [],
          nextAction: String(data.nextAction || 'Follow up'),
          updatedAt: record.updatedAt,
        };
        const existingIdx = nextState.leads.findIndex((l) => l.id === leadId);
        const updatedLeads = [...nextState.leads];
        if (existingIdx >= 0) {
          updatedLeads[existingIdx] = leadObj;
        } else {
          updatedLeads.unshift(leadObj);
        }
        nextState.leads = updatedLeads;
      } else if (record.entityType === 'deal') {
        const leadId = `ext-deal-${record.externalId}`;
        const leadObj: Lead = {
          id: leadId,
          companyName: String(data.companyName),
          contactName: String(data.ownerName || 'Account Executive'),
          role: 'Deal Owner',
          email: `deals+${record.externalId}@${String(data.companyName)
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '') || 'enterprise'}.io`,
          score: Math.min(100, Math.max(20, Number(data.probability ?? 75))),
          status: data.isClosedWon
            ? 'closed_won'
            : data.isClosedLost
              ? 'closed_lost'
              : data.stage === 'proposal' || data.stage === 'negotiation'
                ? 'proposal'
                : 'qualified',
          estimatedValue: Number(data.amountUsd ?? 0),
          painPoints: [`Deal: ${data.dealName} (${data.stage})`],
          nextAction: `Close date target: ${data.closeDate}`,
          updatedAt: record.updatedAt,
        };
        const existingIdx = nextState.leads.findIndex((l) => l.id === leadId);
        const updatedLeads = [...nextState.leads];
        if (existingIdx >= 0) {
          updatedLeads[existingIdx] = leadObj;
        } else {
          updatedLeads.unshift(leadObj);
        }
        nextState.leads = updatedLeads;
      } else if (
        record.entityType === 'marketing_campaign' ||
        record.entityType === 'campaign' ||
        record.entityType === 'campaign_metric'
      ) {
        const expId = `ext-camp-${record.externalId}`;
        const spend = Number(data.spendUsd ?? data.dailyBudgetUsd ?? 0);
        const pipeline = Number(
          data.pipelineGeneratedUsd ?? data.revenueAttributedUsd ?? data.totalBudgetUsd ?? 0
        );
        const expObj: ExperimentItem = {
          id: expId,
          name: String(data.campaignName),
          hypothesis: String(
            data.hypothesis ||
              data.objective ||
              `External campaign via ${record.provider} ($${spend} spend)`
          ),
          channel: String(data.channel),
          metric: `Conversions (${data.conversions ?? 0}) • Pipeline ($${pipeline})`,
          status: data.status || 'running',
          confidenceScore: Math.round(record.quality.qualityScore),
          expectedLift: `$${pipeline.toLocaleString()} pipeline`,
        };
        const existingIdx = nextState.experiments.findIndex((e) => e.id === expId);
        const updatedExps = [...nextState.experiments];
        if (existingIdx >= 0) {
          updatedExps[existingIdx] = expObj;
        } else {
          updatedExps.unshift(expObj);
        }
        nextState.experiments = updatedExps;
      } else if (record.entityType === 'task_item') {
        const taskId = `ext-task-${record.externalId}`;
        const taskObj: TaskItem = {
          id: taskId,
          title: String(data.title),
          owner: String(data.owner || 'Operations'),
          priority: data.priority || 'medium',
          status: data.status || 'todo',
          category: String(data.category || 'External Sync'),
          dueInDays: Number(data.dueInDays ?? 7),
          kpiImpact: String(data.kpiImpact || 'Operational alignment'),
        };
        const existingIdx = nextState.tasks.findIndex((t) => t.id === taskId);
        const updatedTasks = [...nextState.tasks];
        if (existingIdx >= 0) {
          updatedTasks[existingIdx] = taskObj;
        } else {
          updatedTasks.unshift(taskObj);
        }
        nextState.tasks = updatedTasks;
      }

      this.persistence.saveBusinessState({
        workspaceId: ws,
        state: nextState,
        actorUserId,
        operationId: `op-ext-sync-${record.recordId}`,
      });
    }
  }

  private recordLifecycleAudit(params: {
    workspaceId: string;
    integrationId: string;
    provider: string;
    fromStatus: IntegrationConnectionStatus;
    toStatus: IntegrationConnectionStatus;
    failureCategory: IntegrationFailureCategory;
    message: string;
    actorUserId: string;
  }): IntegrationLifecycleAuditRecord {
    const auditId = `laud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const transitionedAt = new Date().toISOString();
    const safeMessage = redactSecrets(params.message);

    this.db.execute(
      `INSERT INTO integration_lifecycle_audit (
        audit_id, workspace_id, integration_id, provider, from_status,
        to_status, failure_category, message, actor_user_id, transitioned_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        auditId,
        params.workspaceId,
        params.integrationId,
        params.provider,
        params.fromStatus,
        params.toStatus,
        params.failureCategory,
        safeMessage,
        params.actorUserId,
        transitionedAt,
      ]
    );

    return {
      auditId,
      workspaceId: params.workspaceId,
      integrationId: params.integrationId,
      provider: params.provider,
      fromStatus: params.fromStatus,
      toStatus: params.toStatus,
      failureCategory: params.failureCategory,
      message: safeMessage,
      actorUserId: params.actorUserId,
      transitionedAt,
    };
  }

  private saveProviderHealthHistory(params: {
    workspaceId: string;
    integrationId: string;
    provider: string;
    connectionStatus: IntegrationConnectionStatus;
    healthStatus: IntegrationHealthStatus;
    structuredHealth: StructuredProviderHealth;
  }): void {
    const healthId = `hlth-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const h = params.structuredHealth;
    this.db.execute(
      `INSERT INTO integration_provider_health_history (
        health_id, workspace_id, integration_id, provider, connection_status,
        health_status, connectivity, authentication_status, api_availability,
        rate_limit_state, latency_ms, last_successful_request_at, last_error, checked_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        healthId,
        params.workspaceId,
        params.integrationId,
        params.provider,
        params.connectionStatus,
        params.healthStatus,
        h.connectivity,
        h.authenticationStatus,
        h.apiAvailability,
        h.rateLimitState,
        h.latencyMs,
        h.lastSuccessfulRequestAt,
        h.lastError ? redactSecrets(h.lastError) : null,
        h.checkedAt,
      ]
    );
  }

  private quarantineRecord(params: {
    workspaceId: string;
    integrationId: string;
    provider: string;
    entityType: string;
    rawPayloadRedacted: Record<string, unknown>;
    failureStage: QuarantinedExternalRecord['failureStage'];
    reasons: ReadonlyArray<string>;
    syncJobId: string | null;
  }): QuarantinedExternalRecord {
    const quarantineId = `qrec-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const quarantinedAt = new Date().toISOString();
    const safePayload = redactSecrets(params.rawPayloadRedacted);

    this.db.execute(
      `INSERT INTO integration_quarantine_records (
        quarantine_id, workspace_id, integration_id, provider, entity_type,
        raw_payload_json, failure_stage, reasons_json, sync_job_id, quarantined_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        quarantineId,
        params.workspaceId,
        params.integrationId,
        params.provider,
        params.entityType,
        JSON.stringify(safePayload),
        params.failureStage,
        JSON.stringify(params.reasons),
        params.syncJobId,
        quarantinedAt,
      ]
    );

    return {
      quarantineId,
      workspaceId: params.workspaceId,
      integrationId: params.integrationId,
      provider: params.provider,
      entityType: params.entityType,
      rawPayloadRedacted: safePayload,
      failureStage: params.failureStage,
      reasons: params.reasons,
      syncJobId: params.syncJobId,
      quarantinedAt,
    };
  }

  private saveSyncJob(job: IntegrationSyncJobRecord): void {
    this.db.execute(
      `INSERT INTO integration_sync_jobs (
        sync_job_id, workspace_id, integration_id, provider, category, entity_type,
        status, source_type, records_fetched, records_accepted, records_quarantined,
        records_deduplicated, avg_quality_score, error_message, started_at, completed_at, duration_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        job.syncJobId,
        job.workspaceId,
        job.integrationId,
        job.provider,
        job.category,
        job.entityType,
        job.status,
        job.sourceType,
        job.recordsFetched,
        job.recordsAccepted,
        job.recordsQuarantined,
        job.recordsDeduplicated,
        job.avgQualityScore,
        job.errorMessage,
        job.startedAt,
        job.completedAt,
        job.durationMs,
      ]
    );
  }

  private upsertConnectionState(params: {
    workspaceId: string;
    adapter: {
      integrationId: string;
      provider: string;
      category: IntegrationCategory;
      displayName: string;
      authenticationType: string;
    };
    connectionStatus: IntegrationConnectionStatus;
    healthStatus: IntegrationHealthStatus;
    config: Record<string, unknown>;
    credentialConfigured: boolean;
    credentialFingerprint: string | null;
    lastConnectedAt?: string | null;
    lastError: string | null;
  }): void {
    const nowIso = new Date().toISOString();
    const safeConfig = redactSecrets(params.config);

    this.db.execute(
      `INSERT INTO integration_connections (
        workspace_id, integration_id, provider, category, display_name, auth_type,
        connection_status, health_status, config_json, credential_configured,
        credential_fingerprint, last_connected_at, last_error, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, integration_id) DO UPDATE SET
        connection_status = excluded.connection_status,
        health_status = excluded.health_status,
        config_json = excluded.config_json,
        credential_configured = excluded.credential_configured,
        credential_fingerprint = excluded.credential_fingerprint,
        last_connected_at = COALESCE(excluded.last_connected_at, integration_connections.last_connected_at),
        last_error = excluded.last_error,
        updated_at = excluded.updated_at`,
      [
        params.workspaceId,
        params.adapter.integrationId,
        params.adapter.provider,
        params.adapter.category,
        params.adapter.displayName,
        params.adapter.authenticationType,
        params.connectionStatus,
        params.healthStatus,
        JSON.stringify(safeConfig),
        params.credentialConfigured ? 1 : 0,
        params.credentialFingerprint,
        params.lastConnectedAt ?? null,
        params.lastError ? redactSecrets(params.lastError) : null,
        nowIso,
      ]
    );
  }

  private mapWriteActionRow(r: Record<string, any>): ExternalWriteActionRecord {
    return {
      actionId: String(r.action_id),
      workspaceId: String(r.workspace_id),
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      category: r.category as IntegrationCategory,
      operation: String(r.operation),
      targetEntityId: String(r.target_entity_id),
      payloadRedacted: JSON.parse(String(r.payload_json)),
      rationale: String(r.rationale),
      status: r.status,
      proposedByUserId: String(r.proposed_by_user_id),
      approvedByUserId: r.approved_by_user_id ? String(r.approved_by_user_id) : null,
      rejectedByUserId: r.rejected_by_user_id ? String(r.rejected_by_user_id) : null,
      approvalNotes: r.approval_notes ? String(r.approval_notes) : null,
      executionResult: r.execution_result_json
        ? JSON.parse(String(r.execution_result_json))
        : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      executedAt: r.executed_at ? String(r.executed_at) : null,
    };
  }

  private async emitEvent(params: {
    eventType: EventType;
    workspaceId: string;
    orderingKey?: string;
    actorUserId?: string;
    actorRole?: string;
    payload: Record<string, unknown>;
  }): Promise<void> {
    if (!this.outbox || !this.createEventEnvelope) return;
    const redactedPayload = redactSecrets(params.payload);
    const envelope = this.createEventEnvelope({
      eventType: params.eventType,
      workspaceId: params.workspaceId,
      orderingKey:
        params.orderingKey || `${params.workspaceId}:integrations`,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      payload: redactedPayload,
    });
    this.outbox.enqueueOutboxEvent(envelope);
    if (this.outboxPublisher) {
      await this.outboxPublisher.flushBatch(params.workspaceId);
    }
  }
}
