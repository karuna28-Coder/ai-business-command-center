# Stage 2.8 — Observability & Distributed Tracing Developer Guide

## 1. Module Overview

| File | Responsibility |
| :--- | :--- |
| `src/utils/observabilityTypes.ts` | TypeScript contracts (`Trace`, `Span`, `SpanKind`, `SpanStatus`, `TraceEvent`, `ObservabilityError`, `ExecutionMetric`, `TraceSummary`, `ObservabilityTelemetrySummary`). |
| `src/utils/observabilitySchemas.ts` | Runtime Zod schemas (`TraceSchema`, `SpanSchema`, `TraceEventSchema`, `ObservabilityErrorSchema`, `ObservabilityTelemetrySummarySchema`). |
| `src/utils/observability.ts` | `ObservabilityTracker` engine, active context stack, `redactSensitiveData`, `classifyObservabilityError`, `calculatePercentile`, and workspace telemetry aggregation. |

---

## 2. Programmatic Usage

```ts
import { getDefaultObservabilityTracker } from './src/utils/observability';

const tracker = getDefaultObservabilityTracker();

// Query workspace-isolated telemetry summary
const summary = tracker.getObservabilitySummary('real');
console.log(summary.latency.p95DurationMs, summary.successRatePercent);

// Query traces with filters
const fallbackTraces = tracker.queryTraces({
  workspaceId: 'real',
  isFallback: true,
  limit: 20,
});

// Reconstruct hierarchical parent-child SpanTreeNode[] waterfall
const spanTree = tracker.buildSpanTree(fallbackTraces[0].traceId);
```

---

## 3. REST API Endpoints

- `GET /api/observability/traces?workspaceId=real&status=OK&limit=50`
- `GET /api/observability/traces/:traceId`
- `GET /api/observability/metrics?workspaceId=real`
- `GET /api/observability/export?workspaceId=real`
- `POST /api/observability/clear`
