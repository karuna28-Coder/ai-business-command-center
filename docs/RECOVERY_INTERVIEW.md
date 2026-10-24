# Stage 2.9 — Architecture Interview Q&A: Production-Grade Retry, Timeout & Error Recovery

## Q1: Why shouldn't an AI agent system simply retry every failed operation?
Retrying every error blindly causes three critical production failures:
1. **Wasted Latency & Quota on Deterministic Failures**: Errors like `SCHEMA_VALIDATION_ERROR`, `ANTI_FABRICATION_ERROR`, `TOOL_PERMISSION_ERROR`, `TOOL_ARGUMENT_ERROR`, and `APPROVAL_REQUIRED` are deterministic. Retrying the exact same unauthorized tool call or unapproved side-effect will fail identically every time.
2. **Duplicate Side Effects**: If a tool mutates CRM state (`MUTATES_CRM_STATE`) or creates tasks (`MUTATES_WORKFLOW_TASK`), retrying after a partial timeout can create duplicate tasks or corrupt customer records.
3. **Retry Storms During Outages**: Unbounded retries against an overloaded or rate-limited (`HTTP 429` / `HTTP 503`) model endpoint amplify cascading failures.

Our `RecoveryEngine` solves this by classifying every error via `classifyFailure()` into `RETRYABLE` vs `NON_RETRYABLE`, enforcing `maxRetries: 0` on side-effecting tools, and tripping a per-domain Circuit Breaker (`OPEN`) when consecutive transient failures reach `failureThreshold`.

---

## Q2: How does your Circuit Breaker interact with deterministic fallbacks?
Each `(workspaceId, domain)` pair has an independent circuit breaker (`CLOSED` -> `OPEN` -> `HALF_OPEN`):
- When `GEMINI_REQUEST` experiences consecutive transient failures (`RATE_LIMIT`, `SERVICE_UNAVAILABLE`, `TRANSIENT_NETWORK_ERROR`, `TIMEOUT`) reaching `failureThreshold`, the circuit transitions to `OPEN`.
- While `OPEN`, subsequent agent runs **fast-fail in 0ms** without making doomed network calls and immediately invoke `generateFallbackAgentData()`, returning a valid, schema-checked deterministic fallback with `provenance: "DETERMINISTIC FALLBACK"` and `isFallback: true`.
- Once `cooldownMs` elapses, the circuit enters `HALF_OPEN` and permits a single probe request. If the probe succeeds, the circuit closes (`CLOSED`); if it fails, it re-opens (`OPEN`).

---

## Q3: How do you prevent duplicate side effects during retries or user double-submissions?
1. **Read-Only vs. Side-Effecting Tool Policy**: `executeToolCall` inspects `toolDef.sideEffects`. Only `READ_ONLY` tools can retry transient failures (`maxRetries: 1`). Tools with `MUTATES_CRM_STATE` or `MUTATES_WORKFLOW_TASK` have `maxRetries: 0` enforced.
2. **Workspace-Isolated Idempotency Registry**: Both `RecoveryEngine.executeWithRecovery` and `AgentOrchestrator.executeAgent` accept an `idempotencyKey` / `operationId`. Completed side-effecting operations are cached by `(workspaceId, idempotencyKey)` and return `{ duplicatePrevented: true }` on repeat invocations without re-executing the mutation.

---

## Q4: How do RAG and Agent Memory failures degrade safely without crashing the agent pipeline?
Both `retrieveRelevantContext` (Stage 2.5 RAG) and `retrieveRelevantMemories` (Stage 2.6 Memory) execute inside `RecoveryEngine.executeWithRecovery` with bounded timeout (`2500ms` / `2000ms`) and 1 retry for transient embedding/vector errors:
- If the retry is exhausted or a non-retryable store error occurs, the recovery action is `SKIP_OPTIONAL_STEP`.
- RAG returns a valid `RAGContext` with `hasEvidence: false`, `citations: []`, and `insufficientEvidenceNotice: "Insufficient retrieved evidence."`.
- Memory returns a valid `AgentMemoryContext` with `hasMemories: false` and `citations: []`.
- The agent continues execution grounded in the verified `BusinessBrief` and `approvedContext` without crashing or fabricating citations.
