# Stage 2.8 — Production-Grade Observability & Distributed Tracing Architecture

## 1. Executive Summary
Stage 2.8 introduces a centralized, workspace-isolated **Observability & Distributed Tracing Engine** (`src/utils/observabilityTypes.ts`, `src/utils/observabilitySchemas.ts`, `src/utils/observability.ts`) across the 8-agent AI Business Command Center. Every workflow execution, prerequisite gate check, agent step, deterministic tool invocation, RAG document ingestion/retrieval, Agent Memory read/write, Gemini generation request, runtime Zod schema validation, deterministic fallback activation, and human approval gate transition is captured as a hierarchical `Trace` with parent-child `Span` waterfalls and runtime Zod validation.

---

## 2. End-to-End Trace Hierarchy (`SpanKind` Waterfall)

```text
WORKFLOW / USER_REQUEST (Root Span)
 └── ORCHESTRATOR (orchestrator.dispatch.<agentId>)
      ├── PREREQUISITE_CHECK (orchestrator.prerequisite_check.<agentId>)
      ├── AGENT (agent.run.<agentId>)
      │    ├── TOOL (tool.execute: get_approved_upstream_context)
      │    ├── TOOL (tool.execute: retrieve_business_knowledge)
      │    │    └── RAG_RETRIEVE (rag.retrieve: <agentId>)
      │    ├── TOOL (tool.execute: retrieve_agent_memory)
      │    │    └── MEMORY_READ (memory.read: <agentId>)
      │    ├── TOOL (tool.execute: calculate_ads_metrics / evaluate_lead_readiness / ...)
      │    ├── GEMINI_REQUEST (gemini.generate.<agentId>)
      │    ├── VALIDATION (validation.schema_and_guardrails.<agentId>)
      │    │    └── TOOL (tool.execute: validate_anti_fabrication_guardrails)
      │    └── FALLBACK (fallback.deterministic_synthesis.<agentId>) [only when recovery needed]
      └── APPROVAL_GATE (approval_gate.evaluate.<agentId>)
```

Human governance actions also generate dedicated traces:
- `workflow.approve_stage.<agentId>` (`APPROVAL_GATE` -> `MEMORY_WRITE`)
- `workflow.invalidate_downstream.<agentId>` (`APPROVAL_GATE` -> `MEMORY_WRITE`)

---

## 3. Core Architectural Guarantees

1. **Runtime Zod Validation**: Every `Trace`, `Span`, `TraceEvent`, `ObservabilityError`, `ExecutionMetric`, `TraceSummary`, and `ObservabilityTelemetrySummary` is validated against strict Zod schemas (`src/utils/observabilitySchemas.ts`).
2. **Automatic Secret & API Key Redaction**: `redactSensitiveData()` and `redactSensitiveString()` recursively scrub sensitive keys (`apiKey`, `secret`, `token`, `password`, `authorization`, `credential`) and secret string patterns (`AIza...`, `Bearer ...`, `sk-...`, `GEMINI_API_KEY=...`) before storing or exporting telemetry.
3. **Strict Workspace Isolation (`real` vs `demo` vs `demo_eval_sandbox`)**: Traces and metrics are partitioned by `workspaceId`. Demo runs and Stage 2.7 evaluation sandbox runs never contaminate `real` business operational telemetry.
4. **Bounded Memory Ring-Buffer**: Each workspace enforces `maxTracesPerWorkspace` (default `250`) and `maxMetricsPerWorkspace` (default `1000`) to prevent unbounded memory growth.
5. **Non-Intrusive Resilience**: All observability hooks are wrapped in defensive guards so telemetry collection can never throw or interrupt agent execution.
