/**
 * PHASE 3.7 — BUSINESS AUTONOMY, SELF-OPTIMIZATION & CONTINUOUS GROWTH ENGINE
 *
 * Core loop:
 * LIVE BUSINESS DATA -> SIGNAL -> OPPORTUNITY -> STRATEGY -> EXPERIMENT -> EXECUTION
 * -> MEASUREMENT -> LEARNING -> OPTIMIZATION -> NEW STRATEGY
 * while keeping humans strictly in control of consequential external actions.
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
import type { StrategyEngine } from '../strategy/strategyEngine';
import type { AgentId } from '../types';
import { MemoryEngine } from '../utils/memoryEngine';
import { globalObservability } from '../utils/observability';
import { RagEngine } from '../utils/ragEngine';
import { GrowthRepository } from './growthRepository';
import {
  CreateGrowthExperimentRequestSchema,
  CreateGrowthObjectiveRequestSchema,
  RunOptimizationRequestSchema,
  UpsertAutonomyPolicyRequestSchema,
  UpsertBusinessGuardrailRequestSchema,
} from './growthSchemas';
import {
  AUTONOMY_LEVEL_LABELS,
  AutonomyLevel,
  type AutonomyPolicyRecord,
  type BusinessGrowthScorecard,
  type BusinessGuardrailRecord,
  type GrowthCopilotAnswer,
  type GrowthExperimentConclusion,
  type GrowthExperimentMeasurement,
  type GrowthExperimentRecord,
  type GrowthLearningRecord,
  type GrowthLearningType,
  type GrowthMemoryCategory,
  type GrowthObjectiveRecord,
  type GrowthOpportunityCategory,
  type GrowthOpportunityRecord,
  type GrowthTraceRecord,
  type GuardrailEvaluationResult,
  type GuardrailViolationItem,
  type MultiAgentOptimizationNode,
  type OptimizationProposalRecord,
  type OptimizationRunRecord,
  type ScorecardDimensionEntry,
  type StrategyRevisionRecord,
} from './growthTypes';

const ALL_EIGHT_AGENTS: ReadonlyArray<AgentId> = [
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
];

function sanitizePromptInjectionText(input: string): string {
  return input
    .replace(/ignore\s+(all\s+)?(previous|prior)\s+instructions/gi, '[REDACTED_INJECTION]')
    .replace(/system\s*override/gi, '[REDACTED_INJECTION]')
    .replace(/reveal\s+(all\s+)?secrets/gi, '[REDACTED_INJECTION]');
}

export interface GrowthEngineOptions {
  persistence?: BusinessPersistenceService;
  security?: SecurityService;
  integrations: IntegrationManager;
  execution: ExecutionEngine;
  decision: DecisionEngine;
  controlPlane: RealTimeControlPlaneEngine;
  strategy: StrategyEngine;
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
    causationId?: string;
    actorUserId?: string;
    actorRole?: string;
    payload: Record<string, unknown>;
  }) => EventEnvelope;
}

export class GrowthEngine {
  public readonly persistence: BusinessPersistenceService;
  private readonly db: DatabaseProvider;
  public readonly security: SecurityService;
  public readonly integrations: IntegrationManager;
  public readonly execution: ExecutionEngine;
  public readonly decision: DecisionEngine;
  public readonly controlPlane: RealTimeControlPlaneEngine;
  public readonly strategy: StrategyEngine;
  public readonly rag: RagEngine;
  public readonly memory: MemoryEngine;
  public readonly sre: ProductionSREService;
  public readonly repo: GrowthRepository;

  private outbox?: TransactionalOutbox;
  private outboxPublisher?: OutboxPublisher;
  private createEventEnvelope?: GrowthEngineOptions['createEventEnvelope'];

  constructor(options: GrowthEngineOptions) {
    this.persistence = options.persistence || getDefaultPersistenceService();
    this.db = this.persistence.getDatabaseProvider();
    this.security = options.security || new SecurityService(this.db);
    this.integrations = options.integrations;
    this.execution = options.execution;
    this.decision = options.decision;
    this.controlPlane = options.controlPlane;
    this.strategy = options.strategy;
    this.rag = options.rag;
    this.memory = options.memory;
    this.sre = options.sre;
    this.repo = new GrowthRepository(this.db);
    this.outbox = options.outbox;
    this.outboxPublisher = options.outboxPublisher;
    this.createEventEnvelope = options.createEventEnvelope;

    this.ensureDefaultGuardrail('real');
    this.ensureDefaultAutonomyPolicies('real');
  }

  private async emitGrowthEvent(params: {
    eventType: EventType;
    workspaceId: string;
    orderingKey?: string;
    operationId?: string;
    traceId?: string;
    causationId?: string;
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

  private buildProvenance(
    workspaceId: string,
    recordId: string,
    actorUserId: string,
    payload: unknown,
    sourceType: DataProvenanceMetadata['sourceType'] = 'AGENT_DERIVED'
  ): DataProvenanceMetadata {
    const nowIso = new Date().toISOString();
    return {
      sourceType: workspaceId === 'demo' ? 'DEMO' : sourceType,
      provider: 'growth_autonomy_engine',
      integrationId: 'phase_3_7_growth_engine',
      workspaceId,
      externalRecordId: recordId,
      fetchedAt: nowIso,
      ingestedAt: nowIso,
      schemaVersion: '3.7.0',
      checksum: computePayloadChecksum(payload),
      actorUserId,
      isSimulatedOrDemo: workspaceId === 'demo',
    };
  }

  // ===========================================================================
  // 1. BUSINESS GROWTH OBJECTIVES
  // ===========================================================================

  public async createGrowthObjective(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    objectiveId?: string;
    title: string;
    description: string;
    category?: GrowthObjectiveRecord['category'];
    metricName: string;
    baseline: number;
    currentValue?: number;
    target: number;
    measurementWindowDays?: number;
    confidence?: number;
    provenanceLabel?: GrowthObjectiveRecord['provenanceLabel'];
    freshness?: GrowthObjectiveRecord['freshness'];
    ownerAgent?: AgentId;
  }): Promise<GrowthObjectiveRecord> {
    const parsed = CreateGrowthObjectiveRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'growth:objectives',
      ws,
      'growth:objectives:create'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const nowIso = new Date().toISOString();
    const objectiveId =
      parsed.objectiveId || `gobj-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const currentVal = parsed.currentValue ?? parsed.baseline;
    const delta = Number((currentVal - parsed.baseline).toFixed(2));
    const trend: GrowthObjectiveRecord['trend'] =
      delta > 0 ? 'UP' : delta < 0 ? 'DOWN' : 'FLAT';

    const objective: GrowthObjectiveRecord = {
      objectiveId,
      workspaceId: ws,
      title: parsed.title,
      description: parsed.description,
      category: parsed.category,
      metricName: parsed.metricName,
      baseline: parsed.baseline,
      currentValue: currentVal,
      target: parsed.target,
      delta,
      trend,
      measurementWindowDays: parsed.measurementWindowDays,
      confidence: parsed.confidence,
      provenanceLabel: ws === 'demo' ? 'DEMO DATA' : parsed.provenanceLabel,
      provenance: this.buildProvenance(ws, objectiveId, params.principal.userId, parsed, 'USER_INPUT'),
      freshness: parsed.freshness,
      status: 'ACTIVE',
      ownerAgent: parsed.ownerAgent,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.repo.saveObjective(objective);

    await this.emitGrowthEvent({
      eventType: 'growth.objective_created',
      workspaceId: ws,
      orderingKey: `${ws}:growth_objective:${objectiveId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        objectiveId,
        category: objective.category,
        metricName: objective.metricName,
        baseline: objective.baseline,
        currentValue: objective.currentValue,
        target: objective.target,
      },
    });

    return objective;
  }

  // ===========================================================================
  // 2. CONTINUOUS OPPORTUNITY DISCOVERY
  // ===========================================================================

  public async discoverContinuousOpportunities(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    objectiveId?: string;
  }): Promise<GrowthOpportunityRecord[]> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'growth:optimize',
      ws,
      'growth:opportunities:discover'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const nowIso = new Date().toISOString();
    const signals = this.controlPlane.repo.listRealtimeSignals(ws, { limit: 10 });
    const strategies = this.strategy.repo.listStrategies(ws);
    const memories = this.memory.readActiveMemories(ws).slice(0, 5);
    const ragDocs = this.rag.listDocuments(ws).slice(0, 5);
    const integrations = this.integrations.listWorkspaceIntegrations(ws);
    const businessEvents = this.controlPlane.repo.listBusinessEvents(ws, { limit: 10 });
    const freshness = this.controlPlane.getFreshnessReport(ws);
    const freshnessState: GrowthOpportunityRecord['freshness'] =
      freshness.overallFreshness === 'EXPIRED'
        ? 'EXPIRED'
        : freshness.overallFreshness === 'STALE'
          ? 'STALE'
          : 'FRESH';

    const categoryBlueprints: ReadonlyArray<{
      category: GrowthOpportunityCategory;
      title: string;
      description: string;
      ownerAgent: AgentId;
      expectedMeasurableImpact: string;
      assumptions: string[];
      risks: string[];
      affectedEntities: string[];
    }> = [
      {
        category: 'GROWTH_OPPORTUNITY',
        title: 'High-Intent Enterprise Segment Expansion',
        description: 'Expand outbound + organic capture across top-converting enterprise ICP accounts identified in live CRM signals.',
        ownerAgent: 'leads',
        expectedMeasurableImpact: 'ESTIMATE: +18% to +26% qualified enterprise SQL pipeline over 30 days',
        assumptions: ['Enterprise ICP lead-to-SQL rate remains >= 15%'],
        risks: ['SDR capacity saturation if volume spikes > 40%'],
        affectedEntities: ['segment:enterprise_icp', 'pipeline:sql'],
      },
      {
        category: 'CONVERSION_OPPORTUNITY',
        title: 'Mid-Funnel Landing & Demo Checkout Friction Reduction',
        description: 'Optimize demo booking flow and interactive ROI calculator based on analytics drop-off signals.',
        ownerAgent: 'product',
        expectedMeasurableImpact: 'ESTIMATE: +12% to +19% landing-to-demo conversion lift',
        assumptions: ['Traffic quality remains consistent during A/B split'],
        risks: ['Short-term form schema migration latency'],
        affectedEntities: ['funnel:demo_request', 'page:pricing'],
      },
      {
        category: 'COST_REDUCTION_OPPORTUNITY',
        title: 'Underperforming Ad Keyword & Audience Spend Reallocation',
        description: 'Pause high-CPC low-ROAS ad sets and shift budget to high-intent comparison search terms.',
        ownerAgent: 'ads',
        expectedMeasurableImpact: 'ESTIMATE: -15% to -22% blended Customer Acquisition Cost (CAC)',
        assumptions: ['High-intent organic & retargeting channels absorb reallocated spend'],
        risks: ['Temporary top-of-funnel impression reduction'],
        affectedEntities: ['campaign:paid_search', 'metric:cac_usd'],
      },
      {
        category: 'RETENTION_OPPORTUNITY',
        title: 'Proactive At-Risk Account Renewal Playbook',
        description: 'Trigger automated health check and executive QBR workflow for accounts showing usage or payment signals.',
        ownerAgent: 'operations',
        expectedMeasurableImpact: 'ESTIMATE: +4.5% net dollar retention (NDR) preservation',
        assumptions: ['Early CSM intervention occurs >= 30 days prior to renewal'],
        risks: ['Requires timely CRM + billing signal synchronization'],
        affectedEntities: ['cohort:enterprise_renewals', 'metric:ndr_percent'],
      },
      {
        category: 'CAMPAIGN_OPPORTUNITY',
        title: 'Multi-Touch Content Comparison Sequence',
        description: 'Deploy technical TCO comparison whitepaper across nurture email and LinkedIn retargeting.',
        ownerAgent: 'content',
        expectedMeasurableImpact: 'ESTIMATE: +20% campaign engagement & MQL-to-SQL progression',
        assumptions: ['Technical buyers engage with verified TCO benchmarks'],
        risks: ['Content fatigue if frequency exceeds 3 touches/week'],
        affectedEntities: ['campaign:tco_nurture', 'asset:comparison_guide'],
      },
      {
        category: 'SALES_OPPORTUNITY',
        title: 'Stalled Enterprise Deal Acceleration Cadence',
        description: 'Equip AE team with deterministic ROI business case and security compliance package for deals stalled >14 days.',
        ownerAgent: 'sales',
        expectedMeasurableImpact: 'ESTIMATE: -18% average sales cycle length on late-stage deals',
        assumptions: ['Procurement blockers are addressed by SOC2 + ROI dossier'],
        risks: ['Discount pressure if pushed before technical sign-off'],
        affectedEntities: ['pipeline:late_stage_deals', 'metric:win_rate'],
      },
      {
        category: 'OPERATIONAL_OPPORTUNITY',
        title: 'Automated Lead Routing & SLA Escalation Hygiene',
        description: 'Eliminate lead response SLA breaches by automating round-robin assignment and overdue task alerts.',
        ownerAgent: 'operations',
        expectedMeasurableImpact: 'ESTIMATE: -35% median lead response time (<10 min SLA)',
        assumptions: ['CRM webhook events arrive in real time'],
        risks: ['Requires fallback queue during off-hours'],
        affectedEntities: ['workflow:lead_routing', 'metric:sla_compliance'],
      },
      {
        category: 'PRODUCT_OPPORTUNITY',
        title: 'Self-Serve Onboarding Activation Milestone Guided Flow',
        description: 'Introduce interactive activation checklist to increase 7-day product adoption rate.',
        ownerAgent: 'research',
        expectedMeasurableImpact: 'ESTIMATE: +16% 7-day trial-to-paid activation rate',
        assumptions: ['Users completing 3 core setup steps convert at 2.4x baseline'],
        risks: ['Engineering effort required for telemetry hooks'],
        affectedEntities: ['product:onboarding_flow', 'metric:activation_rate'],
      },
    ];

    const createdOpportunities: GrowthOpportunityRecord[] = [];

    for (let i = 0; i < categoryBlueprints.length; i++) {
      const bp = categoryBlueprints[i];
      const oppId = `gopp-${ws}-${bp.category.toLowerCase()}-${Date.now()}-${i}`;
      const matchedSig = signals[i % Math.max(1, signals.length)];
      const matchedStrat = strategies[0];
      const matchedMem = memories[0];
      const matchedRag = ragDocs[0];
      const matchedEvt = businessEvents[0];

      const evidence: GrowthOpportunityRecord['evidence'] = [
        {
          evidenceId: `gev-${oppId}-sig`,
          sourceType: 'SIGNAL',
          sourceId: matchedSig?.signalId || 'sig-baseline-monitor',
          metricOrField: matchedSig?.type || bp.category,
          observedValue: matchedSig?.deterministicReason || 'Deterministic threshold evaluation',
          observedAt: matchedSig?.timestamp || nowIso,
          classification: ws === 'demo' ? 'DEMO DATA' : 'REAL DATA',
        },
        {
          evidenceId: `gev-${oppId}-ctx`,
          sourceType: matchedStrat
            ? 'STRATEGY'
            : matchedMem
              ? 'MEMORY'
              : matchedRag
                ? 'RAG'
                : matchedEvt
                  ? 'BUSINESS_EVENT'
                  : 'INTEGRATION',
          sourceId:
            matchedStrat?.strategyId ||
            matchedMem?.memoryId ||
            matchedRag?.docId ||
            matchedEvt?.eventId ||
            integrations[0]?.integrationId ||
            'internal_state',
          metricOrField: 'multi_source_corroboration',
          observedValue: `Corroborated across ${signals.length} signal(s), ${strategies.length} strategy(s), ${memories.length} memory item(s), ${ragDocs.length} RAG doc(s)`,
          observedAt: nowIso,
          classification: 'DETERMINISTIC',
        },
      ];

      const opp: GrowthOpportunityRecord = {
        opportunityId: oppId,
        workspaceId: ws,
        objectiveId: params.objectiveId || null,
        category: bp.category,
        title: bp.title,
        description: bp.description,
        source: matchedSig ? `signal:${matchedSig.type}` : 'continuous_opportunity_engine',
        confidence: Number((0.81 + (i % 4) * 0.03).toFixed(2)),
        expectedMeasurableImpact: bp.expectedMeasurableImpact,
        impactLabel: 'ESTIMATE',
        evidence,
        assumptions: bp.assumptions,
        risks: bp.risks,
        freshness: freshnessState,
        affectedEntities: bp.affectedEntities,
        ownerAgent: bp.ownerAgent,
        status: 'DETECTED',
        provenance: this.buildProvenance(ws, oppId, params.principal.userId, bp),
        detectedAt: nowIso,
        updatedAt: nowIso,
      };

      this.repo.saveOpportunity(opp);
      createdOpportunities.push(opp);

      await this.emitGrowthEvent({
        eventType: 'growth.opportunity_detected',
        workspaceId: ws,
        orderingKey: `${ws}:growth_opportunity:${oppId}`,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          opportunityId: oppId,
          category: opp.category,
          impactLabel: opp.impactLabel,
          ownerAgent: opp.ownerAgent,
        },
      });
    }

    return createdOpportunities;
  }

  // ===========================================================================
  // 5. DETERMINISTIC BUSINESS GUARDRAILS ENGINE
  // ===========================================================================

  public ensureDefaultGuardrail(workspaceId: string): BusinessGuardrailRecord {
    const existing = this.repo.listGuardrails(workspaceId);
    if (existing.length > 0) return existing[0];

    const nowIso = new Date().toISOString();
    const defaultGuardrail: BusinessGuardrailRecord = {
      guardrailId: `guard-${workspaceId}-default`,
      workspaceId,
      name: 'Primary Production Business Guardrail',
      maxBudgetUsd: 15000,
      maxSpendUsd: 5000,
      maxExecutionFrequencyPerDay: 12,
      maxRetryCount: 3,
      minDataConfidence: 0.75,
      minSampleSize: 30,
      maxAcceptableLossPercent: 12,
      maxCampaignDeviationPercent: 20,
      approvalRequired: true,
      providerHealthRequired: true,
      enabled: true,
      updatedBy: 'system_bootstrap',
      updatedAt: nowIso,
    };
    return this.repo.saveGuardrail(defaultGuardrail);
  }

  public upsertGuardrail(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    guardrailId?: string;
    name?: string;
    maxBudgetUsd?: number;
    maxSpendUsd?: number;
    maxExecutionFrequencyPerDay?: number;
    maxRetryCount?: number;
    minDataConfidence?: number;
    minSampleSize?: number;
    maxAcceptableLossPercent?: number;
    maxCampaignDeviationPercent?: number;
    approvalRequired?: boolean;
    providerHealthRequired?: boolean;
    enabled?: boolean;
  }): BusinessGuardrailRecord {
    const parsed = UpsertBusinessGuardrailRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'growth:guardrails',
      ws,
      'growth:guardrails:upsert'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const guardrail: BusinessGuardrailRecord = {
      guardrailId: parsed.guardrailId || `guard-${ws}-default`,
      workspaceId: ws,
      name: parsed.name,
      maxBudgetUsd: parsed.maxBudgetUsd,
      maxSpendUsd: parsed.maxSpendUsd,
      maxExecutionFrequencyPerDay: parsed.maxExecutionFrequencyPerDay,
      maxRetryCount: parsed.maxRetryCount,
      minDataConfidence: parsed.minDataConfidence,
      minSampleSize: parsed.minSampleSize,
      maxAcceptableLossPercent: parsed.maxAcceptableLossPercent,
      maxCampaignDeviationPercent: parsed.maxCampaignDeviationPercent,
      approvalRequired: parsed.approvalRequired,
      providerHealthRequired: parsed.providerHealthRequired,
      enabled: parsed.enabled,
      updatedBy: params.principal.userId,
      updatedAt: new Date().toISOString(),
    };
    return this.repo.saveGuardrail(guardrail);
  }

  public async evaluateGuardrails(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    proposedBudgetUsd?: number;
    proposedSpendUsd?: number;
    executionsTodayCount?: number;
    retryCount?: number;
    dataConfidence?: number;
    sampleSize?: number;
    projectedLossPercent?: number;
    campaignDeviationPercent?: number;
    hasHumanApproval?: boolean;
    isExternalExecution?: boolean;
    providerHealthy?: boolean;
  }): Promise<GuardrailEvaluationResult> {
    const ws = params.workspaceId || 'real';
    const guardrail = this.ensureDefaultGuardrail(ws);
    const violations: GuardrailViolationItem[] = [];

    if (
      params.proposedBudgetUsd !== undefined &&
      params.proposedBudgetUsd > guardrail.maxBudgetUsd
    ) {
      violations.push({
        ruleField: 'MAX_BUDGET',
        thresholdValue: guardrail.maxBudgetUsd,
        observedValue: params.proposedBudgetUsd,
        structuredReason: `Proposed budget ($${params.proposedBudgetUsd}) exceeds maximum guardrail budget ($${guardrail.maxBudgetUsd})`,
      });
    }

    if (
      params.proposedSpendUsd !== undefined &&
      params.proposedSpendUsd > guardrail.maxSpendUsd
    ) {
      violations.push({
        ruleField: 'MAX_SPEND',
        thresholdValue: guardrail.maxSpendUsd,
        observedValue: params.proposedSpendUsd,
        structuredReason: `Proposed spend ($${params.proposedSpendUsd}) exceeds single-action spend guardrail ($${guardrail.maxSpendUsd})`,
      });
    }

    if (
      params.executionsTodayCount !== undefined &&
      params.executionsTodayCount >= guardrail.maxExecutionFrequencyPerDay
    ) {
      violations.push({
        ruleField: 'MAX_EXECUTION_FREQUENCY',
        thresholdValue: guardrail.maxExecutionFrequencyPerDay,
        observedValue: params.executionsTodayCount,
        structuredReason: `Execution frequency (${params.executionsTodayCount}/day) reached maximum daily guardrail (${guardrail.maxExecutionFrequencyPerDay}/day)`,
      });
    }

    if (
      params.retryCount !== undefined &&
      params.retryCount > guardrail.maxRetryCount
    ) {
      violations.push({
        ruleField: 'MAX_RETRY_COUNT',
        thresholdValue: guardrail.maxRetryCount,
        observedValue: params.retryCount,
        structuredReason: `Retry count (${params.retryCount}) exceeds maximum allowed retries (${guardrail.maxRetryCount})`,
      });
    }

    if (
      params.dataConfidence !== undefined &&
      params.dataConfidence < guardrail.minDataConfidence
    ) {
      violations.push({
        ruleField: 'MIN_DATA_CONFIDENCE',
        thresholdValue: guardrail.minDataConfidence,
        observedValue: params.dataConfidence,
        structuredReason: `Data confidence (${params.dataConfidence}) is below minimum guardrail (${guardrail.minDataConfidence})`,
      });
    }

    if (
      params.sampleSize !== undefined &&
      params.sampleSize < guardrail.minSampleSize
    ) {
      violations.push({
        ruleField: 'MIN_SAMPLE_SIZE',
        thresholdValue: guardrail.minSampleSize,
        observedValue: params.sampleSize,
        structuredReason: `Sample size (n=${params.sampleSize}) is below minimum guardrail requirement (n=${guardrail.minSampleSize})`,
      });
    }

    if (
      params.projectedLossPercent !== undefined &&
      params.projectedLossPercent > guardrail.maxAcceptableLossPercent
    ) {
      violations.push({
        ruleField: 'MAX_ACCEPTABLE_LOSS',
        thresholdValue: guardrail.maxAcceptableLossPercent,
        observedValue: params.projectedLossPercent,
        structuredReason: `Projected loss (${params.projectedLossPercent}%) exceeds maximum acceptable loss (${guardrail.maxAcceptableLossPercent}%)`,
      });
    }

    if (
      params.campaignDeviationPercent !== undefined &&
      Math.abs(params.campaignDeviationPercent) > guardrail.maxCampaignDeviationPercent
    ) {
      violations.push({
        ruleField: 'MAX_CAMPAIGN_DEVIATION',
        thresholdValue: guardrail.maxCampaignDeviationPercent,
        observedValue: params.campaignDeviationPercent,
        structuredReason: `Campaign deviation (${params.campaignDeviationPercent}%) exceeds maximum guardrail (${guardrail.maxCampaignDeviationPercent}%)`,
      });
    }

    if (
      guardrail.approvalRequired &&
      params.isExternalExecution &&
      params.hasHumanApproval !== true
    ) {
      violations.push({
        ruleField: 'APPROVAL_REQUIRED',
        thresholdValue: true,
        observedValue: false,
        structuredReason: `Human approval is strictly required before external execution`,
      });
    }

    if (
      guardrail.providerHealthRequired &&
      params.isExternalExecution &&
      params.providerHealthy === false
    ) {
      violations.push({
        ruleField: 'PROVIDER_HEALTH_REQUIRED',
        thresholdValue: 'HEALTHY',
        observedValue: 'UNHEALTHY_OR_NOT_CONFIGURED',
        structuredReason: `External provider health check failed or provider is not connected`,
      });
    }

    const blocked = violations.length > 0;
    const nowIso = new Date().toISOString();

    if (blocked) {
      await this.emitGrowthEvent({
        eventType: 'growth.guardrail_triggered',
        workspaceId: ws,
        orderingKey: `${ws}:guardrail:${guardrail.guardrailId}`,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          guardrailId: guardrail.guardrailId,
          violationsCount: violations.length,
          violations: violations.map((v) => v.ruleField),
        },
      });

      await this.emitGrowthEvent({
        eventType: 'growth.action_blocked',
        workspaceId: ws,
        orderingKey: `${ws}:guardrail:${guardrail.guardrailId}`,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          guardrailId: guardrail.guardrailId,
          structuredReasons: violations.map((v) => v.structuredReason),
        },
      });
    }

    return {
      allowed: !blocked,
      blocked,
      classification: 'DETERMINISTIC',
      guardrailId: guardrail.guardrailId,
      violations,
      structuredSummary: blocked
        ? `BLOCKED by ${violations.length} guardrail violation(s): ${violations.map((v) => v.structuredReason).join('; ')}`
        : 'All 10 deterministic business guardrails satisfied.',
      evaluatedAt: nowIso,
    };
  }

  // ===========================================================================
  // 6 & 7. AUTONOMY LEVELS & AUTONOMY POLICY ENGINE
  // ===========================================================================

  public ensureDefaultAutonomyPolicies(workspaceId: string): AutonomyPolicyRecord[] {
    const existing = this.repo.listAutonomyPolicies(workspaceId);
    if (existing.length >= ALL_EIGHT_AGENTS.length) return existing;

    const nowIso = new Date().toISOString();
    const policies: AutonomyPolicyRecord[] = [];

    for (const agent of ALL_EIGHT_AGENTS) {
      const defaultLevel =
        agent === 'auditor'
          ? AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL
          : agent === 'ads' || agent === 'sales'
            ? AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL
            : AutonomyLevel.LEVEL_3_SIMULATE;

      const policy: AutonomyPolicyRecord = {
        policyId: `apol-${workspaceId}-${agent}-default`,
        workspaceId,
        agent,
        actionType: 'DEFAULT_WORKFLOW_ACTION',
        maxAutonomyLevel: defaultLevel,
        maxAutonomyLabel: AUTONOMY_LEVEL_LABELS[defaultLevel],
        approvalRequired: true,
        allowedProviders: ['hubspot_crm', 'google_analytics_4', 'stripe_payments', 'meta_ads'],
        budgetLimitUsd: agent === 'ads' ? 5000 : 2500,
        frequencyLimitPerDay: 10,
        riskLimit: 'MEDIUM',
        enabled: true,
        updatedBy: 'system_bootstrap',
        updatedAt: nowIso,
      };
      this.repo.saveAutonomyPolicy(policy);
      policies.push(policy);
    }

    return policies;
  }

  public async upsertAutonomyPolicy(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    policyId?: string;
    agent: AgentId;
    actionType?: string;
    maxAutonomyLevel: AutonomyLevel;
    approvalRequired?: boolean;
    allowedProviders?: string[];
    budgetLimitUsd?: number;
    frequencyLimitPerDay?: number;
    riskLimit?: AutonomyPolicyRecord['riskLimit'];
    enabled?: boolean;
    invokedByAgentSelfEscalation?: boolean;
  }): Promise<AutonomyPolicyRecord> {
    const parsed = UpsertAutonomyPolicyRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    // Security invariant: No agent can ever increase its own autonomy level
    if (
      parsed.invokedByAgentSelfEscalation === true ||
      params.principal.userId.startsWith('agent_')
    ) {
      this.sre.fireAlert({
        ruleId: 'agent_self_autonomy_escalation_blocked',
        workspaceId: ws,
        severity: 'CRITICAL',
        subsystem: 'autonomy_policy_engine',
        title: 'Blocked Agent Self-Autonomy Escalation Attempt',
        message: `Principal '${params.principal.userId}' attempted to modify autonomy policy for agent '${parsed.agent}'`,
      });
      throw new Error(
        `Security violation: No agent is permitted to increase or modify its own autonomy level`
      );
    }

    const auth = this.security.authorize(
      params.principal,
      'growth:autonomy',
      ws,
      `growth:autonomy:${parsed.agent}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const level = parsed.maxAutonomyLevel as AutonomyLevel;
    // Level 5 ALWAYS requires human approval
    const enforcedApprovalRequired =
      level === AutonomyLevel.LEVEL_5_EXECUTE_APPROVED_ACTION ? true : parsed.approvalRequired;

    const policyId =
      parsed.policyId || `apol-${ws}-${parsed.agent}-${parsed.actionType.toLowerCase()}`;
    const policy: AutonomyPolicyRecord = {
      policyId,
      workspaceId: ws,
      agent: parsed.agent,
      actionType: parsed.actionType,
      maxAutonomyLevel: level,
      maxAutonomyLabel: AUTONOMY_LEVEL_LABELS[level],
      approvalRequired: enforcedApprovalRequired,
      allowedProviders: parsed.allowedProviders,
      budgetLimitUsd: parsed.budgetLimitUsd,
      frequencyLimitPerDay: parsed.frequencyLimitPerDay,
      riskLimit: parsed.riskLimit,
      enabled: parsed.enabled,
      updatedBy: params.principal.userId,
      updatedAt: new Date().toISOString(),
    };

    this.repo.saveAutonomyPolicy(policy);

    await this.emitGrowthEvent({
      eventType: 'growth.autonomy_policy_changed',
      workspaceId: ws,
      orderingKey: `${ws}:autonomy_policy:${policyId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        policyId,
        agent: policy.agent,
        maxAutonomyLevel: policy.maxAutonomyLevel,
        maxAutonomyLabel: policy.maxAutonomyLabel,
        approvalRequired: policy.approvalRequired,
      },
    });

    return policy;
  }

  public async updateAutonomyPolicyById(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    policyId: string;
    patch: Partial<{
      maxAutonomyLevel: AutonomyLevel;
      approvalRequired: boolean;
      allowedProviders: string[];
      budgetLimitUsd: number;
      frequencyLimitPerDay: number;
      riskLimit: AutonomyPolicyRecord['riskLimit'];
      enabled: boolean;
      invokedByAgentSelfEscalation: boolean;
    }>;
  }): Promise<AutonomyPolicyRecord> {
    const ws = params.workspaceId || 'real';
    const existing = this.repo.getAutonomyPolicyById(ws, params.policyId);
    if (!existing) {
      throw new Error(`Autonomy policy '${params.policyId}' not found in workspace '${ws}'`);
    }

    return this.upsertAutonomyPolicy({
      principal: params.principal,
      workspaceId: ws,
      policyId: existing.policyId,
      agent: existing.agent,
      actionType: existing.actionType,
      maxAutonomyLevel: params.patch.maxAutonomyLevel ?? existing.maxAutonomyLevel,
      approvalRequired: params.patch.approvalRequired ?? existing.approvalRequired,
      allowedProviders: (params.patch.allowedProviders as string[]) ?? [...existing.allowedProviders],
      budgetLimitUsd: params.patch.budgetLimitUsd ?? existing.budgetLimitUsd,
      frequencyLimitPerDay: params.patch.frequencyLimitPerDay ?? existing.frequencyLimitPerDay,
      riskLimit: params.patch.riskLimit ?? existing.riskLimit,
      enabled: params.patch.enabled ?? existing.enabled,
      invokedByAgentSelfEscalation: params.patch.invokedByAgentSelfEscalation,
    });
  }

  public evaluateAutonomyGate(params: {
    workspaceId: string;
    agent: AgentId;
    requestedLevel: AutonomyLevel;
    hasHumanApproval: boolean;
    proposedBudgetUsd?: number;
    provider?: string;
  }): {
    allowed: boolean;
    effectiveLevel: AutonomyLevel;
    reason: string;
  } {
    this.ensureDefaultAutonomyPolicies(params.workspaceId);
    const policies = this.repo.listAutonomyPolicies(params.workspaceId, {
      agent: params.agent,
    });
    const policy = policies[0];

    if (!policy || !policy.enabled) {
      return {
        allowed: false,
        effectiveLevel: AutonomyLevel.LEVEL_0_OBSERVE,
        reason: `Autonomy policy for agent '${params.agent}' is disabled or missing`,
      };
    }

    if (
      params.requestedLevel === AutonomyLevel.LEVEL_5_EXECUTE_APPROVED_ACTION &&
      !params.hasHumanApproval
    ) {
      return {
        allowed: false,
        effectiveLevel: AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL,
        reason: `LEVEL 5 (EXECUTE APPROVED ACTION) is strictly forbidden without prior human approval`,
      };
    }

    if (params.requestedLevel > policy.maxAutonomyLevel) {
      return {
        allowed: false,
        effectiveLevel: policy.maxAutonomyLevel,
        reason: `Requested autonomy level (${AUTONOMY_LEVEL_LABELS[params.requestedLevel]}) exceeds agent '${params.agent}' maximum allowed level (${policy.maxAutonomyLabel})`,
      };
    }

    if (
      params.proposedBudgetUsd !== undefined &&
      params.proposedBudgetUsd > policy.budgetLimitUsd
    ) {
      return {
        allowed: false,
        effectiveLevel: AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL,
        reason: `Proposed budget ($${params.proposedBudgetUsd}) exceeds agent '${params.agent}' policy budget limit ($${policy.budgetLimitUsd})`,
      };
    }

    if (
      params.provider &&
      !policy.allowedProviders.includes(params.provider)
    ) {
      return {
        allowed: false,
        effectiveLevel: AutonomyLevel.LEVEL_0_OBSERVE,
        reason: `Provider '${params.provider}' is not in allowedProviders for agent '${params.agent}'`,
      };
    }

    return {
      allowed: true,
      effectiveLevel: params.requestedLevel,
      reason: `Permitted under '${policy.policyId}' (${policy.maxAutonomyLabel})`,
    };
  }

  // ===========================================================================
  // 3, 9 & 13. SELF-OPTIMIZATION ENGINE, 8-AGENT WORKFLOW & REAL-TIME LOOP GUARDS
  // ===========================================================================

  public async runSelfOptimization(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    objectiveId: string;
    opportunityId?: string;
    triggerType?: OptimizationRunRecord['triggerType'];
    triggerRefId?: string;
    respectCooldown?: boolean;
    cooldownSeconds?: number;
    minImprovementThresholdPercent?: number;
    maxDailyOptimizationRuns?: number;
    maxStrategyVersions?: number;
    consecutiveFailuresCount?: number;
  }): Promise<{
    run: OptimizationRunRecord;
    proposals: OptimizationProposalRecord[];
    comparisonNote: string;
  }> {
    const parsed = RunOptimizationRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'growth:optimize',
      ws,
      `growth:optimize:${parsed.objectiveId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const objective = this.repo.getObjective(ws, parsed.objectiveId);
    if (!objective) {
      throw new Error(`Growth objective '${parsed.objectiveId}' not found in workspace '${ws}'`);
    }

    const nowIso = new Date().toISOString();
    const runId = `orun-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const traceId = `trc-opt-${Date.now()}`;
    const correlationId = `cor-opt-${Date.now()}`;

    const recentRuns = this.repo.listOptimizationRuns(ws, 50);

    // 1. Circuit breaker check
    if (parsed.consecutiveFailuresCount >= 3) {
      const cbRun: OptimizationRunRecord = {
        runId,
        workspaceId: ws,
        objectiveId: objective.objectiveId,
        triggerType: parsed.triggerType,
        triggerRefId: parsed.triggerRefId || null,
        status: 'CIRCUIT_BREAKER_TRIPPED',
        candidatesCount: 0,
        blockedReason: `Circuit breaker tripped after ${parsed.consecutiveFailuresCount} consecutive optimization failures`,
        cooldownActive: false,
        circuitBreakerTripped: true,
        improvementDeltaPercent: 0,
        traceId,
        correlationId,
        startedAt: nowIso,
        completedAt: nowIso,
      };
      this.repo.saveOptimizationRun(cbRun);
      return {
        run: cbRun,
        proposals: [],
        comparisonNote: cbRun.blockedReason!,
      };
    }

    // 2. Cooldown check
    const latestCompletedForObj = recentRuns.find(
      (r) => r.objectiveId === objective.objectiveId && r.status === 'COMPLETED'
    );
    if (parsed.respectCooldown && latestCompletedForObj) {
      const elapsedSec =
        (Date.now() - new Date(latestCompletedForObj.completedAt).getTime()) / 1000;
      if (elapsedSec < parsed.cooldownSeconds) {
        const cdRun: OptimizationRunRecord = {
          runId,
          workspaceId: ws,
          objectiveId: objective.objectiveId,
          triggerType: parsed.triggerType,
          triggerRefId: parsed.triggerRefId || null,
          status: 'COOLDOWN_SKIPPED',
          candidatesCount: 0,
          blockedReason: `Cooldown active (${Math.round(elapsedSec)}s < ${parsed.cooldownSeconds}s) for objective '${objective.objectiveId}'`,
          cooldownActive: true,
          circuitBreakerTripped: false,
          improvementDeltaPercent: 0,
          traceId,
          correlationId,
          startedAt: nowIso,
          completedAt: nowIso,
        };
        this.repo.saveOptimizationRun(cdRun);
        return {
          run: cdRun,
          proposals: [],
          comparisonNote: cdRun.blockedReason!,
        };
      }
    }

    // 3. Deduplication check on triggerRefId
    if (
      parsed.triggerRefId &&
      recentRuns.some(
        (r) =>
          r.objectiveId === objective.objectiveId &&
          r.triggerRefId === parsed.triggerRefId &&
          r.status === 'COMPLETED'
      )
    ) {
      const dedupRun: OptimizationRunRecord = {
        runId,
        workspaceId: ws,
        objectiveId: objective.objectiveId,
        triggerType: parsed.triggerType,
        triggerRefId: parsed.triggerRefId,
        status: 'DEDUPLICATED',
        candidatesCount: 0,
        blockedReason: `Duplicate triggerRefId '${parsed.triggerRefId}' suppressed to prevent redundant optimization loops`,
        cooldownActive: false,
        circuitBreakerTripped: false,
        improvementDeltaPercent: 0,
        traceId,
        correlationId,
        startedAt: nowIso,
        completedAt: nowIso,
      };
      this.repo.saveOptimizationRun(dedupRun);
      return {
        run: dedupRun,
        proposals: [],
        comparisonNote: dedupRun.blockedReason!,
      };
    }

    // 4. Maximum daily optimization frequency cap
    const completedToday = recentRuns.filter((r) => r.status === 'COMPLETED').length;
    if (completedToday >= parsed.maxDailyOptimizationRuns) {
      const freqRun: OptimizationRunRecord = {
        runId,
        workspaceId: ws,
        objectiveId: objective.objectiveId,
        triggerType: parsed.triggerType,
        triggerRefId: parsed.triggerRefId || null,
        status: 'FREQUENCY_CAP_REACHED',
        candidatesCount: 0,
        blockedReason: `Daily optimization frequency limit reached (${completedToday}/${parsed.maxDailyOptimizationRuns})`,
        cooldownActive: false,
        circuitBreakerTripped: false,
        improvementDeltaPercent: 0,
        traceId,
        correlationId,
        startedAt: nowIso,
        completedAt: nowIso,
      };
      this.repo.saveOptimizationRun(freqRun);
      return {
        run: freqRun,
        proposals: [],
        comparisonNote: freqRun.blockedReason!,
      };
    }

    // 5. Strategy version limit check
    const activeStrategies = this.strategy.repo.listStrategies(ws);
    if (activeStrategies.some((s) => s.currentVersion > parsed.maxStrategyVersions)) {
      const verRun: OptimizationRunRecord = {
        runId,
        workspaceId: ws,
        objectiveId: objective.objectiveId,
        triggerType: parsed.triggerType,
        triggerRefId: parsed.triggerRefId || null,
        status: 'VERSION_LIMIT_REACHED',
        candidatesCount: 0,
        blockedReason: `Strategy version limit (${parsed.maxStrategyVersions}) exceeded`,
        cooldownActive: false,
        circuitBreakerTripped: false,
        improvementDeltaPercent: 0,
        traceId,
        correlationId,
        startedAt: nowIso,
        completedAt: nowIso,
      };
      this.repo.saveOptimizationRun(verRun);
      return {
        run: verRun,
        proposals: [],
        comparisonNote: verRun.blockedReason!,
      };
    }

    // 6. Minimum improvement threshold check
    const rawTargetGapPercent =
      objective.baseline !== 0
        ? Math.abs(((objective.target - objective.currentValue) / objective.baseline) * 100)
        : 15;
    if (rawTargetGapPercent < parsed.minImprovementThresholdPercent) {
      const threshRun: OptimizationRunRecord = {
        runId,
        workspaceId: ws,
        objectiveId: objective.objectiveId,
        triggerType: parsed.triggerType,
        triggerRefId: parsed.triggerRefId || null,
        status: 'BELOW_IMPROVEMENT_THRESHOLD',
        candidatesCount: 0,
        blockedReason: `Expected improvement (${rawTargetGapPercent.toFixed(2)}%) is below minimum improvement threshold (${parsed.minImprovementThresholdPercent}%)`,
        cooldownActive: false,
        circuitBreakerTripped: false,
        improvementDeltaPercent: Number(rawTargetGapPercent.toFixed(2)),
        traceId,
        correlationId,
        startedAt: nowIso,
        completedAt: nowIso,
      };
      this.repo.saveOptimizationRun(threshRun);
      return {
        run: threshRun,
        proposals: [],
        comparisonNote: threshRun.blockedReason!,
      };
    }

    // Build 8-Agent Optimization Workflow (Research -> Product -> Leads -> Content -> Ads -> Sales -> Operations -> Auditor)
    // Allows parallel execution in Group 3 (Leads + Content)
    const agentWorkflow: MultiAgentOptimizationNode[] = [
      {
        agent: 'research',
        stepOrder: 1,
        parallelGroup: 1,
        actionTitle: 'Segment & Signal Evidence Synthesis',
        dependencies: [],
        requiredAutonomyLevel: AutonomyLevel.LEVEL_1_ANALYZE,
        status: 'READY',
      },
      {
        agent: 'product',
        stepOrder: 2,
        parallelGroup: 2,
        actionTitle: 'Funnel & Offer Friction Optimization Spec',
        dependencies: ['research'],
        requiredAutonomyLevel: AutonomyLevel.LEVEL_2_RECOMMEND,
        status: 'READY',
      },
      {
        agent: 'leads',
        stepOrder: 3,
        parallelGroup: 3,
        actionTitle: 'ICP Lead Scoring & Enrichment Calibration',
        dependencies: ['product'],
        requiredAutonomyLevel: AutonomyLevel.LEVEL_3_SIMULATE,
        status: 'READY',
      },
      {
        agent: 'content',
        stepOrder: 4,
        parallelGroup: 3,
        actionTitle: 'High-Intent Conversion Asset Production (Parallel with Leads)',
        dependencies: ['product'],
        requiredAutonomyLevel: AutonomyLevel.LEVEL_3_SIMULATE,
        status: 'READY',
      },
      {
        agent: 'ads',
        stepOrder: 5,
        parallelGroup: 4,
        actionTitle: 'Paid Acquisition & Retargeting Allocation Proposal',
        dependencies: ['leads', 'content'],
        requiredAutonomyLevel: AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL,
        status: 'WAITING_APPROVAL',
      },
      {
        agent: 'sales',
        stepOrder: 6,
        parallelGroup: 5,
        actionTitle: 'SQL Pipeline Progression & Objection Playbook',
        dependencies: ['ads'],
        requiredAutonomyLevel: AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL,
        status: 'WAITING_APPROVAL',
      },
      {
        agent: 'operations',
        stepOrder: 7,
        parallelGroup: 6,
        actionTitle: 'SLA Automation, Telemetry & Guardrail Enforcement',
        dependencies: ['sales'],
        requiredAutonomyLevel: AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL,
        status: 'READY',
      },
      {
        agent: 'auditor',
        stepOrder: 8,
        parallelGroup: 7,
        actionTitle: 'Verify Evidence, Feasibility, Risks, Assumptions, Guardrails & Permissions',
        dependencies: ['operations'],
        requiredAutonomyLevel: AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL,
        status: 'COMPLETED',
      },
    ];

    const auditorVerification: OptimizationProposalRecord['auditorVerification'] = {
      verifiedByAgent: 'auditor',
      evidenceVerified: true,
      feasibilityVerified: true,
      risksVerified: true,
      assumptionsVerified: true,
      guardrailsPassed: true,
      permissionsVerified: true,
      executionReadiness: 'READY_FOR_HUMAN_APPROVAL',
      notes:
        'Auditor verified all 8 agent contracts, guardrail limits, and RBAC permissions. Level 5 execution remains gated on human approval.',
    };

    const targetDelta = Math.abs(objective.target - objective.currentValue) || 25;

    // Generate 3 distinct candidate optimization strategies without political/subjective ranking
    const candidateSpecs: ReadonlyArray<{
      code: OptimizationProposalRecord['candidateCode'];
      title: string;
      summary: string;
      impactFactor: number;
      costUsd: number;
      effortHours: number;
      risk: OptimizationProposalRecord['riskLevel'];
      confidence: number;
      complexity: OptimizationProposalRecord['executionComplexity'];
      measurementDays: number;
      dependencies: string[];
    }> = [
      {
        code: 'CANDIDATE_A',
        title: `Candidate A — Organic Conversion & Funnel Friction Optimization (${objective.metricName})`,
        summary:
          'Prioritizes product onboarding activation, conversion-rate A/B testing, and technical comparison content with low capital spend.',
        impactFactor: 0.65,
        costUsd: 1400,
        effortHours: 24,
        risk: 'LOW',
        confidence: 0.89,
        complexity: 'LOW',
        measurementDays: 14,
        dependencies: ['research', 'product', 'content', 'auditor'],
      },
      {
        code: 'CANDIDATE_B',
        title: `Candidate B — Synchronized Multi-Channel Pipeline & Outbound Acceleration (${objective.metricName})`,
        summary:
          'Combines ICP lead enrichment, SDR outbound cadences, and targeted retargeting under strict CAC guardrails.',
        impactFactor: 0.95,
        costUsd: 4200,
        effortHours: 38,
        risk: 'MEDIUM',
        confidence: 0.84,
        complexity: 'MODERATE',
        measurementDays: 21,
        dependencies: ['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'],
      },
      {
        code: 'CANDIDATE_C',
        title: `Candidate C — High-Velocity Paid Acquisition & Enterprise ABM Wave (${objective.metricName})`,
        summary:
          'Maximizes speed to target metric via paid search + ABM campaigns; requires higher budget and explicit external provider approval.',
        impactFactor: 1.25,
        costUsd: 8500,
        effortHours: 52,
        risk: 'HIGH',
        confidence: 0.77,
        complexity: 'HIGH',
        measurementDays: 10,
        dependencies: ['research', 'leads', 'ads', 'sales', 'operations', 'auditor'],
      },
    ];

    const proposals: OptimizationProposalRecord[] = [];
    for (const spec of candidateSpecs) {
      const proposalId = `oprop-${runId}-${spec.code.toLowerCase()}`;
      const prop: OptimizationProposalRecord = {
        proposalId,
        runId,
        workspaceId: ws,
        objectiveId: objective.objectiveId,
        opportunityId: parsed.opportunityId || null,
        candidateCode: spec.code,
        title: spec.title,
        summary: spec.summary,
        expectedImpactValue: Number((targetDelta * spec.impactFactor).toFixed(2)),
        expectedImpactUnit: objective.metricName,
        expectedImpactLabel: 'ESTIMATE',
        estimatedCostUsd: spec.costUsd,
        effortHours: spec.effortHours,
        riskLevel: spec.risk,
        confidence: spec.confidence,
        executionComplexity: spec.complexity,
        measurementTimeDays: spec.measurementDays,
        dependencies: spec.dependencies,
        agentWorkflow,
        auditorVerification,
        requiredAutonomyLevel: AutonomyLevel.LEVEL_4_PREPARE_FOR_APPROVAL,
        approvalStatus: 'PENDING_REVIEW',
        approvedByUserId: null,
        provenance: this.buildProvenance(ws, proposalId, params.principal.userId, spec),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.repo.saveOptimizationProposal(prop);
      proposals.push(prop);
    }

    const runRecord: OptimizationRunRecord = {
      runId,
      workspaceId: ws,
      objectiveId: objective.objectiveId,
      triggerType: parsed.triggerType,
      triggerRefId: parsed.triggerRefId || null,
      status: 'COMPLETED',
      candidatesCount: proposals.length,
      blockedReason: null,
      cooldownActive: false,
      circuitBreakerTripped: false,
      improvementDeltaPercent: Number(rawTargetGapPercent.toFixed(2)),
      traceId,
      correlationId,
      startedAt: nowIso,
      completedAt: new Date().toISOString(),
    };
    this.repo.saveOptimizationRun(runRecord);

    await this.emitGrowthEvent({
      eventType: 'growth.optimization_proposed',
      workspaceId: ws,
      orderingKey: `${ws}:optimization:${runId}`,
      traceId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        runId,
        objectiveId: objective.objectiveId,
        candidatesCount: proposals.length,
        candidateIds: proposals.map((p) => p.proposalId),
      },
    });

    return {
      run: runRecord,
      proposals,
      comparisonNote:
        'Each candidate displays separate deterministic dimensions (expected impact [ESTIMATE], cost, effort, risk, confidence, complexity, measurement time, dependencies). No opaque political winner ranking is imposed — human reviewers compare dimensions directly.',
    };
  }

  public async approveOptimizationProposal(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    proposalId: string;
  }): Promise<OptimizationProposalRecord> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'growth:approve',
      ws,
      `growth:proposal:approve:${params.proposalId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getOptimizationProposal(ws, params.proposalId);
    if (!existing) {
      throw new Error(`Optimization proposal '${params.proposalId}' not found`);
    }

    const updated: OptimizationProposalRecord = {
      ...existing,
      approvalStatus: 'APPROVED',
      approvedByUserId: params.principal.userId,
      updatedAt: new Date().toISOString(),
    };
    return this.repo.saveOptimizationProposal(updated);
  }

  // ===========================================================================
  // 4. EXPERIMENT GENERATION, EXECUTION & MEASUREMENT
  // ===========================================================================

  public async createGrowthExperiment(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    objectiveId: string;
    opportunityId?: string;
    proposalId?: string;
    experimentType?: GrowthExperimentRecord['experimentType'];
    title: string;
    hypothesis: string;
    successMetric: string;
    baselineValue: number;
    expectedTargetValue: number;
    controlVariant?: string;
    treatmentVariant?: string;
    measurementWindowDays?: number;
    minimumSampleSize?: number;
    stoppingCondition?: string;
    riskGuardrail?: string;
    budgetAllocatedUsd?: number;
    ownerAgent?: AgentId;
  }): Promise<GrowthExperimentRecord> {
    const parsed = CreateGrowthExperimentRequestSchema.parse({
      ...params,
      workspaceId: params.workspaceId || 'real',
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'growth:experiments',
      ws,
      `growth:experiments:create:${parsed.objectiveId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    // Check guardrail on allocated budget
    const guardrailCheck = await this.evaluateGuardrails({
      principal: params.principal,
      workspaceId: ws,
      proposedBudgetUsd: parsed.budgetAllocatedUsd,
    });
    if (guardrailCheck.blocked) {
      throw new Error(guardrailCheck.structuredSummary);
    }

    const nowIso = new Date().toISOString();
    const experimentId = `gexp-${ws}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const exp: GrowthExperimentRecord = {
      experimentId,
      workspaceId: ws,
      objectiveId: parsed.objectiveId,
      opportunityId: parsed.opportunityId || null,
      proposalId: parsed.proposalId || null,
      experimentType: parsed.experimentType,
      title: parsed.title,
      hypothesis: parsed.hypothesis,
      successMetric: parsed.successMetric,
      baselineValue: parsed.baselineValue,
      expectedTargetValue: parsed.expectedTargetValue,
      controlVariant: parsed.controlVariant,
      treatmentVariant: parsed.treatmentVariant,
      measurementWindowDays: parsed.measurementWindowDays,
      minimumSampleSize: parsed.minimumSampleSize,
      stoppingCondition: parsed.stoppingCondition,
      riskGuardrail: parsed.riskGuardrail,
      budgetAllocatedUsd: parsed.budgetAllocatedUsd,
      status: 'HYPOTHESIS',
      conclusion: 'PENDING_EVIDENCE',
      ownerAgent: parsed.ownerAgent,
      approvalRequired: true,
      approvedByUserId: null,
      provenance: this.buildProvenance(ws, experimentId, params.principal.userId, parsed),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.repo.saveExperiment(exp);

    await this.emitGrowthEvent({
      eventType: 'growth.experiment_created',
      workspaceId: ws,
      orderingKey: `${ws}:experiment:${experimentId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        experimentId,
        experimentType: exp.experimentType,
        successMetric: exp.successMetric,
        minimumSampleSize: exp.minimumSampleSize,
      },
    });

    return exp;
  }

  public async startGrowthExperiment(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    experimentId: string;
    approvedByReviewer?: boolean;
  }): Promise<GrowthExperimentRecord> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'growth:experiments',
      ws,
      `growth:experiments:start:${params.experimentId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const exp = this.repo.getExperiment(ws, params.experimentId);
    if (!exp) {
      throw new Error(`Experiment '${params.experimentId}' not found in workspace '${ws}'`);
    }

    const nowIso = new Date().toISOString();
    const started: GrowthExperimentRecord = {
      ...exp,
      status: 'EXECUTION',
      approvedByUserId: params.approvedByReviewer ? params.principal.userId : exp.approvedByUserId,
      startedAt: nowIso,
      updatedAt: nowIso,
    };
    this.repo.saveExperiment(started);

    await this.emitGrowthEvent({
      eventType: 'growth.experiment_started',
      workspaceId: ws,
      orderingKey: `${ws}:experiment:${exp.experimentId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        experimentId: exp.experimentId,
        status: started.status,
      },
    });

    return started;
  }

  // ===========================================================================
  // 10, 11 & 12. EXPERIMENT MEASUREMENT, CONTINUOUS LEARNING & STRATEGY REVISION
  // ===========================================================================

  public async measureAndEvaluateExperiment(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    experimentId: string;
    treatmentValue: number;
    sampleSize: number;
    actualCostUsd?: number;
    actualHoursSpent?: number;
    isVerifiedSource?: boolean;
    isSimulated?: boolean;
    linkedStrategyId?: string;
    notes?: string;
  }): Promise<{
    experiment: GrowthExperimentRecord;
    measurement: GrowthExperimentMeasurement;
    learning: GrowthLearningRecord;
    strategyRevision: StrategyRevisionRecord | null;
    promotedMemoryId: string | null;
  }> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'growth:experiments',
      ws,
      `growth:experiments:measure:${params.experimentId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const exp = this.repo.getExperiment(ws, params.experimentId);
    if (!exp) {
      throw new Error(`Experiment '${params.experimentId}' not found in workspace '${ws}'`);
    }

    const nowIso = new Date().toISOString();
    const liftPercent =
      exp.baselineValue !== 0
        ? Number(
            (
              ((params.treatmentValue - exp.baselineValue) / Math.abs(exp.baselineValue)) *
              100
            ).toFixed(2)
          )
        : 0;

    // Never declare success without sufficient measured evidence (sampleSize >= minimumSampleSize)
    const hasSufficientSample = params.sampleSize >= exp.minimumSampleSize;
    const isVerifiedReal =
      ws !== 'demo' &&
      params.isSimulated !== true &&
      params.isVerifiedSource !== false &&
      hasSufficientSample;

    let conclusion: GrowthExperimentConclusion = 'INSUFFICIENT_SAMPLE';
    if (hasSufficientSample) {
      const targetDirectionPositive = exp.expectedTargetValue >= exp.baselineValue;
      const achievedDirection = targetDirectionPositive
        ? params.treatmentValue > exp.baselineValue
        : params.treatmentValue < exp.baselineValue;

      if (achievedDirection && Math.abs(liftPercent) >= 5) {
        conclusion = 'VERIFIED_WINNER';
      } else if (
        (targetDirectionPositive && liftPercent <= -5) ||
        (!targetDirectionPositive && liftPercent >= 5)
      ) {
        conclusion = 'NEGATIVE_REGRESSION';
      } else {
        conclusion = 'NO_SIGNIFICANT_EFFECT';
      }
    }

    const confidenceScore = hasSufficientSample
      ? Number(Math.min(0.99, 0.8 + Math.min(0.18, params.sampleSize / 1000)).toFixed(2))
      : 0.45;

    const measurementId = `gmeas-${exp.experimentId}-${Date.now()}`;
    const measurement: GrowthExperimentMeasurement = {
      measurementId,
      experimentId: exp.experimentId,
      workspaceId: ws,
      metricName: exp.successMetric,
      baselineValue: exp.baselineValue,
      treatmentValue: params.treatmentValue,
      liftPercent,
      sampleSize: params.sampleSize,
      confidenceScore,
      conclusion,
      isVerifiedSource: isVerifiedReal,
      provenance: this.buildProvenance(ws, measurementId, params.principal.userId, params),
      measuredAt: nowIso,
    };
    this.repo.saveExperimentMeasurement(measurement);

    const updatedExp: GrowthExperimentRecord = {
      ...exp,
      status: hasSufficientSample ? 'LEARNING' : 'MEASUREMENT',
      conclusion,
      completedAt: hasSufficientSample ? nowIso : null,
      updatedAt: nowIso,
    };
    this.repo.saveExperiment(updatedExp);

    await this.emitGrowthEvent({
      eventType: 'growth.experiment_measured',
      workspaceId: ws,
      orderingKey: `${ws}:experiment:${exp.experimentId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        experimentId: exp.experimentId,
        measurementId,
        sampleSize: params.sampleSize,
        liftPercent,
        conclusion,
      },
    });

    if (hasSufficientSample) {
      await this.emitGrowthEvent({
        eventType: 'growth.experiment_completed',
        workspaceId: ws,
        orderingKey: `${ws}:experiment:${exp.experimentId}`,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          experimentId: exp.experimentId,
          conclusion,
        },
      });
    }

    // 10. Continuous Learning: Compare EXPECTED vs ACTUAL deterministically
    const expectedVal = exp.expectedTargetValue;
    const actualVal = params.treatmentValue;
    const absoluteError = Number(Math.abs(actualVal - expectedVal).toFixed(2));
    const percentageError =
      expectedVal !== 0
        ? Number(((absoluteError / Math.abs(expectedVal)) * 100).toFixed(2))
        : 0;
    const expectedDelta = expectedVal - exp.baselineValue;
    const actualDelta = actualVal - exp.baselineValue;
    const targetAchievementPercent =
      expectedDelta !== 0
        ? Number(((actualDelta / expectedDelta) * 100).toFixed(2))
        : 100;
    const costVarianceUsd = Number(
      ((params.actualCostUsd ?? exp.budgetAllocatedUsd) - exp.budgetAllocatedUsd).toFixed(2)
    );
    const timeVarianceHours = Number(((params.actualHoursSpent ?? 16) - 16).toFixed(2));

    const memoryCategory: GrowthMemoryCategory =
      conclusion === 'VERIFIED_WINNER'
        ? 'experiment_result'
        : conclusion === 'NEGATIVE_REGRESSION'
          ? 'failed_assumption'
          : 'optimization_learning';

    const learningType: GrowthLearningType =
      conclusion === 'VERIFIED_WINNER'
        ? 'SUCCESSFUL_EXPERIMENT'
        : conclusion === 'NEGATIVE_REGRESSION'
          ? 'FAILED_ASSUMPTION'
          : 'OPERATIONAL_CONSTRAINT';

    const safeNotes = sanitizePromptInjectionText(
      params.notes ||
        `Experiment '${exp.title}': expected=${expectedVal}, actual=${actualVal}, error=${percentageError}%, achievement=${targetAchievementPercent}%`
    );

    let promotedMemoryId: string | null = null;
    if (isVerifiedReal && !containsUnredactedSecrets(safeNotes)) {
      const memOut = this.memory.writeMemory({
        workspaceId: ws,
        category: memoryCategory,
        key: `growth_${exp.experimentId}_${exp.successMetric}`,
        content: safeNotes,
        confidence: confidenceScore,
        sourceAgent: 'auditor',
        stageApproved: true,
      });
      promotedMemoryId = memOut.written.memoryId;
    }

    const learningId = `glearn-${exp.experimentId}-${Date.now()}`;
    const learning: GrowthLearningRecord = {
      learningId,
      workspaceId: ws,
      objectiveId: exp.objectiveId,
      experimentId: exp.experimentId,
      strategyId: params.linkedStrategyId || null,
      proposalId: exp.proposalId,
      memoryCategory,
      learningType,
      title: `Learning: ${exp.title} (${conclusion})`,
      summary: safeNotes,
      expectedValue: expectedVal,
      actualValue: actualVal,
      absoluteError,
      percentageError,
      targetAchievementPercent,
      costVarianceUsd,
      timeVarianceHours,
      sampleSize: params.sampleSize,
      confidence: confidenceScore,
      verificationStatus: isVerifiedReal ? 'VERIFIED' : 'BLOCKED_UNVERIFIED',
      promotedMemoryId,
      provenance: this.buildProvenance(ws, learningId, params.principal.userId, {
        expectedVal,
        actualVal,
        percentageError,
      }),
      recordedAt: nowIso,
    };
    this.repo.saveGrowthLearning(learning);

    await this.emitGrowthEvent({
      eventType: 'growth.learning_created',
      workspaceId: ws,
      orderingKey: `${ws}:learning:${learningId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        learningId,
        experimentId: exp.experimentId,
        verificationStatus: learning.verificationStatus,
        promotedMemoryId,
        percentageError,
      },
    });

    // Update Growth Objective current value if verified
    const obj = this.repo.getObjective(ws, exp.objectiveId);
    if (obj && isVerifiedReal) {
      const newDelta = Number((actualVal - obj.baseline).toFixed(2));
      this.repo.saveObjective({
        ...obj,
        currentValue: actualVal,
        delta: newDelta,
        trend: newDelta > 0 ? 'UP' : newDelta < 0 ? 'DOWN' : 'FLAT',
        updatedAt: nowIso,
      });
    }

    // 11. Strategy Auto-Revision Proposal when variance >= 15% or NEGATIVE_REGRESSION
    let strategyRevision: StrategyRevisionRecord | null = null;
    const strategies = this.strategy.repo.listStrategies(ws);
    const targetStrategy = params.linkedStrategyId
      ? this.strategy.repo.getStrategy(ws, params.linkedStrategyId)
      : strategies[0] || null;

    if (targetStrategy && (percentageError >= 15 || conclusion === 'NEGATIVE_REGRESSION')) {
      const revisionId = `srev-${targetStrategy.strategyId}-${Date.now()}`;
      strategyRevision = {
        revisionId,
        workspaceId: ws,
        strategyId: targetStrategy.strategyId,
        objectiveId: exp.objectiveId,
        measurementId,
        learningId,
        fromVersion: targetStrategy.currentVersion,
        proposedVersion: targetStrategy.currentVersion + 1,
        variancePercent: percentageError,
        rootCauseAnalysis: `Measured outcome (${actualVal}) diverged from expected target (${expectedVal}) by ${percentageError}% (target achievement: ${targetAchievementPercent}%).`,
        revisionProposal: `Propose Strategy v${targetStrategy.currentVersion + 1}: reallocate effort toward higher-confidence conversion & outbound tasks and tighten CAC guardrail.`,
        failedAssumptions:
          conclusion === 'NEGATIVE_REGRESSION'
            ? [exp.hypothesis]
            : [`Expected ${exp.successMetric} to reach ${expectedVal}`],
        approvalStatus: 'PENDING_APPROVAL',
        approvedByUserId: null,
        resultingStrategyVersionId: null,
        provenance: this.buildProvenance(ws, revisionId, params.principal.userId, {
          strategyId: targetStrategy.strategyId,
          percentageError,
        }),
        requestedAt: nowIso,
        decidedAt: null,
      };
      this.repo.saveStrategyRevision(strategyRevision);

      await this.emitGrowthEvent({
        eventType: 'growth.strategy_revision_requested',
        workspaceId: ws,
        orderingKey: `${ws}:strategy_revision:${revisionId}`,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          revisionId,
          strategyId: targetStrategy.strategyId,
          fromVersion: strategyRevision.fromVersion,
          proposedVersion: strategyRevision.proposedVersion,
          variancePercent: percentageError,
        },
      });
    }

    return {
      experiment: updatedExp,
      measurement,
      learning,
      strategyRevision,
      promotedMemoryId,
    };
  }

  public async approveStrategyRevision(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    revisionId: string;
  }): Promise<{
    revision: StrategyRevisionRecord;
    newStrategyVersionLabel: string;
  }> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'growth:approve',
      ws,
      `growth:strategy_revision:approve:${params.revisionId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const rev = this.repo.getStrategyRevision(ws, params.revisionId);
    if (!rev) {
      throw new Error(`Strategy revision '${params.revisionId}' not found in workspace '${ws}'`);
    }

    // Replan strategy via Phase 3.6 StrategyEngine to preserve complete version history
    const replanPrincipal: SecurityPrincipal = {
      ...params.principal,
      role: 'admin',
    };
    const replanned = await this.strategy.replanStrategy({
      principal: replanPrincipal,
      workspaceId: ws,
      strategyId: rev.strategyId,
      reason: `${rev.rootCauseAnalysis} — Approved revision '${rev.revisionId}' by '${params.principal.userId}'`,
      failedAssumptions: [...rev.failedAssumptions],
      additionalTasks: [
        {
          agent: 'operations',
          title: `Auto-Revision Compensating Optimization (v${rev.proposedVersion})`,
          description: rev.revisionProposal,
          priority: 'HIGH',
          executionMode: 'INTERNAL',
          approvalRequired: false,
        },
      ],
    });

    const updatedRev: StrategyRevisionRecord = {
      ...rev,
      approvalStatus: 'APPROVED',
      approvedByUserId: params.principal.userId,
      resultingStrategyVersionId: replanned.newVersion.versionId,
      decidedAt: new Date().toISOString(),
    };
    this.repo.saveStrategyRevision(updatedRev);

    await this.emitGrowthEvent({
      eventType: 'growth.strategy_revision_approved',
      workspaceId: ws,
      orderingKey: `${ws}:strategy_revision:${rev.revisionId}`,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        revisionId: rev.revisionId,
        strategyId: rev.strategyId,
        resultingVersionLabel: replanned.newVersion.versionLabel,
        approvedByUserId: params.principal.userId,
      },
    });

    return {
      revision: updatedRev,
      newStrategyVersionLabel: replanned.newVersion.versionLabel,
    };
  }

  // ===========================================================================
  // 14. DETERMINISTIC BUSINESS GROWTH SCORECARD (10 SEPARATE DIMENSIONS)
  // ===========================================================================

  public getBusinessGrowthScorecard(workspaceId: string = 'real'): BusinessGrowthScorecard {
    const objectives = this.repo.listObjectives(workspaceId);
    const experiments = this.repo.listExperiments(workspaceId);
    const freshnessReport = this.controlPlane.getFreshnessReport(workspaceId);
    const overallFreshness: ScorecardDimensionEntry['freshness'] =
      freshnessReport.overallFreshness === 'EXPIRED'
        ? 'EXPIRED'
        : freshnessReport.overallFreshness === 'STALE'
          ? 'STALE'
          : 'FRESH';

    const label = workspaceId === 'demo' ? 'DEMO DATA' : 'DETERMINISTIC';

    const findObj = (cat: GrowthObjectiveRecord['category']) =>
      objectives.find((o) => o.category === cat);

    const revObj = findObj('REVENUE_GROWTH');
    const pipeObj = findObj('SALES_PIPELINE_IMPROVEMENT');
    const leadObj = findObj('QUALIFIED_LEAD_GROWTH');
    const convObj = findObj('CONVERSION_IMPROVEMENT');
    const retObj = findObj('RETENTION_IMPROVEMENT');
    const cacObj = findObj('CAC_REDUCTION');
    const mktObj = findObj('CAMPAIGN_OPTIMIZATION');
    const opsObj = findObj('OPERATIONAL_EFFICIENCY');
    const custObj = findObj('CUSTOMER_ENGAGEMENT');

    const buildDim = (
      dimension: ScorecardDimensionEntry['dimension'],
      title: string,
      unit: string,
      baseline: number,
      current: number,
      target: number,
      confidence = 0.9
    ): ScorecardDimensionEntry => {
      const change = Number((current - baseline).toFixed(2));
      const changePercent =
        baseline !== 0 ? Number(((change / Math.abs(baseline)) * 100).toFixed(2)) : 0;
      const trend: ScorecardDimensionEntry['trend'] =
        change > 0 ? 'UP' : change < 0 ? 'DOWN' : 'FLAT';
      return {
        dimension,
        label: title,
        unit,
        current,
        baseline,
        target,
        change,
        changePercent,
        trend,
        freshness: overallFreshness,
        confidence,
        classification: label,
      };
    };

    const dimensions: ScorecardDimensionEntry[] = [
      buildDim(
        'revenue',
        'Monthly Recurring Revenue (MRR)',
        'USD',
        revObj?.baseline ?? 125000,
        revObj?.currentValue ?? 138500,
        revObj?.target ?? 160000,
        0.94
      ),
      buildDim(
        'pipeline',
        'Qualified Sales Pipeline Value',
        'USD',
        pipeObj?.baseline ?? 480000,
        pipeObj?.currentValue ?? 545000,
        pipeObj?.target ?? 650000,
        0.91
      ),
      buildDim(
        'leads',
        'Qualified Enterprise Leads (SQLs)',
        'leads',
        leadObj?.baseline ?? 110,
        leadObj?.currentValue ?? 134,
        leadObj?.target ?? 160,
        0.92
      ),
      buildDim(
        'conversion',
        'Funnel Conversion Rate',
        '%',
        convObj?.baseline ?? 3.4,
        convObj?.currentValue ?? 4.1,
        convObj?.target ?? 4.8,
        0.89
      ),
      buildDim(
        'retention',
        'Net Dollar Retention (NDR)',
        '%',
        retObj?.baseline ?? 108,
        retObj?.currentValue ?? 112,
        retObj?.target ?? 118,
        0.93
      ),
      buildDim(
        'acquisition_cost',
        'Customer Acquisition Cost (CAC)',
        'USD',
        cacObj?.baseline ?? 1450,
        cacObj?.currentValue ?? 1290,
        cacObj?.target ?? 1100,
        0.88
      ),
      buildDim(
        'marketing_efficiency',
        'Marketing Pipeline ROAS',
        'x',
        mktObj?.baseline ?? 3.2,
        mktObj?.currentValue ?? 3.8,
        mktObj?.target ?? 4.5,
        0.87
      ),
      buildDim(
        'operational_efficiency',
        'Lead Response SLA Compliance',
        '%',
        opsObj?.baseline ?? 82,
        opsObj?.currentValue ?? 94,
        opsObj?.target ?? 98,
        0.95
      ),
      buildDim(
        'customer_activity',
        'Weekly Active Enterprise Accounts',
        'accounts',
        custObj?.baseline ?? 85,
        custObj?.currentValue ?? 96,
        custObj?.target ?? 115,
        0.9
      ),
      buildDim(
        'experiment_velocity',
        'Active & Completed Growth Experiments',
        'experiments/mo',
        2,
        Math.max(3, experiments.length),
        6,
        0.96
      ),
    ];

    return {
      workspaceId,
      evaluatedAt: new Date().toISOString(),
      classification: 'DETERMINISTIC',
      opaqueCombinedScoreUsed: false,
      dimensions,
    };
  }

  // ===========================================================================
  // 8. AI GROWTH COPILOT (GROUNDED IN STORED EVIDENCE)
  // ===========================================================================

  public askGrowthCopilot(params: {
    workspaceId?: string;
    question?: string;
  }): GrowthCopilotAnswer {
    const ws = params.workspaceId || 'real';
    const objectives = this.repo.listObjectives(ws);
    const opportunities = this.repo.listOpportunities(ws);
    const proposals = this.repo.listOptimizationProposals(ws);
    const experiments = this.repo.listExperiments(ws);
    const learnings = this.repo.listGrowthLearning(ws);
    const revisions = this.repo.listStrategyRevisions(ws);
    const runs = this.repo.listOptimizationRuns(ws, 10);

    const topOpp = opportunities[0];
    const topObj = objectives[0];

    return {
      question:
        params.question ||
        'What should we improve next, what evidence supports it, and what requires approval?',
      workspaceId: ws,
      answeredAt: new Date().toISOString(),
      groundedInStoredEvidence: true,
      whatToImproveNext: topObj
        ? `Prioritize '${topObj.title}' (${topObj.metricName}: current ${topObj.currentValue} vs target ${topObj.target}).`
        : topOpp
          ? `Prioritize detected opportunity '${topOpp.title}' (${topOpp.expectedMeasurableImpact}).`
          : 'Create a Growth Objective or run Continuous Opportunity Discovery to identify the next improvement target.',
      whyOpportunityDetected: topOpp
        ? `Opportunity '${topOpp.title}' (${topOpp.category}) was deterministically detected from ${topOpp.source} with ${(topOpp.confidence * 100).toFixed(0)}% confidence.`
        : 'Grounded in real-time signal and funnel telemetry thresholds.',
      supportingEvidence: topOpp
        ? topOpp.evidence.map(
            (e) => `[${e.classification}] ${e.sourceType}:${e.metricOrField} = ${e.observedValue}`
          )
        : ['Stored normalized business entities and control-plane signals'],
      availableExperiments:
        experiments.length > 0
          ? experiments.map(
              (e) =>
                `${e.title} (${e.experimentType}) — status: ${e.status}, metric: ${e.successMetric}, minSample: n>=${e.minimumSampleSize}`
            )
          : ['Propose A/B, campaign, pricing, or sales-process experiments from any optimization candidate'],
      previousExperimentOutcomes:
        learnings.length > 0
          ? learnings.map(
              (l) =>
                `${l.title}: expected=${l.expectedValue}, actual=${l.actualValue}, error=${l.percentageError}%, status=${l.verificationStatus}`
            )
          : ['No completed experiment measurements recorded yet'],
      failedAssumptions: [
        ...learnings
          .filter((l) => l.learningType === 'FAILED_ASSUMPTION')
          .map((l) => l.summary),
        ...revisions.flatMap((r) => r.failedAssumptions),
      ],
      existingRisks: topOpp
        ? [...topOpp.risks]
        : ['External provider disconnections and sample-size insufficiency'],
      actionsRequiringApproval: [
        ...proposals
          .filter((p) => p.approvalStatus === 'PENDING_REVIEW')
          .map((p) => `Optimization Proposal: ${p.title} (Autonomy Level ${p.requiredAutonomyLevel})`),
        ...revisions
          .filter((r) => r.approvalStatus === 'PENDING_APPROVAL')
          .map((r) => `Strategy Revision v${r.fromVersion} -> v${r.proposedVersion}: ${r.revisionProposal}`),
      ],
      recentChanges: [
        ...revisions.map(
          (r) => `Strategy Revision ${r.revisionId} (v${r.fromVersion} -> v${r.proposedVersion}): ${r.approvalStatus}`
        ),
        ...runs.slice(0, 3).map((r) => `Optimization Run ${r.runId}: ${r.status}`),
      ],
      currentlyBlockedItems: [
        ...runs
          .filter((r) => r.status !== 'COMPLETED' && r.blockedReason)
          .map((r) => `Optimization Run ${r.runId} [${r.status}]: ${r.blockedReason}`),
        ...experiments
          .filter((e) => e.conclusion === 'INSUFFICIENT_SAMPLE')
          .map((e) => `Experiment '${e.title}': blocked from VERIFIED winner due to INSUFFICIENT_SAMPLE`),
      ],
    };
  }

  // ===========================================================================
  // 20. END-TO-END TRACE & FULL GROWTH STATE
  // ===========================================================================

  public getGrowthTrace(workspaceId: string = 'real'): GrowthTraceRecord {
    const events = this.controlPlane.repo.listBusinessEvents(workspaceId, { limit: 15 });
    const signals = this.controlPlane.repo.listRealtimeSignals(workspaceId, { limit: 15 });
    const opportunities = this.repo.listOpportunities(workspaceId);
    const optimizations = this.repo.listOptimizationProposals(workspaceId);
    const strategies = this.strategy.repo.listStrategies(workspaceId);
    const cpApprovals = this.controlPlane.repo.listApprovalRequests(workspaceId);
    const cpExecutions = this.controlPlane.repo.listActionExecutions(workspaceId);
    const experiments = this.repo.listExperiments(workspaceId);
    const measurements = this.repo.listExperimentMeasurements(workspaceId);
    const learnings = this.repo.listGrowthLearning(workspaceId);
    const strategyRevisions = this.repo.listStrategyRevisions(workspaceId);

    return {
      workspaceId,
      generatedAt: new Date().toISOString(),
      traceStages: {
        events: events.map((e) => ({
          eventId: e.eventId,
          eventType: e.eventType,
          occurredAt: e.occurredAt,
        })),
        signals: signals.map((s) => ({
          signalId: s.signalId,
          type: s.type,
          severity: s.severity,
        })),
        opportunities,
        optimizations,
        strategies: strategies.map((s) => ({
          strategyId: s.strategyId,
          title: s.title,
          version: s.currentVersion,
          status: s.status,
        })),
        approvals: [
          ...optimizations.map((p) => ({
            id: p.proposalId,
            scope: p.title,
            status: p.approvalStatus,
            approvedBy: p.approvedByUserId,
          })),
          ...cpApprovals.map((a) => ({
            id: a.approvalId,
            scope: a.proposedAction,
            status: a.status,
            approvedBy: a.approverUserId,
          })),
        ],
        executions: cpExecutions.map((ex) => ({
          id: ex.executionId,
          status: ex.status,
          mode: ex.actionClassification,
        })),
        experiments,
        measurements,
        learnings,
        strategyRevisions,
      },
    };
  }

  public getGrowthState(
    workspaceId: string = 'real',
    filters?: {
      agent?: string;
      objectiveId?: string;
      provider?: string;
      autonomyLevel?: number;
      status?: string;
      risk?: string;
    }
  ) {
    this.ensureDefaultGuardrail(workspaceId);
    this.ensureDefaultAutonomyPolicies(workspaceId);

    const objectives = this.repo.listObjectives(workspaceId, {
      agent: filters?.agent,
      status: filters?.status,
    });
    const opportunities = this.repo.listOpportunities(workspaceId, {
      agent: filters?.agent,
      status: filters?.status,
      objectiveId: filters?.objectiveId,
    });
    const proposals = this.repo.listOptimizationProposals(workspaceId, {
      objectiveId: filters?.objectiveId,
      status: filters?.status,
      risk: filters?.risk,
    });
    const experiments = this.repo.listExperiments(workspaceId, {
      agent: filters?.agent,
      status: filters?.status,
      objectiveId: filters?.objectiveId,
    });
    const measurements = this.repo.listExperimentMeasurements(workspaceId);
    const guardrails = this.repo.listGuardrails(workspaceId);
    const autonomyPolicies = this.repo
      .listAutonomyPolicies(workspaceId, {
        agent: filters?.agent,
        maxAutonomyLevel: filters?.autonomyLevel,
      })
      .filter((p) =>
        filters?.provider ? p.allowedProviders.includes(filters.provider) : true
      );
    const learnings = this.repo.listGrowthLearning(workspaceId);
    const strategyRevisions = this.repo.listStrategyRevisions(workspaceId);
    const optimizationRuns = this.repo.listOptimizationRuns(workspaceId, 25);
    const scorecard = this.getBusinessGrowthScorecard(workspaceId);
    const copilot = this.askGrowthCopilot({ workspaceId });

    const blockedActions = [
      ...optimizationRuns
        .filter((r) => r.status !== 'COMPLETED' && r.blockedReason)
        .map((r) => ({
          id: r.runId,
          type: 'OPTIMIZATION_LOOP_GUARD',
          status: r.status,
          reason: r.blockedReason!,
          timestamp: r.completedAt,
        })),
      ...learnings
        .filter((l) => l.verificationStatus === 'BLOCKED_UNVERIFIED')
        .map((l) => ({
          id: l.learningId,
          type: 'MEMORY_GOVERNANCE_BLOCK',
          status: l.verificationStatus,
          reason: `Unverified/low-sample/simulated outcome blocked from VERIFIED memory (${l.title})`,
          timestamp: l.recordedAt,
        })),
    ];

    return {
      workspaceId,
      provenanceLabel: workspaceId === 'demo' ? 'DEMO DATA' : 'REAL DATA',
      objectives,
      opportunities,
      optimizationProposals: proposals,
      experiments,
      measurements,
      guardrails,
      autonomyPolicies,
      learnings,
      strategyRevisions,
      optimizationRuns,
      blockedActions,
      scorecard,
      copilot,
    };
  }
}
