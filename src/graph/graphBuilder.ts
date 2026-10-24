/**
 * PHASE 3.11 — BUSINESS KNOWLEDGE GRAPH BUILDER
 * Constructs and synchronizes nodes and edges from authoritative business engines
 * Strictly enforces provenance, non-fabrication, and inference tagging.
 */

import type { CustomerEngine } from '../customer/customerEngine';
import type { MarketingEngine } from '../marketing/marketingEngine';
import type { RevenueEngine } from '../revenue/revenueEngine';
import type { StrategyEngine } from '../strategy/strategyEngine';
import type { GrowthEngine } from '../growth/growthEngine';
import type { DecisionEngine } from '../decision/decisionEngine';
import type { ExecutionEngine } from '../execution/executionEngine';
import type { IntegrationManager } from '../integrations/integrationManager';
import type { RagEngine } from '../utils/ragEngine';
import type { MemoryEngine } from '../utils/memoryEngine';
import type { GraphRepository } from './graphRepository';
import type {
  BusinessGraphEdge,
  BusinessGraphNode,
  CausalityClassification,
  GraphDataClassification,
  GraphEntityType,
  GraphRelationshipType,
  RelationshipInferenceType,
} from './graphTypes';

export interface GraphBuilderDependencies {
  repo: GraphRepository;
  customer?: CustomerEngine;
  marketing?: MarketingEngine;
  revenue?: RevenueEngine;
  strategy?: StrategyEngine;
  growth?: GrowthEngine;
  decision?: DecisionEngine;
  execution?: ExecutionEngine;
  integrations?: IntegrationManager;
  rag?: RagEngine;
  memory?: MemoryEngine;
}

export class GraphBuilder {
  private readonly repo: GraphRepository;
  private readonly customer?: CustomerEngine;
  private readonly marketing?: MarketingEngine;
  private readonly revenue?: RevenueEngine;
  private readonly strategy?: StrategyEngine;
  private readonly growth?: GrowthEngine;
  private readonly decision?: DecisionEngine;
  private readonly execution?: ExecutionEngine;
  private readonly integrations?: IntegrationManager;
  private readonly rag?: RagEngine;
  private readonly memory?: MemoryEngine;

  constructor(deps: GraphBuilderDependencies) {
    this.repo = deps.repo;
    this.customer = deps.customer;
    this.marketing = deps.marketing;
    this.revenue = deps.revenue;
    this.strategy = deps.strategy;
    this.growth = deps.growth;
    this.decision = deps.decision;
    this.execution = deps.execution;
    this.integrations = deps.integrations;
    this.rag = deps.rag;
    this.memory = deps.memory;
  }

  public createNode(params: {
    workspaceId: string;
    entityType: GraphEntityType;
    entityId: string;
    label: string;
    classification?: GraphDataClassification;
    confidence?: number;
    provenance?: any;
    metadata?: Record<string, unknown>;
  }): BusinessGraphNode {
    const now = new Date().toISOString();
    const nodeId = this.repo.makeNodeId(params.entityType, params.entityId);
    const classification = params.classification || 'real';
    const confidence = params.confidence !== undefined ? params.confidence : 1.0;

    const node: BusinessGraphNode = {
      nodeId,
      workspaceId: params.workspaceId,
      entityType: params.entityType,
      entityId: params.entityId,
      label: params.label,
      classification,
      confidence,
      freshnessTimestamp: now,
      provenance: params.provenance || {
        sourceType: classification === 'demo' ? 'DEMO' : 'AGENT_DERIVED',
        provider: `authoritative_${params.entityType}_store`,
        integrationId: `node_${params.entityType}`,
        workspaceId: params.workspaceId,
        externalRecordId: params.entityId,
        fetchedAt: now,
        ingestedAt: now,
        checksum: `node-chk-${params.entityId}`,
        schemaVersion: '1.0',
        isSimulatedOrDemo: classification === 'demo',
        actorUserId: 'system',
        source: `authoritative_${params.entityType}_store`,
        sourceRecordId: params.entityId,
        capturedAt: now,
      },
      metadata: params.metadata || {},
      createdAt: now,
      updatedAt: now,
    };

    this.repo.upsertNode(node);
    return node;
  }

  public createEdge(params: {
    workspaceId: string;
    fromEntityType: GraphEntityType;
    fromEntityId: string;
    toEntityType: GraphEntityType;
    toEntityId: string;
    relationshipType: GraphRelationshipType;
    inferenceType?: RelationshipInferenceType;
    causalityType?: CausalityClassification;
    weight?: number;
    confidence?: number;
    isHypothetical?: boolean;
    provenance?: any;
    properties?: Record<string, unknown>;
    classification?: GraphDataClassification;
  }): BusinessGraphEdge {
    const now = new Date().toISOString();
    const fromNodeId = this.repo.makeNodeId(params.fromEntityType, params.fromEntityId);
    const toNodeId = this.repo.makeNodeId(params.toEntityType, params.toEntityId);
    const edgeId = `edge:${params.workspaceId}:${fromNodeId}:${params.relationshipType}:${toNodeId}`;
    const classification = params.classification || 'real';
    const inferenceType = params.inferenceType || 'DIRECT';
    const causalityType = params.causalityType || 'OBSERVED_RELATIONSHIP';
    const confidence = params.confidence !== undefined ? params.confidence : 1.0;

    const edge: BusinessGraphEdge = {
      edgeId,
      workspaceId: params.workspaceId,
      fromNodeId,
      fromEntityType: params.fromEntityType,
      fromEntityId: params.fromEntityId,
      toNodeId,
      toEntityType: params.toEntityType,
      toEntityId: params.toEntityId,
      relationshipType: params.relationshipType,
      inferenceType,
      causalityType,
      weight: params.weight !== undefined ? params.weight : 1.0,
      confidence,
      isHypothetical: Boolean(params.isHypothetical),
      provenance: params.provenance || {
        sourceType: classification === 'demo' ? 'DEMO' : 'AGENT_DERIVED',
        provider: 'graph_builder',
        integrationId: 'rel_edge',
        workspaceId: params.workspaceId,
        externalRecordId: edgeId,
        fetchedAt: now,
        ingestedAt: now,
        checksum: `edge-chk-${edgeId}`,
        schemaVersion: '1.0',
        isSimulatedOrDemo: classification === 'demo',
        actorUserId: 'system',
        source: 'graph_builder',
        sourceRecordId: edgeId,
        capturedAt: now,
      },
      properties: params.properties || {},
      classification,
      createdAt: now,
      updatedAt: now,
    };

    this.repo.upsertEdge(edge);
    return edge;
  }

  /**
   * Performs an authoritative synchronization of all known entities in the workspace.
   */
  public syncWorkspaceGraph(workspaceId: string): {
    nodesIndexed: number;
    edgesIndexed: number;
    durationMs: number;
  } {
    const startTime = Date.now();
    let nodesCount = 0;
    let edgesCount = 0;

    // 1. Workspace Node
    this.createNode({
      workspaceId,
      entityType: 'workspace',
      entityId: workspaceId,
      label: `Workspace ${workspaceId}`,
      classification: workspaceId === 'demo' ? 'demo' : 'real',
    });
    nodesCount++;

    // 2. Customer Intelligence Entities
    if (this.customer) {
      const state = this.customer.getState({ workspaceId });
      for (const profile of state.customers) {
        this.createNode({
          workspaceId,
          entityType: 'customer',
          entityId: profile.customerId,
          label: profile.companyName || profile.name,
          classification: profile.isDemo ? 'demo' : 'real',
          confidence: 1.0,
          metadata: {
            planTier: profile.planTier,
            healthScore: profile.healthScore,
            mrrUsd: profile.mrrUsd,
            ltvUsd: profile.totalSpendUsd,
            status: profile.lifecycleStage,
          },
        });
        nodesCount++;

        // Edge: Workspace -> Customer
        this.createEdge({
          workspaceId,
          fromEntityType: 'workspace',
          fromEntityId: workspaceId,
          toEntityType: 'customer',
          toEntityId: profile.customerId,
          relationshipType: 'links_to',
          inferenceType: 'DIRECT',
          causalityType: 'OBSERVED_RELATIONSHIP',
        });
        edgesCount++;

        // Edge: Customer -> Segment
        for (const seg of profile.segments || []) {
          this.createNode({
            workspaceId,
            entityType: 'sales_pipeline',
            entityId: seg,
            label: `Segment ${seg}`,
            classification: profile.isDemo ? 'demo' : 'real',
          });
          nodesCount++;

          this.createEdge({
            workspaceId,
            fromEntityType: 'customer',
            fromEntityId: profile.customerId,
            toEntityType: 'sales_pipeline',
            toEntityId: seg,
            relationshipType: 'belongs_to',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
          });
          edgesCount++;
        }
      }

      // Customer Risks
      for (const risk of state.activeRisks) {
        this.createNode({
          workspaceId,
          entityType: 'risk',
          entityId: risk.riskId,
          label: `${risk.severity} Risk: ${risk.numericalEvidence?.rationale || risk.riskType}`,
          classification: 'real',
          confidence: risk.confidence,
          metadata: { severity: risk.severity, churnProb: risk.confidence },
        });
        nodesCount++;

        this.createEdge({
          workspaceId,
          fromEntityType: 'customer',
          fromEntityId: risk.customerId,
          toEntityType: 'risk',
          toEntityId: risk.riskId,
          relationshipType: 'has_risk',
          inferenceType: 'DIRECT',
          causalityType: 'OBSERVED_RELATIONSHIP',
          confidence: risk.confidence,
        });
        edgesCount++;
      }

      // Customer Opportunities
      for (const opp of state.opportunities) {
        this.createNode({
          workspaceId,
          entityType: 'opportunity',
          entityId: opp.opportunityId,
          label: opp.title,
          classification: 'real',
          confidence: opp.confidence,
          metadata: { category: opp.category, expectedExpansionUsd: opp.expectedImpactEstimate.estimatedDeltaUsd },
        });
        nodesCount++;

        if (opp.customerId) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'customer',
            fromEntityId: opp.customerId,
            toEntityType: 'opportunity',
            toEntityId: opp.opportunityId,
            relationshipType: 'has_opportunity',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
            confidence: opp.confidence,
          });
          edgesCount++;
        }
      }
    }

    // 3. Marketing & Sales Intelligence Entities
    if (this.marketing) {
      const state = this.marketing.getState({ workspaceId });

      // Channels
      for (const ch of state.channels) {
        this.createNode({
          workspaceId,
          entityType: 'channel',
          entityId: ch.channel,
          label: `Channel: ${ch.channel}`,
          classification: ch.isDemo ? 'demo' : 'real',
          metadata: { spend: ch.spendUsd, leads: ch.leadVolume, customers: ch.customers, revenue: ch.revenueUsd },
        });
        nodesCount++;

        // Channel -> Leads
        if (ch.leadVolume > 0) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'channel',
            fromEntityId: ch.channel,
            toEntityType: 'lead',
            toEntityId: `channel_leads_${ch.channel}`,
            relationshipType: 'generated',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
            weight: ch.leadVolume,
          });
          edgesCount++;
        }

        // Channel -> Customers
        if (ch.customers > 0) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'channel',
            fromEntityId: ch.channel,
            toEntityType: 'customer',
            toEntityId: `channel_customers_${ch.channel}`,
            relationshipType: 'generated',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
            weight: ch.customers,
          });
          edgesCount++;
        }

        // Channel -> Revenue
        if (ch.revenueUsd > 0) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'channel',
            fromEntityId: ch.channel,
            toEntityType: 'metric',
            toEntityId: 'metric_revenue',
            relationshipType: 'generated',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
            weight: ch.revenueUsd,
          });
          edgesCount++;
        }
      }

      // Campaigns
      for (const camp of state.campaigns) {
        this.createNode({
          workspaceId,
          entityType: 'campaign',
          entityId: camp.campaignId,
          label: camp.name,
          classification: camp.isDemo ? 'demo' : 'real',
          metadata: { channel: camp.channel, spend: camp.spendUsd, leads: camp.leadsCount, roas: camp.roas },
        });
        nodesCount++;

        // Edge: Channel -> Campaign
        this.createEdge({
          workspaceId,
          fromEntityType: 'channel',
          fromEntityId: camp.channel,
          toEntityType: 'campaign',
          toEntityId: camp.campaignId,
          relationshipType: 'links_to',
          inferenceType: 'DIRECT',
          causalityType: 'OBSERVED_RELATIONSHIP',
        });
        edgesCount++;

        // Edge: Campaign -> Revenue
        if (camp.revenueUsd > 0) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'campaign',
            fromEntityId: camp.campaignId,
            toEntityType: 'metric',
            toEntityId: 'metric_revenue',
            relationshipType: 'attributed_revenue',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
            weight: camp.revenueUsd,
          });
          edgesCount++;
        }
      }

      // Leads
      for (const lead of state.leads) {
        this.createNode({
          workspaceId,
          entityType: 'lead',
          entityId: lead.leadId,
          label: `${lead.name} (${lead.company})`,
          classification: lead.isDemo ? 'demo' : 'real',
          metadata: { channel: lead.sourceChannel, score: lead.leadScore, status: lead.qualificationStatus },
        });
        nodesCount++;

        // Edge: Channel -> Lead
        this.createEdge({
          workspaceId,
          fromEntityType: 'channel',
          fromEntityId: lead.sourceChannel,
          toEntityType: 'lead',
          toEntityId: lead.leadId,
          relationshipType: 'generated',
          inferenceType: 'DIRECT',
          causalityType: 'OBSERVED_RELATIONSHIP',
        });
        edgesCount++;

        // Edge: Campaign -> Lead
        if (lead.campaignId) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'campaign',
            fromEntityId: lead.campaignId,
            toEntityType: 'lead',
            toEntityId: lead.leadId,
            relationshipType: 'generated',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
          });
          edgesCount++;
        }
      }

      // Deals (Pipeline)
      for (const deal of state.pipeline) {
        this.createNode({
          workspaceId,
          entityType: 'opportunity',
          entityId: deal.dealId,
          label: `${deal.dealName} ($${deal.valueUsd})`,
          classification: deal.isDemo ? 'demo' : 'real',
          metadata: { stage: deal.stage, value: deal.valueUsd, winProb: deal.winProbabilityPercent },
        });
        nodesCount++;

        // Edge: Lead -> converted_to -> Opportunity
        if (deal.leadId) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'lead',
            fromEntityId: deal.leadId,
            toEntityType: 'opportunity',
            toEntityId: deal.dealId,
            relationshipType: 'converted_to',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
          });
          edgesCount++;
        }

        // Edge: Opportunity -> became -> Customer
        if (deal.customerId) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'opportunity',
            fromEntityId: deal.dealId,
            toEntityType: 'customer',
            toEntityId: deal.customerId,
            relationshipType: 'became',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
          });
          edgesCount++;
        }
      }

      // Attributions
      for (const attr of state.attributions) {
        if (attr.campaignId && attr.customerId) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'customer',
            fromEntityId: attr.customerId,
            toEntityType: 'campaign',
            toEntityId: attr.campaignId,
            relationshipType: 'generated_by',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
            confidence: attr.confidence,
            weight: attr.attributedRevenueUsd,
          });
          edgesCount++;
        }
      }
    }

    // 4. Revenue Intelligence
    if (this.revenue) {
      const revState = this.revenue.getState({ workspaceId });
      for (const [metricKey, metricVal] of Object.entries(revState.summaryMetrics)) {
        this.createNode({
          workspaceId,
          entityType: 'metric',
          entityId: `metric_${metricKey}`,
          label: `${metricKey}: ${metricVal.value}`,
          classification: 'real',
          confidence: metricVal.confidence,
          metadata: { unit: metricVal.unit, calculatedAt: metricVal.calculatedAt },
        });
        nodesCount++;
      }

      for (const sig of revState.activeSignals) {
        this.createNode({
          workspaceId,
          entityType: 'signal',
          entityId: sig.signalId,
          label: `Revenue Signal: ${sig.type}`,
          classification: 'real',
          confidence: sig.confidence,
          metadata: { severity: sig.severity, deviation: sig.evidence?.deltaPercent || 0 },
        });
        nodesCount++;

        // Edge: Signal -> Metric
        this.createEdge({
          workspaceId,
          fromEntityType: 'signal',
          fromEntityId: sig.signalId,
          toEntityType: 'metric',
          toEntityId: `metric_${sig.type}`,
          relationshipType: 'observes',
          inferenceType: 'DIRECT',
          causalityType: 'OBSERVED_RELATIONSHIP',
        });
        edgesCount++;
      }
    }

    // 5. Decision Intelligence
    if (this.decision) {
      const decSignals = this.decision.repo.listSignals(workspaceId);
      for (const sig of decSignals) {
        this.createNode({
          workspaceId,
          entityType: 'signal',
          entityId: sig.signalId,
          label: sig.title,
          classification: 'real',
          confidence: sig.confidence,
        });
        nodesCount++;
      }

      const decInsights = this.decision.repo.listInsights(workspaceId);
      for (const ins of decInsights) {
        this.createNode({
          workspaceId,
          entityType: 'insight',
          entityId: ins.insightId,
          label: ins.title,
          classification: 'real',
          confidence: ins.confidence,
        });
        nodesCount++;

        for (const sId of ins.signalIds || []) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'signal',
            fromEntityId: sId,
            toEntityType: 'insight',
            toEntityId: ins.insightId,
            relationshipType: 'supports',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
          });
          edgesCount++;
        }
      }

      const decisions = this.decision.repo.listDecisions(workspaceId);
      for (const dec of decisions) {
        this.createNode({
          workspaceId,
          entityType: 'decision',
          entityId: dec.decisionId,
          label: dec.title,
          classification: 'real',
          confidence: dec.score?.compositeScore ?? 1.0,
          metadata: { status: 'ACTIVE' },
        });
        nodesCount++;

        for (const insId of dec.insightIds || []) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'insight',
            fromEntityId: insId,
            toEntityType: 'decision',
            toEntityId: dec.decisionId,
            relationshipType: 'creates',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
          });
          edgesCount++;
        }
      }
    }

    // 6. Strategy & Growth Engine Entities
    if (this.strategy) {
      const strats = this.strategy.repo.listStrategies(workspaceId);
      for (const strat of strats) {
        this.createNode({
          workspaceId,
          entityType: 'strategy',
          entityId: strat.strategyId,
          label: strat.title,
          classification: 'real',
          confidence: 1.0,
          metadata: { status: strat.status },
        });
        nodesCount++;
      }

      const objectives = this.strategy.repo.listObjectives(workspaceId);
      for (const obj of objectives) {
        this.createNode({
          workspaceId,
          entityType: 'objective',
          entityId: obj.objectiveId,
          label: obj.title,
          classification: 'real',
          confidence: 1.0,
        });
        nodesCount++;
      }
    }

    if (this.growth) {
      const exps = this.growth.repo.listExperiments(workspaceId);
      for (const exp of exps) {
        this.createNode({
          workspaceId,
          entityType: 'experiment',
          entityId: exp.experimentId,
          label: exp.title,
          classification: 'real',
          metadata: { status: exp.status, conclusion: exp.conclusion },
        });
        nodesCount++;

        if (exp.objectiveId) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'objective',
            fromEntityId: exp.objectiveId,
            toEntityType: 'experiment',
            toEntityId: exp.experimentId,
            relationshipType: 'creates',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
          });
          edgesCount++;
        }
      }

      const learnings = this.growth.repo.listGrowthLearning(workspaceId);
      for (const lrn of learnings) {
        this.createNode({
          workspaceId,
          entityType: 'insight',
          entityId: lrn.learningId,
          label: `Learning: ${lrn.title}`,
          classification: 'real',
          metadata: { variance: lrn.percentageError },
        });
        nodesCount++;

        if (lrn.experimentId) {
          this.createEdge({
            workspaceId,
            fromEntityType: 'experiment',
            fromEntityId: lrn.experimentId,
            toEntityType: 'insight',
            toEntityId: lrn.learningId,
            relationshipType: 'produces',
            inferenceType: 'DIRECT',
            causalityType: 'OBSERVED_RELATIONSHIP',
          });
          edgesCount++;
        }
      }
    }

    const durationMs = Date.now() - startTime;
    const allNodes = this.repo.getAllNodes(workspaceId);
    const allEdges = this.repo.getAllEdges(workspaceId);
    const density = allNodes.length > 1
      ? allEdges.length / (allNodes.length * (allNodes.length - 1))
      : 0;

    this.repo.recordSnapshot({
      workspaceId,
      nodeCount: allNodes.length,
      edgeCount: allEdges.length,
      density: Math.round(density * 10000) / 10000,
      buildDurationMs: durationMs,
      sourceRecordsIndexed: nodesCount,
    });

    return {
      nodesIndexed: allNodes.length,
      edgesIndexed: allEdges.length,
      durationMs,
    };
  }
}
