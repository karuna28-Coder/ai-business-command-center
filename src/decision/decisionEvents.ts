/**
 * PHASE 3.3 — DECISION INTELLIGENCE EVENT DISPATCHER
 *
 * Emits Phase 3.3 domain events through the existing Stage 2.16 Transactional Outbox
 * and OutboxPublisher so all decision lifecycle transitions are durable, ordered,
 * and idempotent.
 */

import type { EventEnvelope, EventPayload, EventType } from '../events/eventTypes';
import type { TransactionalOutbox } from '../events/outbox';
import type { OutboxPublisher } from '../events/outboxPublisher';

export interface DecisionEventInfrastructure {
  readonly outbox: TransactionalOutbox;
  readonly outboxPublisher: OutboxPublisher;
  readonly createEventEnvelope: <TPayload extends EventPayload>(params: {
    eventType: EventType;
    workspaceId: string;
    orderingKey?: string;
    operationId?: string;
    traceId?: string;
    actorUserId?: string;
    actorRole?: string;
    payload: TPayload;
  }) => EventEnvelope<TPayload>;
}

export class DecisionEventDispatcher {
  private infra?: DecisionEventInfrastructure;
  private seq = 0;

  public attach(infra: DecisionEventInfrastructure): void {
    this.infra = infra;
  }

  public enqueueInCurrentTransaction(params: {
    eventType: EventType;
    workspaceId: string;
    orderingScope: string;
    actorUserId: string;
    actorRole: string;
    payload: Record<string, unknown>;
  }): void {
    if (!this.infra) return;
    this.seq += 1;
    const envelope = this.infra.createEventEnvelope({
      eventType: params.eventType,
      workspaceId: params.workspaceId,
      orderingKey: `decision:${params.workspaceId}:${params.orderingScope}`,
      operationId: `op-dec-${Date.now()}-${this.seq}-${Math.random().toString(36).substring(2, 6)}`,
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      payload: params.payload,
    });
    this.infra.outbox.enqueueOutboxEvent(envelope);
  }

  public async flushOutbox(workspaceId: string): Promise<void> {
    if (!this.infra) return;
    await this.infra.outboxPublisher.flushUntilEmpty(workspaceId);
  }
}
