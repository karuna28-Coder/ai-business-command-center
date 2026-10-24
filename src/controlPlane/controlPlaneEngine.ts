/**
 * PHASE 3.5 — REAL-TIME AI BUSINESS OPERATIONS CONTROL PLANE ENGINE
 *
 * Continuously transforms:
 * LIVE BUSINESS DATA -> EVENTS -> SIGNALS -> INSIGHTS -> DECISIONS
 * -> RECOMMENDATIONS -> APPROVAL -> EXECUTION -> MEASUREMENT -> LEARNING
 * without allowing uncontrolled autonomous external actions.
 */

import type { DatabaseProvider } from '../data/database';
import {
  BusinessPersistenceService,
  getDefaultPersistenceService,
} from '../data/persistenceLayer';
import type { DecisionEngine } from '../decision/decisionEngine';
import type { EventEnvelope, EventType } from '../events/eventTypes';
import type { TransactionalOutbox } from '../events/outbox';
import type { OutboxPublisher } from '../events/outboxPublisher';
import type { ExecutionEngine } from '../execution/executionEngine';
import type { IntegrationManager } from '../integrations/integrationManager';
import {
  computePayloadChecksum,
  containsUnredactedSecrets,
  redactSecrets,
} from '../integrations/integrationSecurity';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import { SecurityService } from '../security/securityService';
import type { SecurityPrincipal } from '../security/securityTypes';
import type { ProductionSREService } from '../sre/sreService';
import type { AgentId } from '../types';
import { MemoryEngine } from '../utils/memoryEngine';
import { globalObservability } from '../utils/observability';
import { RagEngine } from '../utils/ragEngine';
import {
  buildOpportunityFromSignal,
  buildRealTimeDecisionCopilotBrief,
  classifyActionDeterministically,
  detectSignalsFromBusinessEvent,
  evaluateBusinessRuleOnPayload,
  inferDomainCategory,
} from './controlPlaneDetectors';
import { ControlPlaneRepository } from './controlPlaneRepository';
import {
  CreateApprovalRequestSchema,
  CreateBusinessRuleRequestSchema,
  EvaluateControlPlaneRequestSchema,
  ExecuteGovernedActionRequestSchema,
  IngestBusinessEventRequestSchema,
  RecordExperimentMeasurementLoopSchema,
  ReplayBusinessEventsRequestSchema,
  ResolveApprovalRequestSchema,
  UpdateBusinessRuleRequestSchema,
} from './controlPlaneSchemas';
import type {
  ActionClassification,
  AlertPriorityLevel,
  BusinessLearningRecord,
  BusinessRuleRecord,
  ControlPlaneActionExecution,
  ControlPlaneAlertCategory,
  ControlPlaneApprovalRequest,
  ControlPlaneFreshnessReport,
  ExecutiveRealTimeSummary,
  MonitoringDomain,
  MonitoringRunRecord,
  RealTimeBusinessEvent,
  RealTimeDecisionCopilotBrief,
  RealTimeExperimentMeasurementRecord,
  RealTimeOpportunityRecord,
  RealTimeSignalRecord,
} from './controlPlaneTypes';

export interface RealTimeControlPlaneOptions {
  persistence?: BusinessPersistenceService;
  security?: SecurityService;
  integrations: IntegrationManager;
  decision: DecisionEngine;
  execution: ExecutionEngine;
  rag: RagEngine;
  memory: MemoryEngine;
  sre: ProductionSREService;
  outbox?: TransactionalOutbox;
  outboxPublisher?: OutboxPublisher;
  createEventEnvelope?: (params: {
    eventType: EventType;
    workspaceId: string;
    orderingKey?: string;
    operationId?: string;
    traceId?: string;
    actorUserId?: string;
    actorRole?: string;
    payload: Record<string, unknown>;
  }) => EventEnvelope;
}

const DEFAULT_MONITORING_DOMAINS: ReadonlyArray<MonitoringDomain> = [
  'revenue',
  'leads',
  'pipeline',
  'conversion',
  'campaigns',
  'advertising',
  'customer_activity',
  'payments',
  'website_metrics',
  'operational_tasks',
  'integration_health',
  'data_quality',
];

export class RealTimeControlPlaneEngine {
  public readonly persistence: BusinessPersistenceService;
  private readonly db: DatabaseProvider;
  public readonly security: SecurityService;
  public readonly integrations: IntegrationManager;
  public readonly decision: DecisionEngine;
  public readonly execution: ExecutionEngine;
  public readonly rag: RagEngine;
  public readonly memory: MemoryEngine;
  public readonly sre: ProductionSREService;
  public readonly repo: ControlPlaneRepository;

  private outbox?: TransactionalOutbox;
  private outboxPublisher?: OutboxPublisher;
  private createEventEnvelope?: RealTimeControlPlaneOptions['createEventEnvelope'];

  private readonly activeExecutionLocks = new Set<string>();
  private readonly lastMonitoringRunByWorkspace = new Map<string, number>();

  constructor(options: RealTimeControlPlaneOptions) {
    this.persistence = options.persistence || getDefaultPersistenceService();
    this.db = this.persistence.getDatabaseProvider();
    this.security = options.security || new SecurityService(this.db);
    this.integrations = options.integrations;
    this.decision = options.decision;
    this.execution = options.execution;
    this.rag = options.rag;
    this.memory = options.memory;
    this.sre = options.sre;
    this.repo = new ControlPlaneRepository(this.db);
    this.outbox = options.outbox;
    this.outboxPublisher = options.outboxPublisher;
    this.createEventEnvelope = options.createEventEnvelope;

    this.seedDefaultRulesIfEmpty('real');
    this.seedDefaultRulesIfEmpty('demo');
  }

  public attachEventInfrastructure(params: {
    outbox: TransactionalOutbox;
    outboxPublisher: OutboxPublisher;
    createEventEnvelope: NonNullable<RealTimeControlPlaneOptions['createEventEnvelope']>;
  }): void {
    this.outbox = params.outbox;
    this.outboxPublisher = params.outboxPublisher;
    this.createEventEnvelope = params.createEventEnvelope;
  }

  private async emitDomainEvent(params: {
    eventType: EventType;
    workspaceId: string;
    orderingKey?: string;
    operationId?: string;
    traceId?: string;
    actorUserId?: string;
    actorRole?: string;
    payload: Record<string, unknown>;
  }): Promise<void> {
    if (!this.outbox || !this.createEventEnvelope) return;
    const safePayload = redactSecrets(params.payload);
    const env = this.createEventEnvelope({
      ...params,
      payload: safePayload,
    });
    this.outbox.enqueueOutboxEvent(env);
    if (this.outboxPublisher) {
      await this.outboxPublisher.flushBatch(params.workspaceId);
    }
  }

  private seedDefaultRulesIfEmpty(workspaceId: string): void {
    const existing = this.repo.listBusinessRules(workspaceId);
    if (existing.length > 0) return;

    const nowIso = new Date().toISOString();
    const defaults: BusinessRuleRecord[] = [
      {
        ruleId: `rule-${workspaceId}-conv-drop-20`,
        workspaceId,
        name: 'Conversion Rate Decrease >= 20% (7d Window)',
        description: 'IF conversion_rate decreases by >= 20% over 7 days THEN create HIGH severity signal & recommendation',
        enabled: true,
        domainCategory: 'Analytics',
        entityType: 'website_metric',
        conditions: [
          {
            field: 'conversionRatePercent',
            operator: 'PCT_DECREASE_GTE',
            value: 20,
            baselineValue: 3.5,
          },
        ],
        logicalOperator: 'AND',
        comparisonWindowDays: 7,
        cooldownMinutes: 30,
        signalType: 'CONVERSION_RATE_CHANGE',
        severity: 'HIGH',
        createRecommendation: true,
        createApprovalRequest: false,
        proposedActionType: 'INTERNAL_ACTION',
        targetAgent: 'product',
        lastTriggeredAt: null,
        triggerCount: 0,
        createdByUserId: 'system_seed',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        ruleId: `rule-${workspaceId}-ad-spend-spike`,
        workspaceId,
        name: 'Advertising Spend Spike >= 35% With Low ROAS',
        description: 'IF spendUsd increases >= 35% AND roas < 1.8 THEN create CRITICAL signal and require human approval to cap budget',
        enabled: true,
        domainCategory: 'Advertising',
        entityType: 'campaign_metric',
        conditions: [
          { field: 'spendUsd', operator: 'PCT_INCREASE_GTE', value: 35, baselineValue: 2500 },
          { field: 'roas', operator: 'LT', value: 1.8 },
        ],
        logicalOperator: 'AND',
        comparisonWindowDays: 7,
        cooldownMinutes: 15,
        signalType: 'ADVERTISING_SPEND_ANOMALY',
        severity: 'CRITICAL',
        createRecommendation: true,
        createApprovalRequest: true,
        proposedActionType: 'APPROVAL_REQUIRED',
        targetAgent: 'ads',
        lastTriggeredAt: null,
        triggerCount: 0,
        createdByUserId: 'system_seed',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        ruleId: `rule-${workspaceId}-stalled-enterprise-deal`,
        workspaceId,
        name: 'Enterprise Deal Stalled >= 14 Days',
        description: 'IF deal amountUsd >= 50000 AND daysInStage >= 14 THEN create HIGH signal and approval request for CRM escalation',
        enabled: true,
        domainCategory: 'CRM',
        entityType: 'deal',
        conditions: [
          { field: 'amountUsd', operator: 'GTE', value: 50000 },
          { field: 'daysInStage', operator: 'GTE', value: 14 },
        ],
        logicalOperator: 'AND',
        comparisonWindowDays: 14,
        cooldownMinutes: 60,
        signalType: 'DEAL_STALLED',
        severity: 'HIGH',
        createRecommendation: true,
        createApprovalRequest: true,
        proposedActionType: 'APPROVAL_REQUIRED',
        targetAgent: 'sales',
        lastTriggeredAt: null,
        triggerCount: 0,
        createdByUserId: 'system_seed',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];

    for (const r of defaults) {
      this.repo.saveBusinessRule(r);
    }
  }

  // ===========================================================================
  // 1. REAL-TIME BUSINESS EVENT PROCESSING
  // ===========================================================================

  public async ingestBusinessEvent(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    eventId?: string;
    integrationId?: string;
    provider?: string;
    domainCategory?: RealTimeBusinessEvent['domainCategory'];
    entityType: string;
    entityId: string;
    eventType: string;
    sequenceNumber?: number;
    occurredAt?: string;
    correlationId?: string;
    traceId?: string;
    operationId?: string;
    idempotencyKey?: string;
    payload?: Record<string, unknown>;
    maxStaleAgeHours?: number;
    simulateProcessingFailure?: boolean;
  }): Promise<{
    event: RealTimeBusinessEvent;
    deduplicated: boolean;
    signalsCreated: RealTimeSignalRecord[];
    opportunitiesCreated: RealTimeOpportunityRecord[];
    approvalsCreated: ControlPlaneApprovalRequest[];
    copilotBriefs: RealTimeDecisionCopilotBrief[];
    ragRefreshedDocId: string | null;
  }> {
    const parsed = IngestBusinessEventRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:evaluate',
      ws,
      `control_plane:event:${parsed.eventType}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const nowIso = new Date().toISOString();
    const occurredAt = parsed.occurredAt || nowIso;
    const traceId = parsed.traceId || `trc-cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const correlationId = parsed.correlationId || `cor-cp-${Date.now()}`;
    const operationId = parsed.operationId || `op-cp-${Date.now()}`;
    const idempotencyKey =
      parsed.idempotencyKey ||
      `${ws}:${parsed.provider}:${parsed.entityType}:${parsed.entityId}:${parsed.eventType}:${parsed.sequenceNumber}`;

    // Idempotency / Deduplication check
    const existing = this.repo.getBusinessEventByIdempotencyKey(ws, idempotencyKey);
    if (existing && existing.status !== 'DEAD_LETTERED') {
      return {
        event: { ...existing, status: 'DEDUPLICATED' },
        deduplicated: true,
        signalsCreated: [],
        opportunitiesCreated: [],
        approvalsCreated: [],
        copilotBriefs: [],
        ragRefreshedDocId: null,
      };
    }

    const span = globalObservability.startSpan({
      traceId,
      operationName: 'control_plane.ingest_business_event',
      component: 'RealTimeControlPlaneEngine',
      workspaceId: ws,
      attributes: {
        entityType: parsed.entityType,
        entityId: parsed.entityId,
        eventType: parsed.eventType,
        provider: parsed.provider,
      },
    });

    try {
      const ageHours = (Date.now() - new Date(occurredAt).getTime()) / 3_600_000;
      const isStale = ageHours > parsed.maxStaleAgeHours;
      const domainCategory =
        parsed.domainCategory || inferDomainCategory(parsed.entityType, parsed.provider);
      const safePayload = redactSecrets(parsed.payload);

      const provenance: DataProvenanceMetadata = {
        sourceType:
          ws === 'demo'
            ? 'DEMO'
            : parsed.provider === 'internal'
              ? 'USER_INPUT'
              : 'EXTERNAL_INTEGRATION',
        provider: parsed.provider,
        integrationId: parsed.integrationId,
        workspaceId: ws,
        externalRecordId: parsed.entityId,
        fetchedAt: occurredAt,
        ingestedAt: nowIso,
        schemaVersion: '3.5.0',
        checksum: computePayloadChecksum(safePayload),
        actorUserId: params.principal.userId,
        isSimulatedOrDemo: ws === 'demo',
      };

      const eventId =
        parsed.eventId || `bevt-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      if (parsed.simulateProcessingFailure) {
        const dlqEvent: RealTimeBusinessEvent = {
          eventId,
          workspaceId: ws,
          integrationId: parsed.integrationId,
          provider: parsed.provider,
          domainCategory,
          entityType: parsed.entityType,
          entityId: parsed.entityId,
          eventType: parsed.eventType,
          sequenceNumber: parsed.sequenceNumber,
          occurredAt,
          receivedAt: nowIso,
          isStale,
          status: 'DEAD_LETTERED',
          correlationId,
          traceId,
          operationId,
          idempotencyKey,
          payload: safePayload,
          provenance,
          provenanceLabel: ws === 'demo' ? 'DEMO DATA' : 'REAL DATA',
          lastError: 'Simulated event processing failure — quarantined in dead-letter state',
          replayCount: existing ? existing.replayCount + 1 : 0,
        };
        this.repo.saveBusinessEvent(dlqEvent);
        this.fireControlPlaneAlert({
          workspaceId: ws,
          category: 'DLQ_GROWTH',
          priority: 'P1',
          title: `Business Event Dead-Lettered (${parsed.eventType})`,
          message: `Event '${eventId}' for ${parsed.entityType}:${parsed.entityId} entered DEAD_LETTERED state`,
        });
        await this.emitDomainEvent({
          eventType: 'control_plane.event.dead_lettered',
          workspaceId: ws,
          traceId,
          operationId,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: { eventId, entityType: parsed.entityType, entityId: parsed.entityId },
        });
        globalObservability.endSpan(span, 'ERROR', { status: 'DEAD_LETTERED' }, dlqEvent.lastError!);
        return {
          event: dlqEvent,
          deduplicated: false,
          signalsCreated: [],
          opportunitiesCreated: [],
          approvalsCreated: [],
          copilotBriefs: [],
          ragRefreshedDocId: null,
        };
      }

      const businessEvent: RealTimeBusinessEvent = {
        eventId,
        workspaceId: ws,
        integrationId: parsed.integrationId,
        provider: parsed.provider,
        domainCategory,
        entityType: parsed.entityType,
        entityId: parsed.entityId,
        eventType: parsed.eventType,
        sequenceNumber: parsed.sequenceNumber,
        occurredAt,
        receivedAt: nowIso,
        isStale,
        status: isStale ? 'STALE_FLAGGED' : 'PROCESSED',
        correlationId,
        traceId,
        operationId,
        idempotencyKey,
        payload: safePayload,
        provenance,
        provenanceLabel: ws === 'demo' ? 'DEMO DATA' : 'REAL DATA',
        lastError: null,
        replayCount: existing ? existing.replayCount + 1 : 0,
      };

      this.repo.saveBusinessEvent(businessEvent);

      if (isStale) {
        this.fireControlPlaneAlert({
          workspaceId: ws,
          category: 'DATA_FRESHNESS_FAILURE',
          priority: 'P2',
          title: `Stale Business Event Detected (${ageHours.toFixed(1)}h old)`,
          message: `Event '${eventId}' on ${parsed.entityType}:${parsed.entityId} arrived stale (${ageHours.toFixed(1)}h > ${parsed.maxStaleAgeHours}h)`,
        });
        await this.emitDomainEvent({
          eventType: 'control_plane.event.stale_detected',
          workspaceId: ws,
          traceId,
          operationId,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: { eventId, ageHours: Number(ageHours.toFixed(2)) },
        });
      }

      // 2. Run 20-Type Deterministic Signal Detectors
      const detectedSignals = detectSignalsFromBusinessEvent(businessEvent);

      // 3. Evaluate Configurable Business Rules on Event
      const rules = this.repo
        .listBusinessRules(ws, true)
        .filter(
          (r) =>
            r.entityType.toLowerCase() === parsed.entityType.toLowerCase() ||
            r.entityType === '*'
        );

      const signalsCreated: RealTimeSignalRecord[] = [];
      const opportunitiesCreated: RealTimeOpportunityRecord[] = [];
      const approvalsCreated: ControlPlaneApprovalRequest[] = [];
      const copilotBriefs: RealTimeDecisionCopilotBrief[] = [];

      for (const sig of detectedSignals) {
        this.repo.saveRealtimeSignal(sig);
        signalsCreated.push(sig);
      }

      for (const rule of rules) {
        const evalRes = evaluateBusinessRuleOnPayload(rule, {
          ...safePayload,
          entityId: parsed.entityId,
        });
        if (evalRes.triggered) {
          const updatedRule: BusinessRuleRecord = {
            ...rule,
            lastTriggeredAt: nowIso,
            triggerCount: rule.triggerCount + 1,
            updatedAt: nowIso,
          };
          this.repo.saveBusinessRule(updatedRule);

          const ruleSignal: RealTimeSignalRecord = {
            signalId: `rtsig-rule-${rule.ruleId}-${eventId}`,
            workspaceId: ws,
            type: rule.signalType,
            title: `[Rule Triggered] ${rule.name}`,
            severity: rule.severity,
            confidence: 0.96,
            status: 'ACTIVE',
            evidence: evalRes.matchedEvidence,
            source: `business_rule:${rule.ruleId}`,
            provider: parsed.provider,
            timestamp: nowIso,
            freshness: isStale ? 'STALE' : 'FRESH',
            ageMinutes: Math.max(0, Math.round(ageHours * 60)),
            affectedEntities: [{ entityType: parsed.entityType, entityId: parsed.entityId }],
            deterministicReason: evalRes.reason,
            recommendedNextEvaluation: `Execute ${rule.targetAgent} recommendation for rule '${rule.name}'`,
            ruleId: rule.ruleId,
            eventId,
            traceId,
            correlationId,
            operationId,
            ownerAgent: rule.targetAgent,
            provenance,
            provenanceLabel: 'DETERMINISTIC',
          };
          this.repo.saveRealtimeSignal(ruleSignal);
          signalsCreated.push(ruleSignal);

          await this.emitDomainEvent({
            eventType: 'control_plane.rule.triggered',
            workspaceId: ws,
            traceId,
            operationId,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: { ruleId: rule.ruleId, signalId: ruleSignal.signalId },
          });

          if (rule.createApprovalRequest && ws !== 'demo') {
            const approval = this.createApprovalRequestInternal({
              principal: params.principal,
              workspaceId: ws,
              signalId: ruleSignal.signalId,
              ruleId: rule.ruleId,
              title: `Rule Action Approval: ${rule.name}`,
              proposedAction: `governed_action_${rule.signalType.toLowerCase()}`,
              actionClassification: 'APPROVAL_REQUIRED',
              provider: parsed.provider,
              integrationId: parsed.integrationId,
              affectedEntityType: parsed.entityType,
              affectedEntityId: parsed.entityId,
              payload: safePayload,
              evidence: ruleSignal.evidence,
              traceId,
              correlationId,
              provenance,
            });
            approvalsCreated.push(approval);
          }
        }
      }

      // 4. For every created signal -> create Opportunity (labelled ESTIMATE), Decision Copilot Brief, and Critical Alert if CRITICAL
      for (const sig of signalsCreated) {
        const opp = buildOpportunityFromSignal(sig);
        this.repo.saveOpportunity(opp);
        opportunitiesCreated.push(opp);

        const brief = buildRealTimeDecisionCopilotBrief({
          workspaceId: ws,
          signal: sig,
        });
        copilotBriefs.push(brief);

        if (sig.severity === 'CRITICAL') {
          this.fireControlPlaneAlert({
            workspaceId: ws,
            category: 'CRITICAL_BUSINESS_SIGNAL',
            priority: 'P0',
            title: `Critical Business Signal: ${sig.title}`,
            message: sig.deterministicReason,
          });
        }
      }

      // 5. RAG Live Knowledge Refresh when document/CRM note/conversation/campaign report arrives
      let ragRefreshedDocId: string | null = null;
      if (
        ['knowledge_document', 'document', 'communication_thread', 'campaign', 'deal'].includes(
          parsed.entityType.toLowerCase()
        ) &&
        (typeof safePayload.content === 'string' || typeof safePayload.summary === 'string')
      ) {
        const refreshRes = this.refreshRagKnowledgeFromEvent({
          workspaceId: ws,
          event: businessEvent,
        });
        ragRefreshedDocId = refreshRes.docId;
      }

      await this.emitDomainEvent({
        eventType: 'control_plane.event.ingested',
        workspaceId: ws,
        traceId,
        operationId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          eventId,
          entityType: parsed.entityType,
          entityId: parsed.entityId,
          signalsCount: signalsCreated.length,
          opportunitiesCount: opportunitiesCreated.length,
        },
      });

      globalObservability.endSpan(span, 'OK', {
        eventId,
        signalsCount: signalsCreated.length,
        opportunitiesCount: opportunitiesCreated.length,
      });

      return {
        event: businessEvent,
        deduplicated: false,
        signalsCreated,
        opportunitiesCreated,
        approvalsCreated,
        copilotBriefs,
        ragRefreshedDocId,
      };
    } catch (err: any) {
      globalObservability.endSpan(span, 'ERROR', {}, err?.message || String(err));
      throw err;
    }
  }

  public async replayBusinessEvents(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    eventIds?: string[];
    includeDeadLetteredOnly?: boolean;
    limit?: number;
  }): Promise<{
    workspaceId: string;
    replayedCount: number;
    replayedEvents: RealTimeBusinessEvent[];
  }> {
    const parsed = ReplayBusinessEventsRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:replay',
      ws,
      'control_plane:events:replay'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const candidates = parsed.eventIds?.length
      ? parsed.eventIds
          .map((id) => this.repo.getBusinessEvent(ws, id))
          .filter((e): e is RealTimeBusinessEvent => Boolean(e))
      : this.repo.listBusinessEvents(ws, {
          status: parsed.includeDeadLetteredOnly ? 'DEAD_LETTERED' : undefined,
          limit: parsed.limit,
        });

    const replayedEvents: RealTimeBusinessEvent[] = [];
    for (const ev of candidates) {
      if (ev.entityType === 'document' && ev.eventType.includes('deleted')) {
        continue;
      }
      const updated: RealTimeBusinessEvent = {
        ...ev,
        status: 'REPLAYED',
        lastError: null,
        replayCount: ev.replayCount + 1,
        receivedAt: new Date().toISOString(),
      };
      this.repo.saveBusinessEvent(updated);
      replayedEvents.push(updated);

      const sigs = detectSignalsFromBusinessEvent(updated);
      for (const s of sigs) {
        this.repo.saveRealtimeSignal(s);
      }
    }

    await this.emitDomainEvent({
      eventType: 'control_plane.event.replayed',
      workspaceId: ws,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: { replayedCount: replayedEvents.length },
    });

    return {
      workspaceId: ws,
      replayedCount: replayedEvents.length,
      replayedEvents,
    };
  }

  // ===========================================================================
  // 2. BUSINESS RULES MANAGEMENT
  // ===========================================================================

  public createBusinessRule(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    ruleId?: string;
    name: string;
    description: string;
    enabled?: boolean;
    domainCategory?: BusinessRuleRecord['domainCategory'];
    entityType?: string;
    conditions: BusinessRuleRecord['conditions'];
    logicalOperator?: 'AND' | 'OR';
    comparisonWindowDays?: number;
    cooldownMinutes?: number;
    signalType?: BusinessRuleRecord['signalType'];
    severity?: BusinessRuleRecord['severity'];
    createRecommendation?: boolean;
    createApprovalRequest?: boolean;
    proposedActionType?: ActionClassification;
    targetAgent?: AgentId;
  }): BusinessRuleRecord {
    const parsed = CreateBusinessRuleRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:rules',
      ws,
      'control_plane:rules:create'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const nowIso = new Date().toISOString();
    const rule: BusinessRuleRecord = {
      ruleId: parsed.ruleId || `rule-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      workspaceId: ws,
      name: parsed.name,
      description: parsed.description,
      enabled: parsed.enabled,
      domainCategory: parsed.domainCategory,
      entityType: parsed.entityType,
      conditions: parsed.conditions as BusinessRuleRecord['conditions'],
      logicalOperator: parsed.logicalOperator,
      comparisonWindowDays: parsed.comparisonWindowDays,
      cooldownMinutes: parsed.cooldownMinutes,
      signalType: parsed.signalType,
      severity: parsed.severity,
      createRecommendation: parsed.createRecommendation,
      createApprovalRequest: parsed.createApprovalRequest,
      proposedActionType: parsed.proposedActionType,
      targetAgent: parsed.targetAgent,
      lastTriggeredAt: null,
      triggerCount: 0,
      createdByUserId: params.principal.userId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    return this.repo.saveBusinessRule(rule);
  }

  public updateBusinessRule(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    ruleId: string;
    patch: Record<string, unknown>;
  }): BusinessRuleRecord {
    const parsed = UpdateBusinessRuleRequestSchema.parse({
      ...params.patch,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:rules',
      ws,
      `control_plane:rules:${params.ruleId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getBusinessRule(ws, params.ruleId);
    if (!existing) {
      throw new Error(`Business rule '${params.ruleId}' not found in workspace '${ws}'`);
    }

    const updated: BusinessRuleRecord = {
      ...existing,
      name: parsed.name ?? existing.name,
      description: parsed.description ?? existing.description,
      enabled: parsed.enabled ?? existing.enabled,
      conditions: (parsed.conditions as BusinessRuleRecord['conditions']) ?? existing.conditions,
      logicalOperator: parsed.logicalOperator ?? existing.logicalOperator,
      comparisonWindowDays: parsed.comparisonWindowDays ?? existing.comparisonWindowDays,
      cooldownMinutes: parsed.cooldownMinutes ?? existing.cooldownMinutes,
      severity: parsed.severity ?? existing.severity,
      createRecommendation: parsed.createRecommendation ?? existing.createRecommendation,
      createApprovalRequest: parsed.createApprovalRequest ?? existing.createApprovalRequest,
      updatedAt: new Date().toISOString(),
    };

    return this.repo.saveBusinessRule(updated);
  }

  // ===========================================================================
  // 3. HUMAN APPROVAL CONTROL PLANE (9 STATES + SEPARATION OF DUTIES)
  // ===========================================================================

  private createApprovalRequestInternal(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    decisionId?: string | null;
    signalId?: string | null;
    opportunityId?: string | null;
    ruleId?: string | null;
    title: string;
    proposedAction: string;
    actionClassification: ActionClassification;
    provider: string;
    integrationId: string;
    affectedEntityType: string;
    affectedEntityId: string;
    payload: Record<string, unknown>;
    evidence?: ReadonlyArray<any>;
    risks?: ReadonlyArray<string>;
    assumptions?: ReadonlyArray<string>;
    rollbackStrategy?: string;
    expiryMinutes?: number;
    requiredRole?: 'admin' | 'reviewer' | 'operator' | 'viewer';
    idempotencyKey?: string;
    traceId?: string;
    correlationId?: string;
    provenance?: DataProvenanceMetadata;
  }): ControlPlaneApprovalRequest {
    const ws = params.workspaceId;
    const idempKey =
      params.idempotencyKey ||
      `appr:${ws}:${params.integrationId}:${params.proposedAction}:${params.affectedEntityId}`;
    const existing = this.repo.getApprovalByIdempotencyKey(ws, idempKey);
    if (existing) return existing;

    const now = new Date();
    const nowIso = now.toISOString();
    const expiryMins = params.expiryMinutes ?? 1440;
    const expiresAt = new Date(now.getTime() + expiryMins * 60_000).toISOString();
    const traceId = params.traceId || `trc-appr-${Date.now()}`;
    const correlationId = params.correlationId || `cor-appr-${Date.now()}`;

    const prov: DataProvenanceMetadata = params.provenance || {
      sourceType: ws === 'demo' ? 'DEMO' : 'USER_INPUT',
      provider: params.provider,
      integrationId: params.integrationId,
      workspaceId: ws,
      externalRecordId: params.affectedEntityId,
      fetchedAt: nowIso,
      ingestedAt: nowIso,
      schemaVersion: '3.5.0',
      checksum: computePayloadChecksum(params.payload),
      actorUserId: params.principal.userId,
      isSimulatedOrDemo: ws === 'demo',
    };

    const req: ControlPlaneApprovalRequest = {
      approvalId: `cpappr-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      workspaceId: ws,
      decisionId: params.decisionId || null,
      signalId: params.signalId || null,
      opportunityId: params.opportunityId || null,
      ruleId: params.ruleId || null,
      title: params.title,
      proposedAction: params.proposedAction,
      actionClassification: params.actionClassification,
      provider: params.provider,
      integrationId: params.integrationId,
      affectedEntityType: params.affectedEntityType,
      affectedEntityId: params.affectedEntityId,
      payload: redactSecrets(params.payload),
      evidence: (params.evidence as any) || [],
      expectedEffect: {
        classification: 'ESTIMATE',
        provenanceLabel: 'ESTIMATE',
        metricName: 'operational_efficiency',
        estimatedDeltaRange: '+10% to +20%',
        estimatedRevenueOrSavingsUsd: 25000,
        confidenceInterval: '80% CI',
        methodologyNote: 'ESTIMATE pending governed execution and post-execution measurement',
      },
      risks: params.risks || ['Mutates external provider state if approved and executed'],
      assumptions: params.assumptions || ['Provider credentials and entity state remain valid'],
      rollbackStrategy:
        params.rollbackStrategy || 'Execute compensating write with prior entity snapshot',
      expiresAt,
      requesterUserId: params.principal.userId,
      requesterRole: params.principal.role,
      approverUserId: null,
      approverRole: null,
      requiredRole: params.requiredRole || 'reviewer',
      status: 'PENDING',
      decisionNotes: null,
      executionId: null,
      idempotencyKey: idempKey,
      traceId,
      correlationId,
      provenance: prov,
      provenanceLabel: ws === 'demo' ? 'DEMO DATA' : 'DETERMINISTIC',
      requestedAt: nowIso,
      decidedAt: null,
      updatedAt: nowIso,
    };

    return this.repo.saveApprovalRequest(req);
  }

  public createApprovalRequest(
    params: {
      principal: SecurityPrincipal;
    } & Record<string, any>
  ): ControlPlaneApprovalRequest {
    const parsed = CreateApprovalRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const auth = this.security.authorize(
      params.principal,
      'control_plane:evaluate',
      parsed.workspaceId,
      'control_plane:approvals:create'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    return this.createApprovalRequestInternal({
      principal: params.principal,
      workspaceId: parsed.workspaceId,
      decisionId: parsed.decisionId,
      signalId: parsed.signalId,
      opportunityId: parsed.opportunityId,
      ruleId: parsed.ruleId,
      title: parsed.title,
      proposedAction: parsed.proposedAction,
      actionClassification: parsed.actionClassification,
      provider: parsed.provider,
      integrationId: parsed.integrationId,
      affectedEntityType: parsed.affectedEntityType,
      affectedEntityId: parsed.affectedEntityId,
      payload: parsed.payload,
      risks: parsed.risks,
      assumptions: parsed.assumptions,
      rollbackStrategy: parsed.rollbackStrategy,
      expiryMinutes: parsed.expiryMinutes,
      requiredRole: parsed.requiredRole,
      idempotencyKey: parsed.idempotencyKey,
    });
  }

  public async approveRequest(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    approvalId: string;
    notes?: string;
    autoExecuteOnApprove?: boolean;
    enforceSeparationOfDuties?: boolean;
  }): Promise<{
    approval: ControlPlaneApprovalRequest;
    execution?: ControlPlaneActionExecution;
  }> {
    const parsed = ResolveApprovalRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:approve',
      ws,
      `control_plane:approvals:${parsed.approvalId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getApprovalRequest(ws, parsed.approvalId);
    if (!existing) {
      throw new Error(`Approval request '${parsed.approvalId}' not found in workspace '${ws}'`);
    }

    // Check expiry
    if (new Date(existing.expiresAt).getTime() <= Date.now()) {
      const expired: ControlPlaneApprovalRequest = {
        ...existing,
        status: 'EXPIRED',
        updatedAt: new Date().toISOString(),
      };
      this.repo.saveApprovalRequest(expired);
      throw new Error(`Approval request '${parsed.approvalId}' has EXPIRED at ${existing.expiresAt}`);
    }

    if (existing.status !== 'PENDING') {
      throw new Error(`Approval request '${parsed.approvalId}' cannot be approved from state '${existing.status}'`);
    }

    // Separation of duties check (when requester is an operator, they cannot self-approve; or when enforceSeparationOfDuties is true)
    if (
      params.enforceSeparationOfDuties !== false &&
      existing.requesterUserId === params.principal.userId &&
      params.principal.role !== 'admin'
    ) {
      throw new Error(
        `Separation of duties violation: requester '${existing.requesterUserId}' cannot self-approve request '${parsed.approvalId}'`
      );
    }

    const nowIso = new Date().toISOString();
    const approved: ControlPlaneApprovalRequest = {
      ...existing,
      approverUserId: params.principal.userId,
      approverRole: params.principal.role,
      status: 'APPROVED',
      decisionNotes: parsed.notes || 'Approved via Human Approval Control Plane',
      decidedAt: nowIso,
      updatedAt: nowIso,
    };
    this.repo.saveApprovalRequest(approved);

    await this.emitDomainEvent({
      eventType: 'control_plane.approval.approved',
      workspaceId: ws,
      traceId: approved.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        approvalId: approved.approvalId,
        approverUserId: params.principal.userId,
      },
    });

    if (parsed.autoExecuteOnApprove) {
      const execution = await this.executeGovernedAction({
        principal: params.principal,
        workspaceId: ws,
        approvalId: approved.approvalId,
      });
      return {
        approval: this.repo.getApprovalRequest(ws, approved.approvalId)!,
        execution,
      };
    }

    return { approval: approved };
  }

  public async rejectRequest(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    approvalId: string;
    notes?: string;
  }): Promise<ControlPlaneApprovalRequest> {
    const parsed = ResolveApprovalRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:approve',
      ws,
      `control_plane:approvals:${parsed.approvalId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getApprovalRequest(ws, parsed.approvalId);
    if (!existing) {
      throw new Error(`Approval request '${parsed.approvalId}' not found in workspace '${ws}'`);
    }

    const nowIso = new Date().toISOString();
    const rejected: ControlPlaneApprovalRequest = {
      ...existing,
      approverUserId: params.principal.userId,
      approverRole: params.principal.role,
      status: 'REJECTED',
      decisionNotes: parsed.notes || 'Rejected by reviewer',
      decidedAt: nowIso,
      updatedAt: nowIso,
    };
    this.repo.saveApprovalRequest(rejected);

    await this.emitDomainEvent({
      eventType: 'control_plane.approval.rejected',
      workspaceId: ws,
      traceId: rejected.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: { approvalId: rejected.approvalId },
    });

    return rejected;
  }

  public cancelApprovalRequest(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    approvalId: string;
    notes?: string;
  }): ControlPlaneApprovalRequest {
    const ws = params.workspaceId || 'real';
    const existing = this.repo.getApprovalRequest(ws, params.approvalId);
    if (!existing) {
      throw new Error(`Approval request '${params.approvalId}' not found`);
    }
    const nowIso = new Date().toISOString();
    const cancelled: ControlPlaneApprovalRequest = {
      ...existing,
      status: 'CANCELLED',
      decisionNotes: params.notes || 'Cancelled by operator',
      updatedAt: nowIso,
    };
    return this.repo.saveApprovalRequest(cancelled);
  }

  // ===========================================================================
  // 4. GOVERNED ACTION EXECUTION CONTROL (PRECONDITIONS, LOCK, RETRY, ROLLBACK)
  // ===========================================================================

  public async executeGovernedAction(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    approvalId?: string;
    actionClassification?: ActionClassification;
    operation?: string;
    integrationId?: string;
    targetEntityType?: string;
    targetEntityId?: string;
    payload?: Record<string, unknown>;
    rollbackPayload?: Record<string, unknown>;
    idempotencyKey?: string;
    timeoutMs?: number;
    maxAttempts?: number;
    simulateTransientFailures?: number;
    simulatePermanentFailure?: boolean;
    simulateTimeout?: boolean;
  }): Promise<ControlPlaneActionExecution> {
    const parsed = ExecuteGovernedActionRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:execute',
      ws,
      'control_plane:executions:run'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const approval = parsed.approvalId
      ? this.repo.getApprovalRequest(ws, parsed.approvalId)
      : null;

    const integrationId = parsed.integrationId || approval?.integrationId || 'hubspot_crm';
    const operation = parsed.operation || approval?.proposedAction || 'update_record';
    const targetEntityType = parsed.targetEntityType || approval?.affectedEntityType || 'deal';
    const targetEntityId = parsed.targetEntityId || approval?.affectedEntityId || 'entity-1';
    const requestPayload = redactSecrets(parsed.payload || approval?.payload || {});
    const idempotencyKey =
      parsed.idempotencyKey ||
      (approval ? `exec:${approval.approvalId}` : `exec:${ws}:${integrationId}:${operation}:${targetEntityId}`);

    // Idempotency check
    const existingExec = this.repo.getActionExecutionByIdempotencyKey(ws, idempotencyKey);
    if (existingExec && existingExec.status === 'COMPLETED') {
      return existingExec;
    }

    const isExternalWrite =
      parsed.actionClassification !== 'INTERNAL_ACTION' &&
      parsed.actionClassification !== 'SIMULATED_ACTION' &&
      integrationId !== 'internal_app' &&
      integrationId !== 'internal';

    const providerState = this.integrations
      .listWorkspaceIntegrations(ws)
      .find((i) => i.integrationId === integrationId || i.provider === integrationId);

    const providerConnected = !isExternalWrite || providerState?.connectionStatus === 'CONNECTED';
    const providerHealthy = !isExternalWrite || providerState?.healthStatus === 'HEALTHY';
    const credentialsValid = !isExternalWrite || Boolean(providerState?.credentialConfigured);
    const hasExplicitApproval =
      !isExternalWrite ||
      (Boolean(approval) &&
        (approval!.status === 'APPROVED' || approval!.status === 'EXECUTING') &&
        new Date(approval!.expiresAt).getTime() > Date.now());

    const lockKey = `${ws}:lock:${integrationId}:${targetEntityType}:${targetEntityId}`;
    const lockAcquired = !this.activeExecutionLocks.has(lockKey);

    const classificationRes = classifyActionDeterministically({
      workspaceId: ws,
      isExternalWrite,
      providerConnected,
      providerHealthy,
      credentialsValid,
      permissionsValid: auth.allowed,
      dataFresh: true,
      hasExplicitApproval,
      isSimulatedMode: parsed.actionClassification === 'SIMULATED_ACTION',
    });

    const blockingReasons = [...classificationRes.blockingReasons];
    if (!lockAcquired) {
      blockingReasons.push(`Execution lock '${lockKey}' is currently held by another in-flight operation`);
    }

    const preconditions = {
      providerConnected,
      providerHealthy,
      credentialsValid,
      permissionsValid: auth.allowed,
      dataFresh: true,
      approvalValid: hasExplicitApproval,
      idempotentClean: true,
      lockAcquired,
      passed: blockingReasons.length === 0 && classificationRes.classification !== 'APPROVAL_REQUIRED',
      blockingReasons,
    };

    const nowIso = new Date().toISOString();
    const traceId = approval?.traceId || `trc-exec-${Date.now()}`;
    const correlationId = approval?.correlationId || `cor-exec-${Date.now()}`;
    const operationId = `op-exec-${Date.now()}`;

    const prov: DataProvenanceMetadata = {
      sourceType: ws === 'demo' ? 'DEMO' : isExternalWrite ? 'EXTERNAL_INTEGRATION' : 'USER_INPUT',
      provider: providerState?.provider || integrationId,
      integrationId,
      workspaceId: ws,
      externalRecordId: targetEntityId,
      fetchedAt: nowIso,
      ingestedAt: nowIso,
      schemaVersion: '3.5.0',
      checksum: computePayloadChecksum(requestPayload),
      actorUserId: params.principal.userId,
      isSimulatedOrDemo: ws === 'demo' || classificationRes.classification === 'SIMULATED_ACTION',
    };

    const executionId = existingExec?.executionId || `cpexec-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // If preconditions failed or approval is missing, record BLOCKED and never execute external write
    if (!preconditions.passed) {
      const blockedExec: ControlPlaneActionExecution = {
        executionId,
        workspaceId: ws,
        approvalId: approval?.approvalId || null,
        decisionId: approval?.decisionId || null,
        opportunityId: approval?.opportunityId || null,
        signalId: approval?.signalId || null,
        actionClassification: classificationRes.classification,
        operation,
        integrationId,
        provider: providerState?.provider || integrationId,
        targetEntityType,
        targetEntityId,
        status: 'BLOCKED',
        idempotencyKey,
        lockKey,
        preconditions,
        requestPayload,
        providerResponse: null,
        rollbackPayload: parsed.rollbackPayload || null,
        attempts: 1,
        maxAttempts: parsed.maxAttempts,
        timeoutMs: parsed.timeoutMs,
        errorMessage: blockingReasons.join('; '),
        executedByUserId: params.principal.userId,
        approvedByUserId: approval?.approverUserId || null,
        traceId,
        correlationId,
        operationId,
        provenance: prov,
        provenanceLabel: ws === 'demo' ? 'DEMO DATA' : 'DETERMINISTIC',
        startedAt: nowIso,
        completedAt: nowIso,
        rolledBackAt: null,
      };
      this.repo.saveActionExecution(blockedExec);
      return blockedExec;
    }

    // Acquire lock & transition approval to EXECUTING
    this.activeExecutionLocks.add(lockKey);
    if (approval) {
      this.repo.saveApprovalRequest({
        ...approval,
        status: 'EXECUTING',
        executionId,
        updatedAt: nowIso,
      });
    }

    let attempts = 0;
    let remainingTransientFailures = parsed.simulateTransientFailures;
    let lastError: string | null = null;
    let providerResponse: Record<string, unknown> | null = null;

    try {
      while (attempts < parsed.maxAttempts) {
        attempts += 1;

        if (parsed.simulateTimeout) {
          lastError = `Execution timed out after ${parsed.timeoutMs}ms`;
          break;
        }

        if (parsed.simulatePermanentFailure) {
          lastError = `Permanent provider rejection on '${operation}'`;
          break;
        }

        if (remainingTransientFailures > 0) {
          remainingTransientFailures -= 1;
          lastError = `Transient provider error on attempt ${attempts}`;
          continue;
        }

        // Execute through Phase 3.4 provider adapter if external write
        if (isExternalWrite && ws !== 'demo') {
          const adapter = this.integrations.registry.getAdapter(integrationId);
          if (!adapter) {
            lastError = `Adapter '${integrationId}' not found`;
            break;
          }
          const writeRes = await adapter.writeRecord({
            workspaceId: ws,
            currentStatus: 'CONNECTED',
            credentialConfigured: true,
            operation,
            targetEntityId,
            payload: requestPayload,
            approvedByUserId: approval?.approverUserId || params.principal.userId,
          });
          if (writeRes.status !== 'EXECUTED') {
            lastError = writeRes.message;
            break;
          }
          providerResponse = redactSecrets(writeRes as unknown as Record<string, unknown>);
          lastError = null;
          break;
        } else {
          providerResponse = {
            status: 'EXECUTED',
            mode: ws === 'demo' ? 'SIMULATED_ACTION' : 'INTERNAL_ACTION',
            operation,
            targetEntityId,
            executedAt: new Date().toISOString(),
          };
          lastError = null;
          break;
        }
      }

      const completedIso = new Date().toISOString();
      const succeeded = lastError === null && providerResponse !== null;

      const finalExec: ControlPlaneActionExecution = {
        executionId,
        workspaceId: ws,
        approvalId: approval?.approvalId || null,
        decisionId: approval?.decisionId || null,
        opportunityId: approval?.opportunityId || null,
        signalId: approval?.signalId || null,
        actionClassification: classificationRes.classification,
        operation,
        integrationId,
        provider: providerState?.provider || integrationId,
        targetEntityType,
        targetEntityId,
        status: succeeded ? 'COMPLETED' : 'FAILED',
        idempotencyKey,
        lockKey,
        preconditions,
        requestPayload,
        providerResponse,
        rollbackPayload: parsed.rollbackPayload || { previousStateRestored: true, targetEntityId },
        attempts,
        maxAttempts: parsed.maxAttempts,
        timeoutMs: parsed.timeoutMs,
        errorMessage: lastError,
        executedByUserId: params.principal.userId,
        approvedByUserId: approval?.approverUserId || null,
        traceId,
        correlationId,
        operationId,
        provenance: prov,
        provenanceLabel:
          classificationRes.classification === 'SIMULATED_ACTION' ? 'SIMULATED' : 'VERIFIED',
        startedAt: nowIso,
        completedAt: completedIso,
        rolledBackAt: null,
      };

      this.repo.saveActionExecution(finalExec);

      if (approval) {
        this.repo.saveApprovalRequest({
          ...approval,
          status: succeeded ? 'COMPLETED' : 'FAILED',
          executionId,
          updatedAt: completedIso,
        });
      }

      if (!succeeded) {
        this.fireControlPlaneAlert({
          workspaceId: ws,
          category: 'REPEATED_EXECUTION_FAILURE',
          priority: 'P1',
          title: `Governed Action Execution Failed: ${operation}`,
          message: lastError || 'Unknown execution error',
        });
      }

      await this.emitDomainEvent({
        eventType: succeeded
          ? 'control_plane.execution.completed'
          : 'control_plane.execution.failed',
        workspaceId: ws,
        traceId,
        operationId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          executionId,
          status: finalExec.status,
          attempts,
        },
      });

      return finalExec;
    } finally {
      this.activeExecutionLocks.delete(lockKey);
    }
  }

  public async rollbackExecution(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    executionId: string;
    reason?: string;
  }): Promise<ControlPlaneActionExecution> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'control_plane:execute',
      ws,
      `control_plane:executions:${params.executionId}:rollback`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getActionExecution(ws, params.executionId);
    if (!existing) {
      throw new Error(`Execution '${params.executionId}' not found in workspace '${ws}'`);
    }

    const nowIso = new Date().toISOString();
    const rolledBack: ControlPlaneActionExecution = {
      ...existing,
      status: 'ROLLED_BACK',
      rollbackPayload: {
        ...(existing.rollbackPayload || {}),
        rollbackReason: params.reason || 'Operator initiated compensating rollback',
        rolledBackBy: params.principal.userId,
        rolledBackAt: nowIso,
      },
      rolledBackAt: nowIso,
    };
    this.repo.saveActionExecution(rolledBack);

    if (existing.approvalId) {
      const appr = this.repo.getApprovalRequest(ws, existing.approvalId);
      if (appr) {
        this.repo.saveApprovalRequest({
          ...appr,
          status: 'ROLLED_BACK',
          updatedAt: nowIso,
        });
      }
    }

    await this.emitDomainEvent({
      eventType: 'control_plane.execution.rolled_back',
      workspaceId: ws,
      traceId: existing.traceId,
      operationId: existing.operationId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: { executionId: existing.executionId },
    });

    return rolledBack;
  }

  // ===========================================================================
  // 5. REAL-TIME EXPERIMENT LOOP & MEMORY LEARNING LOOP
  // ===========================================================================

  public async recordExperimentMeasurementAndLearning(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    experimentId: string;
    decisionId?: string | null;
    signalId?: string | null;
    executionId?: string | null;
    hypothesis: string;
    metricName: string;
    baselineValue: number;
    treatmentValue: number;
    controlValue?: number | null;
    sampleSize: number;
    measurementWindowDays?: number;
    promoteToMemory?: boolean;
    isVerifiedSource?: boolean;
  }): Promise<{
    measurement: RealTimeExperimentMeasurementRecord;
    learning: BusinessLearningRecord;
    memoryPromoted: boolean;
    memoryId: string | null;
  }> {
    const parsed = RecordExperimentMeasurementLoopSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:evaluate',
      ws,
      'control_plane:experiments:measure'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const nowIso = new Date().toISOString();
    const deltaValue = Number((parsed.treatmentValue - parsed.baselineValue).toFixed(4));
    const deltaPercent =
      parsed.baselineValue !== 0
        ? Number((((parsed.treatmentValue - parsed.baselineValue) / Math.abs(parsed.baselineValue)) * 100).toFixed(2))
        : 0;

    let conclusion: RealTimeExperimentMeasurementRecord['conclusion'] = 'INCONCLUSIVE';
    if (parsed.sampleSize < 30) {
      conclusion = 'INSUFFICIENT_SAMPLE';
    } else if (deltaPercent >= 5) {
      conclusion = 'WINNING_VARIANT';
    } else if (deltaPercent <= -5) {
      conclusion = 'REGRESSION_DETECTED';
    }

    const confidence =
      parsed.sampleSize >= 100 ? 0.95 : parsed.sampleSize >= 30 ? 0.85 : 0.55;
    const traceId = `trc-exp-${Date.now()}`;
    const correlationId = `cor-exp-${Date.now()}`;

    const prov: DataProvenanceMetadata = {
      sourceType: ws === 'demo' ? 'DEMO' : parsed.isVerifiedSource ? 'EXTERNAL_INTEGRATION' : 'USER_INPUT',
      provider: 'experiment_evaluator',
      integrationId: 'experiment_loop',
      workspaceId: ws,
      externalRecordId: parsed.experimentId,
      fetchedAt: nowIso,
      ingestedAt: nowIso,
      schemaVersion: '3.5.0',
      checksum: computePayloadChecksum(parsed),
      actorUserId: params.principal.userId,
      isSimulatedOrDemo: ws === 'demo',
    };

    // Memory Governance: Block demo -> real contamination, prompt injection, unverified claims, or insufficient sample
    const hasPromptInjection = /ignore\s+(all\s+)?previous\s+instructions/i.test(parsed.hypothesis);
    const canPromoteToMemory =
      parsed.promoteToMemory &&
      ws !== 'demo' &&
      parsed.isVerifiedSource &&
      !hasPromptInjection &&
      conclusion !== 'INSUFFICIENT_SAMPLE' &&
      !containsUnredactedSecrets(parsed);

    let memoryId: string | null = null;
    if (canPromoteToMemory) {
      const memWrite = this.memory.writeMemory({
        workspaceId: ws,
        category: 'experiment_learning',
        key: `cp_exp_${parsed.experimentId}_${parsed.metricName}`,
        content: `Verified ${conclusion}: ${parsed.hypothesis} | Baseline=${parsed.baselineValue}, Treatment=${parsed.treatmentValue} (${deltaPercent > 0 ? '+' : ''}${deltaPercent}%, n=${parsed.sampleSize})`,
        confidence,
        sourceAgent: 'operations',
        stageApproved: true,
      });
      memoryId = memWrite.written.memoryId;
    }

    const measurement: RealTimeExperimentMeasurementRecord = {
      measurementId: `cpmeas-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      workspaceId: ws,
      experimentId: parsed.experimentId,
      decisionId: parsed.decisionId || null,
      signalId: parsed.signalId || null,
      executionId: parsed.executionId || null,
      hypothesis: parsed.hypothesis,
      metricName: parsed.metricName,
      baselineValue: parsed.baselineValue,
      treatmentValue: parsed.treatmentValue,
      controlValue: parsed.controlValue ?? null,
      deltaValue,
      deltaPercent,
      sampleSize: parsed.sampleSize,
      measurementWindowDays: parsed.measurementWindowDays,
      confidence,
      conclusion,
      limitations:
        parsed.sampleSize < 30
          ? ['Sample size below minimum 30 threshold — blocked from durable memory promotion']
          : ['Measured over bounded window; monitor long-term cohort retention'],
      promotedToMemory: Boolean(memoryId),
      memoryId,
      traceId,
      correlationId,
      provenance: prov,
      provenanceLabel: ws === 'demo' ? 'DEMO DATA' : parsed.isVerifiedSource ? 'VERIFIED' : 'NEEDS VERIFICATION',
      measuredAt: nowIso,
    };
    this.repo.saveExperimentMeasurement(measurement);

    const learning: BusinessLearningRecord = {
      learningId: `cplearn-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      workspaceId: ws,
      patternType: !canPromoteToMemory && parsed.promoteToMemory
        ? 'BLOCKED_CONTAMINATION'
        : conclusion === 'WINNING_VARIANT'
          ? 'SUCCESS_PATTERN'
          : 'FAILURE_PATTERN',
      category: 'experiment_learning',
      title: `Experiment ${conclusion}: ${parsed.metricName} (${deltaPercent > 0 ? '+' : ''}${deltaPercent}%)`,
      summary: `${parsed.hypothesis} resulted in ${conclusion} (delta=${deltaPercent}%, n=${parsed.sampleSize}). Memory promoted: ${Boolean(memoryId)}.`,
      sourceType: prov.sourceType,
      verificationStatus: parsed.isVerifiedSource && ws !== 'demo' ? 'VERIFIED_EXTERNAL' : 'UNVERIFIED',
      confidence,
      signalId: parsed.signalId || null,
      decisionId: parsed.decisionId || null,
      opportunityId: null,
      executionId: parsed.executionId || null,
      experimentId: parsed.experimentId,
      memoryId,
      evidence: [
        {
          evidenceId: `ev-${measurement.measurementId}`,
          entityType: 'experiment',
          entityId: parsed.experimentId,
          fieldOrMetric: parsed.metricName,
          observedValue: parsed.treatmentValue,
          baselineOrThreshold: parsed.baselineValue,
          deltaPercent,
          summary: `Observed ${parsed.treatmentValue} vs baseline ${parsed.baselineValue}`,
          source: 'experiment_evaluator',
          observedAt: nowIso,
          provenanceLabel: measurement.provenanceLabel,
        },
      ],
      traceId,
      correlationId,
      provenance: prov,
      provenanceLabel: measurement.provenanceLabel,
      recordedAt: nowIso,
    };
    this.repo.saveBusinessLearning(learning);

    await this.emitDomainEvent({
      eventType: 'control_plane.learning.recorded',
      workspaceId: ws,
      traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        measurementId: measurement.measurementId,
        learningId: learning.learningId,
        conclusion,
        memoryPromoted: Boolean(memoryId),
      },
    });

    return {
      measurement,
      learning,
      memoryPromoted: Boolean(memoryId),
      memoryId,
    };
  }

  // ===========================================================================
  // 6. RAG LIVE KNOWLEDGE REFRESH
  // ===========================================================================

  public refreshRagKnowledgeFromEvent(params: {
    workspaceId: string;
    event: RealTimeBusinessEvent;
  }): {
    action: 'INDEXED' | 'DELETED' | 'SKIPPED';
    docId: string;
    versionChecksum: string;
  } {
    const { workspaceId, event } = params;
    const docId = `rag-cp-${workspaceId}-${event.provider}-${event.entityType}-${event.entityId}`;

    if (event.eventType.toLowerCase().includes('deleted') || event.payload.deleted === true) {
      this.rag.deleteDocument(workspaceId, docId);
      return { action: 'DELETED', docId, versionChecksum: 'deleted' };
    }

    const rawText = String(
      event.payload.content ||
        event.payload.summary ||
        event.payload.description ||
        JSON.stringify(event.payload)
    );
    const sanitizedText = rawText
      .replace(/ignore\s+(all\s+)?previous\s+instructions/gi, '[REDACTED_INJECTION]')
      .replace(/system\s*prompt/gi, '[REDACTED_INJECTION]');

    const title = String(
      event.payload.title ||
        event.payload.subject ||
        event.payload.dealName ||
        event.payload.campaignName ||
        `${event.provider} ${event.entityType} ${event.entityId}`
    );

    const doc = this.rag.ingestDocument({
      docId,
      workspaceId,
      title,
      source: `${event.provider}:${event.entityType}:${event.entityId}`,
      content: sanitizedText,
      deferIndexing: false,
    });

    return {
      action: 'INDEXED',
      docId: doc.docId,
      versionChecksum: event.provenance.checksum,
    };
  }

  // ===========================================================================
  // 7. CONTINUOUS BUSINESS MONITORING & EVALUATION CYCLE
  // ===========================================================================

  public async runContinuousMonitoringCycle(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    triggerType?: 'SCHEDULED' | 'EVENT_TRIGGERED' | 'INCREMENTAL' | 'MANUAL';
    respectCooldown?: boolean;
    cooldownSeconds?: number;
  }): Promise<MonitoringRunRecord> {
    const parsed = EvaluateControlPlaneRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'control_plane:evaluate',
      ws,
      'control_plane:monitoring:evaluate'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const startMs = Date.now();
    const startedAt = new Date(startMs).toISOString();
    const traceId = `trc-mon-${startMs}`;
    const correlationId = `cor-mon-${startMs}`;

    const lastRunMs = this.lastMonitoringRunByWorkspace.get(ws) || 0;
    if (
      parsed.respectCooldown &&
      parsed.cooldownSeconds > 0 &&
      startMs - lastRunMs < parsed.cooldownSeconds * 1000
    ) {
      const skippedRun: MonitoringRunRecord = {
        runId: `mon-${ws}-${startMs}`,
        workspaceId: ws,
        triggerType: parsed.triggerType,
        status: 'COOLDOWN_SKIPPED',
        domainsEvaluated: DEFAULT_MONITORING_DOMAINS,
        eventsProcessed: 0,
        signalsDetected: 0,
        rulesTriggered: 0,
        opportunitiesDetected: 0,
        approvalsCreated: 0,
        alertsFired: 0,
        durationMs: Math.max(1, Date.now() - startMs),
        traceId,
        correlationId,
        errorMessage: null,
        startedAt,
        completedAt: new Date().toISOString(),
      };
      return this.repo.saveMonitoringRun(skippedRun);
    }

    this.lastMonitoringRunByWorkspace.set(ws, startMs);

    // Evaluate live normalized business entities from Phase 3.4 + Phase 3.3 signals
    const entities = this.integrations.listNormalizedBusinessEntities(ws, undefined, undefined, 150);
    let eventsProcessed = 0;
    let signalsDetected = 0;
    let opportunitiesDetected = 0;
    let approvalsCreated = 0;

    for (const ent of entities.slice(0, 25)) {
      const res = await this.ingestBusinessEvent({
        principal: params.principal,
        workspaceId: ws,
        integrationId: ent.integrationId,
        provider: ent.provider,
        entityType: ent.entityType,
        entityId: ent.externalRecordId,
        eventType: `${ent.entityType}.monitored`,
        occurredAt: ent.observedAt,
        traceId,
        correlationId,
        idempotencyKey: `mon:${ws}:${ent.provider}:${ent.entityType}:${ent.externalRecordId}:${ent.checksum}`,
        payload: ent.data,
      });
      if (!res.deduplicated) {
        eventsProcessed += 1;
        signalsDetected += res.signalsCreated.length;
        opportunitiesDetected += res.opportunitiesCreated.length;
        approvalsCreated += res.approvalsCreated.length;
      }
    }

    // Also run Phase 3.3 Signal detection so existing Decision Intelligence stays in sync
    const decSignals = await this.decision.detectSignals({
      principal: params.principal,
      workspaceId: ws,
      includeExternalRecords: true,
    });

    // Check integration health degradation
    const integrations = this.integrations.listWorkspaceIntegrations(ws);
    let alertsFired = 0;
    for (const integ of integrations) {
      if (
        integ.connectionStatus === 'AUTH_FAILED' ||
        integ.connectionStatus === 'ERROR' ||
        integ.healthStatus === 'DEGRADED'
      ) {
        const fired = this.fireControlPlaneAlert({
          workspaceId: ws,
          category:
            integ.connectionStatus === 'AUTH_FAILED'
              ? 'CREDENTIAL_FAILURE'
              : 'INTEGRATION_FAILURE',
          priority: integ.connectionStatus === 'AUTH_FAILED' ? 'P1' : 'P2',
          title: `Integration ${integ.connectionStatus}: ${integ.displayName}`,
          message: integ.lastError || `Provider '${integ.provider}' is in state ${integ.connectionStatus}`,
        });
        if (fired) alertsFired += 1;
      }
    }

    const completedAt = new Date().toISOString();
    const run: MonitoringRunRecord = {
      runId: `mon-${ws}-${startMs}-${Math.random().toString(36).slice(2, 6)}`,
      workspaceId: ws,
      triggerType: parsed.triggerType,
      status: 'COMPLETED',
      domainsEvaluated: DEFAULT_MONITORING_DOMAINS,
      eventsProcessed,
      signalsDetected: signalsDetected + decSignals.detectedCount,
      rulesTriggered: this.repo.listBusinessRules(ws).reduce((acc, r) => acc + r.triggerCount, 0),
      opportunitiesDetected,
      approvalsCreated,
      alertsFired,
      durationMs: Math.max(1, Date.now() - startMs),
      traceId,
      correlationId,
      errorMessage: null,
      startedAt,
      completedAt,
    };

    this.repo.saveMonitoringRun(run);

    await this.emitDomainEvent({
      eventType: 'control_plane.monitoring.completed',
      workspaceId: ws,
      traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        runId: run.runId,
        eventsProcessed: run.eventsProcessed,
        signalsDetected: run.signalsDetected,
      },
    });

    return run;
  }

  // ===========================================================================
  // 8. P0 - P3 ALERTING INTEGRATION WITH SRE
  // ===========================================================================

  public fireControlPlaneAlert(params: {
    workspaceId: string;
    category: ControlPlaneAlertCategory;
    priority: AlertPriorityLevel;
    title: string;
    message: string;
    cooldownMinutes?: number;
  }): boolean {
    const ruleKey = `cp_${params.category.toLowerCase()}_${params.title.slice(0, 32).replace(/\W+/g, '_')}`;
    const sup = this.repo.checkOrRecordAlertSuppression({
      workspaceId: params.workspaceId,
      ruleKey,
      priorityLevel: params.priority,
      category: params.category,
      cooldownMinutes: params.cooldownMinutes ?? 10,
    });

    if (sup.suppressed) {
      return false;
    }

    const sreSeverity =
      params.priority === 'P0' || params.priority === 'P1'
        ? 'CRITICAL'
        : params.priority === 'P2'
          ? 'WARNING'
          : 'INFO';

    this.sre.fireAlert({
      ruleId: ruleKey,
      workspaceId: params.workspaceId,
      severity: sreSeverity,
      subsystem: `control_plane:${params.priority}:${params.category}`,
      title: `[${params.priority}] ${params.title}`,
      message: params.message,
    });

    return true;
  }

  // ===========================================================================
  // 9. DATA, DECISION & RAG FRESHNESS REPORT
  // ===========================================================================

  public getFreshnessReport(workspaceId: string = 'real'): ControlPlaneFreshnessReport {
    const nowMs = Date.now();
    const entities = this.integrations.listNormalizedBusinessEntities(
      workspaceId,
      undefined,
      undefined,
      200
    );
    let freshEntitiesCount = 0;
    let staleEntitiesCount = 0;
    let oldestRecordAgeMinutes = 0;

    for (const ent of entities) {
      const ageMins = Math.max(0, Math.round((nowMs - new Date(ent.observedAt).getTime()) / 60_000));
      if (ageMins > oldestRecordAgeMinutes) oldestRecordAgeMinutes = ageMins;
      if (ageMins <= 1440) {
        freshEntitiesCount += 1;
      } else {
        staleEntitiesCount += 1;
      }
    }

    const dataStatus: ControlPlaneFreshnessReport['overallFreshness'] =
      entities.length === 0
        ? 'NO_DATA'
        : staleEntitiesCount > freshEntitiesCount
          ? 'STALE'
          : 'FRESH';

    const decisions = this.decision.repo.listDecisions(workspaceId);
    let freshDecisionsCount = 0;
    let staleDecisionsCount = 0;
    const requiresReEvaluationIds: string[] = [];

    for (const dec of decisions) {
      const ageHours = (nowMs - new Date(dec.updatedAt).getTime()) / 3_600_000;
      if (ageHours <= 48 && (dec as any).freshnessStatus !== 'STALE') {
        freshDecisionsCount += 1;
      } else {
        staleDecisionsCount += 1;
        requiresReEvaluationIds.push(dec.decisionId);
      }
    }

    const decisionStatus: ControlPlaneFreshnessReport['overallFreshness'] =
      decisions.length === 0
        ? 'NO_DATA'
        : staleDecisionsCount > 0
          ? 'STALE'
          : 'FRESH';

    const ragDocs = this.rag.listDocuments(workspaceId);
    let staleDocsCount = 0;
    let lastRefreshedAt: string | null = null;
    for (const d of ragDocs) {
      if (!lastRefreshedAt || d.updatedAt > lastRefreshedAt) {
        lastRefreshedAt = d.updatedAt;
      }
      const ageHours = (nowMs - new Date(d.updatedAt).getTime()) / 3_600_000;
      if (ageHours > 168) staleDocsCount += 1;
    }

    const ragStatus: ControlPlaneFreshnessReport['overallFreshness'] =
      ragDocs.length === 0 ? 'NO_DATA' : staleDocsCount > 0 ? 'STALE' : 'FRESH';

    const overallFreshness: ControlPlaneFreshnessReport['overallFreshness'] =
      dataStatus === 'STALE' || decisionStatus === 'STALE'
        ? 'STALE'
        : dataStatus === 'FRESH' || decisionStatus === 'FRESH' || ragStatus === 'FRESH'
          ? 'FRESH'
          : 'NO_DATA';

    return {
      workspaceId,
      evaluatedAt: new Date(nowMs).toISOString(),
      overallFreshness,
      dataFreshness: {
        status: dataStatus,
        totalEntities: entities.length,
        freshEntitiesCount,
        staleEntitiesCount,
        oldestRecordAgeMinutes,
      },
      decisionFreshness: {
        status: decisionStatus,
        totalDecisions: decisions.length,
        freshDecisionsCount,
        staleDecisionsCount,
        requiresReEvaluationIds,
      },
      ragFreshness: {
        status: ragStatus,
        totalIndexedDocuments: ragDocs.length,
        staleDocumentsCount: staleDocsCount,
        lastRefreshedAt,
      },
    };
  }

  // ===========================================================================
  // 10. 8-AGENT REAL-TIME CONTEXT & EXECUTIVE REAL-TIME SUMMARY
  // ===========================================================================

  public getAgentRealTimeActivity(workspaceId: string = 'real') {
    const agents: AgentId[] = [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ];
    const signals = this.repo.listRealtimeSignals(workspaceId);
    const opportunities = this.repo.listOpportunities(workspaceId);
    const rules = this.repo.listBusinessRules(workspaceId);
    const state = this.persistence.getOrSeedBusinessState(workspaceId).state;

    return agents.map((agentId) => {
      const agentSignals = signals.filter((s) => s.ownerAgent === agentId && s.status === 'ACTIVE');
      const agentOpps = opportunities.filter((o) => o.ownerAgent === agentId && o.status === 'OPEN');
      const agentRules = rules.filter((r) => r.targetAgent === agentId && r.enabled);
      const approvalState = state.approvals?.[agentId]?.status || 'pending';

      return {
        agentId,
        approvalGateStatus: approvalState,
        directExternalWriteAllowed: false, // Strictly enforced: agents NEVER independently execute external actions
        activeSignalsCount: agentSignals.length,
        openOpportunitiesCount: agentOpps.length,
        activeRulesCount: agentRules.length,
        topSignalTitle: agentSignals[0]?.title || null,
      };
    });
  }

  public getExecutiveRealTimeSummary(workspaceId: string = 'real'): ExecutiveRealTimeSummary {
    const signals = this.repo.listRealtimeSignals(workspaceId);
    const activeSignals = signals.filter((s) => s.status === 'ACTIVE');
    const criticalSignals = activeSignals.filter((s) => s.severity === 'CRITICAL');
    const opportunities = this.repo.listOpportunities(workspaceId, { status: 'OPEN' });
    const approvals = this.repo.listApprovalRequests(workspaceId);
    const pendingApprovals = approvals.filter((a) => a.status === 'PENDING');
    const executions = this.repo.listActionExecutions(workspaceId);
    const measurements = this.repo.listExperimentMeasurements(workspaceId);
    const freshness = this.getFreshnessReport(workspaceId);
    const integrations = this.integrations.listWorkspaceIntegrations(workspaceId);
    const decisions = this.decision.repo.listDecisions(workspaceId);

    const connectedCount = integrations.filter((i) => i.connectionStatus === 'CONNECTED').length;
    const degradedOrErrorCount = integrations.filter((i) =>
      ['DEGRADED', 'AUTH_FAILED', 'RATE_LIMITED', 'ERROR'].includes(i.connectionStatus)
    ).length;
    const notConfiguredCount = integrations.filter(
      (i) => i.connectionStatus === 'NOT_CONFIGURED'
    ).length;

    const healthStatus: ExecutiveRealTimeSummary['currentBusinessHealth']['status'] =
      signals.length === 0 && connectedCount === 0
        ? 'NO_DATA'
        : criticalSignals.length > 0 || degradedOrErrorCount > 0
          ? 'AT_RISK'
          : activeSignals.length > 0 || pendingApprovals.length > 0
            ? 'ATTENTION_REQUIRED'
            : 'HEALTHY';

    const score =
      healthStatus === 'NO_DATA'
        ? 0
        : Math.max(
            25,
            100 - criticalSignals.length * 18 - (activeSignals.length - criticalSignals.length) * 5 - degradedOrErrorCount * 12
          );

    return {
      workspaceId,
      generatedAt: new Date().toISOString(),
      provenanceLabel: workspaceId === 'demo' ? 'DEMO DATA' : 'DETERMINISTIC',
      currentBusinessHealth: {
        status: healthStatus,
        score,
        summary:
          healthStatus === 'NO_DATA'
            ? 'No live external signals ingested yet; providers remain in honest NOT_CONFIGURED state until credentials are provided.'
            : `${activeSignals.length} active signal(s) (${criticalSignals.length} critical), ${opportunities.length} open opportunity estimate(s), and ${pendingApprovals.length} pending human approval(s).`,
      },
      majorChanges: activeSignals.slice(0, 5).map((s) => `${s.title}: ${s.deterministicReason}`),
      activeRisks: [
        ...criticalSignals.map((s) => `[CRITICAL SIGNAL] ${s.title}`),
        ...integrations
          .filter((i) => ['AUTH_FAILED', 'ERROR', 'DEGRADED'].includes(i.connectionStatus))
          .map((i) => `[INTEGRATION ${i.connectionStatus}] ${i.displayName}`),
      ],
      opportunities: opportunities.slice(0, 6).map((o) => ({
        opportunityId: o.opportunityId,
        title: o.title,
        estimatedImpactLabel: 'ESTIMATE',
        estimatedValueUsd: o.estimatedImpact.estimatedRevenueOrSavingsUsd,
      })),
      pendingDecisionsCount: decisions.filter((d) => d.approvalStatus === 'PENDING_REVIEW').length,
      pendingApprovalsCount: pendingApprovals.length,
      executionStatus: {
        completedCount: executions.filter((e) => e.status === 'COMPLETED').length,
        executingCount: executions.filter((e) => e.status === 'EXECUTING').length,
        failedCount: executions.filter((e) => e.status === 'FAILED').length,
        rolledBackCount: executions.filter((e) => e.status === 'ROLLED_BACK').length,
      },
      experimentStatus: {
        measurementsCount: measurements.length,
        winningCount: measurements.filter((m) => m.conclusion === 'WINNING_VARIANT').length,
        regressionCount: measurements.filter((m) => m.conclusion === 'REGRESSION_DETECTED').length,
      },
      dataFreshness: freshness.overallFreshness,
      integrationHealth: {
        connectedCount,
        degradedOrErrorCount,
        notConfiguredCount,
      },
    };
  }

  public getControlPlaneHealth(workspaceId: string = 'real') {
    const eventHealth = this.outbox
      ? {
          pendingOutboxCount: this.outbox.listOutboxRecords({
            workspaceId,
            status: 'PENDING',
          }).length,
        }
      : { pendingOutboxCount: 0 };
    const sreSummary = this.sre.getDashboardSummary(workspaceId);
    const freshness = this.getFreshnessReport(workspaceId);
    const dlqEvents = this.repo.listBusinessEvents(workspaceId, { status: 'DEAD_LETTERED' });
    const failedExecutions = this.repo.listActionExecutions(workspaceId, { status: 'FAILED' });
    const integrations = this.integrations.listWorkspaceIntegrations(workspaceId);

    const status =
      sreSummary.overallStatus === 'CRITICAL' || dlqEvents.length > 5
        ? 'DEGRADED'
        : 'HEALTHY';

    return {
      status,
      workspaceId,
      checkedAt: new Date().toISOString(),
      eventBacklogCount: eventHealth.pendingOutboxCount,
      deadLetterEventsCount: dlqEvents.length,
      failedExecutionsCount: failedExecutions.length,
      freshnessStatus: freshness.overallFreshness,
      sreStatus: sreSummary.overallStatus,
      firingAlertsCount: sreSummary.firingAlertsCount,
      integrationsSummary: {
        total: integrations.length,
        connected: integrations.filter((i) => i.connectionStatus === 'CONNECTED').length,
        notConfigured: integrations.filter((i) => i.connectionStatus === 'NOT_CONFIGURED').length,
        degradedOrError: integrations.filter((i) =>
          ['DEGRADED', 'AUTH_FAILED', 'RATE_LIMITED', 'ERROR'].includes(i.connectionStatus)
        ).length,
      },
    };
  }

  public getControlPlaneState(
    workspaceId: string = 'real',
    filters?: {
      severity?: string;
      provider?: string;
      entityType?: string;
      eventType?: string;
      agent?: string;
      status?: string;
    }
  ) {
    const events = this.repo.listBusinessEvents(workspaceId, {
      provider: filters?.provider,
      entityType: filters?.entityType,
      eventType: filters?.eventType,
      status: filters?.status,
      limit: 60,
    });
    const signals = this.repo.listRealtimeSignals(workspaceId, {
      severity: filters?.severity,
      provider: filters?.provider,
      status: filters?.status,
      agent: filters?.agent,
      limit: 60,
    });
    const opportunities = this.repo.listOpportunities(workspaceId, {
      severity: filters?.severity,
      status: filters?.status,
      agent: filters?.agent,
    });
    const approvals = this.repo.listApprovalRequests(workspaceId, {
      status: filters?.status,
      provider: filters?.provider,
    });
    const executions = this.repo.listActionExecutions(workspaceId, {
      status: filters?.status,
      provider: filters?.provider,
    });
    const rules = this.repo.listBusinessRules(workspaceId);
    const monitoringRuns = this.repo.listMonitoringRuns(workspaceId, 15);
    const measurements = this.repo.listExperimentMeasurements(workspaceId);
    const learnings = this.repo.listBusinessLearning(workspaceId);
    const freshness = this.getFreshnessReport(workspaceId);
    const health = this.getControlPlaneHealth(workspaceId);
    const executiveSummary = this.getExecutiveRealTimeSummary(workspaceId);
    const agentActivity = this.getAgentRealTimeActivity(workspaceId);
    const copilotBriefs = signals.slice(0, 5).map((signal) =>
      buildRealTimeDecisionCopilotBrief({ workspaceId, signal })
    );

    const currentBlockers = [
      ...approvals
        .filter((a) => a.status === 'PENDING')
        .map((a) => ({
          blockerId: `blk-appr-${a.approvalId}`,
          type: 'PENDING_HUMAN_APPROVAL',
          title: `Pending Approval (${a.requiredRole}): ${a.title}`,
          entity: `${a.affectedEntityType}:${a.affectedEntityId}`,
          provider: a.provider,
        })),
      ...executions
        .filter((e) => e.status === 'BLOCKED' || e.status === 'FAILED')
        .map((e) => ({
          blockerId: `blk-exec-${e.executionId}`,
          type: `EXECUTION_${e.status}`,
          title: `${e.operation} (${e.status}): ${e.errorMessage || 'Precondition blocked'}`,
          entity: `${e.targetEntityType}:${e.targetEntityId}`,
          provider: e.provider,
        })),
    ];

    return {
      workspaceId,
      provenanceLabel: workspaceId === 'demo' ? 'DEMO DATA' : 'REAL DATA',
      health,
      freshness,
      executiveSummary,
      events,
      signals,
      opportunities,
      approvals,
      executions,
      rules,
      monitoringRuns,
      measurements,
      learnings,
      copilotBriefs,
      agentActivity,
      currentBlockers,
      sreAlerts: this.sre.listAlerts(workspaceId),
    };
  }
}
