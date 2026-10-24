# Stage 2.10 — Production Architecture Specification

## 1. End-to-End Production Architecture

```
Browser (React 19 + Vite 6 SPA Bundle)
    │
    │ Same-Origin HTTPS / HTTP (/api/*) + X-Request-Id / X-Trace-Id
    ▼
Node.js / Express Production API Server (dist/server.cjs)
    ├── Security Headers + Path Traversal Guard + CORS Enforcement
    ├── Request Correlation (X-Request-Id / X-Trace-Id) + Structured Logger
    ├── Request Timeout Guard + JSON Body Size Limit (2MB default)
    ├── Runtime Request Validation (Zod + Canonical Agent/Tool/Workspace Guards)
    │
    ├──► AgentOrchestrator (Stage 2.2) & 8 Specialized Commercial Agents
    │       ├── 1. Research Agent
    │       ├── 2. Product Agent
    │       ├── 3. Leads Agent
    │       ├── 4. Content Agent
    │       ├── 5. Ads Agent
    │       ├── 6. Sales Agent
    │       ├── 7. Operations Agent
    │       └── 8. Quality & Feasibility Auditor
    │
    ├──► Deterministic Subsystems & Knowledge Layers
    │       ├── Runtime Zod Schema & Anti-Fabrication Guardrails (Stage 2.3)
    │       ├── Permission-Enforced Deterministic Tool Executor (Stage 2.4)
    │       ├── Workspace-Isolated RAG + Vector Store (Stage 2.5)
    │       ├── Structured Agent Memory Store & Retriever (Stage 2.6)
    │       └── Gemini Server-Side SDK (@google/genai) + Deterministic Fallback
    │
    └──► Production Telemetry & Resilience Plane
            ├── Agent Evaluation & Regression Engine (Stage 2.7)
            ├── Distributed Tracing & Secret Redaction (Stage 2.8)
            ├── Retry, Timeout, Circuit Breaker & Idempotency Engine (Stage 2.9)
            └── PersistenceProvider & Graceful Shutdown Manager (Stage 2.10)
```

---

## 2. Environment & Configuration Architecture (`src/config/environment.ts`)

Configuration is centralized and validated at startup using Zod (`EnvironmentConfigSchema`):

- **Environment Modes**: `development`, `production`, and `test`.
- **Secret Boundary**: `GEMINI_API_KEY` is read exclusively on the server (`src/config/environment.ts` and `server.ts`). It is never exposed in client bundles (`VITE_*`), health/readiness endpoints, error messages, or logs.
- **Strict Production Validation**: When `NODE_ENV=production` and `REQUIRE_GEMINI_API_KEY_IN_PROD=true`, startup validation fails deterministically with `EnvironmentConfigurationError` if `GEMINI_API_KEY` is missing or set to a placeholder (`MY_GEMINI_API_KEY`). When `REQUIRE_GEMINI_API_KEY_IN_PROD=false`, the server logs a structured startup warning and operates in verified deterministic fallback mode.
- **Frontend API Resolution (`src/config/clientConfig.ts`)**: Defaults to same-origin (`""` -> `/api/...`) so the compiled SPA works identically behind Docker port mappings, Cloud Run, Nginx, or local Vite middleware without hardcoded `localhost` URLs.

---

## 3. Request Lifecycle

1. **Ingress & Security Gate**:
   - `createSecurityHeadersMiddleware()` removes `X-Powered-By` and attaches `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy: same-origin`.
   - `createRequestCorrelationMiddleware()` assigns or propagates `X-Request-Id` and `X-Trace-Id`, checks `GracefulShutdownManager.isShuttingDown()` (returning `503 SERVICE_SHUTTING_DOWN` during drain), and registers the in-flight request.
   - `createPathTraversalGuardMiddleware()` blocks any raw or URL-encoded `..`, `%2e%2e`, `\0`, or backslash traversal sequences with `400 PATH_TRAVERSAL_BLOCKED`.
   - `createCorsPolicyMiddleware()` validates the `Origin` header against `CORS_ALLOWED_ORIGINS`.
   - `createRequestTimeoutMiddleware()` bounds the maximum HTTP duration (`API_REQUEST_TIMEOUT_MS`).
2. **Input & Permission Validation (`src/utils/apiValidation.ts`)**:
   - Validates `workspaceId` (`real`, `demo`, `demo_eval_sandbox`), `agentId` (the 8 canonical agents), `toolName` (`TOOL_REGISTRY`), and payload schemas before executing business logic.
3. **Resilient Execution & Observability**:
   - Executes within a Stage 2.8 trace span and Stage 2.9 `RecoveryEngine` policy (bounded retries, exponential backoff, per-workspace/per-domain circuit breaker, and deterministic fallback).
4. **Structured Response & Completion Logging**:
   - Emits a secret-redacted `StructuredLogEntry` with `requestId`, `traceId`, `workspaceId`, `agentId`, `durationMs`, and `statusCode`.

---

## 4. Persistence Architecture & Production Limitations (`src/utils/persistenceProvider.ts`)

The system intentionally avoids unnecessary external database dependencies while maintaining clear persistence boundaries:

| Layer | Tier | Mechanism | Survives Browser Refresh | Survives Container Restart |
| :--- | :--- | :--- | :---: | :---: |
| Primary Business Workspace State | `BROWSER_LOCAL` | Browser `localStorage` (`ai_business_os_state_v6`) + `/api/persistence/state` snapshot sync | Yes | Yes |
| RAG Vector Knowledge Base | `SERVER_PERSISTENT` | `LocalFilePersistenceProvider` & `.rag_vector_store.json` | Yes | Yes (with `/app/.data` volume) |
| Agent Memory Store | `SERVER_TRANSIENT` | In-memory `AgentMemoryStore` hydrated via `/api/memory/sync` | Yes | Re-hydrated from client state |
| Evaluation Baselines | `SERVER_TRANSIENT` | In-memory `EvaluationEngine` (`demo_eval_sandbox`) | Yes | Re-computable on demand |
| Observability & Recovery | `SERVER_TRANSIENT` | Bounded ring buffers (`ObservabilityTracker`, `RecoveryEngine`) | Yes | Exportable via `/api/observability/export` |
| Versioned Backups & Dossiers | `EXPORTABLE_SNAPSHOT` | JSON `VersionedStorageEnvelope` (v6), Markdown & CSV | Yes | Yes |

### Production Boundary & Limitations
- **Single-Instance File Persistence**: `LocalFilePersistenceProvider` writes atomic JSON files (`tempFile` + `renameSync`) inside `PERSISTENCE_DIR` (`.data/workspaces/<workspaceId>/<namespace>.json`). For horizontally scaled multi-replica cloud deployments, replace `LocalFilePersistenceProvider` with a shared object/document store implementing the `PersistenceProvider` interface.
- **Authentication Boundary**: This stage does not implement multi-tenant user authentication; in production deployments, place the container behind an authenticated gateway (e.g., Cloud Run IAP, Cloudflare Access, or reverse-proxy auth) before exposing to public networks.

---

## 5. Strict Workspace Isolation

All server endpoints, persistence namespaces, vector store collections, memory stores, observability traces, and circuit breakers enforce strict separation across three canonical workspaces:
1. `real` — Verified user business data and live pipeline outputs.
2. `demo` — Isolated Expo/Demo scenario workspace (`isDemoMode: true`).
3. `demo_eval_sandbox` — Ephemeral sandbox used exclusively by Stage 2.7 `EvaluationEngine` runs.

Conflicting flags (e.g., `workspaceId: "real"` paired with `context.workspaceId: "demo"`) are rejected deterministically with `400 WORKSPACE_ISOLATION_VIOLATION`.
