# Phase 3.4 — Production External Integrations & Live Business Data Platform

## 1. Architecture Overview
Phase 3.4 upgrades the Phase 3.1 integration framework into a production-grade **Live Business Data Integration Platform** while preserving all Stage 2.2–2.16 and Phase 3.1–3.3 guarantees:
- **Zero Fabricated External Data**: External SaaS providers remain strictly `NOT_CONFIGURED` until valid credentials are configured and verified via a connection test.
- **11-Method Typed Provider Contract**: Every provider adapter implements `connect`, `disconnect`, `testConnection`, `validateCredentials`, `listResources`, `fetchRecords`, `fetchIncrementalRecords`, `normalizeRecord`, `writeRecord`, `getSyncCursor`, and `setSyncCursor`.
- **10 Production SaaS Provider Adapters** (alongside the 7 Phase 3.1 foundational connectors = 17 total):
  - **CRM**: HubSpot CRM (`hubspot_crm`), Salesforce CRM (`salesforce_crm`)
  - **Analytics**: Google Analytics 4 (`google_analytics_4`)
  - **Marketing**: Meta Ads (`meta_ads`), Google Ads (`google_ads`)
  - **Communication**: Slack Workspace (`slack_workspace`), Email/Webhook Communication (`email_webhook_comm`)
  - **Payments**: Stripe Payments (`stripe_payments`)
  - **Storage**: Google Drive / Document Storage (`google_drive_storage`)
  - **Productivity**: Webhook / Task Provider (`webhook_task_provider`)

---

## 2. Server-Side Credential Vault & Secret Redaction
- Managed by `ServerCredentialVault` in `src/integrations/integrationSecurity.ts`.
- Credentials are encrypted server-side using AES-256-GCM in memory and only non-secret metadata (`credentialId`, `fingerprint`, `encryptedReference`, `status`, `createdAt`, `updatedAt`) is persisted in the SQLite `integration_credentials` table.
- Raw credentials never enter `localStorage`, React state, API responses, EventBus payloads, RAG documents, agent memory, observability logs, or error messages.

---

## 3. 9-State Auditable Connection Lifecycle & Provider Health
- **Lifecycle States**: `NOT_CONFIGURED`, `CONFIGURING`, `CONNECTING`, `CONNECTED`, `DEGRADED`, `AUTH_FAILED`, `RATE_LIMITED`, `ERROR`, `DISCONNECTED`.
- Every transition is persisted in `integration_lifecycle_audit` with `fromStatus`, `toStatus`, `reason`, `failureCategory`, `actorUserId`, and `createdAt`.
- **Structured Health Report**: Exposes `connectivity`, `authStatus`, `apiAvailability`, `rateLimitState`, `lastSuccessfulRequestAt`, `lastError`, and `latencyMs`.

---

## 4. Controlled Ingestion Pipeline & 16 Canonical Business Entities
`SOURCE -> FETCH -> VALIDATE -> NORMALIZE -> DEDUPLICATE -> QUARANTINE INVALID -> STORE -> PROVENANCE -> EVENT -> RAG/MEMORY/DECISION UPDATE`

All 16 normalized canonical business entity schemas are strictly validated with Zod (`src/integrations/integrationSchemas.ts`) and persisted in `normalized_business_entities`:
1. `customer` (`NormalizedCustomerEntitySchema`)
2. `lead` (`NormalizedLeadEntitySchema`)
3. `contact` (`NormalizedContactEntitySchema`)
4. `company` (`NormalizedCompanyEntitySchema`)
5. `deal` (`NormalizedDealEntitySchema`)
6. `campaign` (`NormalizedCampaignEntitySchema`)
7. `campaign_metric` (`NormalizedCampaignMetricEntitySchema`)
8. `ad` (`NormalizedAdEntitySchema`)
9. `ad_metric` (`NormalizedAdMetricEntitySchema`)
10. `website_metric` (`NormalizedWebsiteMetricEntitySchema`)
11. `payment` (`NormalizedPaymentEntitySchema`)
12. `invoice` (`NormalizedInvoiceEntitySchema`)
13. `subscription` (`NormalizedSubscriptionEntitySchema`)
14. `communication_thread` (`NormalizedCommunicationThreadEntitySchema`)
15. `task` (`NormalizedTaskEntitySchema`)
16. `document` (`NormalizedDocumentEntitySchema`)

---

## 5. Incremental Sync Cursors, Idempotent Webhooks & Governed Outbound Writes
- **Incremental Sync Cursors**: Tracked per `(workspace_id, integration_id, resource_name)` in `integration_sync_cursors`.
- **Idempotent Webhooks**: Tracked per `(workspace_id, integration_id, delivery_id)` in `integration_webhook_deliveries` so replayed webhook deliveries are safely deduplicated.
- **Governed Outbound Writes**: Agents and operators cannot autonomously mutate external SaaS systems. Outbound writes are proposed via `proposeExternalWriteAction` (`PENDING_APPROVAL`) and only execute `adapter.writeRecord()` after human approval and Auditor verification via `approveAndExecuteWriteAction`.
