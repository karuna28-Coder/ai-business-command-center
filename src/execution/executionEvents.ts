/**
 * PHASE 3.2 — EXECUTION & EXPERIMENT EVENT HELPER
 *
 * Bridges ExecutionEngine domain transitions directly to the existing Stage 2.16
 * Transactional Outbox and EventBus without creating duplicate event buses.
 */

import type { EventEnvelope, EventPayload, EventType } from '../events/eventTypes';
import type { TransactionalOutbox } from '../events/outbox';
import type { OutboxFlushReport, OutboxPublisher } from '../events/outboxPublisher';
import { redactSecretsDeep } from '../integrations/integrationSecurity';

export interface ExecutionEventInfrastructure {
  outbox: TransactionalOutbox;
  outboxPublisher: OutboxPublisher;
  createEventEnvelope: (params: {
    eventType: EventType;
    workspaceId: string;
    orderingKey: string;
    operationId: string;
    traceId: string;
    actorUserId?: string;
    actorRole?: string;
    payload: EventPayload;
  }) => EventEnvelope;
}

export class ExecutionEventDispatcher {
  private infra?: ExecutionEventInfrastructure;
  private seq = 0;

  public attach(infra: ExecutionEventInfrastructure): void {
    this.infra = infra;
  }

  public enqueueInCurrentTransaction(params: {
    eventType: EventType;
    workspaceId: string;
    orderingScope?: string;
    operationId?: string;
    traceId?: string;
    actorUserId?: string;
    actorRole?: string;
    payload: Record<string, unknown>;
  }): EventEnvelope | null {
    if (!this.infra) return null;
    this.seq += 1;
    const safePayload = redactSecretsDeep(params.payload);
    const envelope = this.infra.createEventEnvelope({
      eventType: params.eventType,
      workspaceId: params.workspaceId,
      orderingKey: `${params.workspaceId}:execution:${params.orderingScope || 'loop'}`,
      operationId: params.operationId || `op-exec-${Date.now()}-${this.seq}`,
      traceId: params.traceId || `trc-exec-${Date.now()}-${this.seq}`,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      payload: safePayload,
    });
    this.infra.outbox.enqueueOutboxEvent(envelope);
    return envelope;
  }

  public async flushOutbox(workspaceId: string): Promise<OutboxFlushReport | undefined> {
    if (!this.infra) return undefined;
    return this.infra.outboxPublisher.flushUntilEmpty(workspaceId, 25);
  }
}
