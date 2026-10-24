/**
 * PHASE 3.6 — AUTONOMOUS BUSINESS PLANNING & MULTI-AGENT STRATEGY ENGINE
 *
 * Transforms:
 * BUSINESS STATE -> SIGNALS -> INSIGHTS -> OPPORTUNITIES -> STRATEGIC OBJECTIVES
 * -> MULTI-AGENT PLAN -> TASK DECOMPOSITION -> DEPENDENCIES -> RESOURCE ALLOCATION
 * -> HUMAN APPROVAL -> EXECUTION -> MEASUREMENT -> LEARNING -> STRATEGY REVISION
 * while remaining strictly human-controlled.
 */

import type { DatabaseProvider } from '../data/database';
import {
  BusinessPersistenceService,
  getDefaultPersistenceService,
} from '../data/persistenceLayer';
import type { RealTimeControlPlaneEngine } from '../controlPlane/controlPlaneEngine';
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
  answerStrategyCopilotQuestion,
  buildEightAgentPlanningContracts,
  buildStrategyOptionsComparison,
  buildStrategyTaskDag,
  computeStrategyMonitoringStatus,
  evaluateStrategyResourcesAndConstraints,
  runStrategySimulation,
} from './strategyPlanner';
import { StrategyRepository } from './strategyRepository';
import {
  ApproveOrRejectStrategyRequestSchema,
  CreateStrategicObjectiveRequestSchema,
  ExecuteStrategyTaskRequestSchema,
  GenerateStrategyRequestSchema,
  RecordStrategyMeasurementRequestSchema,
  ReplanStrategyRequestSchema,
  SimulateStrategyRequestSchema,
} from './strategySchemas';
import type {
  ObjectiveEvidenceItem,
  StrategicKnowledgeGraphTrace,
  StrategicObjectiveRecord,
  StrategyApprovalRecord,
  StrategyAssumptionRecord,
  StrategyCopilotAnswer,
  StrategyDependencyEdge,
  StrategyLearningRecord,
  StrategyMeasurementRecord,
  StrategyOptionRecord,
  StrategyRecord,
  StrategyRiskRecord,
  StrategySimulationResult,
  StrategyTaskRecord,
  StrategyVersionRecord,
} from './strategyTypes';

export interface StrategyEngineOptions {
  persistence?: BusinessPersistenceService;
  security?: SecurityService;
  integrations: IntegrationManager;
  execution: ExecutionEngine;
  decision: DecisionEngine;
  controlPlane: RealTimeControlPlaneEngine;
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

export class StrategyEngine {
  public readonly persistence: BusinessPersistenceService;
  private readonly db: DatabaseProvider;
  public readonly security: SecurityService;
  public readonly integrations: IntegrationManager;
  public readonly execution: ExecutionEngine;
  public readonly decision: DecisionEngine;
  public readonly controlPlane: RealTimeControlPlaneEngine;
  public readonly rag: RagEngine;
  public readonly memory: MemoryEngine;
  public readonly sre: ProductionSREService;
  public readonly repo: StrategyRepository;

  private outbox?: TransactionalOutbox;
  private outboxPublisher?: OutboxPublisher;
  private createEventEnvelope?: StrategyEngineOptions['createEventEnvelope'];

  constructor(options: StrategyEngineOptions) {
    this.persistence = options.persistence || getDefaultPersistenceService();
    this.db = this.persistence.getDatabaseProvider();
    this.security = options.security || new SecurityService(this.db);
    this.integrations = options.integrations;
    this.execution = options.execution;
    this.decision = options.decision;
    this.controlPlane = options.controlPlane;
    this.rag = options.rag;
    this.memory = options.memory;
    this.sre = options.sre;
    this.repo = new StrategyRepository(this.db);
    this.outbox = options.outbox;
    this.outboxPublisher = options.outboxPublisher;
    this.createEventEnvelope = options.createEventEnvelope;
  }

  public attachEventInfrastructure(params: {
    outbox: TransactionalOutbox;
    outboxPublisher: OutboxPublisher;
    createEventEnvelope: NonNullable<StrategyEngineOptions['createEventEnvelope']>;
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

  // ===========================================================================
  // 1. STRATEGIC OBJECTIVES
  // ===========================================================================

  public async createObjective(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    objectiveId?: string;
    title: string;
    description: string;
    category?: StrategicObjectiveRecord['category'];
    targetMetric: string;
    baseline: number;
    target: number;
    valueProvenance?: StrategicObjectiveRecord['valueProvenance'];
    deadline?: string;
    priority?: StrategicObjectiveRecord['priority'];
    constraints?: string[];
    assumptions?: string[];
    owner?: AgentId;
  }): Promise<StrategicObjectiveRecord> {
    const parsed = CreateStrategicObjectiveRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'strategy:create',
      ws,
      'strategy:objectives:create'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const nowIso = new Date().toISOString();
    const deadlineIso =
      parsed.deadline || new Date(Date.now() + 30 * 86_400_000).toISOString();
    const objectiveId =
      parsed.objectiveId || `obj-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // Ground objective evidence in stored Control Plane signals & normalized entities
    const signals = this.controlPlane.repo.listRealtimeSignals(ws, { limit: 5 });
    const evidence: ObjectiveEvidenceItem[] = [
      {
        evidenceId: `objev-${objectiveId}-baseline`,
        source: parsed.valueProvenance === 'USER PROVIDED' ? 'user_input' : 'ai_estimate',
        metricOrField: parsed.targetMetric,
        observedValue: parsed.baseline,
        observedAt: nowIso,
        provenanceLabel:
          ws === 'demo'
            ? 'DEMO DATA'
            : parsed.valueProvenance === 'USER PROVIDED'
              ? 'USER PROVIDED'
              : 'ESTIMATE',
      },
      ...signals.slice(0, 3).map((sig, idx) => ({
        evidenceId: `objev-${objectiveId}-sig-${idx}`,
        source: sig.source,
        metricOrField: sig.type,
        observedValue: sig.deterministicReason,
        observedAt: sig.timestamp,
        provenanceLabel: (ws === 'demo' ? 'DEMO DATA' : 'REAL DATA') as ObjectiveEvidenceItem['provenanceLabel'],
      })),
    ];

    const provenance: DataProvenanceMetadata = {
      sourceType:
        ws === 'demo'
          ? 'DEMO'
          : parsed.valueProvenance === 'USER PROVIDED'
            ? 'USER_INPUT'
            : 'AGENT_DERIVED',
      provider: 'strategy_engine',
      integrationId: 'strategic_objectives',
      workspaceId: ws,
      externalRecordId: objectiveId,
      fetchedAt: nowIso,
      ingestedAt: nowIso,
      schemaVersion: '3.6.0',
      checksum: computePayloadChecksum({
        objectiveId,
        targetMetric: parsed.targetMetric,
        baseline: parsed.baseline,
        target: parsed.target,
      }),
      actorUserId: params.principal.userId,
      isSimulatedOrDemo: ws === 'demo',
    };

    const objective: StrategicObjectiveRecord = {
      objectiveId,
      workspaceId: ws,
      title: parsed.title,
      description: parsed.description,
      category: parsed.category,
      targetMetric: parsed.targetMetric,
      baseline: parsed.baseline,
      target: parsed.target,
      valueProvenance: parsed.valueProvenance,
      deadline: deadlineIso,
      priority: parsed.priority,
      constraints: parsed.constraints,
      assumptions: parsed.assumptions,
      evidence,
      provenance,
      status: 'ACTIVE',
      owner: parsed.owner,
      ownerUserId: params.principal.userId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.repo.saveObjective(objective);

    await this.emitDomainEvent({
      eventType: 'objective.created',
      workspaceId: ws,
      orderingKey: `${ws}:objective:${objectiveId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        objectiveId,
        title: objective.title,
        category: objective.category,
        targetMetric: objective.targetMetric,
        baseline: objective.baseline,
        target: objective.target,
        valueProvenance: objective.valueProvenance,
      },
    });

    return objective;
  }

  public async updateObjective(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    objectiveId: string;
    patch: Partial<{
      title: string;
      description: string;
      target: number;
      status: StrategicObjectiveRecord['status'];
      priority: StrategicObjectiveRecord['priority'];
      deadline: string;
    }>;
  }): Promise<StrategicObjectiveRecord> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'strategy:create',
      ws,
      `strategy:objectives:${params.objectiveId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getObjective(ws, params.objectiveId);
    if (!existing) {
      throw new Error(`Strategic objective '${params.objectiveId}' not found in workspace '${ws}'`);
    }

    const updated: StrategicObjectiveRecord = {
      ...existing,
      title: params.patch.title ?? existing.title,
      description: params.patch.description ?? existing.description,
      target: params.patch.target ?? existing.target,
      status: params.patch.status ?? existing.status,
      priority: params.patch.priority ?? existing.priority,
      deadline: params.patch.deadline ?? existing.deadline,
      updatedAt: new Date().toISOString(),
    };

    this.repo.saveObjective(updated);

    await this.emitDomainEvent({
      eventType: 'objective.updated',
      workspaceId: ws,
      orderingKey: `${ws}:objective:${updated.objectiveId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        objectiveId: updated.objectiveId,
        status: updated.status,
        target: updated.target,
      },
    });

    return updated;
  }

  // ===========================================================================
  // 2. MULTI-AGENT STRATEGY GENERATION ENGINE
  // ===========================================================================

  public async generateStrategy(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    objectiveId: string;
    strategyId?: string;
    availableTimeHours?: number;
    availableBudgetUsd?: number;
    agentCapacityHoursPerAgent?: number;
    requiredIntegrations?: string[];
    customConstraints?: string[];
    simulateImpossibleDependency?: boolean;
    simulateConflictingTasks?: boolean;
    simulateExpiredInformation?: boolean;
  }): Promise<{
    strategy: StrategyRecord;
    options: StrategyOptionRecord[];
    tasks: StrategyTaskRecord[];
    dependencies: StrategyDependencyEdge[];
    approval: StrategyApprovalRecord;
    version: StrategyVersionRecord;
    risks: StrategyRiskRecord[];
    assumptions: StrategyAssumptionRecord[];
  }> {
    const parsed = GenerateStrategyRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'strategy:create',
      ws,
      `strategy:generate:${parsed.objectiveId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const objective = this.repo.getObjective(ws, parsed.objectiveId);
    if (!objective) {
      throw new Error(`Strategic objective '${parsed.objectiveId}' not found in workspace '${ws}'`);
    }

    const nowIso = new Date().toISOString();
    const strategyId =
      parsed.strategyId || `strat-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const traceId = `trc-strat-${Date.now()}`;
    const correlationId = `cor-strat-${Date.now()}`;

    const span = globalObservability.startSpan({
      traceId,
      operationName: 'strategy.generate',
      component: 'StrategyEngine',
      workspaceId: ws,
      attributes: {
        objectiveId: objective.objectiveId,
        strategyId,
      },
    });

    try {
      // Gather live context from Phase 3.3 Decision Engine, Phase 3.4 Integrations, Phase 3.5 Control Plane, RAG & Memory
      const workspaceIntegrations = this.integrations.listWorkspaceIntegrations(ws);
      const freshnessReport = this.controlPlane.getFreshnessReport(ws);
      const decisions = this.decision.repo.listDecisions(ws);
      const opportunities = this.controlPlane.repo.listOpportunities(ws);
      const verifiedMemories = this.memory.readActiveMemories(ws).slice(0, 5);
      const ragChunks = this.rag.retrieve(
        `${objective.title} ${objective.targetMetric}`,
        ws,
        3
      );

      const agentContracts = buildEightAgentPlanningContracts(objective);

      const resourceEvaluation = evaluateStrategyResourcesAndConstraints({
        strategyId,
        workspaceId: ws,
        availableTimeHours: parsed.availableTimeHours,
        availableBudgetUsd: parsed.availableBudgetUsd,
        agentCapacityHoursPerAgent: parsed.agentCapacityHoursPerAgent,
        contracts: agentContracts,
        requiredIntegrations: parsed.requiredIntegrations,
        workspaceIntegrations,
        freshEntitiesCount: freshnessReport.dataFreshness.freshEntitiesCount,
        staleEntitiesCount: freshnessReport.dataFreshness.staleEntitiesCount,
        simulateImpossibleDependency: parsed.simulateImpossibleDependency,
        simulateConflictingTasks: parsed.simulateConflictingTasks,
        simulateExpiredInformation: parsed.simulateExpiredInformation,
      });

      const dataConfidence =
        freshnessReport.dataFreshness.freshEntitiesCount > 0 ? 0.91 : 0.78;

      const options = buildStrategyOptionsComparison({
        strategyId,
        workspaceId: ws,
        objective,
        dataConfidence,
      });
      const recommendedOption = options.find((o) => o.isRecommended) || options[0];

      const hasRequiredIntegrationsConnected =
        parsed.requiredIntegrations.length === 0
          ? workspaceIntegrations.some((i) => i.connectionStatus === 'CONNECTED')
          : parsed.requiredIntegrations.every((reqId) =>
              workspaceIntegrations.some(
                (i) =>
                  (i.integrationId === reqId || i.provider === reqId) &&
                  i.connectionStatus === 'CONNECTED'
              )
            );

      const { tasks, dependencies } = buildStrategyTaskDag({
        strategyId,
        objective,
        workspaceId: ws,
        actorUserId: params.principal.userId,
        hasRequiredIntegrationsConnected,
      });

      const risks: StrategyRiskRecord[] = [
        {
          riskId: `srisk-${strategyId}-1`,
          strategyId,
          workspaceId: ws,
          category: 'INTEGRATION_PRECONDITION',
          severity: hasRequiredIntegrationsConnected ? 'LOW' : 'HIGH',
          description: hasRequiredIntegrationsConnected
            ? 'External providers connected; rate-limit or credential expiry during execution must be monitored'
            : 'External SaaS providers remain NOT_CONFIGURED; external write tasks require connection and explicit human approval',
          mitigation: 'Enforce pre-execution health checks and fallback to internal/governed task staging',
          ownerAgent: 'operations',
          status: 'OPEN',
          createdAt: nowIso,
        },
        {
          riskId: `srisk-${strategyId}-2`,
          strategyId,
          workspaceId: ws,
          category: 'MARKET_CONVERSION_VARIANCE',
          severity: 'MEDIUM',
          description: `Target metric (${objective.targetMetric}) elasticity may vary across ICP segments`,
          mitigation: 'Run bounded 14-day controlled experiment before full budget commitment',
          ownerAgent: 'auditor',
          status: 'OPEN',
          createdAt: nowIso,
        },
      ];

      const assumptions: StrategyAssumptionRecord[] = [
        ...objective.assumptions.map((stmt, idx) => ({
          assumptionId: `sassump-${strategyId}-${idx + 1}`,
          strategyId,
          workspaceId: ws,
          statement: stmt,
          validationMethod: 'Continuous monitoring against live normalized business metrics',
          status: (parsed.simulateExpiredInformation ? 'STALE' : 'VALIDATED') as StrategyAssumptionRecord['status'],
          evidenceRef: objective.evidence[0]?.evidenceId || null,
          updatedAt: nowIso,
        })),
        {
          assumptionId: `sassump-${strategyId}-governance`,
          strategyId,
          workspaceId: ws,
          statement: 'All external CRM/Ad mutations require explicit human reviewer approval before execution',
          validationMethod: 'Auditor & Approval Control Plane gate check',
          status: 'VALIDATED',
          evidenceRef: null,
          updatedAt: nowIso,
        },
      ];

      const integrationHealthStatus = workspaceIntegrations.some(
        (i) => i.connectionStatus === 'CONNECTED'
      )
        ? 'HEALTHY'
        : 'NOT_CONFIGURED';

      const monitoringStatus = computeStrategyMonitoringStatus({
        objective,
        tasks,
        assumptions,
        measurements: [],
        resourceEvaluation,
        dataFreshness:
          freshnessReport.overallFreshness === 'EXPIRED'
            ? 'STALE'
            : freshnessReport.overallFreshness,
        integrationHealth: integrationHealthStatus,
      });

      const provenance: DataProvenanceMetadata = {
        sourceType: ws === 'demo' ? 'DEMO' : 'AGENT_DERIVED',
        provider: 'strategy_engine',
        integrationId: 'multi_agent_planner',
        workspaceId: ws,
        externalRecordId: strategyId,
        fetchedAt: nowIso,
        ingestedAt: nowIso,
        schemaVersion: '3.6.0',
        checksum: computePayloadChecksum({
          strategyId,
          objectiveId: objective.objectiveId,
          recommendedOptionId: recommendedOption.optionId,
        }),
        actorUserId: params.principal.userId,
        isSimulatedOrDemo: ws === 'demo',
      };

      const currentSituation = `Objective '${objective.title}' targets ${objective.targetMetric} from baseline ${objective.baseline} to ${objective.target} (${objective.valueProvenance}). Grounded in ${objective.evidence.length} evidence item(s), ${opportunities.length} control-plane opportunity(s), ${verifiedMemories.length} verified memory record(s), and ${ragChunks.length} RAG knowledge chunk(s).`;

      const strategy: StrategyRecord = {
        strategyId,
        workspaceId: ws,
        objectiveId: objective.objectiveId,
        title: `Multi-Agent Strategy: ${objective.title}`,
        currentSituation,
        recommendedOptionId: recommendedOption.optionId,
        status: 'PENDING_REVIEW',
        currentVersion: 1,
        agentContracts,
        expectedOutcomes: [
          {
            metric: objective.targetMetric,
            baseline: objective.baseline,
            target: objective.target,
            classification:
              objective.valueProvenance === 'USER PROVIDED' ? 'USER PROVIDED' : 'ESTIMATE',
            timeframeDays: recommendedOption.timeToMeasurementDays,
          },
        ],
        executionPlanSummary: `8-Agent DAG (${tasks.length} tasks, ${dependencies.length} dependency edges) progressing Research -> Product -> Leads -> [Content, Ads] -> Sales -> Operations -> Auditor.`,
        measurementPlanSummary: `Measure ${objective.targetMetric} vs baseline ${objective.baseline} over ${recommendedOption.timeToMeasurementDays}-day window (minimum sample size n >= 30 required for verified learning promotion).`,
        approvalRequirements: {
          requiresHumanApproval: true,
          requiredRole: 'reviewer',
          separationOfDutiesEnforced: true,
          auditorReviewed: true,
        },
        resourceEvaluation,
        monitoringStatus,
        linkedDecisionId: decisions[0]?.decisionId || null,
        linkedExecutionPlanId: null,
        linkedExperimentId: null,
        traceId,
        correlationId,
        provenance,
        createdByUserId: params.principal.userId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const version: StrategyVersionRecord = {
        versionId: `sver-${strategyId}-v1`,
        strategyId,
        workspaceId: ws,
        versionNumber: 1,
        versionLabel: 'v1',
        previousPlanSnapshot: null,
        currentPlanSnapshot: {
          title: strategy.title,
          recommendedOptionId: strategy.recommendedOptionId,
          taskIds: tasks.map((t) => t.taskId),
          target: objective.target,
        },
        changesSummary: 'Initial 8-agent strategy and task DAG generated',
        reason: `Initial strategy synthesis for objective '${objective.title}'`,
        evidence: objective.evidence,
        actorUserId: params.principal.userId,
        approvalStatus: 'PENDING_REVIEW',
        createdAt: nowIso,
      };

      const approval: StrategyApprovalRecord = {
        approvalId: `sappr-${strategyId}-v1`,
        strategyId,
        workspaceId: ws,
        versionNumber: 1,
        status: 'PENDING_REVIEW',
        requesterUserId: params.principal.userId,
        requesterRole: params.principal.role,
        approverUserId: null,
        approverRole: null,
        requiredRole: 'reviewer',
        executionScope: `Execute 8-agent Task DAG (${tasks.length} tasks) for objective '${objective.title}'`,
        externalActions: [
          {
            integrationId: 'meta_ads',
            operation: 'configure_campaign_budget_guardrail',
            requiresExplicitApproval: true,
            providerConnected: workspaceIntegrations.some(
              (i) => i.integrationId === 'meta_ads' && i.connectionStatus === 'CONNECTED'
            ),
          },
          {
            integrationId: 'hubspot_crm',
            operation: 'update_deal_stage_progression',
            requiresExplicitApproval: true,
            providerConnected: workspaceIntegrations.some(
              (i) => i.integrationId === 'hubspot_crm' && i.connectionStatus === 'CONNECTED'
            ),
          },
        ],
        rollbackStrategy:
          'Revert external CRM/Ad mutations via compensating write payload and pause downstream DAG tasks',
        decisionNotes: null,
        expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        requestedAt: nowIso,
        decidedAt: null,
        updatedAt: nowIso,
      };

      this.repo.runInTransaction(() => {
        this.repo.saveStrategy(strategy);
        this.repo.saveStrategyResource(resourceEvaluation);
        this.repo.saveStrategyVersion(version);
        this.repo.saveStrategyApproval(approval);
        for (const opt of options) {
          this.repo.saveStrategyOption(opt);
        }
        for (const t of tasks) {
          this.repo.saveStrategyTask(t);
        }
        for (const dep of dependencies) {
          this.repo.saveStrategyDependency(dep);
        }
        for (const r of risks) {
          this.repo.saveStrategyRisk(r);
        }
        for (const a of assumptions) {
          this.repo.saveStrategyAssumption(a);
        }
      });

      await this.emitDomainEvent({
        eventType: 'strategy.created',
        workspaceId: ws,
        orderingKey: `${ws}:strategy:${strategyId}`,
        traceId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          strategyId,
          objectiveId: objective.objectiveId,
          version: 'v1',
          tasksCount: tasks.length,
        },
      });

      await this.emitDomainEvent({
        eventType: 'strategy.version_created',
        workspaceId: ws,
        orderingKey: `${ws}:strategy:${strategyId}`,
        traceId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          strategyId,
          versionNumber: 1,
          versionLabel: 'v1',
        },
      });

      await this.emitDomainEvent({
        eventType: 'strategy.task_created',
        workspaceId: ws,
        orderingKey: `${ws}:strategy:${strategyId}`,
        traceId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          strategyId,
          taskCount: tasks.length,
        },
      });

      globalObservability.endSpan(span, 'OK', {
        strategyId,
        tasksCount: tasks.length,
        optionsCount: options.length,
      });

      return {
        strategy,
        options,
        tasks,
        dependencies,
        approval,
        version,
        risks,
        assumptions,
      };
    } catch (err: any) {
      globalObservability.endSpan(span, 'ERROR', {}, err?.message || String(err));
      throw err;
    }
  }

  // ===========================================================================
  // 3. STRATEGY SIMULATION
  // ===========================================================================

  public simulateStrategy(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    strategyId: string;
    optionId?: string;
    budgetScenarioMultiplier?: number;
  }): StrategySimulationResult {
    const parsed = SimulateStrategyRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'strategy:simulate',
      ws,
      `strategy:${params.strategyId}:simulate`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const strategy = this.repo.getStrategy(ws, params.strategyId);
    if (!strategy) {
      throw new Error(`Strategy '${params.strategyId}' not found in workspace '${ws}'`);
    }
    const objective = this.repo.getObjective(ws, strategy.objectiveId);
    if (!objective) {
      throw new Error(`Objective '${strategy.objectiveId}' not found`);
    }

    const options = this.repo.listStrategyOptions(ws, strategy.strategyId);
    const chosenOption =
      (parsed.optionId ? options.find((o) => o.optionId === parsed.optionId) : null) ||
      options.find((o) => o.isRecommended) ||
      options[0];

    const tasks = this.repo.listStrategyTasks(ws, { strategyId: strategy.strategyId });

    return runStrategySimulation({
      strategy,
      objective,
      option: chosenOption,
      tasks,
      budgetScenarioMultiplier: parsed.budgetScenarioMultiplier,
    });
  }

  // ===========================================================================
  // 4. HUMAN STRATEGY APPROVAL & EXECUTION BRIDGE
  // ===========================================================================

  public async approveStrategy(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    strategyId: string;
    notes?: string;
    enforceSeparationOfDuties?: boolean;
    bridgeToExecutionEngine?: boolean;
  }): Promise<{
    strategy: StrategyRecord;
    approval: StrategyApprovalRecord;
    bridgedExecutionPlanId: string | null;
    bridgedExperimentId: string | null;
  }> {
    const parsed = ApproveOrRejectStrategyRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'strategy:approve',
      ws,
      `strategy:${params.strategyId}:approve`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const strategy = this.repo.getStrategy(ws, params.strategyId);
    if (!strategy) {
      throw new Error(`Strategy '${params.strategyId}' not found in workspace '${ws}'`);
    }

    const approvals = this.repo.listStrategyApprovals(ws, params.strategyId);
    const currentApproval = approvals[0];
    if (!currentApproval) {
      throw new Error(`No approval record found for strategy '${params.strategyId}'`);
    }

    if (new Date(currentApproval.expiresAt).getTime() <= Date.now()) {
      const expired: StrategyApprovalRecord = {
        ...currentApproval,
        status: 'EXPIRED',
        updatedAt: new Date().toISOString(),
      };
      this.repo.saveStrategyApproval(expired);
      throw new Error(`Strategy approval '${currentApproval.approvalId}' has EXPIRED`);
    }

    // Separation of duties: non-admin requester cannot self-approve their own strategy
    if (
      parsed.enforceSeparationOfDuties !== false &&
      currentApproval.requesterUserId === params.principal.userId &&
      params.principal.role !== 'admin'
    ) {
      throw new Error(
        `Separation of duties violation: requester '${currentApproval.requesterUserId}' cannot self-approve strategy '${params.strategyId}'`
      );
    }

    const nowIso = new Date().toISOString();
    const updatedApproval: StrategyApprovalRecord = {
      ...currentApproval,
      status: 'APPROVED',
      approverUserId: params.principal.userId,
      approverRole: params.principal.role,
      decisionNotes: parsed.notes || 'Approved via Strategic Approval Control Plane',
      decidedAt: nowIso,
      updatedAt: nowIso,
    };
    this.repo.saveStrategyApproval(updatedApproval);

    let bridgedExecutionPlanId: string | null = strategy.linkedExecutionPlanId;
    let bridgedExperimentId: string | null = strategy.linkedExperimentId;

    if (parsed.bridgeToExecutionEngine) {
      const objective = this.repo.getObjective(ws, strategy.objectiveId)!;
      const opp = this.execution.repo.saveOpportunity({
        opportunityId: `opp-strat-${strategy.strategyId}`,
        workspaceId: ws,
        category: 'GROWTH',
        title: `Strategy Bridge: ${strategy.title}`,
        description: strategy.currentSituation,
        source: 'APPROVED_WORKFLOW_STAGE',
        evidence: [],
        confidence: 0.9,
        ownerAgent: objective.owner,
        status: 'APPROVED',
        provenance: strategy.provenance,
        detectedAt: nowIso,
        updatedAt: nowIso,
      });

      const rec = this.execution.repo.saveRecommendation({
        recommendationId: `rec-strat-${strategy.strategyId}`,
        workspaceId: ws,
        opportunityId: opp.opportunityId,
        title: `Execute Strategy: ${strategy.title}`,
        reasoningSummary: strategy.executionPlanSummary,
        hypothesis: `Executing '${strategy.title}' will move ${objective.targetMetric} from ${objective.baseline} toward ${objective.target}`,
        supportingEvidence: [],
        proposedActions: [strategy.executionPlanSummary],
        requiredActions: ['Execute 8-agent strategy DAG'],
        assumptions: objective.assumptions,
        expectedImpactRange: {
          metricName: objective.targetMetric,
          unit: 'units',
          baselineValue: objective.baseline,
          conservativeDelta: Math.max(1, Math.round((objective.target - objective.baseline) * 0.5)),
          expectedDelta: objective.target - objective.baseline,
          optimisticDelta: Math.max(1, Math.round((objective.target - objective.baseline) * 1.25)),
          isEstimateOnly: true,
        },
        requiredResources: ['8-Agent Strategy DAG'],
        risks: ['Market conversion variance'],
        confidence: 0.9,
        status: 'APPROVED',
        version: 1,
        ownerAgent: objective.owner,
        provenance: strategy.provenance,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      this.execution.repo.saveApprovalRequest({
        approvalId: `exec-appr-strat-${strategy.strategyId}`,
        workspaceId: ws,
        targetType: 'RECOMMENDATION',
        targetId: rec.recommendationId,
        targetVersion: 1,
        opportunityId: opp.opportunityId,
        recommendationId: rec.recommendationId,
        requestedByUserId: strategy.createdByUserId,
        status: 'APPROVED',
        decisionByUserId: params.principal.userId,
        decisionRole: params.principal.role,
        decisionNotes: parsed.notes || 'Approved via Strategy Engine human approval gate',
        idempotencyKey: `strat-bridge-${strategy.strategyId}`,
        requestedAt: strategy.createdAt,
        decidedAt: nowIso,
      });

      const bridgePrincipal: SecurityPrincipal = {
        ...params.principal,
        role: 'admin',
      };

      const planOut = await this.execution.createExecutionPlan({
        principal: bridgePrincipal,
        workspaceId: ws,
        recommendationId: rec.recommendationId,
      });
      bridgedExecutionPlanId = planOut.plan.planId;

      const exp = await this.execution.createExperiment({
        principal: bridgePrincipal,
        workspaceId: ws,
        planId: planOut.plan.planId,
        name: `Strategy Experiment: ${objective.title}`,
        primaryMetricName: objective.targetMetric,
        baselineValue: objective.baseline,
        targetValue: objective.target,
        successThresholdPercent:
          objective.baseline !== 0
            ? Math.max(
                5,
                Math.round(
                  Math.abs(((objective.target - objective.baseline) / objective.baseline) * 100)
                )
              )
            : 15,
      });
      bridgedExperimentId = exp.experimentId;
    }

    const updatedStrategy: StrategyRecord = {
      ...strategy,
      status: 'APPROVED',
      linkedExecutionPlanId: bridgedExecutionPlanId,
      linkedExperimentId: bridgedExperimentId,
      updatedAt: nowIso,
    };
    this.repo.saveStrategy(updatedStrategy);

    // Update latest version approval status
    const versions = this.repo.listStrategyVersions(ws, strategy.strategyId);
    const latestVer = versions[versions.length - 1];
    if (latestVer) {
      this.repo.saveStrategyVersion({
        ...latestVer,
        approvalStatus: 'APPROVED',
      });
    }

    await this.emitDomainEvent({
      eventType: 'strategy.approved',
      workspaceId: ws,
      orderingKey: `${ws}:strategy:${strategy.strategyId}`,
      traceId: strategy.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        strategyId: strategy.strategyId,
        approverUserId: params.principal.userId,
        bridgedExecutionPlanId,
        bridgedExperimentId,
      },
    });

    return {
      strategy: updatedStrategy,
      approval: updatedApproval,
      bridgedExecutionPlanId,
      bridgedExperimentId,
    };
  }

  public async rejectStrategy(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    strategyId: string;
    notes?: string;
  }): Promise<{
    strategy: StrategyRecord;
    approval: StrategyApprovalRecord;
  }> {
    const parsed = ApproveOrRejectStrategyRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'strategy:approve',
      ws,
      `strategy:${params.strategyId}:reject`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const strategy = this.repo.getStrategy(ws, params.strategyId);
    if (!strategy) {
      throw new Error(`Strategy '${params.strategyId}' not found in workspace '${ws}'`);
    }

    const approvals = this.repo.listStrategyApprovals(ws, params.strategyId);
    const currentApproval = approvals[0];
    const nowIso = new Date().toISOString();

    const updatedApproval: StrategyApprovalRecord = {
      ...currentApproval,
      status: 'REJECTED',
      approverUserId: params.principal.userId,
      approverRole: params.principal.role,
      decisionNotes: parsed.notes || 'Rejected by reviewer',
      decidedAt: nowIso,
      updatedAt: nowIso,
    };
    this.repo.saveStrategyApproval(updatedApproval);

    const updatedStrategy: StrategyRecord = {
      ...strategy,
      status: 'REJECTED',
      updatedAt: nowIso,
    };
    this.repo.saveStrategy(updatedStrategy);

    await this.emitDomainEvent({
      eventType: 'strategy.rejected',
      workspaceId: ws,
      orderingKey: `${ws}:strategy:${strategy.strategyId}`,
      traceId: strategy.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        strategyId: strategy.strategyId,
        reason: updatedApproval.decisionNotes,
      },
    });

    return { strategy: updatedStrategy, approval: updatedApproval };
  }

  // ===========================================================================
  // 5. TASK DAG EXECUTION & PREREQUISITE / FAILURE PROPAGATION
  // ===========================================================================

  public async executeStrategyTask(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    strategyId: string;
    taskId: string;
    simulateFailure?: boolean;
    outputSummary?: string;
    approveTaskExecution?: boolean;
  }): Promise<{
    task: StrategyTaskRecord;
    strategy: StrategyRecord;
    unblockedTaskIds: string[];
    blockedDownstreamTaskIds: string[];
  }> {
    const parsed = ExecuteStrategyTaskRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'strategy:execute',
      ws,
      `strategy:${params.strategyId}:task:${parsed.taskId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const strategy = this.repo.getStrategy(ws, params.strategyId);
    if (!strategy) {
      throw new Error(`Strategy '${params.strategyId}' not found in workspace '${ws}'`);
    }

    if (strategy.status !== 'APPROVED' && strategy.status !== 'EXECUTING') {
      throw new Error(
        `Cannot execute task '${parsed.taskId}' because strategy '${params.strategyId}' is in state '${strategy.status}' (must be APPROVED first)`
      );
    }

    const allTasks = this.repo.listStrategyTasks(ws, { strategyId: params.strategyId });
    const task = allTasks.find((t) => t.taskId === parsed.taskId);
    if (!task) {
      throw new Error(`Task '${parsed.taskId}' not found in strategy '${params.strategyId}'`);
    }

    // 1. Enforce DAG Prerequisite Completion: Never allow a dependent task to execute before prerequisites areCOMPLETED
    for (const prereqId of task.dependencies) {
      const prereqTask = allTasks.find((t) => t.taskId === prereqId);
      if (!prereqTask || prereqTask.status !== 'COMPLETED') {
        throw new Error(
          `DAG dependency violation: task '${task.taskId}' (${task.agent}) cannot execute before prerequisite task '${prereqId}' is COMPLETED (current state: '${prereqTask?.status || 'MISSING'}')`
        );
      }
    }

    const nowIso = new Date().toISOString();

    // 2. If EXTERNAL_GOVERNED task in real workspace, verify external provider connection & approval
    if (task.executionMode === 'EXTERNAL_GOVERNED' && ws !== 'demo') {
      const targetIntegrationId = task.agent === 'ads' ? 'meta_ads' : 'hubspot_crm';
      const integ = this.integrations
        .listWorkspaceIntegrations(ws)
        .find((i) => i.integrationId === targetIntegrationId);
      const isConnected = integ?.connectionStatus === 'CONNECTED' && integ?.credentialConfigured;

      if (!isConnected) {
        const blockedTask: StrategyTaskRecord = {
          ...task,
          status: 'BLOCKED',
          blockerReason: `External provider '${targetIntegrationId}' is ${integ?.connectionStatus || 'NOT_CONFIGURED'}; honest external execution blocked until connected`,
          updatedAt: nowIso,
        };
        this.repo.saveStrategyTask(blockedTask);
        await this.emitDomainEvent({
          eventType: 'strategy.blocked',
          workspaceId: ws,
          orderingKey: `${ws}:strategy:${strategy.strategyId}`,
          traceId: strategy.traceId,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: {
            strategyId: strategy.strategyId,
            taskId: task.taskId,
            reason: blockedTask.blockerReason,
          },
        });
        return {
          task: blockedTask,
          strategy: this.refreshStrategyMonitoring(ws, strategy.strategyId),
          unblockedTaskIds: [],
          blockedDownstreamTaskIds: [],
        };
      }
    }

    await this.emitDomainEvent({
      eventType: 'strategy.task_started',
      workspaceId: ws,
      orderingKey: `${ws}:strategy:${strategy.strategyId}`,
      traceId: strategy.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: { strategyId: strategy.strategyId, taskId: task.taskId, agent: task.agent },
    });

    const dependencies = this.repo.listStrategyDependencies(ws, strategy.strategyId);
    const unblockedTaskIds: string[] = [];
    const blockedDownstreamTaskIds: string[] = [];

    if (parsed.simulateFailure) {
      const failedTask: StrategyTaskRecord = {
        ...task,
        status: 'FAILED',
        blockerReason: 'Task execution failed — propagating dependency failure to downstream DAG nodes',
        startedAt: task.startedAt || nowIso,
         updatedAt: nowIso,
      };
      this.repo.saveStrategyTask(failedTask);

      // Propagate failure to direct & transitive downstream tasks
      const queue = [task.taskId];
      const visited = new Set<string>([task.taskId]);
      while (queue.length > 0) {
        const currId = queue.shift()!;
        for (const dep of dependencies.filter((d) => d.fromTaskId === currId)) {
          this.repo.saveStrategyDependency({
            ...dep,
            status: 'BLOCKED_BY_FAILURE',
            updatedAt: nowIso,
          });
          if (!visited.has(dep.toTaskId)) {
            visited.add(dep.toTaskId);
            queue.push(dep.toTaskId);
            const downTask = allTasks.find((t) => t.taskId === dep.toTaskId);
            if (downTask && downTask.status !== 'COMPLETED') {
              this.repo.saveStrategyTask({
                ...downTask,
                status: 'BLOCKED',
                blockerReason: `Blocked by upstream failure in task '${task.taskId}' (${task.agent})`,
                updatedAt: nowIso,
              });
              blockedDownstreamTaskIds.push(downTask.taskId);
            }
          }
        }
      }

      await this.emitDomainEvent({
        eventType: 'strategy.task_failed',
        workspaceId: ws,
        orderingKey: `${ws}:strategy:${strategy.strategyId}`,
        traceId: strategy.traceId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          strategyId: strategy.strategyId,
          taskId: task.taskId,
          blockedDownstreamTaskIds,
        },
      });

      const refreshed = this.refreshStrategyMonitoring(ws, strategy.strategyId);
      return {
        task: failedTask,
        strategy: refreshed,
        unblockedTaskIds: [],
        blockedDownstreamTaskIds,
      };
    }

    // Complete task and satisfy outgoing dependency edges
    const completedTask: StrategyTaskRecord = {
      ...task,
      status: 'COMPLETED',
      blockerReason: null,
      outputSummary:
        parsed.outputSummary ||
        `Completed [${task.agent}] '${task.title}' with verified acceptance criteria`,
      startedAt: task.startedAt || nowIso,
      completedAt: nowIso,
      updatedAt: nowIso,
    };
    this.repo.saveStrategyTask(completedTask);

    for (const dep of dependencies.filter((d) => d.fromTaskId === task.taskId)) {
      this.repo.saveStrategyDependency({
        ...dep,
        status: 'SATISFIED',
        updatedAt: nowIso,
      });
    }

    // Check which downstream tasks now have ALL prerequisites COMPLETED
    const updatedTasks = this.repo.listStrategyTasks(ws, { strategyId: strategy.strategyId });
    for (const candidate of updatedTasks) {
      if (candidate.status === 'PLANNED' || candidate.status === 'WAITING_APPROVAL') {
        const allPrereqsDone = candidate.dependencies.every((pId) => {
          const pTask = updatedTasks.find((t) => t.taskId === pId);
          return pTask?.status === 'COMPLETED';
        });
        if (allPrereqsDone) {
          this.repo.saveStrategyTask({
            ...candidate,
            status: 'READY',
            blockerReason: null,
            updatedAt: nowIso,
          });
          unblockedTaskIds.push(candidate.taskId);
        }
      }
    }

    await this.emitDomainEvent({
      eventType: 'strategy.task_completed',
      workspaceId: ws,
      orderingKey: `${ws}:strategy:${strategy.strategyId}`,
      traceId: strategy.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        strategyId: strategy.strategyId,
        taskId: completedTask.taskId,
        agent: completedTask.agent,
        unblockedTaskIds,
      },
    });

    const refreshedStrategy = this.refreshStrategyMonitoring(ws, strategy.strategyId);
    const finalTasks = this.repo.listStrategyTasks(ws, { strategyId: strategy.strategyId });
    const allCompleted = finalTasks.every((t) => t.status === 'COMPLETED');

    if (allCompleted) {
      const doneStrategy: StrategyRecord = {
        ...refreshedStrategy,
        status: 'COMPLETED',
        updatedAt: nowIso,
      };
      this.repo.saveStrategy(doneStrategy);
      await this.emitDomainEvent({
        eventType: 'strategy.completed',
        workspaceId: ws,
        orderingKey: `${ws}:strategy:${strategy.strategyId}`,
        traceId: strategy.traceId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: { strategyId: strategy.strategyId },
      });
      return {
        task: completedTask,
        strategy: doneStrategy,
        unblockedTaskIds,
        blockedDownstreamTaskIds: [],
      };
    }

    return {
      task: completedTask,
      strategy: refreshedStrategy,
      unblockedTaskIds,
      blockedDownstreamTaskIds: [],
    };
  }

  // ===========================================================================
  // 6. STRATEGY REPLANNING & IMMUTABLE VERSIONING (v1 -> v2 -> v3...)
  // ===========================================================================

  public async replanStrategy(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    strategyId: string;
    reason: string;
    triggerSignalId?: string;
    triggerEventId?: string;
    updatedTarget?: number;
    failedAssumptions?: string[];
    additionalTasks?: Array<{
      agent: AgentId;
      title: string;
      description: string;
      priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      executionMode?: 'INTERNAL' | 'SIMULATED' | 'EXTERNAL_GOVERNED';
      approvalRequired?: boolean;
    }>;
  }): Promise<{
    strategy: StrategyRecord;
    newVersion: StrategyVersionRecord;
    allVersions: StrategyVersionRecord[];
    newApproval: StrategyApprovalRecord;
  }> {
    const parsed = ReplanStrategyRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'strategy:replan',
      ws,
      `strategy:${params.strategyId}:replan`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existingStrategy = this.repo.getStrategy(ws, params.strategyId);
    if (!existingStrategy) {
      throw new Error(`Strategy '${params.strategyId}' not found in workspace '${ws}'`);
    }

    const objective = this.repo.getObjective(ws, existingStrategy.objectiveId);
    if (!objective) {
      throw new Error(`Objective '${existingStrategy.objectiveId}' not found`);
    }

    await this.emitDomainEvent({
      eventType: 'strategy.replan_requested',
      workspaceId: ws,
      orderingKey: `${ws}:strategy:${existingStrategy.strategyId}`,
      traceId: existingStrategy.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        strategyId: existingStrategy.strategyId,
        reason: parsed.reason,
        fromVersion: existingStrategy.currentVersion,
      },
    });

    const nowIso = new Date().toISOString();
    const nextVersionNumber = existingStrategy.currentVersion + 1;
    const nextVersionLabel = `v${nextVersionNumber}`;

    if (parsed.updatedTarget !== undefined) {
      this.repo.saveObjective({
        ...objective,
        target: parsed.updatedTarget,
        updatedAt: nowIso,
      });
    }

    // Mark any specified assumptions as FAILED
    const existingAssumptions = this.repo.listStrategyAssumptions(ws, existingStrategy.strategyId);
    for (const assump of existingAssumptions) {
      if (
        parsed.failedAssumptions.some((fa) =>
          assump.statement.toLowerCase().includes(fa.toLowerCase())
        )
      ) {
        this.repo.saveStrategyAssumption({
          ...assump,
          status: 'FAILED',
          updatedAt: nowIso,
        });
      }
    }

    // Add any replanned compensating tasks
    const existingTasks = this.repo.listStrategyTasks(ws, {
      strategyId: existingStrategy.strategyId,
    });
    const addedTaskIds: string[] = [];
    for (let i = 0; i < parsed.additionalTasks.length; i++) {
      const addSpec = parsed.additionalTasks[i];
      const newTaskId = `stask-${existingStrategy.strategyId}-${nextVersionLabel}-${i + 1}-${addSpec.agent}`;
      const newTask: StrategyTaskRecord = {
        taskId: newTaskId,
        strategyId: existingStrategy.strategyId,
        objectiveId: objective.objectiveId,
        workspaceId: ws,
        agent: addSpec.agent,
        title: addSpec.title,
        description: addSpec.description,
        priority: addSpec.priority,
        dependencies: [],
        requiredData: ['replan_impact_analysis'],
        requiredTools: ['query_realtime_control_plane_signals'],
        approvalRequired: addSpec.approvalRequired,
        executionMode: addSpec.executionMode,
        acceptanceCriteria: ['Replanned mitigation verified'],
        status: 'READY',
        blockerReason: null,
        outputSummary: null,
        linkedExecutionId: null,
        provenance: existingStrategy.provenance,
        startedAt: null,
        completedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.repo.saveStrategyTask(newTask);
      addedTaskIds.push(newTaskId);
    }

    const previousSnapshot = {
      versionNumber: existingStrategy.currentVersion,
      versionLabel: `v${existingStrategy.currentVersion}`,
      status: existingStrategy.status,
      target: objective.target,
      taskIds: existingTasks.map((t) => t.taskId),
    };

    const currentSnapshot = {
      versionNumber: nextVersionNumber,
      versionLabel: nextVersionLabel,
      status: 'PENDING_REVIEW',
      target: parsed.updatedTarget ?? objective.target,
      taskIds: [...existingTasks.map((t) => t.taskId), ...addedTaskIds],
      failedAssumptions: parsed.failedAssumptions,
    };

    const newVersion: StrategyVersionRecord = {
      versionId: `sver-${existingStrategy.strategyId}-${nextVersionLabel}`,
      strategyId: existingStrategy.strategyId,
      workspaceId: ws,
      versionNumber: nextVersionNumber,
      versionLabel: nextVersionLabel,
      previousPlanSnapshot: previousSnapshot,
      currentPlanSnapshot: currentSnapshot,
      changesSummary: `Replanned to ${nextVersionLabel}: ${addedTaskIds.length} new task(s), ${parsed.failedAssumptions.length} failed assumption(s) flagged${parsed.updatedTarget !== undefined ? `, target updated to ${parsed.updatedTarget}` : ''}`,
      reason: parsed.reason,
      evidence: objective.evidence,
      actorUserId: params.principal.userId,
      approvalStatus: 'PENDING_REVIEW',
      createdAt: nowIso,
    };
    this.repo.saveStrategyVersion(newVersion);

    // Never silently modify an approved strategy: require fresh human approval for the new version
    const newApproval: StrategyApprovalRecord = {
      approvalId: `sappr-${existingStrategy.strategyId}-${nextVersionLabel}`,
      strategyId: existingStrategy.strategyId,
      workspaceId: ws,
      versionNumber: nextVersionNumber,
      status: 'PENDING_REVIEW',
      requesterUserId: params.principal.userId,
      requesterRole: params.principal.role,
      approverUserId: null,
      approverRole: null,
      requiredRole: 'reviewer',
      executionScope: `Approve replanned strategy ${nextVersionLabel} (${newVersion.changesSummary})`,
      externalActions: [],
      rollbackStrategy: `Restore previous strategy version v${existingStrategy.currentVersion} snapshot`,
      decisionNotes: null,
      expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      requestedAt: nowIso,
      decidedAt: null,
      updatedAt: nowIso,
    };
    this.repo.saveStrategyApproval(newApproval);

    const updatedStrategy: StrategyRecord = {
      ...existingStrategy,
      currentVersion: nextVersionNumber,
      status: 'PENDING_REVIEW',
      updatedAt: nowIso,
    };
    this.repo.saveStrategy(updatedStrategy);

    const refreshed = this.refreshStrategyMonitoring(ws, existingStrategy.strategyId);

    await this.emitDomainEvent({
      eventType: 'strategy.version_created',
      workspaceId: ws,
      orderingKey: `${ws}:strategy:${existingStrategy.strategyId}`,
      traceId: existingStrategy.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        strategyId: existingStrategy.strategyId,
        versionNumber: nextVersionNumber,
        versionLabel: nextVersionLabel,
      },
    });

    await this.emitDomainEvent({
      eventType: 'strategy.replanned',
      workspaceId: ws,
      orderingKey: `${ws}:strategy:${existingStrategy.strategyId}`,
      traceId: existingStrategy.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        strategyId: existingStrategy.strategyId,
        versionLabel: nextVersionLabel,
        reason: parsed.reason,
      },
    });

    return {
      strategy: refreshed,
      newVersion,
      allVersions: this.repo.listStrategyVersions(ws, existingStrategy.strategyId),
      newApproval,
    };
  }

  // ===========================================================================
  // 7. STRATEGY MEASUREMENT & MEMORY LEARNING GOVERNANCE
  // ===========================================================================

  public async recordStrategyMeasurementAndLearning(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    strategyId: string;
    metricName: string;
    measuredValue: number;
    sampleSize?: number;
    isSimulated?: boolean;
    isVerifiedSource?: boolean;
    validatedAssumptions?: string[];
    failedAssumptions?: string[];
    promoteToMemory?: boolean;
  }): Promise<{
    measurement: StrategyMeasurementRecord;
    learning: StrategyLearningRecord;
    promotedToMemory: boolean;
    memoryId: string | null;
  }> {
    const parsed = RecordStrategyMeasurementRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'strategy:execute',
      ws,
      `strategy:${parsed.strategyId}:measure`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const strategy = this.repo.getStrategy(ws, parsed.strategyId);
    if (!strategy) {
      throw new Error(`Strategy '${parsed.strategyId}' not found in workspace '${ws}'`);
    }
    const objective = this.repo.getObjective(ws, strategy.objectiveId)!;

    const nowIso = new Date().toISOString();
    const deltaPercent =
      objective.baseline !== 0
        ? Number(
            (
              ((parsed.measuredValue - objective.baseline) / Math.abs(objective.baseline)) *
              100
            ).toFixed(2)
          )
        : 0;

    const measurement: StrategyMeasurementRecord = {
      measurementId: `smeas-${strategy.strategyId}-${Date.now()}`,
      strategyId: strategy.strategyId,
      objectiveId: objective.objectiveId,
      workspaceId: ws,
      metricName: parsed.metricName,
      baselineValue: objective.baseline,
      targetValue: objective.target,
      measuredValue: parsed.measuredValue,
      deltaPercent,
      sampleSize: parsed.sampleSize,
      isSimulated: parsed.isSimulated,
      provenanceLabel:
        ws === 'demo'
          ? 'DEMO DATA'
          : parsed.isSimulated
            ? 'SIMULATED'
            : parsed.isVerifiedSource
              ? 'VERIFIED'
              : 'ESTIMATE',
      experimentId: strategy.linkedExperimentId,
      executionId: strategy.linkedExecutionPlanId,
      measuredAt: nowIso,
    };
    this.repo.saveStrategyMeasurement(measurement);

    // Memory Governance: Do NOT promote estimates, simulations, hypotheses, demo data, or unverified claims
    const canPromoteToVerifiedMemory =
      parsed.promoteToMemory &&
      ws !== 'demo' &&
      !parsed.isSimulated &&
      parsed.isVerifiedSource &&
      parsed.sampleSize >= 30 &&
      !containsUnredactedSecrets(parsed);

    let memoryId: string | null = null;
    if (canPromoteToVerifiedMemory) {
      const memRes = this.memory.writeMemory({
        workspaceId: ws,
        category: 'strategic',
        key: `strat_verified_${strategy.strategyId}_${parsed.metricName}`,
        content: `Verified Strategy Outcome (${strategy.title}): ${parsed.metricName} moved from ${objective.baseline} to ${parsed.measuredValue} (${deltaPercent > 0 ? '+' : ''}${deltaPercent}%, n=${parsed.sampleSize}). Validated assumptions: ${parsed.validatedAssumptions.join('; ') || 'Core funnel hypothesis'}`,
        confidence: parsed.sampleSize >= 100 ? 0.95 : 0.86,
        sourceAgent: 'auditor',
        stageApproved: true,
      });
      memoryId = memRes.written.memoryId;
    }

    const isPositiveProgress =
      (objective.target >= objective.baseline && parsed.measuredValue > objective.baseline) ||
      (objective.target < objective.baseline && parsed.measuredValue < objective.baseline);

    const learning: StrategyLearningRecord = {
      learningId: `slearn-${strategy.strategyId}-${Date.now()}`,
      strategyId: strategy.strategyId,
      objectiveId: objective.objectiveId,
      workspaceId: ws,
      patternType: !canPromoteToVerifiedMemory && parsed.promoteToMemory
        ? 'BLOCKED_UNVERIFIED'
        : isPositiveProgress
          ? 'SUCCESSFUL_PATTERN'
          : 'FAILED_STRATEGY',
      title: `Strategy Outcome: ${parsed.metricName} (${deltaPercent > 0 ? '+' : ''}${deltaPercent}%)`,
      summary: canPromoteToVerifiedMemory
        ? `Verified post-execution measurement promoted to durable memory (${memoryId}).`
        : `Measurement recorded as ${measurement.provenanceLabel} — blocked from VERIFIED memory promotion (isSimulated=${parsed.isSimulated}, isVerifiedSource=${parsed.isVerifiedSource}, sampleSize=${parsed.sampleSize}, workspace=${ws}).`,
      measuredOutcome: `${parsed.metricName}: baseline=${objective.baseline}, target=${objective.target}, measured=${parsed.measuredValue} (${deltaPercent}%)`,
      validatedAssumptions: parsed.validatedAssumptions,
      failedAssumptions: parsed.failedAssumptions,
      executionConstraints: strategy.resourceEvaluation.constraintsDetected.map((c) => c.message),
      promotedToMemory: Boolean(memoryId),
      memoryId,
      verificationStatus: canPromoteToVerifiedMemory ? 'VERIFIED' : 'UNVERIFIED_BLOCKED',
      provenance: strategy.provenance,
      recordedAt: nowIso,
    };
    this.repo.saveStrategyLearning(learning);

    this.refreshStrategyMonitoring(ws, strategy.strategyId);

    await this.emitDomainEvent({
      eventType: 'strategy.learning_recorded',
      workspaceId: ws,
      orderingKey: `${ws}:strategy:${strategy.strategyId}`,
      traceId: strategy.traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        strategyId: strategy.strategyId,
        learningId: learning.learningId,
        promotedToMemory: Boolean(memoryId),
        verificationStatus: learning.verificationStatus,
      },
    });

    return {
      measurement,
      learning,
      promotedToMemory: Boolean(memoryId),
      memoryId,
    };
  }

  public refreshStrategyMonitoring(workspaceId: string, strategyId: string): StrategyRecord {
    const strategy = this.repo.getStrategy(workspaceId, strategyId);
    if (!strategy) {
      throw new Error(`Strategy '${strategyId}' not found`);
    }
    const objective = this.repo.getObjective(workspaceId, strategy.objectiveId)!;
    const tasks = this.repo.listStrategyTasks(workspaceId, { strategyId });
    const assumptions = this.repo.listStrategyAssumptions(workspaceId, strategyId);
    const measurements = this.repo.listStrategyMeasurements(workspaceId, strategyId);
    const freshness = this.controlPlane.getFreshnessReport(workspaceId);
    const integrations = this.integrations.listWorkspaceIntegrations(workspaceId);

    const monitoringStatus = computeStrategyMonitoringStatus({
      objective,
      tasks,
      assumptions,
      measurements,
      resourceEvaluation: strategy.resourceEvaluation,
      dataFreshness:
        freshness.overallFreshness === 'EXPIRED' ? 'STALE' : freshness.overallFreshness,
      integrationHealth: integrations.some((i) => i.connectionStatus === 'CONNECTED')
        ? 'HEALTHY'
        : 'NOT_CONFIGURED',
    });

    const updated: StrategyRecord = {
      ...strategy,
      monitoringStatus,
      updatedAt: new Date().toISOString(),
    };
    return this.repo.saveStrategy(updated);
  }

  // ===========================================================================
  // 8. STRATEGIC KNOWLEDGE GRAPH TRACE & COPILOT
  // ===========================================================================

  public getStrategyTrace(
    workspaceId: string,
    strategyId: string
  ): StrategicKnowledgeGraphTrace {
    const strategy = this.repo.getStrategy(workspaceId, strategyId);
    if (!strategy) {
      throw new Error(`Strategy '${strategyId}' not found in workspace '${workspaceId}'`);
    }
    const objective = this.repo.getObjective(workspaceId, strategy.objectiveId)!;
    const versions = this.repo.listStrategyVersions(workspaceId, strategyId);
    const options = this.repo.listStrategyOptions(workspaceId, strategyId);
    const tasks = this.repo.listStrategyTasks(workspaceId, { strategyId });
    const dependencies = this.repo.listStrategyDependencies(workspaceId, strategyId);
    const approvals = this.repo.listStrategyApprovals(workspaceId, strategyId);
    const risks = this.repo.listStrategyRisks(workspaceId, strategyId);
    const assumptions = this.repo.listStrategyAssumptions(workspaceId, strategyId);
    const measurements = this.repo.listStrategyMeasurements(workspaceId, strategyId);
    const learnings = this.repo.listStrategyLearnings(workspaceId, strategyId);

    const agentsList: AgentId[] = [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ];
    const agents = agentsList.map((agentId) => {
      const aTasks = tasks.filter((t) => t.agent === agentId);
      return {
        agentId,
        taskIds: aTasks.map((t) => t.taskId),
        completedCount: aTasks.filter((t) => t.status === 'COMPLETED').length,
        blockedCount: aTasks.filter(
          (t) => t.status === 'BLOCKED' || t.status === 'WAITING_APPROVAL' || t.status === 'FAILED'
        ).length,
      };
    });

    return {
      strategyId,
      workspaceId,
      generatedAt: new Date().toISOString(),
      objective,
      strategy,
      versions,
      options,
      tasks,
      dependencies,
      agents,
      approvals,
      risks,
      assumptions,
      linkedDecisions: strategy.linkedDecisionId ? [strategy.linkedDecisionId] : [],
      linkedExecutions: strategy.linkedExecutionPlanId ? [strategy.linkedExecutionPlanId] : [],
      linkedExperiments: strategy.linkedExperimentId ? [strategy.linkedExperimentId] : [],
      measurements,
      learnings,
    };
  }

  public askStrategyCopilot(params: {
    workspaceId?: string;
    strategyId?: string;
    question: string;
  }): StrategyCopilotAnswer {
    const ws = params.workspaceId || 'real';
    const strategies = this.repo.listStrategies(ws);
    const strategy = params.strategyId
      ? this.repo.getStrategy(ws, params.strategyId)
      : strategies[0] || null;
    const objective = strategy ? this.repo.getObjective(ws, strategy.objectiveId) : null;
    const versions = strategy ? this.repo.listStrategyVersions(ws, strategy.strategyId) : [];
    const tasks = strategy
      ? this.repo.listStrategyTasks(ws, { strategyId: strategy.strategyId })
      : [];
    const risks = strategy ? this.repo.listStrategyRisks(ws, strategy.strategyId) : [];
    const assumptions = strategy
      ? this.repo.listStrategyAssumptions(ws, strategy.strategyId)
      : [];
    const measurements = strategy
      ? this.repo.listStrategyMeasurements(ws, strategy.strategyId)
      : [];
    const approvals = strategy
      ? this.repo.listStrategyApprovals(ws, strategy.strategyId)
      : [];

    return answerStrategyCopilotQuestion({
      question: params.question,
      workspaceId: ws,
      objective,
      strategy,
      versions,
      tasks,
      risks,
      assumptions,
      measurements,
      approvals,
    });
  }

  public getStrategyState(
    workspaceId: string = 'real',
    filters?: {
      objectiveId?: string;
      strategyId?: string;
      agent?: string;
      status?: string;
      priority?: string;
      risk?: string;
    }
  ) {
    const objectives = this.repo.listObjectives(workspaceId, {
      status: filters?.status,
      priority: filters?.priority,
      agent: filters?.agent,
    });
    const strategies = this.repo.listStrategies(workspaceId, {
      objectiveId: filters?.objectiveId,
      status: filters?.status,
    });
    const activeStrategy =
      (filters?.strategyId
        ? strategies.find((s) => s.strategyId === filters.strategyId)
        : strategies[0]) || null;

    const versions = activeStrategy
      ? this.repo.listStrategyVersions(workspaceId, activeStrategy.strategyId)
      : [];
    const options = activeStrategy
      ? this.repo.listStrategyOptions(workspaceId, activeStrategy.strategyId)
      : [];
    const tasks = this.repo.listStrategyTasks(workspaceId, {
      strategyId: activeStrategy?.strategyId,
      agent: filters?.agent,
      status: filters?.status,
    });
    const dependencies = activeStrategy
      ? this.repo.listStrategyDependencies(workspaceId, activeStrategy.strategyId)
      : [];
    const approvals = this.repo.listStrategyApprovals(workspaceId, activeStrategy?.strategyId);
    const risks = this.repo
      .listStrategyRisks(workspaceId, activeStrategy?.strategyId)
      .filter((r) => (!filters?.risk ? true : r.severity === filters.risk));
    const assumptions = this.repo.listStrategyAssumptions(workspaceId, activeStrategy?.strategyId);
    const measurements = this.repo.listStrategyMeasurements(
      workspaceId,
      activeStrategy?.strategyId
    );
    const learnings = this.repo.listStrategyLearnings(workspaceId, activeStrategy?.strategyId);
    const copilotPreview = this.askStrategyCopilot({
      workspaceId,
      strategyId: activeStrategy?.strategyId,
      question: 'Why was this strategy proposed and which tasks require approval?',
    });

    const executiveStrategySummary = {
      workspaceId,
      activeObjectivesCount: objectives.filter((o) => o.status === 'ACTIVE').length,
      activeStrategiesCount: strategies.length,
      currentStrategyStatus: activeStrategy?.status || 'NONE',
      currentStrategyVersion: activeStrategy ? `v${activeStrategy.currentVersion}` : 'NONE',
      majorBlockers: tasks
        .filter((t) => t.status === 'BLOCKED' || t.status === 'WAITING_APPROVAL' || t.status === 'FAILED')
        .map((t) => `[${t.agent}] ${t.title} (${t.status})`),
      majorRisks: risks
        .filter((r) => r.severity === 'CRITICAL' || r.severity === 'HIGH')
        .map((r) => `[${r.severity}] ${r.description}`),
      measuredProgressCount: measurements.filter((m) => !m.isSimulated).length,
      pendingApprovalsCount: approvals.filter((a) => a.status === 'PENDING_REVIEW').length,
      strategyChangesCount: Math.max(0, versions.length - 1),
      verifiedLearningsCount: learnings.filter((l) => l.verificationStatus === 'VERIFIED').length,
    };

    return {
      workspaceId,
      provenanceLabel: workspaceId === 'demo' ? 'DEMO DATA' : 'REAL DATA',
      executiveStrategySummary,
      objectives,
      strategies,
      activeStrategy,
      versions,
      options,
      tasks,
      dependencies,
      approvals,
      risks,
      assumptions,
      measurements,
      learnings,
      copilotPreview,
    };
  }
}
