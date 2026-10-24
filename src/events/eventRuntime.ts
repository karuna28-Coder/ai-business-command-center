/**
 * STAGE 2.16 — EVENT-DRIVEN ARCHITECTURE & ASYNCHRONOUS WORKFLOW RUNTIME
 *
 * Orchestrates:
 * 1. Transactional Outbox atomic writes (`saveBusinessStateWithOutbox`)
 * 2. Bounded OutboxPublisher (`flushOutbox`)
 * 3. Domain Event Consumers:
 *    - Cache Invalidation Consumer (`business.state.updated`, `workflow.invalidated`, `rag.document.indexed`, `memory.written`)
 *    - RAG Async Indexing Consumer (`rag.document.ingested` -> vector store indexing -> `rag.document.indexed` / `rag.document.failed`)
 *    - Durable Memory Consumer (`workflow.stage.approved` -> `memory.written` / `memory.superseded`)
 *    - SRE Monitoring & Incident Consumer (`workflow.stage.failed`, `rag.document.failed`, `job.dead_lettered`, `security.violation`)
 *    - Security Audit Consumer (`authentication.failed`, `authorization.denied`, `security.violation`)
 * 4. Asynchronous Agent Workflow Execution (`SYNC`, `QUEUED`, `BACKGROUND`) with strict RBAC and Approval Gate enforcement
 */

import {
  BusinessPersistenceService,
  getDefaultPersistenceService,
} from '../data/persistenceLayer';
import type { PersistedBusinessStateRecord } from '../data/dataTypes';
import { DistributedClusterCoordinator } from '../distributed/clusterCoordinator';
import type {
  DistributedJobRecord,
  TopologyExecutionMode,
} from '../distributed/distributedTypes';
import { ProductionPerformanceService } from '../performance/performanceService';
import { SecurityService } from '../security/securityService';
import type { SecurityPrincipal } from '../security/securityTypes';
import { ProductionSREService } from '../sre/sreService';
import type {
  AgentId,
  BusinessPersistentState,
  StageApproval,
} from '../types';
import {
  AgentOrchestrator,
  type AgentExecutionResult,
} from '../utils/agentOrchestrator';
import { MemoryEngine, type AgentMemoryRecord } from '../utils/memoryEngine';
import { globalObservability } from '../utils/observability';
import { RagEngine, type RagDocument } from '../utils/ragEngine';
import { IntegrationManager } from '../integrations/integrationManager';
import { ExecutionEngine } from '../execution/executionEngine';
import { DecisionEngine } from '../decision/decisionEngine';
import { RealTimeControlPlaneEngine } from '../controlPlane/controlPlaneEngine';
import { StrategyEngine } from '../strategy/strategyEngine';
import { GrowthEngine } from '../growth/growthEngine';
import { RevenueEngine } from '../revenue/revenueEngine';
import { CustomerEngine } from '../customer/customerEngine';
import { MarketingEngine } from '../marketing/marketingEngine';
import { GraphEngine } from '../graph/graphEngine';
import { GraphRepository } from '../graph/graphRepository';
import { SimulationEngine } from '../simulation/simulationEngine';
import { SimulationRepository } from '../simulation/simulationRepository';
import { AutopilotEngine } from '../autopilot/autopilotEngine';
import { AutopilotRepository } from '../autopilot/autopilotRepository';
import { ExecutiveEngine } from '../executive/executiveEngine';
import { ExecutiveRepository } from '../executive/executiveRepository';
import { GovernanceEngine } from '../governance/governanceEngine';
import { GovernanceRepository } from '../governance/governanceRepository';
import { OperatingSystemEngine } from '../operatingSystem/operatingSystemEngine';
import { OperatingSystemRepository } from '../operatingSystem/operatingSystemRepository';
import { AdvancedIntelligenceEngine } from '../intelligence/advancedIntelligenceEngine';
import { PredictiveEngine } from '../predictive/predictiveEngine';
import { MultiAgentCollaborationEngine } from '../collaboration/multiAgentCollaborationEngine';
import { DatabaseEventBus, InProcessEventBus } from './eventBus';
import {
  createImmutableEventEnvelope,
  EnqueueAsyncWorkflowJobSchema,
} from './eventSchemas';
import type {
  EventEnvelope,
  EventPayload,
  EventPriority,
  EventType,
  OutboxEventRecord,
} from './eventTypes';
import { TransactionalOutbox } from './outbox';
import { OutboxPublisher, type OutboxFlushReport } from './outboxPublisher';

export interface EventDrivenRuntimeOptions {
  persistenceService?: BusinessPersistenceService;
  securityService?: SecurityService;
  performanceService?: ProductionPerformanceService;
  sreService?: ProductionSREService;
  coordinator?: DistributedClusterCoordinator;
  ragEngine?: RagEngine;
  memoryEngine?: MemoryEngine;
  integrationManager?: IntegrationManager;
  executionEngine?: ExecutionEngine;
  decisionEngine?: DecisionEngine;
  providerType?: 'in_process' | 'database_durable';
  executionMode?: TopologyExecutionMode;
  localNodeId?: string;
  maxQueueDepth?: number;
}

export class EventDrivenRuntime {
  public readonly persistence: BusinessPersistenceService;
  public readonly security: SecurityService;
  public readonly performance: ProductionPerformanceService;
  public readonly sre: ProductionSREService;
  public readonly coordinator: DistributedClusterCoordinator;
  public readonly rag: RagEngine;
  public readonly memory: MemoryEngine;
  public readonly outbox: TransactionalOutbox;
  public readonly eventBus: DatabaseEventBus;
  public readonly outboxPublisher: OutboxPublisher;
  public readonly integrations: IntegrationManager;
  public readonly execution: ExecutionEngine;
  public readonly decision: DecisionEngine;
  public readonly controlPlane: RealTimeControlPlaneEngine;
  public readonly strategy: StrategyEngine;
  public readonly growth: GrowthEngine;
  public readonly revenue: RevenueEngine;
  public readonly customer: CustomerEngine;
  public readonly marketing: MarketingEngine;
  public readonly graph: GraphEngine;
  public readonly simulation: SimulationEngine;
  public readonly autopilot: AutopilotEngine;
  public readonly executive: ExecutiveEngine;
  public readonly governance: GovernanceEngine;
  public readonly os: OperatingSystemEngine;
  public readonly intelligence: AdvancedIntelligenceEngine;
  public readonly predictive: PredictiveEngine;
  public readonly collaboration: MultiAgentCollaborationEngine;
  public readonly localNodeId: string;

  constructor(options?: EventDrivenRuntimeOptions) {
    this.persistence = options?.persistenceService || getDefaultPersistenceService();
    const db = this.persistence.getDatabaseProvider();
    this.localNodeId = options?.localNodeId || 'node-primary-1';
    const executionMode = options?.executionMode || 'LOCAL_SINGLE_NODE';

    this.security = options?.securityService || new SecurityService(db);
    this.performance = options?.performanceService || new ProductionPerformanceService();
    this.sre = options?.sreService || new ProductionSREService();
    this.coordinator =
      options?.coordinator ||
      new DistributedClusterCoordinator({
        dbProvider: db,
        localNodeId: this.localNodeId,
        executionMode,
      });
    this.rag = options?.ragEngine || new RagEngine(db);
    this.memory = options?.memoryEngine || new MemoryEngine(db);
    this.outbox = new TransactionalOutbox(db);

    const busOptions = {
      db,
      executionMode,
      localNodeId: this.localNodeId,
      maxQueueDepth: options?.maxQueueDepth ?? 1_000,
      onEventDeadLettered: (dlq: any) => {
        this.sre.fireAlert({
          ruleId: `dlq_quarantine_${dlq.consumerId}`,
          workspaceId: dlq.workspaceId,
          severity: 'CRITICAL',
          subsystem: 'event_bus',
          title: `Event Dead-Lettered in '${dlq.consumerId}'`,
          message: `Event '${dlq.eventId}' (${dlq.eventType}) failed after ${dlq.attemptsMade} attempt(s): ${dlq.lastError}`,
        });
      },
    };

    this.eventBus =
      options?.providerType === 'in_process'
        ? new InProcessEventBus(busOptions)
        : new DatabaseEventBus({ ...busOptions, providerType: 'database_durable' });

    this.outboxPublisher = new OutboxPublisher({
      outbox: this.outbox,
      eventBus: this.eventBus,
      coordinator: this.coordinator,
      workerNodeId: this.localNodeId,
    });

    this.integrations =
      options?.integrationManager ||
      new IntegrationManager({
        persistence: this.persistence,
        security: this.security,
        rag: this.rag,
      });
    this.integrations.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'integration_manager',
          payload: envParams.payload,
        }),
    });

    this.execution =
      options?.executionEngine ||
      new ExecutionEngine({
        persistence: this.persistence,
        security: this.security,
        integrations: this.integrations,
        memory: this.memory,
        rag: this.rag,
      });
    this.execution.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'execution_engine',
          payload: envParams.payload,
        }),
    });

    this.decision =
      options?.decisionEngine ||
      new DecisionEngine({
        persistence: this.persistence,
        security: this.security,
        integrations: this.integrations,
        execution: this.execution,
        rag: this.rag,
        memory: this.memory,
        sre: this.sre,
      });
    this.decision.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'decision_engine',
          payload: envParams.payload,
        }),
    });

    this.controlPlane = new RealTimeControlPlaneEngine({
      persistence: this.persistence,
      security: this.security,
      integrations: this.integrations,
      decision: this.decision,
      execution: this.execution,
      rag: this.rag,
      memory: this.memory,
      sre: this.sre,
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'control_plane_engine',
          payload: envParams.payload,
        }),
    });

    this.strategy = new StrategyEngine({
      persistence: this.persistence,
      security: this.security,
      integrations: this.integrations,
      execution: this.execution,
      decision: this.decision,
      controlPlane: this.controlPlane,
      rag: this.rag,
      memory: this.memory,
      sre: this.sre,
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'strategy_engine',
          payload: envParams.payload,
        }),
    });

    this.growth = new GrowthEngine({
      persistence: this.persistence,
      security: this.security,
      integrations: this.integrations,
      execution: this.execution,
      decision: this.decision,
      controlPlane: this.controlPlane,
      strategy: this.strategy,
      rag: this.rag,
      memory: this.memory,
      sre: this.sre,
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'growth_engine',
          payload: envParams.payload,
        }),
    });

    this.revenue = new RevenueEngine({
      persistence: this.persistence,
      security: this.security,
      integrations: this.integrations,
      execution: this.execution,
      decision: this.decision,
      controlPlane: this.controlPlane,
      strategy: this.strategy,
      growth: this.growth,
      rag: this.rag,
      memory: this.memory,
      sre: this.sre,
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'revenue_engine',
          payload: envParams.payload,
        }),
    });

    this.customer = new CustomerEngine({
      persistence: this.persistence,
      security: this.security,
      integrations: this.integrations,
      execution: this.execution,
      decision: this.decision,
      controlPlane: this.controlPlane,
      strategy: this.strategy,
      growth: this.growth,
      revenue: this.revenue,
      rag: this.rag,
      memory: this.memory,
      sre: this.sre,
      performance: this.performance,
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'customer_intelligence_engine',
          payload: envParams.payload,
        }),
    });

    this.marketing = new MarketingEngine({
      persistence: this.persistence,
      security: this.security,
      integrations: this.integrations,
      execution: this.execution,
      decision: this.decision,
      controlPlane: this.controlPlane,
      strategy: this.strategy,
      growth: this.growth,
      revenue: this.revenue,
      customer: this.customer,
      rag: this.rag,
      memory: this.memory,
      sre: this.sre,
      performance: this.performance,
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'marketing_intelligence_engine',
          payload: envParams.payload,
        }),
    });

    const graphRepo = new GraphRepository(db);
    this.graph = new GraphEngine({
      repo: graphRepo,
      customer: this.customer,
      marketing: this.marketing,
      revenue: this.revenue,
      strategy: this.strategy,
      growth: this.growth,
      decision: this.decision,
      execution: this.execution,
      integrations: this.integrations,
      rag: this.rag,
      memory: this.memory,
      security: this.security,
    });

    const simRepo = new SimulationRepository(db);
    this.simulation = new SimulationEngine({
      repo: simRepo,
      revenue: this.revenue,
      customer: this.customer,
      marketing: this.marketing,
      strategy: this.strategy,
      growth: this.growth,
      decision: this.decision,
      execution: this.execution,
      graph: this.graph,
    });

    const apRepo = new AutopilotRepository(db);
    this.autopilot = new AutopilotEngine({
      repo: apRepo,
      revenue: this.revenue,
      customer: this.customer,
      marketing: this.marketing,
      simulation: this.simulation,
      graph: this.graph,
      strategy: this.strategy,
      growth: this.growth,
      decision: this.decision,
      execution: this.execution,
      rag: this.rag,
      memory: this.memory,
      security: this.security,
      sre: this.sre,
    });
    this.autopilot.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'autopilot_engine',
          payload: envParams.payload,
        }),
    });

    const govRepo = new GovernanceRepository(db);
    this.governance = new GovernanceEngine({
      repo: govRepo,
      persistence: this.persistence,
      security: this.security,
      sre: this.sre,
      memory: this.memory,
      rag: this.rag,
      graph: this.graph,
    });
    this.governance.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'governance_layer',
          payload: envParams.payload,
        }),
    });

    const execRepo = new ExecutiveRepository(db);
    this.executive = new ExecutiveEngine({
      repo: execRepo,
      persistence: this.persistence,
      security: this.security,
      integrations: this.integrations,
      execution: this.execution,
      decision: this.decision,
      controlPlane: this.controlPlane,
      strategy: this.strategy,
      growth: this.growth,
      revenue: this.revenue,
      customer: this.customer,
      marketing: this.marketing,
      graph: this.graph,
      simulation: this.simulation,
      autopilot: this.autopilot,
      rag: this.rag,
      memory: this.memory,
      sre: this.sre,
    });
    this.executive.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'executive_ai_engine',
          payload: envParams.payload,
        }),
    });

    const osRepo = new OperatingSystemRepository(db);
    this.os = new OperatingSystemEngine({
      repo: osRepo,
      persistence: this.persistence,
      security: this.security,
      performance: this.performance,
      sre: this.sre,
      rag: this.rag,
      memory: this.memory,
      integrations: this.integrations,
      execution: this.execution,
      decision: this.decision,
      controlPlane: this.controlPlane,
      strategy: this.strategy,
      growth: this.growth,
      revenue: this.revenue,
      customer: this.customer,
      marketing: this.marketing,
      graph: this.graph,
      simulation: this.simulation,
      autopilot: this.autopilot,
      executive: this.executive,
      governance: this.governance,
    });
    this.os.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'operating_system_engine',
          payload: envParams.payload,
        }),
    });

    this.intelligence = new AdvancedIntelligenceEngine({
      persistence: this.persistence,
      security: this.security,
      governance: this.governance,
      rag: this.rag,
      memory: this.memory,
      graph: this.graph,
      decision: this.decision,
      strategy: this.strategy,
      growth: this.growth,
      simulation: this.simulation,
      autopilot: this.autopilot,
      execution: this.execution,
      revenue: this.revenue,
      customer: this.customer,
      marketing: this.marketing,
      sre: this.sre,
      os: this.os,
    });
    this.intelligence.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'advanced_intelligence_engine',
          payload: envParams.payload,
        }),
    });
    this.predictive = new PredictiveEngine({
      persistence: this.persistence,
      security: this.security,
      revenue: this.revenue,
      customer: this.customer,
      marketing: this.marketing,
      decision: this.decision,
      strategy: this.strategy,
      growth: this.growth,
      simulation: this.simulation,
      graph: this.graph,
      governance: this.governance,
      rag: this.rag,
      memory: this.memory,
      autopilot: this.autopilot,
      intelligence: this.intelligence,
      sre: this.sre,
    });
    this.predictive.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'predictive_business_intelligence_engine',
          payload: envParams.payload,
        }),
    });
    this.collaboration = new MultiAgentCollaborationEngine({
      persistence: this.persistence,
      security: this.security,
      revenue: this.revenue,
      customer: this.customer,
      marketing: this.marketing,
      decision: this.decision,
      strategy: this.strategy,
      growth: this.growth,
      simulation: this.simulation,
      graph: this.graph,
      governance: this.governance,
      predictive: this.predictive,
      intelligence: this.intelligence,
      sre: this.sre,
    });
    this.collaboration.attachEventInfrastructure({
      outbox: this.outbox,
      outboxPublisher: this.outboxPublisher,
      createEventEnvelope: (envParams) =>
        this.createEnvelope({
          eventType: envParams.eventType,
          workspaceId: envParams.workspaceId,
          orderingKey: envParams.orderingKey,
          operationId: envParams.operationId,
          traceId: envParams.traceId,
          actorUserId: envParams.actorUserId,
          actorRole: envParams.actorRole,
          source: 'multi_agent_collaboration_engine',
          payload: envParams.payload,
        }),
    });

    this.registerBuiltInConsumers();
  }

  private registerBuiltInConsumers(): void {
    // 1. Cache Invalidation Consumer
    this.eventBus.subscribe({
      consumerId: 'cache_invalidation_consumer',
      name: 'Workspace Cache Invalidation Consumer',
      description:
        'Invalidates workspace-scoped cache namespaces when durable state, RAG index, memory, external data, execution loop, decision intelligence, strategy, growth, or revenue state changes',
      eventTypes: [
        'business.state.updated',
        'workflow.invalidated',
        'workflow.stage.completed',
        'workflow.stage.approved',
        'workflow.stage.rejected',
        'rag.document.indexed',
        'rag.document.deleted',
        'memory.written',
        'memory.superseded',
        'external_data.imported',
        'external_data.updated',
        'opportunity.detected',
        'recommendation.approved',
        'execution.completed',
        'experiment.evaluated',
        'experiment.completed',
        'signal.detected',
        'insight.generated',
        'decision.created',
        'decision.approved',
        'decision.converted_to_execution',
        'decision.outcome.recorded',
        'decision.learning.promoted',
        'objective.created',
        'objective.updated',
        'strategy.created',
        'strategy.approved',
        'strategy.rejected',
        'strategy.version_created',
        'strategy.task_created',
        'strategy.task_started',
        'strategy.task_completed',
        'strategy.task_failed',
        'strategy.blocked',
        'strategy.replan_requested',
        'strategy.replanned',
        'strategy.completed',
        'strategy.learning_recorded',
        'growth.objective_created',
        'growth.opportunity_detected',
        'growth.optimization_proposed',
        'growth.experiment_created',
        'growth.experiment_started',
        'growth.experiment_measured',
        'growth.experiment_completed',
        'growth.guardrail_triggered',
        'growth.action_blocked',
        'growth.learning_created',
        'growth.strategy_revision_requested',
        'growth.strategy_revision_approved',
        'growth.autonomy_policy_changed',
        'revenue.metric.updated',
        'revenue.signal.detected',
        'revenue.forecast.created',
        'revenue.opportunity.detected',
        'revenue.scenario.created',
        'revenue.anomaly.detected',
        'revenue.learning.created',
      ],
      concurrencyLimit: 8,
      handler: async (event) => {
        const ws = event.workspaceId;
        if (
          event.eventType === 'business.state.updated' ||
          event.eventType.startsWith('workflow.') ||
          event.eventType.startsWith('external_data.') ||
          event.eventType.startsWith('opportunity.') ||
          event.eventType.startsWith('recommendation.') ||
          event.eventType.startsWith('execution.') ||
          event.eventType.startsWith('experiment.') ||
          event.eventType.startsWith('signal.') ||
          event.eventType.startsWith('insight.') ||
          event.eventType.startsWith('decision.') ||
          event.eventType.startsWith('objective.') ||
          event.eventType.startsWith('strategy.') ||
          event.eventType.startsWith('growth.') ||
          event.eventType.startsWith('revenue.') ||
          event.eventType.startsWith('customer.')
        ) {
          this.performance.cache.invalidateNamespace(ws, 'business_state');
          this.performance.cache.invalidateNamespace(ws, 'agent_output');
        }
        if (
          event.eventType.startsWith('rag.') ||
          event.eventType.startsWith('external_data.')
        ) {
          this.performance.cache.invalidateNamespace(ws, 'rag_query');
        }
        if (
          event.eventType.startsWith('memory.') ||
          event.eventType === 'experiment.evaluated' ||
          event.eventType === 'decision.learning.promoted' ||
          event.eventType === 'strategy.learning_recorded' ||
          event.eventType === 'growth.learning_created' ||
          event.eventType === 'revenue.learning.created' ||
          event.eventType === 'customer.learning.created'
        ) {
          this.performance.cache.invalidateNamespace(ws, 'memory_context');
        }
        return {
          status: 'ACK',
          output: { invalidatedWorkspace: ws, triggerEvent: event.eventType },
        };
      },
    });

    // 2. SRE Telemetry & Alerting Consumer
    this.eventBus.subscribe({
      consumerId: 'sre_incident_consumer',
      name: 'SRE Alert & Incident Correlation Consumer',
      description:
        'Correlates workflow, tool, RAG, integration, execution, strategy, growth, and security failure events into actionable SRE alerts and incidents',
      eventTypes: [
        'workflow.stage.failed',
        'agent.execution.failed',
        'rag.document.failed',
        'job.dead_lettered',
        'security.violation',
        'authorization.denied',
        'integration.sync.failed',
        'execution.step.failed',
        'execution.failed',
        'strategy.task_failed',
        'strategy.blocked',
        'growth.guardrail_triggered',
        'growth.action_blocked',
      ],
      concurrencyLimit: 4,
      handler: async (event) => {
        const severity =
          event.eventType === 'job.dead_lettered' || event.eventType === 'security.violation'
            ? 'CRITICAL'
            : 'WARNING';
        const alert = this.sre.fireAlert({
          ruleId: `evt_${event.eventType.replace(/\./g, '_')}`,
          workspaceId: event.workspaceId,
          severity,
          subsystem: event.source || 'event_runtime',
          title: `Domain Event Alert: ${event.eventType}`,
          message: JSON.stringify(event.payload).slice(0, 240),
        });
        return {
          status: 'ACK',
          output: { alertId: alert.alertId, severity },
        };
      },
    });

    // 3. Durable Memory Governance Consumer
    this.eventBus.subscribe({
      consumerId: 'memory_governance_consumer',
      name: 'Approved Stage Memory Promotion Consumer',
      description:
        'Promotes human-approved workflow stage insights into durable agent memory while blocking unapproved outputs',
      eventTypes: ['workflow.stage.approved'],
      concurrencyLimit: 4,
      handler: async (event) => {
        const agentId = String(event.payload.agentId || 'research') as AgentId;
        const stateRecord = this.persistence.getOrSeedBusinessState(event.workspaceId);
        const stageOutput = stateRecord.state.outputs?.[agentId];
        if (!stageOutput) {
          return {
            status: 'ACK',
            output: { promoted: false, reason: 'No stage output found' },
          };
        }

        const summaryText =
          typeof stageOutput.summary === 'string'
            ? stageOutput.summary
            : `Approved ${agentId} strategy output`;

        const memRes = this.memory.writeMemory({
          workspaceId: event.workspaceId,
          category: 'strategic',
          key: `stage_summary_${agentId}`,
          content: summaryText,
          confidence: 0.96,
          sourceAgent: agentId,
          stageApproved: true,
        });

        return {
          status: 'ACK',
          output: {
            promoted: true,
            memoryId: memRes.written.memoryId,
            supersededCount: memRes.supersededMemoryIds.length,
          },
        };
      },
    });

    // 4. Business Knowledge Graph Real-Time Synchronization Consumer
    this.eventBus.subscribe({
      consumerId: 'business_knowledge_graph_consumer',
      name: 'Business Knowledge Graph Event Consumer',
      description:
        'Updates knowledge graph nodes and relationships in real-time in response to domain events with provenance tracking',
      eventTypes: [
        'customer.created',
        'customer.updated',
        'customer.risk.detected',
        'customer.opportunity.detected',
        'marketing.opportunity.detected',
        'sales.opportunity.detected',
        'decision.created',
        'decision.approved',
        'strategy.created',
        'experiment.created',
        'experiment.completed',
        'execution.completed',
        'growth.learning.created',
        'business.state.updated',
      ],
      concurrencyLimit: 4,
      handler: async (event) => {
        try {
          this.graph.handleEvent({
            eventType: event.eventType,
            workspaceId: event.workspaceId,
            payload: (event.payload as Record<string, unknown>) || {},
          });
          return {
            status: 'ACK',
            output: { updatedWorkspace: event.workspaceId, eventType: event.eventType },
          };
        } catch (err: any) {
          return {
            status: 'RETRY',
            error: err.message,
          };
        }
      },
    });

    // 5. Business Simulation Consumer
    this.eventBus.subscribe({
      consumerId: 'business_simulation_consumer',
      name: 'Business Simulation What-If Consumer',
      description: 'Synchronizes simulation runs, scenarios, risk signals, and learning updates',
      eventTypes: [
        'simulation.created',
        'simulation.started',
        'simulation.completed',
        'simulation.failed',
        'simulation.compared',
        'simulation.risk.detected',
        'simulation.learning.created',
      ],
      concurrencyLimit: 4,
      handler: async (event) => {
        return {
          status: 'ACK',
          output: {
            simulationEventHandled: event.eventType,
            workspaceId: event.workspaceId,
            timestamp: new Date().toISOString(),
          },
        };
      },
    });
  }

  public createEnvelope<TPayload extends EventPayload = EventPayload>(params: {
    eventId?: string;
    eventType: EventType;
    eventVersion?: number;
    source?: string;
    operationId?: string;
    traceId?: string;
    workspaceId: string;
    orderingKey?: string;
    partitionKey?: string;
    priority?: EventPriority;
    payload: TPayload;
    actorUserId?: string;
    actorRole?: string;
    causationEventId?: string;
    workflowRunId?: string;
    idempotencyKey?: string;
  }): EventEnvelope<TPayload> {
    return createImmutableEventEnvelope({
      eventId: params.eventId,
      eventType: params.eventType,
      eventVersion: params.eventVersion,
      source: params.source || 'event_runtime',
      operationId: params.operationId || `op-${Date.now()}`,
      traceId: params.traceId || `trc-${Date.now()}`,
      workspaceId: params.workspaceId,
      producerNodeId: this.localNodeId,
      orderingKey: params.orderingKey || `${params.workspaceId}:default`,
      partitionKey: params.partitionKey || params.workspaceId,
      priority: params.priority || 'NORMAL',
      payload: params.payload,
      executionMode: this.coordinator.getExecutionMode(),
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      causationEventId: params.causationEventId,
      workflowRunId: params.workflowRunId,
      idempotencyKey: params.idempotencyKey,
    });
  }

  /**
   * Atomically writes durable business state AND enqueues a `business.state.updated` event
   * into the Transactional Outbox within the exact same database transaction.
   */
  public async saveBusinessStateWithOutbox(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    state: BusinessPersistentState;
    expectedVersion?: number;
    operationId?: string;
    traceId?: string;
    idempotencyKey?: string;
    simulateTransactionFailureAfterStateWrite?: boolean;
    autoFlushOutbox?: boolean;
  }): Promise<{
    persisted: PersistedBusinessStateRecord;
    outboxRecords: OutboxEventRecord[];
    flushReport?: OutboxFlushReport;
  }> {
    const auth = this.security.authorize(
      params.principal,
      'state:write',
      params.workspaceId,
      'business_state'
    );
    if (!auth.allowed) {
      const deniedEvent = this.createEnvelope({
        eventType: 'authorization.denied',
        workspaceId: params.workspaceId,
        source: 'security_service',
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          action: 'state:write',
          reason: auth.reason,
        },
      });
      await this.eventBus.publish(deniedEvent);
      throw new Error(auth.reason);
    }

    const operationId = params.operationId || `op-save-state-${Date.now()}`;
    const traceId = params.traceId || `trc-save-state-${Date.now()}`;

    const txOutcome = this.outbox.executeWithOutbox(() => {
      const saved = this.persistence.saveBusinessState({
        workspaceId: params.workspaceId,
        state: params.state,
        expectedVersion: params.expectedVersion,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        operationId,
        idempotencyKey: params.idempotencyKey,
      });

      if (params.simulateTransactionFailureAfterStateWrite) {
        throw new Error('Simulated transaction failure after business state write — rolling back state and outbox');
      }

      const stateUpdatedEnvelope = this.createEnvelope({
        eventType: 'business.state.updated',
        workspaceId: params.workspaceId,
        orderingKey: `${params.workspaceId}:business_state`,
        operationId,
        traceId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          workspaceId: params.workspaceId,
          version: saved.version,
          checksum: saved.checksum,
          updatedAt: saved.updatedAt,
          businessName:
            (params.state.brief as any)?.name ||
            (params.state.brief as any)?.businessName ||
            'Unknown',
        },
      });

      return {
        result: saved,
        events: [stateUpdatedEnvelope],
      };
    });

    let flushReport: OutboxFlushReport | undefined;
    if (params.autoFlushOutbox !== false) {
      flushReport = await this.outboxPublisher.flushBatch(params.workspaceId);
    }

    return {
      persisted: txOutcome.result,
      outboxRecords: txOutcome.outboxRecords,
      flushReport,
    };
  }

  /**
   * Executes or enqueues an Agent Workflow Stage (`SYNC`, `QUEUED`, or `BACKGROUND`).
   * Enforces:
   * 1. Authentication & RBAC (`workflow:execute`)
   * 2. DAG prerequisite & Human Approval Gate validation (`canExecuteStage`)
   * 3. Idempotent job creation
   * 4. Approval Gate on completion (`status: 'pending'` — never auto-executes downstream stages)
   */
  public async submitAgentWorkflowExecution(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    agentId: AgentId;
    executionMode?: 'SYNC' | 'QUEUED' | 'BACKGROUND';
    priority?: number;
    idempotencyKey?: string;
    customInstruction?: string;
    simulateFailureCount?: number;
  }): Promise<{
    mode: 'SYNC' | 'QUEUED' | 'BACKGROUND';
    job: DistributedJobRecord;
    deduplicated: boolean;
    executionResult?: AgentExecutionResult;
    updatedState?: BusinessPersistentState;
  }> {
    const parsed = EnqueueAsyncWorkflowJobSchema.parse({
      workspaceId: params.workspaceId,
      agentId: params.agentId,
      executionMode: params.executionMode || 'QUEUED',
      priority: params.priority ?? 50,
      idempotencyKey: params.idempotencyKey,
      customInstruction: params.customInstruction,
      simulateFailureCount: params.simulateFailureCount,
    });

    const auth = this.security.authorize(
      params.principal,
      'workflow:execute',
      parsed.workspaceId,
      `workflow:stage:${parsed.agentId}`
    );
    if (!auth.allowed) {
      const deniedEnv = this.createEnvelope({
        eventType: 'authorization.denied',
        workspaceId: parsed.workspaceId,
        source: 'security_service',
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          action: 'workflow:execute',
          agentId: parsed.agentId,
          reason: auth.reason,
        },
      });
      await this.eventBus.publish(deniedEnv);
      throw new Error(auth.reason);
    }

    const currentRecord = this.persistence.getOrSeedBusinessState(parsed.workspaceId);
    const orchestrator = new AgentOrchestrator({ workspaceId: parsed.workspaceId });
    const gateCheck = orchestrator.canExecuteStage(parsed.agentId, currentRecord.state);
    if (!gateCheck.allowed) {
      throw new Error(gateCheck.reason || `Stage '${parsed.agentId}' blocked by approval gate`);
    }

    const operationId = `op-wf-${parsed.agentId}-${Date.now()}`;
    const traceId = `trc-wf-${parsed.agentId}-${Date.now()}`;

    const enqueued = this.coordinator.enqueueJob({
      workspaceId: parsed.workspaceId,
      jobType: 'ASYNC_AGENT_WORKFLOW',
      priority: parsed.priority,
      idempotencyKey: parsed.idempotencyKey,
      orderingKey: `${parsed.workspaceId}:workflow`,
      maxAttempts: 3,
      payload: {
        agentId: parsed.agentId,
        executionMode: parsed.executionMode,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        customInstruction: parsed.customInstruction,
        simulateFailureCount: parsed.simulateFailureCount ?? 0,
        operationId,
        traceId,
      },
    });

    if (!enqueued.deduplicated) {
      const jobEnqueuedEvent = this.createEnvelope({
        eventType: 'job.enqueued',
        workspaceId: parsed.workspaceId,
        orderingKey: `${parsed.workspaceId}:workflow`,
        operationId,
        traceId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          jobId: enqueued.job.jobId,
          jobType: 'ASYNC_AGENT_WORKFLOW',
          agentId: parsed.agentId,
          executionMode: parsed.executionMode,
        },
      });
      this.outbox.enqueueOutboxEvent(jobEnqueuedEvent);
      await this.outboxPublisher.flushBatch(parsed.workspaceId);
    }

    if (parsed.executionMode === 'SYNC') {
      const worked = await this.processNextAsyncWorkflowJob(parsed.workspaceId);
      return {
        mode: 'SYNC',
        job: worked?.job || enqueued.job,
        deduplicated: enqueued.deduplicated,
        executionResult: worked?.executionResult,
        updatedState: worked?.updatedState,
      };
    }

    if (parsed.executionMode === 'BACKGROUND') {
      setTimeout(() => {
        void this.processNextAsyncWorkflowJob(parsed.workspaceId).catch(() => {});
      }, 15);
    }

    return {
      mode: parsed.executionMode,
      job: enqueued.job,
      deduplicated: enqueued.deduplicated,
    };
  }

  /**
   * Worker method that claims and executes the next queued `ASYNC_AGENT_WORKFLOW` job,
   * persists the resulting stage output with `status: 'pending'` (Approval Gate enforced!),
   * and emits all corresponding workflow & agent lifecycle events through the transactional outbox.
   */
  public async processNextAsyncWorkflowJob(workspaceId?: string): Promise<{
    claimed: boolean;
    job: DistributedJobRecord | null;
    executionResult?: AgentExecutionResult;
    updatedState?: BusinessPersistentState;
    error?: string;
  } | null> {
    const claimedJob = this.coordinator.claimNextJob({
      workspaceId,
      jobType: 'ASYNC_AGENT_WORKFLOW',
      workerNodeId: this.localNodeId,
    });
    if (!claimedJob) {
      return null;
    }

    const ws = claimedJob.workspaceId;
    const agentId = String(claimedJob.payload.agentId) as AgentId;
    const operationId = String(claimedJob.payload.operationId || `op-${claimedJob.jobId}`);
    const traceId = String(claimedJob.payload.traceId || `trc-${claimedJob.jobId}`);
    const actorUserId = String(claimedJob.payload.actorUserId || 'usr_admin_default');
    const customInstruction = claimedJob.payload.customInstruction
      ? String(claimedJob.payload.customInstruction)
      : undefined;
    const simulateFailureCount = Number(claimedJob.payload.simulateFailureCount || 0);

    // Emit job.claimed
    this.outbox.enqueueOutboxEvent(
      this.createEnvelope({
        eventType: 'job.claimed',
        workspaceId: ws,
        orderingKey: `${ws}:workflow`,
        operationId,
        traceId,
        actorUserId,
        payload: {
          jobId: claimedJob.jobId,
          agentId,
          attempt: claimedJob.attempts,
          fencingToken: claimedJob.fencingToken,
        },
      })
    );

    const lifecycleEventsToQueue: EventEnvelope[] = [];
    const orchestrator = new AgentOrchestrator({
      workspaceId: ws,
      onWorkflowEvent: (wfEv) => {
        lifecycleEventsToQueue.push(
          this.createEnvelope({
            eventType: wfEv.eventType,
            workspaceId: ws,
            orderingKey: `${ws}:workflow`,
            operationId: wfEv.operationId,
            traceId: wfEv.traceId,
            actorUserId,
            payload: wfEv.payload,
          })
        );
      },
    });

    try {
      if (simulateFailureCount >= claimedJob.attempts) {
        throw new Error(
          `Simulated worker failure on attempt ${claimedJob.attempts} for job '${claimedJob.jobId}'`
        );
      }

      const currentStateRecord = this.persistence.getOrSeedBusinessState(ws);
      const currentState = currentStateRecord.state;

      const executionResult = await orchestrator.executeStage({
        agentId,
        state: currentState,
        workspaceId: ws,
        customInstruction,
        operationId,
        traceId,
      });

      const nowIso = new Date().toISOString();
      const updatedApprovals: Partial<Record<AgentId, StageApproval>> = {
        ...currentState.approvals,
        [agentId]: {
          agentId,
          status: 'pending',
          updatedAt: nowIso,
          notes: 'Awaiting human approval (Stage 2.16 async workflow gate enforced)',
        },
      };

      for (const downId of executionResult.invalidatedDownstream) {
        if (updatedApprovals[downId]) {
          updatedApprovals[downId] = {
            ...updatedApprovals[downId]!,
            status: 'invalidated',
            updatedAt: nowIso,
            notes: `Invalidated because upstream stage '${agentId}' was re-executed`,
          };
        }
      }

      // Persist updated stage output with approval status strictly set to 'pending' (Approval Gate Enforced)
      const nextState: BusinessPersistentState = {
        ...currentState,
        outputs: {
          ...currentState.outputs,
          [agentId]: executionResult.output,
        },
        approvals: updatedApprovals,
        updatedAt: nowIso,
      };

      const txRes = this.outbox.executeWithOutbox(() => {
        const persisted = this.persistence.saveBusinessState({
          workspaceId: ws,
          state: nextState,
          actorUserId,
          operationId,
        });

        const completedJob = this.coordinator.completeJob({
          jobId: claimedJob.jobId,
          fencingToken: claimedJob.fencingToken,
          result: {
            agentId,
            approvalStatus: 'pending',
            evaluationScore: executionResult.evaluation.overallScore,
            stateVersion: persisted.version,
          },
        })!;

        const jobCompletedEv = this.createEnvelope({
          eventType: 'job.completed',
          workspaceId: ws,
          orderingKey: `${ws}:workflow`,
          operationId,
          traceId,
          actorUserId,
          payload: {
            jobId: completedJob.jobId,
            agentId,
            approvalStatus: 'pending',
            stateVersion: persisted.version,
          },
        });

        return {
          result: { persisted, completedJob },
          events: [...lifecycleEventsToQueue, jobCompletedEv],
        };
      });

      await this.outboxPublisher.flushBatch(ws);

      return {
        claimed: true,
        job: txRes.result.completedJob,
        executionResult,
        updatedState: txRes.result.persisted.state,
      };
    } catch (err: any) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      const failedJob = this.coordinator.failJob({
        jobId: claimedJob.jobId,
        errorMessage,
        retryable: true,
      })!;

      const failEventType: EventType =
        failedJob.status === 'DEAD_LETTERED' ? 'job.dead_lettered' : 'job.failed';

      this.outbox.enqueueOutboxEvent(
        this.createEnvelope({
          eventType: failEventType,
          workspaceId: ws,
          orderingKey: `${ws}:workflow`,
          operationId,
          traceId,
          actorUserId,
          payload: {
            jobId: failedJob.jobId,
            agentId,
            attempts: failedJob.attempts,
            status: failedJob.status,
            error: errorMessage,
          },
        })
      );
      await this.outboxPublisher.flushBatch(ws);

      return {
        claimed: true,
        job: failedJob,
        error: errorMessage,
      };
    }
  }

  /**
   * Approves a stage and emits `workflow.stage.approved` (and `workflow.completed` if all stages are approved)
   * through the transactional outbox.
   */
  public async approveWorkflowStageWithEvents(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    agentId: AgentId;
    notes?: string;
  }): Promise<{
    persisted: PersistedBusinessStateRecord;
    approval: StageApproval;
    workflowCompleted: boolean;
  }> {
    const auth = this.security.authorize(
      params.principal,
      'workflow:approve',
      params.workspaceId,
      `workflow:approve:${params.agentId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const current = this.persistence.getOrSeedBusinessState(params.workspaceId);
    const lifecycleEvents: EventEnvelope[] = [];
    const orchestrator = new AgentOrchestrator({
      workspaceId: params.workspaceId,
      onWorkflowEvent: (ev) => {
        lifecycleEvents.push(
          this.createEnvelope({
            eventType: ev.eventType,
            workspaceId: params.workspaceId,
            orderingKey: `${params.workspaceId}:workflow`,
            operationId: ev.operationId,
            traceId: ev.traceId,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: ev.payload,
          })
        );
      },
    });

    const approved = orchestrator.approveStage({
      agentId: params.agentId,
      state: current.state,
      actorUserId: params.principal.userId,
      notes: params.notes,
      workspaceId: params.workspaceId,
    });

    const tx = this.outbox.executeWithOutbox(() => {
      const saved = this.persistence.saveBusinessState({
        workspaceId: params.workspaceId,
        state: approved.nextState,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
      });
      return {
        result: saved,
        events: lifecycleEvents,
      };
    });

    await this.outboxPublisher.flushBatch(params.workspaceId);

    return {
      persisted: tx.result,
      approval: approved.approval,
      workflowCompleted: approved.workflowCompleted,
    };
  }

  /**
   * Rejects a stage, invalidates downstream stages, and emits `workflow.stage.rejected` + `workflow.invalidated`
   * through the transactional outbox.
   */
  public async rejectWorkflowStageWithEvents(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    agentId: AgentId;
    reason: string;
  }): Promise<{
    persisted: PersistedBusinessStateRecord;
    approval: StageApproval;
    invalidatedDownstream: AgentId[];
  }> {
    const auth = this.security.authorize(
      params.principal,
      'workflow:reject',
      params.workspaceId,
      `workflow:reject:${params.agentId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const current = this.persistence.getOrSeedBusinessState(params.workspaceId);
    const lifecycleEvents: EventEnvelope[] = [];
    const orchestrator = new AgentOrchestrator({
      workspaceId: params.workspaceId,
      onWorkflowEvent: (ev) => {
        lifecycleEvents.push(
          this.createEnvelope({
            eventType: ev.eventType,
            workspaceId: params.workspaceId,
            orderingKey: `${params.workspaceId}:workflow`,
            operationId: ev.operationId,
            traceId: ev.traceId,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: ev.payload,
          })
        );
      },
    });

    const rejected = orchestrator.rejectStage({
      agentId: params.agentId,
      state: current.state,
      actorUserId: params.principal.userId,
      reason: params.reason,
      workspaceId: params.workspaceId,
    });

    const tx = this.outbox.executeWithOutbox(() => {
      const saved = this.persistence.saveBusinessState({
        workspaceId: params.workspaceId,
        state: rejected.nextState,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
      });
      return {
        result: saved,
        events: lifecycleEvents,
      };
    });

    await this.outboxPublisher.flushBatch(params.workspaceId);

    return {
      persisted: tx.result,
      approval: rejected.approval,
      invalidatedDownstream: rejected.invalidatedDownstream,
    };
  }

  /**
   * Event-Driven RAG Document Ingestion & Vector Store Indexing:
   * 1. Ingest document with status `INGESTED` + write `rag.document.ingested` to outbox
   * 2. Execute vector store indexing (`indexDocumentInVectorStore`)
   * 3. Only emit `rag.document.indexed` AFTER the vector store confirms chunk indexing
   * 4. If vector store indexing fails, emit `rag.document.failed`
   */
  public async ingestAndIndexRagDocumentEventDriven(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    docId?: string;
    title: string;
    source: string;
    content: string;
  }): Promise<{
    indexed: boolean;
    document: RagDocument;
    emittedEvents: EventType[];
    error?: string;
  }> {
    const auth = this.security.authorize(
      params.principal,
      'rag:ingest',
      params.workspaceId,
      'rag_document'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const operationId = `op-rag-${Date.now()}`;
    const traceId = `trc-rag-${Date.now()}`;
    const emittedEvents: EventType[] = [];

    const txIngest = this.outbox.executeWithOutbox(() => {
      const doc = this.rag.ingestDocument({
        docId: params.docId,
        workspaceId: params.workspaceId,
        title: params.title,
        source: params.source,
        content: params.content,
        deferIndexing: true,
      });

      const ingestedEvent = this.createEnvelope({
        eventType: 'rag.document.ingested',
        workspaceId: params.workspaceId,
        orderingKey: `${params.workspaceId}:rag:${doc.docId}`,
        operationId,
        traceId,
        actorUserId: params.principal.userId,
        payload: {
          docId: doc.docId,
          title: doc.title,
          source: doc.source,
          status: 'INGESTED',
        },
      });

      return {
        result: doc,
        events: [ingestedEvent],
      };
    });
    emittedEvents.push('rag.document.ingested');

    try {
      const indexResult = this.rag.indexDocumentInVectorStore(
        params.workspaceId,
        txIngest.result.docId
      );

      const indexedEvent = this.createEnvelope({
        eventType: 'rag.document.indexed',
        workspaceId: params.workspaceId,
        orderingKey: `${params.workspaceId}:rag:${txIngest.result.docId}`,
        operationId,
        traceId,
        actorUserId: params.principal.userId,
        payload: {
          docId: indexResult.doc.docId,
          title: indexResult.doc.title,
          chunkCount: indexResult.chunkCount,
          vectorStoreConfirmed: true,
        },
      });
      this.outbox.enqueueOutboxEvent(indexedEvent);
      emittedEvents.push('rag.document.indexed');
      await this.outboxPublisher.flushBatch(params.workspaceId);

      return {
        indexed: true,
        document: indexResult.doc,
        emittedEvents,
      };
    } catch (err: any) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      const failedEvent = this.createEnvelope({
        eventType: 'rag.document.failed',
        workspaceId: params.workspaceId,
        orderingKey: `${params.workspaceId}:rag:${txIngest.result.docId}`,
        operationId,
        traceId,
        actorUserId: params.principal.userId,
        payload: {
          docId: txIngest.result.docId,
          title: txIngest.result.title,
          vectorStoreConfirmed: false,
          error: errorMessage,
        },
      });
      this.outbox.enqueueOutboxEvent(failedEvent);
      emittedEvents.push('rag.document.failed');
      await this.outboxPublisher.flushBatch(params.workspaceId);

      const failedDoc = this.rag.getDocument(params.workspaceId, txIngest.result.docId)!;
      return {
        indexed: false,
        document: failedDoc,
        emittedEvents,
        error: errorMessage,
      };
    }
  }

  /**
   * Event-Driven Durable Memory Write with Superseding & Unapproved Stage Protection.
   */
  public async writeDurableMemoryEventDriven(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    category: AgentMemoryRecord['category'];
    key: string;
    content: string;
    sourceAgent: string;
    stageApproved?: boolean;
  }): Promise<{
    written: AgentMemoryRecord;
    supersededMemoryIds: string[];
    emittedEvents: EventType[];
  }> {
    const auth = this.security.authorize(
      params.principal,
      'memory:write',
      params.workspaceId,
      'agent_memory'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const operationId = `op-mem-${Date.now()}`;
    const traceId = `trc-mem-${Date.now()}`;
    const emittedEvents: EventType[] = [];

    const tx = this.outbox.executeWithOutbox(() => {
      const memOutcome = this.memory.writeMemory({
        workspaceId: params.workspaceId,
        category: params.category,
        key: params.key,
        content: params.content,
        sourceAgent: params.sourceAgent,
        stageApproved: params.stageApproved,
      });

      const events: EventEnvelope[] = [];
      if (memOutcome.supersededMemoryIds.length > 0) {
        events.push(
          this.createEnvelope({
            eventType: 'memory.superseded',
            workspaceId: params.workspaceId,
            orderingKey: `${params.workspaceId}:memory:${params.key}`,
            operationId,
            traceId,
            actorUserId: params.principal.userId,
            payload: {
              newMemoryId: memOutcome.written.memoryId,
              supersededMemoryIds: memOutcome.supersededMemoryIds,
              key: params.key,
              category: params.category,
            },
          })
        );
        emittedEvents.push('memory.superseded');
      }

      events.push(
        this.createEnvelope({
          eventType: 'memory.written',
          workspaceId: params.workspaceId,
          orderingKey: `${params.workspaceId}:memory:${params.key}`,
          operationId,
          traceId,
          actorUserId: params.principal.userId,
          payload: {
            memoryId: memOutcome.written.memoryId,
            key: params.key,
            category: params.category,
            sourceAgent: params.sourceAgent,
            workspaceIsolated: true,
          },
        })
      );
      emittedEvents.push('memory.written');

      return {
        result: memOutcome,
        events,
      };
    });

    await this.outboxPublisher.flushBatch(params.workspaceId);

    return {
      written: tx.result.written,
      supersededMemoryIds: tx.result.supersededMemoryIds,
      emittedEvents,
    };
  }

  public getRuntimeStatus(workspaceId: string = 'real') {
    const health = this.eventBus.getHealth(workspaceId);
    const metrics = this.eventBus.getMetrics(workspaceId);
    const consumers = this.eventBus.getConsumerManager().listConsumers();
    const outboxRecords = this.outbox.listOutboxRecords({ workspaceId, limit: 30 });
    const recentDeliveries = this.eventBus.listDeliveredEvents(workspaceId, 30);
    const deadLetters = this.eventBus.listDeadLetters(workspaceId);
    const asyncJobs = this.coordinator.listJobs(workspaceId, 30);

    return {
      workspaceId,
      health,
      metrics,
      consumers: consumers.map((c) => ({
        consumerId: c.consumerId,
        name: c.name,
        description: c.description,
        state: c.state,
        eventTypes: c.subscription.eventTypes,
        concurrencyLimit: c.subscription.concurrencyLimit,
        activeInFlightCount: c.activeInFlightCount,
        processedCount: c.processedCount,
        failedCount: c.failedCount,
        deadLetteredCount: c.deadLetteredCount,
        lastProcessedAt: c.lastProcessedAt,
        lastError: c.lastError,
      })),
      outboxRecords,
      recentDeliveries,
      deadLetters,
      asyncJobs,
      integrations: this.integrations.getIntegrationSummary(workspaceId),
      executionLoop: this.execution.getExecutionLoopSummary(workspaceId),
      traces: globalObservability.listSpans(workspaceId, 25),
      generatedAt: new Date().toISOString(),
    };
  }
}

let defaultEventRuntime: EventDrivenRuntime | null = null;

export function getDefaultEventRuntime(): EventDrivenRuntime {
  if (!defaultEventRuntime) {
    defaultEventRuntime = new EventDrivenRuntime();
  }
  return defaultEventRuntime;
}
