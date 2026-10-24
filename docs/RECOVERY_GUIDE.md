# Stage 2.9 — Operator & Developer Guide: Retry, Timeout & Error Recovery

## 1. How to Inspect Recovery, Retry & Circuit Breaker Health in the UI
1. Open the **Business Intelligence** view from the primary navigation sidebar.
2. Select the **Observability & Tracing** tab.
3. Scroll to the **Stage 2.9 — Retry, Timeout, Circuit Breaker & Recovery Health** panel:
   - **Recovery KPI Strip**: Displays Total Protected Operations, Succeeded on Retry, Fallback Recoveries, Bounded Timeouts, Circuit Rejections, and Deduped Side-Effects for the selected workspace (`real`, `demo`, or `demo_eval_sandbox`).
   - **Per-Domain Circuit Breaker Status**: Shows live `CLOSED`, `HALF_OPEN`, or `OPEN` badges, failure counters (`consecutiveFailures / failureThreshold`), and cooldown durations across `GEMINI_REQUEST`, `TOOL_EXECUTION`, `RAG_RETRIEVAL`, `MEMORY_OPERATION`, and `WORKFLOW_EXECUTION`.
   - **Recent Recovery & Retry Decisions**: Lists the most recent operations with attempt count, retry count, failure classification (`RETRYABLE` vs `NON_RETRYABLE`), recovery action (`RETRY`, `USE_FALLBACK`, `PAUSE_FOR_APPROVAL`, `ABORT_STAGE`, `SKIP_OPTIONAL_STEP`), and final status.
4. Click **Simulate Retry & Recovery** in the Observability header to inject a transient HTTP 503 failure on attempt #1 and watch the orchestrator automatically retry with exponential backoff, recover on attempt #2, and record both the span events and recovery decision history.

---

## 2. Server-Side Recovery API Endpoints

### `GET /api/recovery/telemetry?workspaceId=real`
Returns the validated `WorkspaceRecoveryTelemetrySummary` for the requested workspace, including aggregate retry/timeout/fallback counts, circuit snapshots for all 5 domains, and recent recovery history.

### `GET /api/recovery/history?workspaceId=real&agentId=research&domain=GEMINI_REQUEST&limit=50`
Returns filtered `RecoveryHistoryEntry[]` records ordered newest-first.

### `GET /api/recovery/circuits?workspaceId=real`
Returns `Record<RecoveryDomain, CircuitBreakerSnapshot>` for the requested workspace.

### `POST /api/recovery/circuit/reset`
Body: `{ "workspaceId": "real", "domain": "GEMINI_REQUEST" }` (omit `domain` to reset all circuits in the workspace).

### `POST /api/recovery/clear`
Body: `{ "workspaceId": "demo" }` — Clears recovery history, resets circuit breakers, and clears idempotency keys for the specified workspace without affecting other workspaces.

---

## 3. Programmatic Usage (`RecoveryEngine`)

```ts
import { getDefaultRecoveryEngine } from './src/utils/recoveryEngine';

const recovery = getDefaultRecoveryEngine();

const result = await recovery.executeWithRecovery({
  workspaceId: 'real',
  workflowId: 'wf_123',
  agentId: 'research',
  domain: 'GEMINI_REQUEST',
  operationName: 'gemini.generate.research',
  idempotencyKey: 'req_unique_001',
  retryPolicy: {
    maxRetries: 2,
    initialDelayMs: 100,
    maxDelayMs: 800,
    backoffMultiplier: 2,
    jitterFactor: 0.1,
  },
  timeoutPolicy: {
    domain: 'GEMINI_REQUEST',
    timeoutMs: 15000,
    retryOnTimeout: true,
  },
  operationFn: async (attemptNumber) => {
    return await callUpstreamModel(attemptNumber);
  },
  fallbackFn: async () => {
    return generateDeterministicFallback();
  },
});
```
