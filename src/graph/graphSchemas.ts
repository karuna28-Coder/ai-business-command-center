/**
 * PHASE 3.11 — BUSINESS KNOWLEDGE GRAPH & UNIFIED BUSINESS CONTEXT
 * Zod Schemas for Runtime Validation and Tool Calling
 */

import { z } from 'zod';

export const GraphEntityTypeSchema = z.enum([
  'workspace',
  'customer',
  'lead',
  'contact',
  'campaign',
  'advertisement',
  'channel',
  'opportunity',
  'sales_pipeline',
  'transaction',
  'order',
  'subscription',
  'product',
  'invoice',
  'payment',
  'refund',
  'decision',
  'strategy',
  'objective',
  'experiment',
  'experiment_result',
  'signal',
  'insight',
  'risk',
  'task',
  'execution',
  'metric',
  'event',
  'document',
  'memory',
  'agent_output',
]);

export const GraphRelationshipTypeSchema = z.enum([
  'generated_by',
  'originated_from',
  'converted_to',
  'became',
  'generated',
  'belongs_to',
  'has_risk',
  'has_opportunity',
  'influenced',
  'attributed_revenue',
  'purchased_by',
  'supports',
  'creates',
  'produces',
  'changes',
  'influences',
  'affects',
  'observes',
  'evidenced_by',
  'links_to',
]);

export const RelationshipInferenceTypeSchema = z.enum(['DIRECT', 'INFERRED', 'ESTIMATED']);

export const CausalityClassificationSchema = z.enum([
  'OBSERVED_RELATIONSHIP',
  'CORRELATED_SIGNAL',
  'INFERRED_RELATIONSHIP',
  'POSSIBLE_CAUSE',
]);

export const GraphDataClassificationSchema = z.enum(['real', 'demo', 'imported']);

export const ProvenanceMetadataSchema = z.object({
  source: z.string().min(1),
  sourceRecordId: z.string().min(1),
  checksum: z.string().min(1),
  capturedAt: z.string().min(1),
  actorUserId: z.string().min(1),
  actorRole: z.string().min(1),
  classification: GraphDataClassificationSchema.optional(),
  traceId: z.string().optional(),
}).passthrough();

export const BusinessGraphNodeSchema = z.object({
  nodeId: z.string().min(1),
  workspaceId: z.string().min(1),
  entityType: GraphEntityTypeSchema,
  entityId: z.string().min(1),
  label: z.string().min(1),
  classification: GraphDataClassificationSchema,
  confidence: z.number().min(0).max(1),
  freshnessTimestamp: z.string().min(1),
  provenance: ProvenanceMetadataSchema,
  metadata: z.record(z.unknown()),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const BusinessGraphEdgeSchema = z.object({
  edgeId: z.string().min(1),
  workspaceId: z.string().min(1),
  fromNodeId: z.string().min(1),
  fromEntityType: GraphEntityTypeSchema,
  fromEntityId: z.string().min(1),
  toNodeId: z.string().min(1),
  toEntityType: GraphEntityTypeSchema,
  toEntityId: z.string().min(1),
  relationshipType: GraphRelationshipTypeSchema,
  inferenceType: RelationshipInferenceTypeSchema,
  causalityType: CausalityClassificationSchema,
  weight: z.number().min(0),
  confidence: z.number().min(0).max(1),
  isHypothetical: z.boolean(),
  provenance: ProvenanceMetadataSchema,
  properties: z.record(z.unknown()),
  classification: GraphDataClassificationSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const GraphTraversalQuerySchema = z.object({
  workspaceId: z.string().min(1),
  startEntityType: GraphEntityTypeSchema,
  startEntityId: z.string().min(1),
  targetEntityType: GraphEntityTypeSchema.optional(),
  allowedRelationships: z.array(GraphRelationshipTypeSchema).optional(),
  maxDepth: z.number().int().min(1).max(8).optional().default(4),
  limit: z.number().int().min(1).max(500).optional().default(50),
  minConfidence: z.number().min(0).max(1).optional().default(0),
  includeInferred: z.boolean().optional().default(true),
  includeHypothetical: z.boolean().optional().default(false),
});

export const EntityContextQuerySchema = z.object({
  workspaceId: z.string().min(1),
  entityType: GraphEntityTypeSchema,
  entityId: z.string().min(1),
  depth: z.number().int().min(1).max(5).optional().default(2),
  maxItemsPerDomain: z.number().int().min(1).max(50).optional().default(10),
});

export const LineageTraceQuerySchema = z.object({
  workspaceId: z.string().min(1),
  fromEntityType: GraphEntityTypeSchema,
  fromEntityId: z.string().min(1),
  toEntityType: GraphEntityTypeSchema,
  toEntityId: z.string().min(1),
  maxDepth: z.number().int().min(1).max(8).optional().default(5),
});

export const RootCauseQuerySchema = z.object({
  workspaceId: z.string().min(1),
  focalEntityType: GraphEntityTypeSchema,
  focalEntityId: z.string().min(1),
  observedMetric: z.string().min(1),
  currentValue: z.number(),
  baselineValue: z.number(),
  maxDepth: z.number().int().min(1).max(6).optional().default(4),
});

export const OpportunityDiscoveryQuerySchema = z.object({
  workspaceId: z.string().min(1),
  category: z.enum(['EXPANSION', 'CAMPAIGN_SCALING', 'LEAD_QUALITY_OPTIMIZATION', 'ACQUISITION_INTERVENTION']).optional(),
  minConfidence: z.number().min(0).max(1).optional().default(0.5),
});
