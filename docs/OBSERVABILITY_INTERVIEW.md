# Stage 2.8 — Observability & Distributed Tracing Interview Q&A

## Q1: Why is distributed tracing critical in a multi-agent AI system compared to standard application logging?
**Answer:**
In a multi-agent workflow (`Research -> Product -> Leads -> Content -> Ads -> Sales -> Operations -> Auditor`), a single agent execution fans out across prerequisite gates, multiple deterministic tools, RAG vector retrieval, Agent Memory reads/writes, LLM generation, multi-layer Zod and business validation, and fallback synthesis. Flat console logs cannot correlate which tool call, RAG chunk retrieval, or schema validation failure caused a fallback. Hierarchical traces (`Trace` -> `SpanTreeNode`) link every operation with parent-child `spanId` relationships and precise millisecond latencies.

## Q2: How do you prevent sensitive credentials or API keys from leaking into trace attributes or error logs?
**Answer:**
Every span attribute, trace event, error detail, and exported trace bundle passes through `redactSensitiveData()` and `redactSensitiveString()`. Any object key matching `/api[_-]?key|secret|token|password|authorization|credential/i` and any string matching `AIza...`, `Bearer ...`, or `GEMINI_API_KEY=...` is deterministically replaced with `[REDACTED]` before storage.

## Q3: How do you prevent demo mode or automated evaluation runs from skewing real production metrics?
**Answer:**
`ObservabilityTracker` partitions traces and metrics by `workspaceId` (`real`, `demo`, `demo_eval_sandbox`). `getObservabilitySummary('real')` and `queryTraces({ workspaceId: 'real' })` strictly compute latency percentiles, fallback rates, and tool/RAG/memory counters from the requested workspace only.
