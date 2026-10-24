# Stage 2.9 — Production-Grade Retry, Timeout & Error Recovery Architecture

## 1. Executive Summary
Stage 2.9 equips the 8-agent AI Business Command Center with a centralized, deterministic, workspace-isolated **Error Recovery Engine** (`src/utils/recoveryEngine.ts`, `src/utils/recoveryTypes.ts`, `src/utils/recoverySchemas.ts`).

Every critical execution domain (`GEMINI_REQUEST`, `TOOL_EXECUTION`, `RAG_RETRIEVAL`, `MEMORY_OPERATION`, `WORKFLOW_EXECUTION`) is governed by:
- **Deterministic Failure Classification** (`classifyFailure`): Categorizes runtime errors into 19 explicit failure codes and separates `RETRYABLE` transient glitches from `NON_RETRYABLE` policy, permission, validation, and anti-fabrication violations.
- **Bounded Retry Policies with Exponential Backoff** (`calculateBackoffDelayMs`): Prevents infinite retry loops and retry storms with strict `maxRetries`, exponential delay growth, `maxDelayMs` ceiling, and bounded deterministic jitter.
- **Explicit Timeout Management** (`withOperationTimeout`): Enforces per-domain operation timeouts so hung network or model requests never stall the workflow.
- **Per-Workspace, Per-Domain Circuit Breaker** (`CLOSED` -> `OPEN` -> `HALF_OPEN` -> `CLOSED`): Trips open after consecutive transient failures, fast-failing to deterministic fallbacks during cooldown before probing recovery in `HALF_OPEN`.
- **Idempotency & Duplicate Side-Effect Prevention**: Side-effecting tools (`MUTATES_CRM_STATE`, `MUTATES_WORKFLOW_TASK`) never auto-retry on failure and deduplicate repeated executions via `operationId` / `idempotencyKey`.
- **Full Observability Correlation & Secret Redaction**: Every retry attempt, timeout, circuit state transition, and fallback decision is recorded on the active Stage 2.8 distributed trace with automatic secret redaction (`[REDACTED_SECRET]`).

---

## 2. Failure Classification Taxonomy (`FailureClassificationCode`)

| Failure Classification Code | Default Retryability | Default Recovery Action | Triggers Circuit Breaker |
| :--- | :--- | :--- | :--- |
| `TRANSIENT_NETWORK_ERROR` | `RETRYABLE` | `RETRY` -> `USE_FALLBACK` | Yes |
| `RATE_LIMIT` | `RETRYABLE` | `RETRY` -> `USE_FALLBACK` | Yes |
| `SERVICE_UNAVAILABLE` | `RETRYABLE` | `RETRY` -> `USE_FALLBACK` | Yes |
| `TIMEOUT` | `RETRYABLE` (Read-only / Gemini) | `RETRY` -> `USE_FALLBACK` | Yes |
| `RAG_RETRIEVAL_ERROR` | `RETRYABLE` (1 retry max) | `SKIP_OPTIONAL_STEP` | Yes |
| `RAG_EMBEDDING_ERROR` | `RETRYABLE` (1 retry max) | `SKIP_OPTIONAL_STEP` | Yes |
| `MEMORY_STORE_ERROR` | `RETRYABLE` (1 retry max) | `SKIP_OPTIONAL_STEP` | Yes |
| `CIRCUIT_OPEN` | `NON_RETRYABLE` | `USE_FALLBACK` | No (Already Open) |
| `INVALID_RESPONSE` | `NON_RETRYABLE` | `USE_FALLBACK` | No |
| `SCHEMA_VALIDATION_ERROR` | `NON_RETRYABLE` | `USE_FALLBACK` | No |
| `BUSINESS_VALIDATION_ERROR` | `NON_RETRYABLE` | `USE_FALLBACK` | No |
| `ANTI_FABRICATION_ERROR` | `NON_RETRYABLE` | `USE_FALLBACK` | No |
| `TOOL_PERMISSION_ERROR` | `NON_RETRYABLE` | `ABORT_STAGE` | No |
| `TOOL_ARGUMENT_ERROR` | `NON_RETRYABLE` | `ABORT_STAGE` | No |
| `TOOL_EXECUTION_ERROR` | `RETRYABLE` only if `READ_ONLY` & transient | `ABORT_STAGE` / `SKIP_OPTIONAL_STEP` | No |
| `MEMORY_PERMISSION_ERROR` | `NON_RETRYABLE` | `ABORT_STAGE` | No |
| `APPROVAL_REQUIRED` | `NON_RETRYABLE` | `PAUSE_FOR_APPROVAL` | No |
| `INSUFFICIENT_DATA` | `NON_RETRYABLE` | `ABORT_STAGE` | No |
| `WORKSPACE_ACCESS_ERROR` | `NON_RETRYABLE` | `ABORT_STAGE` | No |
| `NON_RECOVERABLE_ERROR` | `NON_RETRYABLE` | `FAIL_WORKFLOW` | No |

---

## 3. Bounded Retry & Exponential Backoff Formula

For retry attempt $k \in \{1, \dots, \text{maxRetries}\}$:

$$\text{rawDelay}(k) = \min\left(\text{maxDelayMs}, \text{initialDelayMs} \times (\text{backoffMultiplier})^{k - 1}\right)$$

When `jitterFactor` $\in [0, 0.5]$ is configured, a deterministic hash of `operationId:attempt` adds bounded jitter without exceeding `maxDelayMs`.

### Default Per-Domain Retry & Timeout Policies

| Domain | Max Retries | Initial Delay | Max Delay | Backoff Multiplier | Timeout (`timeoutMs`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GEMINI_REQUEST` | 2 | 150 ms | 1,200 ms | 2.0x | 15,000 ms |
| `TOOL_EXECUTION` (`READ_ONLY`) | 1 | 50 ms | 250 ms | 2.0x | 3,000 ms |
| `TOOL_EXECUTION` (Side-Effecting) | 0 | N/A | N/A | N/A | 3,000 ms |
| `RAG_RETRIEVAL` | 1 | 50 ms | 200 ms | 2.0x | 2,500 ms |
| `MEMORY_OPERATION` | 1 | 40 ms | 160 ms | 2.0x | 2,000 ms |
| `WORKFLOW_EXECUTION` | 0 | N/A | N/A | N/A | 30,000 ms |

---

## 4. Circuit Breaker State Machine

Each `(workspaceId, domain)` pair maintains an isolated circuit breaker state machine:
1. **`CLOSED`**: Normal operation. Consecutive transient failures (`RATE_LIMIT`, `SERVICE_UNAVAILABLE`, `TRANSIENT_NETWORK_ERROR`, `TIMEOUT`) increment `consecutiveFailures`.
2. **`OPEN`**: Triggered when `consecutiveFailures >= failureThreshold`. While `OPEN` and before `cooldownMs` elapses, requests fast-fail immediately (`CIRCUIT_OPEN`) without calling the upstream provider and invoke deterministic fallback (`USE_FALLBACK`).
3. **`HALF_OPEN`**: Once `cooldownMs` elapses after `openedAt`, the circuit transitions to `HALF_OPEN` and permits a single probe request:
   - If the probe **succeeds**, the circuit resets to `CLOSED` (`consecutiveFailures = 0`).
   - If the probe **fails**, the circuit re-opens (`OPEN`) for another cooldown window.

---

## 5. Safe Workflow Continuation & Anti-Fabrication Guarantees
- **Approved State Preservation**: Retries, timeouts, and fallbacks in a downstream stage (e.g., `ads` or `sales`) never overwrite or invalidate already-approved upstream stages (`research`, `product`, `leads`).
- **Provenance Honesty**: When an agent recovers via fallback after retry exhaustion or validation failure, `provenance` is explicitly marked `'DETERMINISTIC FALLBACK'` and `isFallback = true`. Fallback output is never disguised as live AI output.
- **Zero Duplicate Side Effects**: Tools with `sideEffects !== 'READ_ONLY'` have `maxRetries: 0` enforced and record completed `idempotencyKey` results in the workspace-isolated idempotency registry.
