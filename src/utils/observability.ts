/**
 * STAGE 2.9 — OBSERVABILITY, TRACING & TELEMETRY
 */

export interface TraceSpan {
  spanId: string;
  traceId: string;
  parentSpanId?: string;
  operationName: string;
  component: string;
  workspaceId: string;
  status: 'IN_PROGRESS' | 'OK' | 'ERROR';
  startedAt: string;
  endedAt?: string;
  durationMs?: number;
  attributes: Record<string, unknown>;
  error?: string;
}

export class ObservabilityService {
  private readonly spans: TraceSpan[] = [];

  public startSpan(params: {
    traceId?: string;
    parentSpanId?: string;
    operationName: string;
    component: string;
    workspaceId?: string;
    attributes?: Record<string, unknown>;
  }): TraceSpan {
    const span: TraceSpan = {
      spanId: `spn-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      traceId:
        params.traceId ||
        `trc-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      parentSpanId: params.parentSpanId,
      operationName: params.operationName,
      component: params.component,
      workspaceId: params.workspaceId || 'real',
      status: 'IN_PROGRESS',
      startedAt: new Date().toISOString(),
      attributes: { ...(params.attributes || {}) },
    };
    this.spans.unshift(span);
    if (this.spans.length > 500) {
      this.spans.pop();
    }
    return span;
  }

  public endSpan(
    span: TraceSpan,
    status: 'OK' | 'ERROR' = 'OK',
    extraAttributes?: Record<string, unknown>,
    error?: string
  ): TraceSpan {
    const endedAt = new Date().toISOString();
    const durationMs = Math.max(
      1,
      new Date(endedAt).getTime() - new Date(span.startedAt).getTime()
    );
    span.status = status;
    span.endedAt = endedAt;
    span.durationMs = durationMs;
    if (extraAttributes) {
      span.attributes = { ...span.attributes, ...extraAttributes };
    }
    if (error) {
      span.error = error;
    }
    return span;
  }

  public async runWithSpan<T>(
    params: {
      traceId?: string;
      parentSpanId?: string;
      operationName: string;
      component: string;
      workspaceId?: string;
      attributes?: Record<string, unknown>;
    },
    fn: (span: TraceSpan) => Promise<T>
  ): Promise<T> {
    const span = this.startSpan(params);
    try {
      const result = await fn(span);
      this.endSpan(span, 'OK');
      return result;
    } catch (err: any) {
      this.endSpan(
        span,
        'ERROR',
        undefined,
        err instanceof Error ? err.message : String(err)
      );
      throw err;
    }
  }

  public listSpans(workspaceId?: string, limit = 50): TraceSpan[] {
    const filtered = workspaceId
      ? this.spans.filter((s) => s.workspaceId === workspaceId)
      : this.spans;
    return filtered.slice(0, limit);
  }
}

export const globalObservability = new ObservabilityService();
