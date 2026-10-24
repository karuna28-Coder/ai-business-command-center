/**
 * PHASE 3.1 & PHASE 3.4 — REAL-WORLD EXTERNAL INTEGRATION & LIVE BUSINESS DATA LAYER TYPES
 *
 * Defines strict contracts for:
 * - IntegrationProvider abstraction & Production SaaS Provider Adapters
 *   (HubSpot, Salesforce, Google Analytics 4, Meta Ads, Google Ads, Slack, Email/Webhook, Stripe, Google Drive, Webhook Task Provider)
 * - 9-state Deterministic & Auditable Connection Lifecycle
 *   (NOT_CONFIGURED, CONFIGURING, CONNECTING, CONNECTED, DEGRADED, AUTH_FAILED, RATE_LIMITED, ERROR, DISCONNECTED)
 * - Structured Provider Health (connectivity, authenticationStatus, apiAvailability, rateLimitState, latencyMs)
 * - Full Provider Contract (connect, disconnect, testConnection, validateCredentials, listResources,
 *   fetchRecords, fetchIncrementalRecords, normalizeRecord, writeRecord, getSyncCursor, setSyncCursor)
 * - Normalized Business Entities (Customer, Lead, Contact, Company, Deal, Campaign, CampaignMetric,
 *   Ad, AdMetric, WebsiteMetric, PaymentRecord, KnowledgeDocument, TaskItem)
 * - Controlled Data Ingestion Pipeline, Quarantine, Incremental Sync Cursors, Webhook Verification & Human-Governed Outbound Writes
 */

export type IntegrationCategory =
  | 'CRM'
  | 'Analytics'
  | 'Marketing'
  | 'Communication'
  | 'Storage'
  | 'Payments'
  | 'Productivity';

export type IntegrationAuthType =
  | 'API_KEY'
  | 'OAUTH2'
  | 'WEBHOOK_SECRET'
  | 'SERVICE_ACCOUNT'
  | 'BASIC_AUTH'
  | 'NONE';

export type IntegrationConnectionStatus =
  | 'NOT_CONFIGURED'
  | 'CONFIGURING'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'DEGRADED'
  | 'AUTH_FAILED'
  | 'RATE_LIMITED'
  | 'DISCONNECTED'
  | 'ERROR';

export type IntegrationHealthStatus =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'UNAVAILABLE'
  | 'NOT_CONFIGURED';

export type IntegrationFailureCategory =
  | 'NONE'
  | 'NOT_CONFIGURED'
  | 'AUTH_FAILURE'
  | 'RATE_LIMIT'
  | 'CONFIG_INVALID'
  | 'NETWORK_ERROR'
  | 'SCHEMA_MISMATCH'
  | 'PROVIDER_OUTAGE';

export type IntegrationOperationType =
  | 'READ_CUSTOMERS'
  | 'READ_LEADS'
  | 'READ_CONTACTS'
  | 'READ_COMPANIES'
  | 'READ_DEALS'
  | 'READ_METRICS'
  | 'READ_WEBSITE_METRICS'
  | 'READ_CAMPAIGNS'
  | 'READ_CAMPAIGN_METRICS'
  | 'READ_ADS'
  | 'READ_AD_METRICS'
  | 'READ_MESSAGES'
  | 'READ_DOCUMENTS'
  | 'READ_PAYMENTS'
  | 'READ_TASKS'
  | 'INGEST_WEBHOOK'
  | 'IMPORT_DATASET'
  | 'INCREMENTAL_SYNC'
  | 'PROPOSE_WRITE_ACTION'
  | 'EXECUTE_APPROVED_WRITE';

export type DataSourceClassification =
  | 'EXTERNAL_INTEGRATION'
  | 'STRUCTURED_IMPORT'
  | 'USER_INPUT'
  | 'AGENT_DERIVED'
  | 'SIMULATED'
  | 'DEMO'
  | 'NO_DATA';

export type DataVerificationStatus =
  | 'VERIFIED_EXTERNAL'
  | 'VERIFIED_IMPORT'
  | 'UNVERIFIED'
  | 'SIMULATED_OR_DEMO'
  | 'NO_DATA';

export type CanonicalEntityType =
  | 'customer'
  | 'lead'
  | 'contact'
  | 'company'
  | 'deal'
  | 'campaign'
  | 'campaign_metric'
  | 'ad'
  | 'ad_metric'
  | 'website_metric'
  | 'payment'
  | 'analytics_metric'
  | 'marketing_campaign'
  | 'communication_thread'
  | 'knowledge_document'
  | 'task_item';

export interface IntegrationCapabilityDescriptor {
  readonly operation: IntegrationOperationType;
  readonly entityType?: CanonicalEntityType;
  readonly description: string;
  readonly requiresWriteApproval: boolean;
}

export interface IntegrationResourceDescriptor {
  readonly resourceId: string;
  readonly displayName: string;
  readonly entityType: CanonicalEntityType;
  readonly supportsIncrementalSync: boolean;
  readonly supportsWriteBack: boolean;
  readonly primaryKeyField: string;
}

export interface StructuredProviderHealth {
  readonly connectivity: 'REACHABLE' | 'DEGRADED' | 'UNREACHABLE' | 'NOT_CONFIGURED';
  readonly authenticationStatus: 'VALID' | 'INVALID' | 'EXPIRED' | 'NOT_CONFIGURED';
  readonly apiAvailability: 'AVAILABLE' | 'DEGRADED' | 'UNAVAILABLE' | 'NOT_CONFIGURED';
  readonly rateLimitState: 'OK' | 'APPROACHING_LIMIT' | 'THROTTLED' | 'UNKNOWN';
  readonly lastSuccessfulRequestAt: string | null;
  readonly lastError: string | null;
  readonly latencyMs: number;
  readonly checkedAt: string;
}

export interface SyncCursorRecord {
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly entityType: CanonicalEntityType;
  readonly cursor: string;
  readonly lastSyncedAt: string;
  readonly recordsSyncedTotal: number;
  readonly updatedAt: string;
}

export interface IntegrationLifecycleAuditRecord {
  readonly auditId: string;
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly fromStatus: IntegrationConnectionStatus;
  readonly toStatus: IntegrationConnectionStatus;
  readonly failureCategory: IntegrationFailureCategory;
  readonly message: string;
  readonly actorUserId: string;
  readonly transitionedAt: string;
}

/**
 * Typed IntegrationProvider abstraction (Phase 3.1 & Phase 3.4).
 * Never contains secret values.
 */
export interface IntegrationProvider {
  readonly integrationId: string;
  readonly provider: string;
  readonly category: IntegrationCategory;
  readonly displayName: string;
  readonly description: string;
  readonly capabilities: ReadonlyArray<IntegrationCapabilityDescriptor>;
  readonly resources?: ReadonlyArray<IntegrationResourceDescriptor>;
  readonly authenticationType: IntegrationAuthType;
  readonly connectionStatus: IntegrationConnectionStatus;
  readonly healthStatus: IntegrationHealthStatus;
  readonly supportedOperations: ReadonlyArray<IntegrationOperationType>;
  readonly workspaceScope: string;
  readonly configurationSummary: Readonly<Record<string, unknown>>;
  readonly credentialConfigured: boolean;
  readonly credentialFingerprint: string | null;
  readonly lastConnectedAt: string | null;
  readonly lastFailureAt?: string | null;
  readonly failureCategory?: IntegrationFailureCategory;
  readonly lastSyncAt: string | null;
  readonly nextSyncAt?: string | null;
  readonly lastHealthCheckAt: string | null;
  readonly lastError: string | null;
  readonly providerHealth?: StructuredProviderHealth;
  readonly syncCursors?: ReadonlyArray<SyncCursorRecord>;
  readonly isProductionProvider?: boolean;
  readonly updatedAt: string;
}

export interface DataProvenanceMetadata {
  readonly sourceType: DataSourceClassification;
  readonly provider: string;
  readonly integrationId: string;
  readonly workspaceId: string;
  readonly externalRecordId: string;
  readonly fetchedAt: string;
  readonly ingestedAt: string;
  readonly observedAt?: string;
  readonly importedAt?: string;
  readonly provenance?: string;
  readonly verificationStatus?: DataVerificationStatus;
  readonly schemaVersion: string;
  readonly checksum: string;
  readonly syncJobId?: string;
  readonly actorUserId?: string;
  readonly isSimulatedOrDemo: boolean;
}

export interface DataQualityCheckResult {
  readonly passed: boolean;
  readonly qualityScore: number; // 0..100
  readonly completenessScore: number;
  readonly schemaConformance: boolean;
  readonly duplicateDetected: boolean;
  readonly freshnessValid: boolean;
  readonly issues: ReadonlyArray<string>;
  readonly action: 'ACCEPT' | 'QUARANTINE' | 'REJECT';
}

export interface NormalizedExternalRecord<TData = Record<string, unknown>> {
  readonly recordId: string;
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly category: IntegrationCategory;
  readonly entityType: CanonicalEntityType;
  readonly externalId: string;
  readonly data: TData;
  readonly provenance: DataProvenanceMetadata;
  readonly quality: DataQualityCheckResult;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Phase 3.4 Normalized Business Entity Models
 */
export interface NormalizedCustomerEntity {
  readonly externalId: string;
  readonly name: string;
  readonly email: string;
  readonly companyName: string;
  readonly planTier: string;
  readonly mrrUsd: number;
  readonly arrUsd: number;
  readonly status: 'active' | 'trialing' | 'past_due' | 'churned' | 'prospect';
  readonly lifecycleStage: string;
  readonly updatedAt?: string;
}

export interface NormalizedLeadEntity {
  readonly externalId: string;
  readonly companyName: string;
  readonly contactName: string;
  readonly role: string;
  readonly email: string;
  readonly score: number;
  readonly status: 'new' | 'contacted' | 'qualified' | 'proposal' | 'closed_won' | 'closed_lost';
  readonly estimatedValue: number;
  readonly painPoints: string[];
  readonly nextAction: string;
  readonly updatedAt?: string;
}

export interface NormalizedContactEntity {
  readonly externalId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly phone?: string;
  readonly jobTitle: string;
  readonly companyName: string;
  readonly lifecycleStage: 'subscriber' | 'lead' | 'mql' | 'sql' | 'opportunity' | 'customer';
  readonly updatedAt?: string;
}

export interface NormalizedCompanyEntity {
  readonly externalId: string;
  readonly name: string;
  readonly domain: string;
  readonly industry: string;
  readonly employeeCount: number;
  readonly annualRevenueUsd: number;
  readonly tier: 'enterprise' | 'mid_market' | 'smb';
  readonly updatedAt?: string;
}

export interface NormalizedDealEntity {
  readonly externalId: string;
  readonly dealName: string;
  readonly companyName: string;
  readonly stage:
    | 'discovery'
    | 'qualification'
    | 'technical_validation'
    | 'proposal'
    | 'negotiation'
    | 'closed_won'
    | 'closed_lost';
  readonly amountUsd: number;
  readonly probability: number; // 0..100
  readonly closeDate: string;
  readonly ownerName: string;
  readonly isClosedWon: boolean;
  readonly isClosedLost: boolean;
  readonly updatedAt?: string;
}

export interface NormalizedCampaignEntity {
  readonly externalId: string;
  readonly campaignName: string;
  readonly channel: string;
  readonly objective: string;
  readonly status: 'planned' | 'running' | 'completed' | 'paused';
  readonly dailyBudgetUsd: number;
  readonly totalBudgetUsd: number;
  readonly startDate: string;
  readonly endDate?: string;
}

export interface NormalizedCampaignMetricEntity {
  readonly externalId: string;
  readonly campaignId: string;
  readonly campaignName: string;
  readonly channel: string;
  readonly impressions: number;
  readonly clicks: number;
  readonly spendUsd: number;
  readonly conversions: number;
  readonly revenueAttributedUsd: number;
  readonly roas: number;
  readonly cpaUsd: number;
  readonly ctrPercent: number;
  readonly periodStart: string;
  readonly periodEnd: string;
}

export interface NormalizedAdEntity {
  readonly externalId: string;
  readonly adName: string;
  readonly campaignId: string;
  readonly channel: string;
  readonly headline: string;
  readonly format: 'single_image' | 'video' | 'carousel' | 'search_text' | 'display';
  readonly status: 'active' | 'paused' | 'archived';
  readonly destinationUrl?: string;
}

export interface NormalizedAdMetricEntity {
  readonly externalId: string;
  readonly adId: string;
  readonly campaignId: string;
  readonly impressions: number;
  readonly clicks: number;
  readonly spendUsd: number;
  readonly conversions: number;
  readonly ctrPercent: number;
  readonly cpcUsd: number;
  readonly periodStart: string;
  readonly periodEnd: string;
}

export interface NormalizedWebsiteMetricEntity {
  readonly externalId: string;
  readonly propertyId: string;
  readonly pagePath: string;
  readonly sessions: number;
  readonly activeUsers: number;
  readonly newUsers: number;
  readonly conversions: number;
  readonly conversionRatePercent: number;
  readonly bounceRatePercent: number;
  readonly avgSessionDurationSec: number;
  readonly periodStart: string;
  readonly periodEnd: string;
}

export interface NormalizedPaymentEntity {
  readonly externalId: string;
  readonly customerId: string;
  readonly customerName: string;
  readonly recordType: 'payment' | 'invoice' | 'subscription';
  readonly amountUsd: number;
  readonly currency: string;
  readonly status: 'succeeded' | 'paid' | 'active' | 'past_due' | 'failed' | 'canceled';
  readonly billingInterval: 'monthly' | 'annual' | 'one_time';
  readonly mrrContributionUsd: number;
  readonly occurredAt: string;
}

export interface NormalizedBusinessEntityRecord<TData = Record<string, unknown>> {
  readonly entityRowId: string;
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly category: IntegrationCategory;
  readonly entityType: CanonicalEntityType;
  readonly externalRecordId: string;
  readonly displayLabel: string;
  readonly data: TData;
  readonly sourceType: DataSourceClassification;
  readonly verificationStatus: DataVerificationStatus;
  readonly checksum: string;
  readonly qualityScore: number;
  readonly observedAt: string;
  readonly importedAt: string;
  readonly provenance: DataProvenanceMetadata;
}

export interface QuarantinedExternalRecord {
  readonly quarantineId: string;
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly entityType: string;
  readonly rawPayloadRedacted: Record<string, unknown>;
  readonly failureStage: 'SCHEMA_VALIDATION' | 'NORMALIZATION' | 'DATA_QUALITY';
  readonly reasons: ReadonlyArray<string>;
  readonly syncJobId: string | null;
  readonly quarantinedAt: string;
}

export interface IntegrationSyncJobRecord {
  readonly syncJobId: string;
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly category: IntegrationCategory;
  readonly entityType: CanonicalEntityType;
  readonly status: 'RUNNING' | 'COMPLETED' | 'DEGRADED' | 'FAILED' | 'NOT_CONFIGURED';
  readonly sourceType: DataSourceClassification;
  readonly recordsFetched: number;
  readonly recordsAccepted: number;
  readonly recordsQuarantined: number;
  readonly recordsDeduplicated: number;
  readonly avgQualityScore: number | null;
  readonly errorMessage: string | null;
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly durationMs: number;
}

export type ExternalWriteActionStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'EXECUTED'
  | 'REJECTED'
  | 'FAILED';

export interface ExternalWriteActionRecord {
  readonly actionId: string;
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly category: IntegrationCategory;
  readonly operation: string;
  readonly targetEntityId: string;
  readonly payloadRedacted: Record<string, unknown>;
  readonly rationale: string;
  readonly status: ExternalWriteActionStatus;
  readonly proposedByUserId: string;
  readonly approvedByUserId: string | null;
  readonly rejectedByUserId: string | null;
  readonly approvalNotes: string | null;
  readonly executionResult: Record<string, unknown> | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly executedAt: string | null;
}

export interface WebhookDeliveryRecord {
  readonly deliveryId: string;
  readonly workspaceId: string;
  readonly integrationId: string;
  readonly provider: string;
  readonly eventType: string;
  readonly entityType: CanonicalEntityType;
  readonly signatureVerified: boolean;
  readonly status: 'ACCEPTED' | 'QUARANTINED' | 'DUPLICATE_IGNORED' | 'REJECTED';
  readonly recordsAccepted: number;
  readonly recordsQuarantined: number;
  readonly receivedAt: string;
}

export interface AdapterHealthCheckResponse {
  readonly connectionStatus: IntegrationConnectionStatus;
  readonly healthStatus: IntegrationHealthStatus;
  readonly latencyMs: number;
  readonly message: string;
  readonly checkedAt: string;
  readonly structuredHealth?: StructuredProviderHealth;
}

export interface AdapterConnectionTestResponse {
  readonly connected: boolean;
  readonly connectionStatus: IntegrationConnectionStatus;
  readonly healthStatus: IntegrationHealthStatus;
  readonly latencyMs: number;
  readonly message: string;
  readonly testedAt: string;
  readonly structuredHealth: StructuredProviderHealth;
}

export interface AdapterFetchQuery {
  readonly entityType: CanonicalEntityType;
  readonly resourceId?: string;
  readonly limit?: number;
  readonly cursor?: string;
  readonly sinceTimestamp?: string;
  readonly verifiedPayloadRecords?: ReadonlyArray<Record<string, unknown>>;
}

export interface AdapterFetchResponse {
  readonly status: 'OK' | 'NOT_CONFIGURED' | 'AUTH_FAILED' | 'RATE_LIMITED' | 'ERROR';
  readonly sourceType: DataSourceClassification;
  readonly records: ReadonlyArray<Record<string, unknown>>;
  readonly nextCursor?: string | null;
  readonly hasMore?: boolean;
  readonly message: string;
  readonly fetchedAt: string;
}

export interface AdapterWriteRecordResponse {
  readonly executed: boolean;
  readonly status: 'EXECUTED' | 'NOT_CONFIGURED' | 'AUTH_FAILED' | 'RATE_LIMITED' | 'FAILED';
  readonly externalMutationId: string | null;
  readonly provider: string;
  readonly operation: string;
  readonly targetEntityId: string;
  readonly message: string;
  readonly executedAt: string;
}

/**
 * Base Provider Adapter Contract (Phase 3.1 Section 2 & Phase 3.4 Section 2)
 */
export interface BaseIntegrationProviderAdapter {
  readonly integrationId: string;
  readonly provider: string;
  readonly category: IntegrationCategory;
  readonly displayName: string;
  readonly description: string;
  readonly authenticationType: IntegrationAuthType;
  readonly supportedOperations: ReadonlyArray<IntegrationOperationType>;
  readonly isProductionProvider?: boolean;

  validateConfiguration(config: Record<string, unknown>): {
    valid: boolean;
    normalizedConfig: Record<string, unknown>;
    errors: string[];
  };

  validateCredentials(credentials: Record<string, unknown>): {
    valid: boolean;
    configuredKeys: string[];
    errors: string[];
  };

  connect(params: {
    workspaceId: string;
    config: Record<string, unknown>;
    credentialConfigured: boolean;
    simulateAuthFailure?: boolean;
    simulateRateLimit?: boolean;
  }): Promise<{
    connectionStatus: IntegrationConnectionStatus;
    healthStatus: IntegrationHealthStatus;
    failureCategory?: IntegrationFailureCategory;
    message: string;
  }>;

  disconnect(workspaceId: string): Promise<{
    connectionStatus: IntegrationConnectionStatus;
    healthStatus: IntegrationHealthStatus;
    message: string;
  }>;

  testConnection(params: {
    workspaceId: string;
    currentStatus: IntegrationConnectionStatus;
    credentialConfigured: boolean;
    config: Record<string, unknown>;
    simulateAuthFailure?: boolean;
    simulateRateLimit?: boolean;
  }): Promise<AdapterConnectionTestResponse>;

  healthCheck(params: {
    workspaceId: string;
    currentStatus: IntegrationConnectionStatus;
    credentialConfigured: boolean;
    config: Record<string, unknown>;
  }): Promise<AdapterHealthCheckResponse>;

  listCapabilities(): ReadonlyArray<IntegrationCapabilityDescriptor>;

  listResources(params?: {
    workspaceId?: string;
    currentStatus?: IntegrationConnectionStatus;
    credentialConfigured?: boolean;
  }): ReadonlyArray<IntegrationResourceDescriptor>;

  fetchData(params: {
    workspaceId: string;
    currentStatus: IntegrationConnectionStatus;
    credentialConfigured: boolean;
    config: Record<string, unknown>;
    query: AdapterFetchQuery;
  }): Promise<AdapterFetchResponse>;

  fetchRecords(params: {
    workspaceId: string;
    currentStatus: IntegrationConnectionStatus;
    credentialConfigured: boolean;
    config: Record<string, unknown>;
    query: AdapterFetchQuery;
  }): Promise<AdapterFetchResponse>;

  fetchIncrementalRecords(params: {
    workspaceId: string;
    currentStatus: IntegrationConnectionStatus;
    credentialConfigured: boolean;
    config: Record<string, unknown>;
    entityType: CanonicalEntityType;
    cursor?: string | null;
    limit?: number;
    verifiedPayloadRecords?: ReadonlyArray<Record<string, unknown>>;
  }): Promise<AdapterFetchResponse>;

  normalizeRecord(params: {
    entityType: CanonicalEntityType;
    rawRecord: Record<string, unknown>;
    workspaceId?: string;
  }): {
    valid: boolean;
    normalized?: Record<string, unknown>;
    errors: string[];
  };

  writeRecord(params: {
    workspaceId: string;
    currentStatus: IntegrationConnectionStatus;
    credentialConfigured: boolean;
    operation: string;
    targetEntityId: string;
    payload: Record<string, unknown>;
    approvedByUserId: string;
  }): Promise<AdapterWriteRecordResponse>;

  getSyncCursor(
    workspaceId: string,
    entityType?: CanonicalEntityType
  ): SyncCursorRecord | null;

  setSyncCursor(params: {
    workspaceId: string;
    entityType: CanonicalEntityType;
    cursor: string;
    recordsSyncedDelta?: number;
    syncedAt?: string;
  }): SyncCursorRecord;
}

export interface CRMProviderAdapter extends BaseIntegrationProviderAdapter {
  readonly category: 'CRM';
}

export interface AnalyticsProviderAdapter extends BaseIntegrationProviderAdapter {
  readonly category: 'Analytics';
}

export interface MarketingProviderAdapter extends BaseIntegrationProviderAdapter {
  readonly category: 'Marketing';
}

export interface CommunicationProviderAdapter extends BaseIntegrationProviderAdapter {
  readonly category: 'Communication';
}

export interface StorageProviderAdapter extends BaseIntegrationProviderAdapter {
  readonly category: 'Storage';
}

export interface PaymentsProviderAdapter extends BaseIntegrationProviderAdapter {
  readonly category: 'Payments';
}

export interface ProductivityProviderAdapter extends BaseIntegrationProviderAdapter {
  readonly category: 'Productivity';
}
