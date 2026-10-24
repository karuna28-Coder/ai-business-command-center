/**
 * PHASE 3.11 — BUSINESS KNOWLEDGE GRAPH & UNIFIED BUSINESS CONTEXT
 * Type Definitions & Controlled Ontology Catalog
 */

import type { AgentId } from '../types';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';

export type GraphEntityType =
  | 'workspace'
  | 'customer'
  | 'lead'
  | 'contact'
  | 'campaign'
  | 'advertisement'
  | 'channel'
  | 'opportunity'
  | 'sales_pipeline'
  | 'transaction'
  | 'order'
  | 'subscription'
  | 'product'
  | 'invoice'
  | 'payment'
  | 'refund'
  | 'decision'
  | 'strategy'
  | 'objective'
  | 'experiment'
  | 'experiment_result'
  | 'signal'
  | 'insight'
  | 'risk'
  | 'task'
  | 'execution'
  | 'metric'
  | 'event'
  | 'document'
  | 'memory'
  | 'agent_output';

export type GraphRelationshipType =
  | 'generated_by'
  | 'originated_from'
  | 'converted_to'
  | 'became'
  | 'generated'
  | 'belongs_to'
  | 'has_risk'
  | 'has_opportunity'
  | 'influenced'
  | 'attributed_revenue'
  | 'purchased_by'
  | 'supports'
  | 'creates'
  | 'produces'
  | 'changes'
  | 'influences'
  | 'affects'
  | 'observes'
  | 'evidenced_by'
  | 'links_to';

export type RelationshipInferenceType = 'DIRECT' | 'INFERRED' | 'ESTIMATED';

export type CausalityClassification =
  | 'OBSERVED_RELATIONSHIP'
  | 'CORRELATED_SIGNAL'
  | 'INFERRED_RELATIONSHIP'
  | 'POSSIBLE_CAUSE';

export type GraphDataClassification = 'real' | 'demo' | 'imported';

export interface BusinessGraphProvenance extends DataProvenanceMetadata {
  source?: string;
  sourceRecordId?: string;
  capturedAt?: string;
}

export interface BusinessGraphNode {
  nodeId: string;
  workspaceId: string;
  entityType: GraphEntityType;
  entityId: string;
  label: string;
  classification: GraphDataClassification;
  confidence: number;
  freshnessTimestamp: string;
  provenance: BusinessGraphProvenance;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessGraphEdge {
  edgeId: string;
  workspaceId: string;
  fromNodeId: string;
  fromEntityType: GraphEntityType;
  fromEntityId: string;
  toNodeId: string;
  toEntityType: GraphEntityType;
  toEntityId: string;
  relationshipType: GraphRelationshipType;
  inferenceType: RelationshipInferenceType;
  causalityType: CausalityClassification;
  weight: number;
  confidence: number;
  isHypothetical: boolean;
  provenance: BusinessGraphProvenance;
  properties: Record<string, unknown>;
  classification: GraphDataClassification;
  createdAt: string;
  updatedAt: string;
}

export interface GraphTraversalPath {
  nodes: BusinessGraphNode[];
  edges: BusinessGraphEdge[];
  totalWeight: number;
  minConfidence: number;
  depth: number;
}

export interface GraphTraversalQuery {
  workspaceId: string;
  startEntityType: GraphEntityType;
  startEntityId: string;
  targetEntityType?: GraphEntityType;
  allowedRelationships?: GraphRelationshipType[];
  maxDepth?: number;
  limit?: number;
  minConfidence?: number;
  includeInferred?: boolean;
  includeHypothetical?: boolean;
}

export interface UnifiedBusinessContext {
  workspaceId: string;
  focalNode: BusinessGraphNode;
  directConnections: {
    inbound: Array<{ edge: BusinessGraphEdge; sourceNode: BusinessGraphNode }>;
    outbound: Array<{ edge: BusinessGraphEdge; targetNode: BusinessGraphNode }>;
  };
  domainBreakdown: {
    customerLifecycle?: Record<string, unknown>;
    revenueAndFinancials?: Record<string, unknown>;
    marketingAndCampaigns?: Record<string, unknown>;
    salesPipeline?: Record<string, unknown>;
    risksAndAlerts: Array<{ riskId: string; title: string; severity: string; confidence: number }>;
    opportunities: Array<{ opportunityId: string; title: string; expectedImpact: string; confidence: number }>;
    decisionsAndStrategies: Array<{ id: string; title: string; type: string; status: string }>;
    experimentsAndLearnings: Array<{ id: string; title: string; outcome?: string }>;
    supportingEvidence: Array<{ source: string; claim: string; confidence: number }>;
    relevantMemories: Array<{ memoryId: string; text: string; confidence: number; isVerified: boolean }>;
  };
  relevanceScore: number;
  generatedAt: string;
}

export interface CrossDomainPattern {
  patternId: string;
  category: 'REVENUE_ACQUISITION_DISCONNECT' | 'CHURN_CAMPAIGN_ATTRIBUTION' | 'PIPELINE_BOTTLENECK_MARKETING' | 'GROWTH_EFFICIENCY_ANOMALY';
  title: string;
  description: string;
  causalityType: CausalityClassification;
  involvedEntities: Array<{ entityType: GraphEntityType; entityId: string; label: string }>;
  evidence: Array<{ claim: string; metricName?: string; observedValue?: number; confidence: number }>;
  confidence: number;
  actionableRecommendation: string;
  detectedAt: string;
}

export interface RootCauseDiagnostic {
  problemSummary: string;
  workspaceId: string;
  focalEntity: { entityType: GraphEntityType; entityId: string };
  observedSignal: { metric: string; value: number; baseline: number; changePercent: number };
  causalLineage: Array<{
    depth: number;
    relation: GraphRelationshipType;
    node: BusinessGraphNode;
    edge: BusinessGraphEdge;
    explanation: string;
  }>;
  contributingFactors: Array<{
    factor: string;
    causalityType: CausalityClassification;
    confidence: number;
    supportingEvidence: string[];
  }>;
  confidence: number;
  nonCausalCorrelations: string[];
  diagnosedAt: string;
}

export interface CrossDomainOpportunityCandidate {
  opportunityId: string;
  workspaceId: string;
  category: 'EXPANSION' | 'CAMPAIGN_SCALING' | 'LEAD_QUALITY_OPTIMIZATION' | 'ACQUISITION_INTERVENTION';
  title: string;
  rationale: string;
  involvedEntityTypes: GraphEntityType[];
  primaryEntityId: string;
  signalsCombined: string[];
  confidence: number;
  estimatedImpact: {
    metric: string;
    projectedDelta: number;
    isEstimate: true;
  };
  supportingEvidence: string[];
  suggestedAction: string;
  isGuaranteedOutcome: false;
  detectedAt: string;
}

export interface GraphIntegrityAuditReport {
  workspaceId: string;
  totalNodes: number;
  totalEdges: number;
  orphanedNodesCount: number;
  danglingEdgesCount: number;
  inferredRelationshipsCount: number;
  directRelationshipsCount: number;
  averageConfidence: number;
  provenanceCompliancePercent: number;
  fabricatedRelationshipsDetected: number;
  invalidCyclesDetected: number;
  isCompliant: boolean;
  auditedAt: string;
}

export interface GraphAugmentedRagResult {
  query: string;
  workspaceId: string;
  graphContextSummary: string;
  relevantNodes: BusinessGraphNode[];
  relevantEdges: BusinessGraphEdge[];
  documentEvidence: Array<{ documentId: string; title: string; snippet: string; score: number }>;
  governedMemories: Array<{ memoryId: string; content: string; isVerified: boolean }>;
  liveMetrics: Record<string, number>;
  citationList: string[];
  composedAt: string;
}
