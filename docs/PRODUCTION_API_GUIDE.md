# Stage 2.10 — Production API Guide

## 1. Error & Response Conventions

### Correlation Headers
Every API request supports and returns:
- `X-Request-Id`: Unique request identifier (`req_...`). If provided by the caller, it is preserved and echoed back.
- `X-Trace-Id`: Distributed trace identifier (`trace_...`) linking HTTP execution with Stage 2.8 observability spans.

### Structured Error Envelope
All validation, permission, timeout, CORS, and runtime errors return a deterministic JSON structure without stack traces or internal file paths:

```json
{
  "success": false,
  "error": {
    "code": "INVALID_AGENT_ID",
    "message": "Unknown or unauthorized agentId \"hacker_agent\". Allowed agents: research, product, leads, content, ads, sales, operations, auditor.",
    "requestId": "req_1790586000000_1_abc123",
    "retryable": false
  },
  "errorCode": "INVALID_AGENT_ID",
  "errorMessage": "Unknown or unauthorized agentId \"hacker_agent\". Allowed agents: research, product, leads, content, ads, sales, operations, auditor.",
  "requestId": "req_1790586000000_1_abc123",
  "timestamp": "2026-09-28T09:00:00.000Z"
}
```

---

## 2. Health, Readiness & Persistence Endpoints

### `GET /api/health`
Liveness probe. Verifies the Node.js/Express process is alive and not shutting down. Never calls external Gemini APIs.
- **200 OK**: `{ "status": "ok", "service": "ai-business-command-center", "version": "2.10.0", "environment": "production", "timestamp": "...", "uptimeSeconds": 42, "requestId": "...", "hasApiKey": true }`
- **503 Service Unavailable**: Returned when `GracefulShutdownManager` is draining active requests (`status: "shutting_down"`).

### `GET /api/ready`
Readiness probe. Deterministically verifies internal subsystems (`api`, `configuration`, `orchestrator`, `persistence`, `rag`, `memory`, `observability`, `recovery`, `geminiConfiguration`) without exposing secrets.
- **200 OK**: `{ "status": "ready" | "degraded", "ready": true, "components": { ... } }`
- **503 Service Unavailable**: Returned when a required subsystem is unhealthy or when `REQUIRE_GEMINI_API_KEY_IN_PROD=true` and `GEMINI_API_KEY` is missing.

### `GET /api/persistence/status`
Returns the health of the `PersistenceProvider` and the architectural state classification table.

### `GET /api/persistence/state?workspaceId=real&namespace=business_state`
Reads a workspace-isolated persisted state envelope.

### `POST /api/persistence/state`
Writes a workspace-isolated state envelope (`workspaceId`: `real | demo | demo_eval_sandbox`, `namespace`: `business_state | rag_vectors | agent_memory | evaluation_runs | observability_export`).

---

## 3. Core Subsystem Endpoints

### Agent Execution & Workflow
- `POST /api/agent/run`: Validates `agentId` (8 canonical agents), `workspaceId`, and upstream stage approval gates (`APPROVAL_GATE_BLOCKED`), executes pre-computation tools + RAG + memory retrieval, invokes Gemini with Stage 2.9 retry/circuit recovery, validates output via Stage 2.3 Zod schemas and business guardrails, and returns `data`, `traceId`, and `requestId`.
- `POST /api/workflow/quality-check`: Runs Auditor coherence and feasibility verification.
- `POST /api/assistant/chat`: Grounded executive assistant query over verified business state.

### Deterministic Tools (Stage 2.4)
- `GET /api/tools/registry`: Lists all registered tools and per-agent permission matrices.
- `POST /api/tools/execute`: Validates `agentId`, `toolName` against `TOOL_REGISTRY`, and `workspaceId`, enforcing permission and approval checks.

### RAG + Vector Knowledge Layer (Stage 2.5)
- `GET /api/rag/documents?workspaceId=real`
- `GET /api/rag/permissions`
- `POST /api/rag/ingest`
- `POST /api/rag/retrieve`
- `DELETE /api/rag/documents/:documentId?workspaceId=real`
- `POST /api/rag/clear`

### Agent Memory Layer (Stage 2.6)
- `GET /api/memory/items?workspaceId=real`
- `GET /api/memory/permissions`
- `POST /api/memory/write`
- `POST /api/memory/retrieve`
- `POST /api/memory/sync`
- `DELETE /api/memory/items/:memoryId?workspaceId=real`
- `POST /api/memory/clear`

### Evaluation Framework (Stage 2.7)
- `GET /api/evaluation/datasets`
- `GET /api/evaluation/latest`
- `POST /api/evaluation/run`
- `POST /api/evaluation/compare`

### Observability & Distributed Tracing (Stage 2.8)
- `GET /api/observability/traces?workspaceId=real&limit=50`
- `GET /api/observability/traces/:traceId`
- `GET /api/observability/metrics?workspaceId=real`
- `GET /api/observability/export?workspaceId=real`
- `POST /api/observability/clear`

### Retry, Timeout & Error Recovery (Stage 2.9)
- `GET /api/recovery/telemetry?workspaceId=real`
- `GET /api/recovery/history?workspaceId=real`
- `GET /api/recovery/circuits?workspaceId=real`
- `POST /api/recovery/circuit/reset`
- `POST /api/recovery/clear`
