# Stage 2.10 — Production Architecture & Deployment Interview Guide

## 1. Executive Pitch (60 Seconds)

> "In Stage 2.10, we hardened the 8-agent AI Business Command Center into a containerized, production-ready React/Vite + Node/Express deployment architecture. We introduced a Zod-validated environment configuration system (`src/config/environment.ts`), strict secret isolation so `GEMINI_API_KEY` never touches the browser or logs, comprehensive request validation across all 28 API endpoints, correlation ID propagation (`X-Request-Id` and `X-Trace-Id`) tied directly to our Stage 2.8 distributed tracer, deterministic liveness (`/api/health`) and readiness (`/api/ready`) probes, a `SIGTERM`/`SIGINT` graceful shutdown coordinator with bounded drain timeouts, a workspace-isolated `PersistenceProvider`, and a multi-stage non-root Alpine Docker image."

---

## 2. Deep-Dive Technical Q&A

### Q1: Why separate `/api/health` and `/api/ready`, and why must `/api/health` never call Gemini?
- **Answer**: Container orchestrators (Docker, Kubernetes, Cloud Run) poll `/api/health` every few seconds to decide whether to restart the container. If `/api/health` made a live Gemini API request, every health check would burn LLM quota, add external network latency, and cause container restart loops during transient Gemini rate limits (HTTP 429). Instead, `/api/health` verifies process liveness and shutdown state in `<1ms`, while `/api/ready` verifies internal subsystem readiness (`orchestrator`, `persistence`, `rag`, `memory`, `observability`, `recovery`, and configuration validity) without external network calls.

### Q2: How do you prevent secret and stack-trace leakage in production?
- **Answer**:
  1. `GEMINI_API_KEY` is loaded only on the server and validated via `verifyClientEnvSafety()` to ensure no `VITE_GEMINI_API_KEY` or secret variable enters the client bundle.
  2. Every API error passes through `sanitizeSafeErrorMessage()` and `sendStructuredError()`, which strip stack frames (`at ...`), redact Unix/Windows file paths (`[REDACTED_PATH]`), and run Stage 2.8 secret redaction (`[REDACTED_API_KEY]`, `Bearer [REDACTED]`).
  3. Structured logs in `ProductionLogger` automatically run `redactSensitiveData()` on all metadata before emitting log entries.

### Q3: How does Graceful Shutdown (`GracefulShutdownManager`) work when the container receives `SIGTERM`?
- **Answer**:
  1. `shuttingDown` flips to `true`. New incoming requests immediately receive `503 SERVICE_SHUTTING_DOWN` (with `retryable: true`) so load balancers can route traffic elsewhere.
  2. In-flight requests tracked in `activeRequests` are allowed to finish up to `SHUTDOWN_TIMEOUT_MS` (default 10s).
  3. Once active requests drain (or the bounded timeout elapses), the manager flushes `PersistenceProvider`, records final observability/recovery summaries, closes the HTTP server socket, and logs `server.shutdown.complete`.

### Q4: How is workspace isolation enforced across APIs and persistence?
- **Answer**: Every stateful endpoint validates `workspaceId` via `validateWorkspaceParam()` against the strict union `'real' | 'demo' | 'demo_eval_sandbox'`. Path traversal tokens (`..`, `%2e%2e`, `\`, `\0`) are rejected at both the Express middleware layer and the `PersistenceProvider` file resolver (`path.resolve` confinement check). Additionally, `validateWorkspaceIsolationConsistency()` prevents a request from mixing `workspaceId: "real"` with conflicting context workspace flags.
