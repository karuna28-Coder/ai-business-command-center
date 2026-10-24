/**
 * STAGE 2.4 — PRODUCTION-GRADE TOOL CALLING ARCHITECTURE
 *
 * Implements a safe, explicit, deterministic, and runtime-validated tool-calling layer
 * for the 8-agent AI Business Command Center workflow:
 *   research -> product -> leads -> content -> ads -> sales -> operations -> auditor
 *
 * Core Engineering Guarantees:
 * 1. Explicit Tool Contracts (`ToolDefinition`) with Zod inputSchema & outputSchema.
 * 2. Strict Agent-Level Permission Boundaries (`allowedAgents` & `AGENT_ALLOWED_TOOLS`).
 * 3. Deterministic Execution Only — LLMs never compute KPIs, readiness state machines,
 *    or operational blockers; deterministic tools compute them.
 * 4. Zero Autonomous External Side Effects — Tools are strictly `READ_ONLY` or
 *    `INTERNAL_STATE_PROPOSAL` (gated by `requiresApproval: true`).
 * 5. Complete Observability & Auditability (`ToolCallResult` & `ToolExecutionLogEntry`).
 */

import { z } from 'zod';
import {
  AgentId,
  AgentWorkflowState,
  BusinessBrief,
  LeadItem,
  StageApproval,
  ToolCallRequest,
  ToolCallResult,
  ToolErrorCode,
  ToolExecutionContext,
  ToolExecutionLogEntry,
  ToolName,
  ToolSideEffectPolicy,
  ToolValidationErrorDetail,
} from '../types';
import {
  calculateAdsMetrics,
  detectFabricatedAdsClaims,
} from './adsEngine';
import {
  calculateSalesMetrics,
  determineDealStage,
  determineFollowUpState,
  determineSalesReadiness,
  detectHallucinatedSalesClaims,
  resolveLeadSalesProvenance,
} from './salesEngine';
import {
  calculateOperationsMetrics,
  detectHallucinatedOperationsClaims,
  detectOperationalBlockers,
  determineTaskPriority,
  determineTaskState,
} from './operationsEngine';
import { calculateBusinessReadiness } from './readiness';
import {
  calculateExperimentMetrics,
  detectBottlenecks,
} from './intelligenceEngine';
import { determineNextAction } from './nextAction';
import { getDefaultObservabilityTracker } from './observability';
import {
  getDefaultRecoveryEngine,
  generateOperationId,
} from './recoveryEngine';
import {
  RAGContext,
  RAGCitation,
} from './ragTypes';
import {
  RAGContextSchema,
  RAGKnowledgeCategorySchema,
  RAGProvenanceSchema,
  RetrievalResultSchema,
} from './ragSchemas';
import { retrieveRelevantContext } from './ragRetriever';
import {
  AgentMemoryContext,
  MemoryCitation,
} from './memoryTypes';
import {
  AgentMemoryContextSchema,
  MemoryApprovalStatusSchema,
  MemoryCategorySchema,
  MemoryProvenanceSchema,
  MemoryRetrievalResultSchema,
  MemoryScopeSchema,
  MemorySourceTypeSchema,
  MemoryTypeSchema,
  MemoryVerificationStatusSchema,
  MemoryWriteResultSchema,
} from './memorySchemas';
import {
  getDefaultMemorySystem,
  retrieveRelevantMemories,
} from './memoryRetriever';

// ==========================================
// 1. CANONICAL AGENT & TOOL CONSTANTS
// ==========================================

export const KNOWN_AGENT_IDS: readonly AgentId[] = [
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
] as const;

export const KNOWN_TOOL_NAMES: readonly ToolName[] = [
  'calculate_ads_metrics',
  'calculate_sales_pipeline_metrics',
  'evaluate_lead_readiness',
  'calculate_operations_metrics',
  'detect_operational_blockers',
  'evaluate_task_state_and_priority',
  'calculate_business_readiness',
  'detect_cross_stage_contradictions',
  'calculate_experiment_metrics',
  'recommend_next_workflow_action',
  'get_approved_upstream_context',
  'validate_anti_fabrication_guardrails',
  'propose_stage_approval_transition',
  'retrieve_business_knowledge',
  'retrieve_agent_memory',
  'write_agent_memory',
] as const;

export function isValidAgentId(val: unknown): val is AgentId {
  return typeof val === 'string' && (KNOWN_AGENT_IDS as readonly string[]).includes(val);
}

export function isKnownToolName(val: unknown): val is ToolName {
  return typeof val === 'string' && (KNOWN_TOOL_NAMES as readonly string[]).includes(val);
}

// ==========================================
// 2. TOOL DEFINITION CONTRACT
// ==========================================

export interface ToolDefinition<TInput = any, TOutput = any> {
  name: ToolName;
  description: string;
  allowedAgents: AgentId[];
  inputSchema: z.ZodType<TInput>;
  outputSchema: z.ZodType<TOutput>;
  execute: (input: TInput, context?: ToolExecutionContext) => Promise<TOutput> | TOutput;
  sideEffects: ToolSideEffectPolicy;
  requiresApproval: boolean;
}

// ==========================================
// 3. ZOD INPUT & OUTPUT SCHEMAS FOR ALL TOOLS
// ==========================================

const FiniteNonNegativeNumberSchema = z
  .number()
  .refine((n) => Number.isFinite(n) && n >= 0, {
    message: 'Must be a finite non-negative number',
  });

// --- Tool 1: calculate_ads_metrics ---
const AdsCampaignRecordInputSchema = z
  .object({
    budget: FiniteNonNegativeNumberSchema.optional(),
    spend: FiniteNonNegativeNumberSchema.optional(),
    impressions: FiniteNonNegativeNumberSchema.optional(),
    clicks: FiniteNonNegativeNumberSchema.optional(),
    leads: FiniteNonNegativeNumberSchema.optional(),
    conversions: FiniteNonNegativeNumberSchema.optional(),
    revenue: FiniteNonNegativeNumberSchema.optional(),
    provenance: z
      .enum([
        'USER PROVIDED',
        'AI GENERATED',
        'VERIFIED',
        'NEEDS VERIFICATION',
        'ESTIMATE',
        'REAL CRM DATA',
        'DEMO DATA',
        'DETERMINISTIC FALLBACK',
      ])
      .optional(),
  })
  .strict();

export const CalculateAdsMetricsInputSchema = z
  .object({
    campaigns: z.union([
      AdsCampaignRecordInputSchema,
      z.array(AdsCampaignRecordInputSchema),
    ]),
    currencySymbol: z.string().min(1).max(5).optional(),
  })
  .strict();

export const CalculateAdsMetricsOutputSchema = z.object({
  budget: FiniteNonNegativeNumberSchema,
  spend: FiniteNonNegativeNumberSchema,
  remainingBudget: FiniteNonNegativeNumberSchema,
  budgetUtilization: FiniteNonNegativeNumberSchema,
  impressions: FiniteNonNegativeNumberSchema,
  clicks: FiniteNonNegativeNumberSchema,
  leads: FiniteNonNegativeNumberSchema,
  conversions: FiniteNonNegativeNumberSchema,
  revenue: FiniteNonNegativeNumberSchema,
  ctr: FiniteNonNegativeNumberSchema,
  cpc: FiniteNonNegativeNumberSchema,
  cpl: FiniteNonNegativeNumberSchema,
  cpa: FiniteNonNegativeNumberSchema,
  conversionRate: FiniteNonNegativeNumberSchema,
  leadToCustomerRate: FiniteNonNegativeNumberSchema,
  roas: FiniteNonNegativeNumberSchema,
  hasSufficientData: z.boolean(),
  status: z.enum(['INSUFFICIENT_DATA', 'VERIFIED_METRICS']),
  provenance: z.string().min(1),
  display: z.object({
    budget: z.string().min(1),
    spend: z.string().min(1),
    ctr: z.string().min(1),
    cpc: z.string().min(1),
    cpl: z.string().min(1),
    cpa: z.string().min(1),
    conversionRate: z.string().min(1),
    roas: z.string().min(1),
  }),
});

// --- Tool 2: calculate_sales_pipeline_metrics ---
const LeadMetricRecordSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    contactName: z.string().optional(),
    company: z.string().optional(),
    business: z.string().optional(),
    status: z.string().optional(),
    salesStage: z.string().optional(),
    qualificationStatus: z.string().optional(),
    dealValue: FiniteNonNegativeNumberSchema.optional(),
    isDemo: z.boolean().optional(),
    provenance: z.string().optional(),
    dataSource: z.string().optional(),
  })
  .passthrough();

export const CalculateSalesPipelineMetricsInputSchema = z
  .object({
    leads: z.array(LeadMetricRecordSchema),
    includeDemo: z.boolean().optional(),
    currency: z.string().min(1).max(5).optional(),
  })
  .strict();

export const CalculateSalesPipelineMetricsOutputSchema = z.object({
  leads: FiniteNonNegativeNumberSchema,
  qualifiedLeads: FiniteNonNegativeNumberSchema,
  opportunities: FiniteNonNegativeNumberSchema,
  conversionRate: FiniteNonNegativeNumberSchema.nullable(),
  pipelineValue: FiniteNonNegativeNumberSchema.nullable(),
  wonDeals: FiniteNonNegativeNumberSchema,
  lostDeals: FiniteNonNegativeNumberSchema,
  averageDealValue: FiniteNonNegativeNumberSchema.nullable(),
  hasSufficientData: z.boolean(),
  status: z.enum(['INSUFFICIENT_DATA', 'VERIFIED_METRICS']),
  provenance: z.string().min(1),
  display: z.object({
    leads: z.string().min(1),
    qualifiedLeads: z.string().min(1),
    opportunities: z.string().min(1),
    conversionRate: z.string().min(1),
    pipelineValue: z.string().min(1),
    wonDeals: z.string().min(1),
    lostDeals: z.string().min(1),
    averageDealValue: z.string().min(1),
  }),
});

// --- Tool 3: evaluate_lead_readiness ---
export const EvaluateLeadReadinessInputSchema = z
  .object({
    lead: z.record(z.string(), z.unknown()).nullable().optional(),
    referenceDateIso: z.string().optional(),
  })
  .strict();

export const EvaluateLeadReadinessOutputSchema = z.object({
  salesReadiness: z.enum([
    'READY',
    'NEEDS RESEARCH',
    'INSUFFICIENT CONTEXT',
    'NOT READY',
  ]),
  readinessReason: z.string().min(1),
  missingFields: z.array(z.string()),
  dealStage: z.enum([
    'NEW',
    'QUALIFIED',
    'DISCOVERY',
    'PROPOSAL',
    'NEGOTIATION',
    'WON',
    'LOST',
  ]),
  followUpState: z.enum([
    'DUE TODAY',
    'OVERDUE',
    'UPCOMING',
    'RESPONSE RECEIVED',
    'NO FOLLOW-UP',
  ]),
  provenance: z.string().min(1),
});

// --- Tool 4: calculate_operations_metrics ---
const OperationsTaskMetricRecordSchema = z
  .object({
    taskId: z.string().optional(),
    title: z.string().optional(),
    state: z.string().optional(),
    priority: z.string().optional(),
    deadline: z.string().optional(),
    completedAt: z.string().optional(),
    isDemo: z.boolean().optional(),
    provenance: z.string().optional(),
  })
  .passthrough();

const OperationsBlockerMetricRecordSchema = z
  .object({
    blockerId: z.string().optional(),
    severity: z.string().optional(),
    isCritical: z.boolean().optional(),
    provenance: z.string().optional(),
  })
  .passthrough();

export const CalculateOperationsMetricsInputSchema = z
  .object({
    tasks: z.array(OperationsTaskMetricRecordSchema),
    blockers: z.array(OperationsBlockerMetricRecordSchema).optional(),
    includeDemo: z.boolean().optional(),
    referenceDateIso: z.string().optional(),
    sprintDaysElapsed: z.number().positive().optional(),
  })
  .strict();

export const CalculateOperationsMetricsOutputSchema = z.object({
  totalTasks: FiniteNonNegativeNumberSchema,
  completedTasks: FiniteNonNegativeNumberSchema,
  pendingTasks: FiniteNonNegativeNumberSchema,
  blockedTasks: FiniteNonNegativeNumberSchema,
  completionRate: FiniteNonNegativeNumberSchema.nullable(),
  overdueTasks: FiniteNonNegativeNumberSchema,
  criticalBlockers: FiniteNonNegativeNumberSchema,
  executionVelocity: FiniteNonNegativeNumberSchema.nullable(),
  hasSufficientData: z.boolean(),
  status: z.enum(['INSUFFICIENT_DATA', 'VERIFIED_METRICS']),
  provenance: z.string().min(1),
  display: z.object({
    totalTasks: z.string().min(1),
    completedTasks: z.string().min(1),
    pendingTasks: z.string().min(1),
    blockedTasks: z.string().min(1),
    completionRate: z.string().min(1),
    overdueTasks: z.string().min(1),
    criticalBlockers: z.string().min(1),
    executionVelocity: z.string().min(1),
  }),
});

// --- Tool 5: detect_operational_blockers ---
export const DetectOperationalBlockersInputSchema = z
  .object({
    tasks: z.array(z.record(z.string(), z.unknown())),
    approvedContext: z.record(z.string(), z.unknown()).optional(),
    approvals: z
      .record(
        z.string(),
        z.object({ status: z.string().optional() }).passthrough().optional()
      )
      .optional(),
    brief: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export const DetectOperationalBlockersOutputSchema = z.object({
  totalBlockers: FiniteNonNegativeNumberSchema,
  criticalBlockersCount: FiniteNonNegativeNumberSchema,
  blockers: z.array(
    z.object({
      blockerId: z.string().min(1),
      affectedTaskIds: z.array(z.string()),
      sourceStage: z.string().min(1),
      blockerType: z.string().min(1),
      severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
      description: z.string().min(1),
      resolutionAction: z.string().min(1),
      isCritical: z.boolean(),
      provenance: z.string().min(1),
    })
  ),
});

// --- Tool 6: evaluate_task_state_and_priority ---
export const EvaluateTaskStateAndPriorityInputSchema = z
  .object({
    task: z
      .object({
        taskId: z.string().optional(),
        title: z.string().min(1),
        description: z.string().optional(),
        state: z.string().optional(),
        priority: z.string().optional(),
        blockerReason: z.string().optional(),
        dependsOn: z.array(z.string()).optional(),
        completedAt: z.string().optional(),
        sourceStage: z.string().optional(),
      })
      .strict(),
    allowCompletedFromRealRecord: z.boolean().optional(),
    upstreamStageApproved: z.boolean().optional(),
  })
  .strict();

export const EvaluateTaskStateAndPriorityOutputSchema = z.object({
  taskId: z.string().min(1),
  evaluatedState: z.enum([
    'BACKLOG',
    'READY',
    'IN PROGRESS',
    'BLOCKED',
    'COMPLETED',
    'CANCELLED',
  ]),
  evaluatedPriority: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  wasDowngradedFromCompleted: z.boolean(),
});

// --- Tool 7: calculate_business_readiness ---
export const CalculateBusinessReadinessInputSchema = z
  .object({
    brief: z.record(z.string(), z.unknown()).optional(),
    outputs: z.record(z.string(), z.unknown()).optional(),
    approvals: z.record(z.string(), z.unknown()).optional(),
    leadsList: z.array(z.record(z.string(), z.unknown())).optional(),
    tasks: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .strict();

export const CalculateBusinessReadinessOutputSchema = z.object({
  overallScore: z.number().min(0).max(100),
  overallStatus: z.string().min(1),
  topMissingRequirement: z.string().min(1),
  categoryCount: z.number().int().positive(),
  categories: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      score: z.number().min(0).max(100),
      status: z.string().min(1),
      reason: z.string().min(1),
      nextAction: z.string().min(1),
    })
  ),
});

// --- Tool 8: detect_cross_stage_contradictions ---
export const DetectCrossStageContradictionsInputSchema = z
  .object({
    brief: z.record(z.string(), z.unknown()).optional(),
    outputs: z.record(z.string(), z.unknown()).optional(),
    approvals: z.record(z.string(), z.unknown()).optional(),
    leadsList: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .strict();

export const DetectCrossStageContradictionsOutputSchema = z.object({
  hasContradictions: z.boolean(),
  contradictionCount: FiniteNonNegativeNumberSchema,
  contradictions: z.array(z.string()),
  unsubstantiatedClaims: z.array(z.string()),
  deterministicFeasibilityScore: z.number().min(0).max(100),
  stageCoherenceStatus: z.enum([
    'COHERENT',
    'MINOR_DRIFT',
    'CONTRADICTIONS_DETECTED',
  ]),
});

// --- Tool 9: calculate_experiment_metrics ---
export const CalculateExperimentMetricsInputSchema = z
  .object({
    peopleContacted: FiniteNonNegativeNumberSchema.optional(),
    responses: FiniteNonNegativeNumberSchema.optional(),
    conversions: FiniteNonNegativeNumberSchema.optional(),
    cost: FiniteNonNegativeNumberSchema.optional(),
    leads: FiniteNonNegativeNumberSchema.optional(),
  })
  .strict();

export const CalculateExperimentMetricsOutputSchema = z.object({
  responseRate: FiniteNonNegativeNumberSchema.nullable(),
  conversionRate: FiniteNonNegativeNumberSchema.nullable(),
  costPerLead: FiniteNonNegativeNumberSchema.nullable(),
  costPerConversion: FiniteNonNegativeNumberSchema.nullable(),
  hasSufficientData: z.boolean(),
});

// --- Tool 10: recommend_next_workflow_action ---
export const RecommendNextWorkflowActionInputSchema = z
  .object({
    brief: z.record(z.string(), z.unknown()).optional(),
    outputs: z.record(z.string(), z.unknown()).optional(),
    approvals: z.record(z.string(), z.unknown()).optional(),
    leadsList: z.array(z.record(z.string(), z.unknown())).optional(),
    tasks: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .strict();

export const RecommendNextWorkflowActionOutputSchema = z.object({
  nextAction: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    priority: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
    route: z.string().min(1),
    actionLabel: z.string().min(1),
    reason: z.string().min(1),
  }),
  bottleneckCount: FiniteNonNegativeNumberSchema,
  topBottlenecks: z.array(
    z.object({
      id: z.string().min(1),
      stage: z.string().min(1),
      problem: z.string().min(1),
      severity: z.string().min(1),
      recommendedAction: z.string().min(1),
    })
  ),
});

// --- Tool 11: get_approved_upstream_context ---
export const GetApprovedUpstreamContextInputSchema = z
  .object({
    targetAgentId: z.enum([
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ]),
    outputs: z.record(z.string(), z.unknown()).optional(),
    approvals: z.record(z.string(), z.unknown()).optional(),
    brief: z.record(z.string(), z.unknown()).optional(),
    isTeamRun: z.boolean().optional(),
  })
  .strict();

export const GetApprovedUpstreamContextOutputSchema = z.object({
  targetAgentId: z.string().min(1),
  canRun: z.boolean(),
  missingApprovals: z.array(z.string()),
  missingOutputs: z.array(z.string()),
  missingData: z.array(z.string()),
  approvedStageIds: z.array(z.string()),
  approvedContext: z.record(z.string(), z.unknown()),
});

// --- Tool 12: validate_anti_fabrication_guardrails ---
export const ValidateAntiFabricationGuardrailsInputSchema = z
  .object({
    targetDomain: z.enum(['ads', 'sales', 'operations']),
    payload: z.record(z.string(), z.unknown()),
    lead: z.record(z.string(), z.unknown()).nullable().optional(),
    brief: z.record(z.string(), z.unknown()).nullable().optional(),
    realCompletedTaskIds: z.array(z.string()).optional(),
  })
  .strict();

export const ValidateAntiFabricationGuardrailsOutputSchema = z.object({
  targetDomain: z.enum(['ads', 'sales', 'operations']),
  passed: z.boolean(),
  violationCount: FiniteNonNegativeNumberSchema,
  violations: z.array(z.string()),
});

// --- Tool 13: propose_stage_approval_transition (requires human approval) ---
export const ProposeStageApprovalTransitionInputSchema = z
  .object({
    targetStage: z.enum([
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ]),
    proposedAction: z.enum(['APPROVE', 'REQUEST_REVISION']),
    rationale: z.string().min(3),
  })
  .strict();

export const ProposeStageApprovalTransitionOutputSchema = z.object({
  proposalId: z.string().min(1),
  targetStage: z.string().min(1),
  proposedAction: z.enum(['APPROVE', 'REQUEST_REVISION']),
  rationale: z.string().min(3),
  status: z.literal('PROPOSAL_RECORDED'),
  requiresHumanConfirmation: z.literal(true),
});

// --- Tool 14: retrieve_business_knowledge (Stage 2.5 RAG Tool) ---
export const RetrieveBusinessKnowledgeInputSchema = z
  .object({
    query: z.string().trim().min(2, 'Query must be at least 2 characters'),
    workspaceId: z.string().trim().min(1).optional(),
    topK: z.number().int().min(1).max(10).optional(),
    minScore: z.number().min(-1).max(1).optional(),
    maxContextChars: z.number().int().min(100).max(12000).optional(),
    knowledgeCategories: z.array(RAGKnowledgeCategorySchema).optional(),
    documentIds: z.array(z.string().min(1)).optional(),
    provenance: z.array(RAGProvenanceSchema).optional(),
    onlyApproved: z.boolean().optional(),
  })
  .strict();

export const RetrieveBusinessKnowledgeOutputSchema = z.object({
  retrievalResult: RetrievalResultSchema,
  ragContext: RAGContextSchema,
  provenance: z.string().min(1),
});

// --- Tool 15: retrieve_agent_memory (Stage 2.6 Agent Memory Tool) ---
export const RetrieveAgentMemoryInputSchema = z
  .object({
    query: z.string().trim().min(2, 'Memory query must be at least 2 characters'),
    workspaceId: z.string().trim().min(1).optional(),
    topK: z.number().int().min(1).max(20).optional(),
    minRelevanceScore: z.number().min(0).max(1).optional(),
    maxContextChars: z.number().int().min(100).max(12000).optional(),
    memoryTypes: z.array(MemoryTypeSchema).optional(),
    scopes: z.array(MemoryScopeSchema).optional(),
    categories: z.array(MemoryCategorySchema).optional(),
    provenance: z.array(MemoryProvenanceSchema).optional(),
    verificationStatuses: z.array(MemoryVerificationStatusSchema).optional(),
    onlyApproved: z.boolean().optional(),
    includeSuperseded: z.boolean().optional(),
    includeExpired: z.boolean().optional(),
  })
  .strict();

export const RetrieveAgentMemoryOutputSchema = z.object({
  retrievalResult: MemoryRetrievalResultSchema,
  memoryContext: AgentMemoryContextSchema,
  provenance: z.string().min(1),
});

// --- Tool 16: write_agent_memory (Stage 2.6 Controlled Memory Write Tool) ---
export const WriteAgentMemoryInputSchema = z
  .object({
    workspaceId: z.string().trim().min(1).optional(),
    sessionId: z.string().trim().min(1).optional(),
    workflowId: z.string().trim().min(1).optional(),
    memoryType: MemoryTypeSchema,
    scope: MemoryScopeSchema.optional(),
    category: MemoryCategorySchema,
    key: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1),
    content: z.string(),
    summary: z.string().optional(),
    tags: z.array(z.string()).optional(),
    provenance: MemoryProvenanceSchema.optional(),
    verificationStatus: MemoryVerificationStatusSchema.optional(),
    approvalStatus: MemoryApprovalStatusSchema.optional(),
    sourceType: MemorySourceTypeSchema.optional(),
    sourceStage: z
      .enum([
        'research',
        'product',
        'leads',
        'content',
        'ads',
        'sales',
        'operations',
        'auditor',
      ])
      .optional(),
    confidence: z.number().min(0).max(1).optional(),
    importance: z.number().min(0).max(1).optional(),
    supersedesMemoryId: z.string().trim().min(1).optional(),
    expiresAt: z.string().optional(),
    ttlSeconds: z.number().positive().optional(),
    isDemo: z.boolean().optional(),
    confirmedByUser: z.boolean().optional(),
    hasEmpiricalEvidence: z.boolean().optional(),
  })
  .strict();

export const WriteAgentMemoryOutputSchema = MemoryWriteResultSchema;

// ==========================================
// 4. DETERMINISTIC HELPER FUNCTIONS FOR TOOLS
// ==========================================

const UPSTREAM_REQUIREMENTS_MAP: Record<AgentId, AgentId[]> = {
  research: [],
  product: ['research'],
  leads: ['product'],
  content: ['product', 'leads'],
  ads: ['product', 'leads', 'content'],
  sales: ['product', 'leads', 'content', 'ads'],
  operations: ['product', 'leads', 'content', 'ads', 'sales'],
  auditor: ['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations'],
};

function evaluateUpstreamContextForTool(input: z.infer<typeof GetApprovedUpstreamContextInputSchema>) {
  const outputs = (input.outputs || {}) as Record<string, any>;
  const approvals = (input.approvals || {}) as Record<string, any>;
  const brief = (input.brief || {}) as Partial<BusinessBrief>;
  const isTeamRun = Boolean(input.isTeamRun);

  const approvedContext: Record<string, unknown> = {};
  const approvedStageIds: string[] = [];

  for (const stageId of KNOWN_AGENT_IDS) {
    const hasOutput = outputs[stageId] !== undefined && outputs[stageId] !== null;
    if (!hasOutput) continue;

    const explicitlyApproved = approvals[stageId]?.status === 'approved';
    const allowedInTeamRun =
      isTeamRun &&
      stageId !== 'research' &&
      stageId !== 'product' &&
      approvals.product?.status === 'approved';

    if (explicitlyApproved || allowedInTeamRun) {
      approvedContext[stageId] = outputs[stageId];
      approvedStageIds.push(stageId);
    }
  }

  const requiredUpstream = UPSTREAM_REQUIREMENTS_MAP[input.targetAgentId] || [];
  const missingData: string[] = [];
  if (!brief.whatISell?.trim()) missingData.push('brief.whatISell');
  if (!brief.whoItIsFor?.trim()) missingData.push('brief.whoItIsFor');

  const missingOutputs: string[] = [];
  const missingApprovals: string[] = [];

  for (const upStage of requiredUpstream) {
    if (!outputs[upStage]) {
      missingOutputs.push(upStage);
    }
    const isApproved = approvals[upStage]?.status === 'approved';
    const isTeamBypass =
      isTeamRun &&
      upStage !== 'research' &&
      upStage !== 'product' &&
      approvals.product?.status === 'approved' &&
      Boolean(outputs[upStage]);

    if (!isApproved && !isTeamBypass) {
      missingApprovals.push(upStage);
    }
  }

  const canRun =
    missingData.length === 0 &&
    missingOutputs.length === 0 &&
    missingApprovals.length === 0;

  return {
    targetAgentId: input.targetAgentId,
    canRun,
    missingApprovals,
    missingOutputs,
    missingData,
    approvedStageIds,
    approvedContext,
  };
}

function extractNumbersFromPriceText(text: unknown): number[] {
  if (typeof text !== 'string') return [];
  const matches = text.match(/\$?\d{1,3}(?:,\d{3})*(?:\.\d+)?/g) || [];
  return matches
    .map((m) => Number(m.replace(/[^0-9.]/g, '')))
    .filter((n) => Number.isFinite(n) && n >= 50);
}

function evaluateCrossStageContradictions(
  input: z.infer<typeof DetectCrossStageContradictionsInputSchema>
): z.infer<typeof DetectCrossStageContradictionsOutputSchema> {
  const brief = (input.brief || {}) as Partial<BusinessBrief>;
  const outputs = (input.outputs || {}) as Record<string, any>;
  const approvals = (input.approvals || {}) as Record<string, any>;
  const leadsList = (input.leadsList || []) as Array<Partial<LeadItem>>;

  const contradictions: string[] = [];
  const unsubstantiatedClaims: string[] = [];

  // 1. Check Product vs Sales / Ads price alignment
  const productOffer = outputs.product?.recommendedOffer;
  const productPrices = extractNumbersFromPriceText(productOffer?.targetPriceRange);
  if (productPrices.length > 0 && outputs.sales?.offerToPresent) {
    const salesPrices = extractNumbersFromPriceText(outputs.sales.offerToPresent);
    if (
      salesPrices.length > 0 &&
      !salesPrices.some((sp) => productPrices.some((pp) => Math.abs(sp - pp) / Math.max(1, pp) <= 0.5))
    ) {
      contradictions.push(
        `Pricing mismatch: Product stage defines target price "${productOffer?.targetPriceRange}", while Sales stage presents "${outputs.sales.offerToPresent}".`
      );
    }
  }

  // 2. Check Sales readiness vs verified CRM leads
  const realLeads = leadsList.filter((l) => l && !l.isDemo && l.provenance !== 'DEMO DATA');
  if (outputs.sales?.salesReadiness === 'READY' && realLeads.length === 0) {
    contradictions.push(
      'Sales Agent reports READY outreach state despite 0 verified real prospects in the CRM.'
    );
  }

  // 3. Check unapproved upstream dependency usage
  for (const stageId of KNOWN_AGENT_IDS) {
    if (!outputs[stageId]) continue;
    const reqStages = UPSTREAM_REQUIREMENTS_MAP[stageId] || [];
    for (const up of reqStages) {
      if (outputs[up] && approvals[up] && approvals[up]?.status === 'rejected') {
        contradictions.push(
          `Stage "${stageId}" has output while upstream dependency "${up}" is marked rejected/needs_revision.`
        );
      }
    }
  }

  // 4. Scan Ads, Sales, Operations for fabricated or unsubstantiated claims
  if (outputs.ads) {
    const adsViolations = detectFabricatedAdsClaims(outputs.ads);
    unsubstantiatedClaims.push(...adsViolations.map((v) => `[Ads] ${v}`));
  }
  if (outputs.sales) {
    const salesViolations = detectHallucinatedSalesClaims(outputs.sales, realLeads[0]);
    unsubstantiatedClaims.push(...salesViolations.map((v) => `[Sales] ${v}`));
  }
  if (outputs.operations) {
    const opsViolations = detectHallucinatedOperationsClaims(outputs.operations, brief);
    unsubstantiatedClaims.push(...opsViolations.map((v) => `[Operations] ${v}`));
  }

  const totalIssues = contradictions.length + unsubstantiatedClaims.length;
  const deterministicFeasibilityScore = Math.max(
    15,
    Math.min(100, 96 - contradictions.length * 15 - unsubstantiatedClaims.length * 12)
  );

  const stageCoherenceStatus =
    contradictions.length > 0
      ? 'CONTRADICTIONS_DETECTED'
      : unsubstantiatedClaims.length > 0
      ? 'MINOR_DRIFT'
      : 'COHERENT';

  return {
    hasContradictions: contradictions.length > 0,
    contradictionCount: contradictions.length,
    contradictions,
    unsubstantiatedClaims,
    deterministicFeasibilityScore,
    stageCoherenceStatus,
  };
}

// ==========================================
// 5. EXPLICIT AGENT-TO-TOOL PERMISSION MATRIX
// ==========================================

export const AGENT_ALLOWED_TOOLS: Record<AgentId, ToolName[]> = {
  research: [
    'get_approved_upstream_context',
    'calculate_business_readiness',
    'calculate_experiment_metrics',
    'recommend_next_workflow_action',
    'retrieve_business_knowledge',
    'retrieve_agent_memory',
    'write_agent_memory',
  ],
  product: [
    'get_approved_upstream_context',
    'calculate_business_readiness',
    'detect_cross_stage_contradictions',
    'calculate_experiment_metrics',
    'recommend_next_workflow_action',
    'retrieve_business_knowledge',
    'retrieve_agent_memory',
    'write_agent_memory',
  ],
  leads: [
    'get_approved_upstream_context',
    'evaluate_lead_readiness',
    'calculate_experiment_metrics',
    'recommend_next_workflow_action',
    'retrieve_business_knowledge',
    'retrieve_agent_memory',
    'write_agent_memory',
  ],
  content: [
    'get_approved_upstream_context',
    'calculate_experiment_metrics',
    'recommend_next_workflow_action',
    'retrieve_business_knowledge',
    'retrieve_agent_memory',
    'write_agent_memory',
  ],
  ads: [
    'get_approved_upstream_context',
    'calculate_ads_metrics',
    'validate_anti_fabrication_guardrails',
    'detect_cross_stage_contradictions',
    'calculate_experiment_metrics',
    'recommend_next_workflow_action',
    'retrieve_business_knowledge',
    'retrieve_agent_memory',
    'write_agent_memory',
  ],
  sales: [
    'get_approved_upstream_context',
    'evaluate_lead_readiness',
    'calculate_sales_pipeline_metrics',
    'validate_anti_fabrication_guardrails',
    'detect_cross_stage_contradictions',
    'calculate_experiment_metrics',
    'recommend_next_workflow_action',
    'retrieve_business_knowledge',
    'retrieve_agent_memory',
    'write_agent_memory',
  ],
  operations: [
    'get_approved_upstream_context',
    'calculate_operations_metrics',
    'detect_operational_blockers',
    'evaluate_task_state_and_priority',
    'calculate_sales_pipeline_metrics',
    'evaluate_lead_readiness',
    'calculate_business_readiness',
    'validate_anti_fabrication_guardrails',
    'detect_cross_stage_contradictions',
    'calculate_experiment_metrics',
    'recommend_next_workflow_action',
    'propose_stage_approval_transition',
    'retrieve_business_knowledge',
    'retrieve_agent_memory',
    'write_agent_memory',
  ],
  auditor: [
    'get_approved_upstream_context',
    'calculate_ads_metrics',
    'calculate_sales_pipeline_metrics',
    'evaluate_lead_readiness',
    'calculate_operations_metrics',
    'detect_operational_blockers',
    'evaluate_task_state_and_priority',
    'calculate_business_readiness',
    'detect_cross_stage_contradictions',
    'calculate_experiment_metrics',
    'recommend_next_workflow_action',
    'validate_anti_fabrication_guardrails',
    'propose_stage_approval_transition',
    'retrieve_business_knowledge',
    'retrieve_agent_memory',
    'write_agent_memory',
  ],
};

// ==========================================
// 6. CENTRALIZED TOOL REGISTRY
// ==========================================

export const TOOL_REGISTRY: Record<ToolName, ToolDefinition<any, any>> = {
  calculate_ads_metrics: {
    name: 'calculate_ads_metrics',
    description:
      'Deterministically calculates paid acquisition KPIs (CTR, CPC, CPL, CPA, Conversion Rate, ROAS, Remaining Budget, Budget Utilization) from campaign inputs with zero-division protection.',
    allowedAgents: ['ads', 'auditor'],
    inputSchema: CalculateAdsMetricsInputSchema,
    outputSchema: CalculateAdsMetricsOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      return calculateAdsMetrics(input.campaigns, input.currencySymbol || '$');
    },
  },

  calculate_sales_pipeline_metrics: {
    name: 'calculate_sales_pipeline_metrics',
    description:
      'Deterministically calculates CRM sales pipeline metrics (Leads, Qualified Leads, Opportunities, Conversion Rate, Pipeline Value, Won/Lost Deals, Average Deal Value) from verified CRM records.',
    allowedAgents: ['sales', 'operations', 'auditor'],
    inputSchema: CalculateSalesPipelineMetricsInputSchema,
    outputSchema: CalculateSalesPipelineMetricsOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      return calculateSalesMetrics(input.leads as any, {
        includeDemo: Boolean(input.includeDemo),
        currency: input.currency || '$',
      });
    },
  },

  evaluate_lead_readiness: {
    name: 'evaluate_lead_readiness',
    description:
      'Deterministically evaluates a prospect record across the Sales Readiness state machine, Deal Stage classifier, Follow-Up state machine, and Provenance resolver.',
    allowedAgents: ['leads', 'sales', 'operations', 'auditor'],
    inputSchema: EvaluateLeadReadinessInputSchema,
    outputSchema: EvaluateLeadReadinessOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input, context) => {
      const lead = (input.lead || undefined) as Partial<LeadItem> | undefined;
      const readiness = determineSalesReadiness(lead);
      const dealStage = determineDealStage(lead);
      const followUpState = determineFollowUpState(
        lead,
        input.referenceDateIso || context?.referenceDateIso
      );
      const provenance = resolveLeadSalesProvenance(lead);
      return {
        salesReadiness: readiness.state,
        readinessReason: readiness.reason,
        missingFields: readiness.missingFields,
        dealStage,
        followUpState,
        provenance,
      };
    },
  },

  calculate_operations_metrics: {
    name: 'calculate_operations_metrics',
    description:
      'Deterministically computes operational execution KPIs (Total, Completed, Pending, Blocked, Overdue Tasks, Completion Rate, Critical Blockers, Execution Velocity) with demo data isolation.',
    allowedAgents: ['operations', 'auditor'],
    inputSchema: CalculateOperationsMetricsInputSchema,
    outputSchema: CalculateOperationsMetricsOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input, context) => {
      return calculateOperationsMetrics(
        input.tasks as any,
        (input.blockers || []) as any,
        {
          includeDemo: Boolean(input.includeDemo),
          referenceDateIso: input.referenceDateIso || context?.referenceDateIso,
          sprintDaysElapsed: input.sprintDaysElapsed || 7,
        }
      );
    },
  },

  detect_operational_blockers: {
    name: 'detect_operational_blockers',
    description:
      'Deterministically detects operational blockers across sprint tasks, unmet dependencies, unapproved upstream stages, and Sales outreach readiness gates.',
    allowedAgents: ['operations', 'auditor'],
    inputSchema: DetectOperationalBlockersInputSchema,
    outputSchema: DetectOperationalBlockersOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      const blockers = detectOperationalBlockers(
        input.tasks as any,
        (input.approvedContext || {}) as any,
        input.approvals as any,
        input.brief as any
      );
      const criticalBlockersCount = blockers.filter(
        (b) => b.isCritical || b.severity === 'CRITICAL'
      ).length;
      return {
        totalBlockers: blockers.length,
        criticalBlockersCount,
        blockers,
      };
    },
  },

  evaluate_task_state_and_priority: {
    name: 'evaluate_task_state_and_priority',
    description:
      'Deterministically evaluates a task item across the canonical Task State Machine and Priority Evaluator, preventing fabricated COMPLETED task states.',
    allowedAgents: ['operations', 'auditor'],
    inputSchema: EvaluateTaskStateAndPriorityInputSchema,
    outputSchema: EvaluateTaskStateAndPriorityOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      const requestedCompleted =
        String(input.task.state || '').toUpperCase().trim() === 'COMPLETED';
      const evaluatedState = determineTaskState(input.task as any, undefined, {
        allowCompletedFromRealRecord: Boolean(input.allowCompletedFromRealRecord),
        upstreamStageApproved:
          input.upstreamStageApproved !== undefined ? input.upstreamStageApproved : true,
      });
      const evaluatedPriority = determineTaskPriority({
        ...(input.task as any),
        state: evaluatedState,
      });
      return {
        taskId: input.task.taskId || 'OPS-TASK-EVAL',
        evaluatedState,
        evaluatedPriority,
        wasDowngradedFromCompleted: requestedCompleted && evaluatedState !== 'COMPLETED',
      };
    },
  },

  calculate_business_readiness: {
    name: 'calculate_business_readiness',
    description:
      'Deterministically computes the 8-category Business Readiness System scorecard and overall commercial readiness score (0–100).',
    allowedAgents: ['research', 'product', 'operations', 'auditor'],
    inputSchema: CalculateBusinessReadinessInputSchema,
    outputSchema: CalculateBusinessReadinessOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      const readiness = calculateBusinessReadiness(
        input.brief as any,
        input.outputs as any,
        input.approvals as any,
        input.leadsList as any,
        input.tasks as any
      );
      const categoryEntries = Object.entries(readiness.categories || {});
      const firstUnready = categoryEntries.find(([, c]) => c.score < 100);
      return {
        overallScore: readiness.overallScore,
        overallStatus: readiness.status,
        topMissingRequirement:
          firstUnready?.[1]?.reason || 'All readiness dimensions verified.',
        categoryCount: categoryEntries.length,
        categories: categoryEntries.map(([id, c]) => ({
          id,
          name: c.name,
          score: c.score,
          status: c.status,
          reason: c.reason,
          nextAction: c.requiredAction,
        })),
      };
    },
  },

  detect_cross_stage_contradictions: {
    name: 'detect_cross_stage_contradictions',
    description:
      'Deterministically audits all agent outputs against the Business Brief, CRM records, and approval gates for pricing mismatches, unapproved dependencies, and fabricated claims.',
    allowedAgents: ['auditor', 'product', 'ads', 'sales', 'operations'],
    inputSchema: DetectCrossStageContradictionsInputSchema,
    outputSchema: DetectCrossStageContradictionsOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      return evaluateCrossStageContradictions(input);
    },
  },

  calculate_experiment_metrics: {
    name: 'calculate_experiment_metrics',
    description:
      'Deterministically computes empirical experiment metrics (Response Rate %, Conversion Rate %, Cost Per Lead, Cost Per Conversion) with zero-division guards.',
    allowedAgents: [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ],
    inputSchema: CalculateExperimentMetricsInputSchema,
    outputSchema: CalculateExperimentMetricsOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      const metrics = calculateExperimentMetrics(input);
      const hasSufficientData =
        metrics.responseRate !== null ||
        metrics.conversionRate !== null ||
        metrics.costPerLead !== null ||
        metrics.costPerConversion !== null;
      return {
        ...metrics,
        hasSufficientData,
      };
    },
  },

  recommend_next_workflow_action: {
    name: 'recommend_next_workflow_action',
    description:
      'Deterministically evaluates workflow state, approval gates, CRM leads, and open tasks to recommend the next highest-leverage operator action and identify active bottlenecks.',
    allowedAgents: [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ],
    inputSchema: RecommendNextWorkflowActionInputSchema,
    outputSchema: RecommendNextWorkflowActionOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      const nextAction = determineNextAction(
        input.brief as any,
        input.outputs as any,
        input.approvals as any,
        input.leadsList as any,
        input.tasks as any
      );
      const bottlenecks = detectBottlenecks(
        (input.brief || {}) as any,
        (input.outputs || {}) as any,
        (input.approvals || {}) as any,
        (input.leadsList || []) as any,
        (input.tasks || []) as any
      );
      return {
        nextAction: {
          title: nextAction.title,
          description: nextAction.description,
          priority: nextAction.priority,
          route: String(nextAction.route),
          actionLabel: nextAction.actionLabel,
          reason: nextAction.reason,
        },
        bottleneckCount: bottlenecks.length,
        topBottlenecks: bottlenecks.slice(0, 5).map((b) => ({
          id: b.id,
          stage: b.stage,
          problem: b.problem,
          severity: b.severity,
          recommendedAction: b.recommendedAction,
        })),
      };
    },
  },

  get_approved_upstream_context: {
    name: 'get_approved_upstream_context',
    description:
      'Deterministically filters workflow stage outputs through human approval gates and evaluates prerequisite readiness for a target agent.',
    allowedAgents: [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ],
    inputSchema: GetApprovedUpstreamContextInputSchema,
    outputSchema: GetApprovedUpstreamContextOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      return evaluateUpstreamContextForTool(input);
    },
  },

  validate_anti_fabrication_guardrails: {
    name: 'validate_anti_fabrication_guardrails',
    description:
      'Deterministically scans candidate Ads, Sales, or Operations outputs for fabricated campaign metrics, fake star reviews, hallucinated meetings, fake employees, or unverified completed tasks.',
    allowedAgents: ['ads', 'sales', 'operations', 'auditor'],
    inputSchema: ValidateAntiFabricationGuardrailsInputSchema,
    outputSchema: ValidateAntiFabricationGuardrailsOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: (input) => {
      let violations: string[] = [];
      if (input.targetDomain === 'ads') {
        violations = detectFabricatedAdsClaims(input.payload);
      } else if (input.targetDomain === 'sales') {
        violations = detectHallucinatedSalesClaims(input.payload, input.lead as any);
      } else if (input.targetDomain === 'operations') {
        violations = detectHallucinatedOperationsClaims(
          input.payload,
          input.brief as any,
          input.realCompletedTaskIds || []
        );
      }
      return {
        targetDomain: input.targetDomain,
        passed: violations.length === 0,
        violationCount: violations.length,
        violations,
      };
    },
  },

  propose_stage_approval_transition: {
    name: 'propose_stage_approval_transition',
    description:
      'Proposes a stage approval or revision transition. Strictly requires explicit human approval (`requiresApproval: true`) before execution.',
    allowedAgents: ['operations', 'auditor'],
    inputSchema: ProposeStageApprovalTransitionInputSchema,
    outputSchema: ProposeStageApprovalTransitionOutputSchema,
    sideEffects: 'INTERNAL_STATE_PROPOSAL',
    requiresApproval: true,
    execute: (input) => {
      return {
        proposalId: `PROP-${input.targetStage.toUpperCase()}-${Date.now()}`,
        targetStage: input.targetStage,
        proposedAction: input.proposedAction,
        rationale: input.rationale,
        status: 'PROPOSAL_RECORDED' as const,
        requiresHumanConfirmation: true as const,
      };
    },
  },

  retrieve_business_knowledge: {
    name: 'retrieve_business_knowledge',
    description:
      'Retrieves semantically relevant, prompt-injection-defended business document chunks and citations from the isolated workspace VectorStore.',
    allowedAgents: [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ],
    inputSchema: RetrieveBusinessKnowledgeInputSchema,
    outputSchema: RetrieveBusinessKnowledgeOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: async (input, context) => {
      const callingAgent: AgentId =
        (context?.state?.currentAgent as AgentId) || 'research';
      const resolvedWorkspace =
        input.workspaceId ||
        context?.workspaceId ||
        context?.state?.workspaceId ||
        'real';

      const { retrievalResult, ragContext } = await retrieveRelevantContext({
        query: input.query,
        agentId: callingAgent,
        workspaceId: resolvedWorkspace,
        topK: input.topK,
        minScore: input.minScore,
        maxContextChars: input.maxContextChars,
        filters: {
          knowledgeCategories: input.knowledgeCategories,
          documentIds: input.documentIds,
          provenance: input.provenance,
          onlyApproved:
            input.onlyApproved !== undefined ? input.onlyApproved : true,
        },
      });

      const resolvedProvenance =
        ragContext.hasEvidence && ragContext.chunks.length > 0
          ? ragContext.chunks[0].provenance
          : 'NO_EVIDENCE';

      return {
        retrievalResult,
        ragContext,
        provenance: resolvedProvenance,
      };
    },
  },

  retrieve_agent_memory: {
    name: 'retrieve_agent_memory',
    description:
      'Retrieves domain-scoped, relevance-ranked, prompt-injection-defended Agent Memory items (strategic decisions, preferences, episodic approvals/rejections, and empirical experiment outcomes) from the isolated workspace AgentMemoryStore.',
    allowedAgents: [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ],
    inputSchema: RetrieveAgentMemoryInputSchema,
    outputSchema: RetrieveAgentMemoryOutputSchema,
    sideEffects: 'READ_ONLY',
    requiresApproval: false,
    execute: async (input, context) => {
      const callingAgent: AgentId =
        (context?.state?.currentAgent as AgentId) || 'research';
      const resolvedWorkspace =
        input.workspaceId ||
        context?.workspaceId ||
        context?.state?.workspaceId ||
        'real';

      const { retrievalResult, memoryContext } = await retrieveRelevantMemories({
        query: input.query,
        agentId: callingAgent,
        workspaceId: resolvedWorkspace,
        topK: input.topK,
        minRelevanceScore: input.minRelevanceScore,
        maxContextChars: input.maxContextChars,
        referenceTimeIso: context?.referenceDateIso,
        filters: {
          memoryTypes: input.memoryTypes,
          scopes: input.scopes,
          categories: input.categories,
          provenance: input.provenance,
          verificationStatuses: input.verificationStatuses,
          onlyApproved: input.onlyApproved,
          includeSuperseded: input.includeSuperseded,
          includeExpired: input.includeExpired,
        },
      });

      const resolvedProvenance =
        memoryContext.hasMemories && memoryContext.memories.length > 0
          ? memoryContext.memories[0].provenance
          : 'NO_MEMORIES';

      return {
        retrievalResult,
        memoryContext,
        provenance: resolvedProvenance,
      };
    },
  },

  write_agent_memory: {
    name: 'write_agent_memory',
    description:
      'Writes a structured memory item into the isolated workspace AgentMemoryStore under strict controlled write policies (blocking unapproved stage outputs, unverified hypothesis promotions, unauthorized categories, and demo-to-real contamination).',
    allowedAgents: [
      'research',
      'product',
      'leads',
      'content',
      'ads',
      'sales',
      'operations',
      'auditor',
    ],
    inputSchema: WriteAgentMemoryInputSchema,
    outputSchema: WriteAgentMemoryOutputSchema,
    sideEffects: 'INTERNAL_STATE_PROPOSAL',
    requiresApproval: false,
    execute: (input, context) => {
      const callingAgent: AgentId =
        (context?.state?.currentAgent as AgentId) || 'research';
      const resolvedWorkspace =
        input.workspaceId ||
        context?.workspaceId ||
        context?.state?.workspaceId ||
        'real';

      return getDefaultMemorySystem().writeMemory({
        ...input,
        workspaceId: resolvedWorkspace,
        workflowId: input.workflowId || context?.workflowId || context?.state?.workflowId,
        agentId: callingAgent,
      });
    },
  },
};

// ==========================================
// 7. REGISTRY & PERMISSION QUERY HELPERS
// ==========================================

export function getToolDefinition(toolName: string): ToolDefinition | undefined {
  if (!isKnownToolName(toolName)) return undefined;
  return TOOL_REGISTRY[toolName];
}

export function getAllowedToolsForAgent(agentId: AgentId): ToolDefinition[] {
  if (!isValidAgentId(agentId)) return [];
  const allowedNames = AGENT_ALLOWED_TOOLS[agentId] || [];
  return allowedNames.map((name) => TOOL_REGISTRY[name]).filter(Boolean);
}

export function canAgentCallTool(agentId: AgentId | string, toolName: string): boolean {
  if (!isValidAgentId(agentId) || !isKnownToolName(toolName)) {
    return false;
  }
  const tool = TOOL_REGISTRY[toolName];
  if (!tool) return false;
  return (
    tool.allowedAgents.includes(agentId) &&
    AGENT_ALLOWED_TOOLS[agentId].includes(toolName)
  );
}

function formatZodIssuesToToolErrors(error: z.ZodError<any>): ToolValidationErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.map(String).join('.') : 'root',
    message: issue.message,
    expected: String((issue as any).expected ?? issue.code),
    received: String((issue as any).received ?? 'invalid'),
  }));
}

function summarizeValue(val: unknown, maxLen = 140): string {
  try {
    const str = JSON.stringify(val);
    if (!str) return '{}';
    return str.length > maxLen ? `${str.slice(0, maxLen)}...` : str;
  } catch {
    return '[Unserializable]';
  }
}

// ==========================================
// 8. TOOL EXECUTION ENGINE (`executeToolCall`)
// ==========================================

let toolCallCounter = 0;

function nextToolCallId(agentId: string, toolName: string): string {
  toolCallCounter += 1;
  return `tcall-${agentId}-${toolName}-${Date.now()}-${toolCallCounter}`;
}

/**
 * Executes a single tool call through the 7-stage safety pipeline:
 *   1. Agent identity verification (`UNKNOWN_AGENT`)
 *   2. Tool registry lookup (`UNKNOWN_TOOL`)
 *   3. Agent-to-tool permission boundary (`UNAUTHORIZED_TOOL`)
 *   4. Human approval gate check for state-proposal tools (`APPROVAL_REQUIRED`)
 *   5. Runtime Zod input schema validation (`INVALID_TOOL_ARGUMENTS`)
 *   6. Isolated deterministic execution (`TOOL_EXECUTION_ERROR`)
 *   7. Runtime Zod output schema validation (`INVALID_TOOL_OUTPUT`)
 */
export async function executeToolCall<TOutput = any>(
  request: ToolCallRequest,
  context?: ToolExecutionContext
): Promise<ToolCallResult<TOutput>> {
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();
  const agentIdStr = String(request?.agentId || '');
  const toolNameStr = String(request?.toolName || '');
  const callId = request?.callId || nextToolCallId(agentIdStr || 'unknown', toolNameStr || 'unknown');
  const resolvedWorkspace =
    context?.workspaceId ||
    context?.state?.workspaceId ||
    ((request?.arguments as any)?.workspaceId as string) ||
    'real';

  let toolSpanId: string | undefined;
  let toolTraceId: string | undefined;
  let createdStandaloneTrace = false;

  try {
    const tracker = getDefaultObservabilityTracker();
    createdStandaloneTrace = !tracker.getActiveContext();
    const span = tracker.startSpan({
      workspaceId: resolvedWorkspace,
      workflowId: context?.workflowId || context?.state?.workflowId,
      agentId: isValidAgentId(agentIdStr) ? (agentIdStr as AgentId) : undefined,
      name: `tool.execute: ${toolNameStr || 'unknown'}`,
      kind: 'TOOL',
      attributes: {
        callId,
        agentId: agentIdStr,
        toolName: toolNameStr,
        reason: request?.reason || 'Tool execution',
      },
      setActive: true,
    });
    toolSpanId = span.spanId;
    toolTraceId = span.traceId;
  } catch {
    // Never allow observability to interrupt tool execution
  }

  const buildErrorResult = (
    errorCode: ToolErrorCode,
    errorMessage: string,
    validationErrors?: ToolValidationErrorDetail[],
    extra?: {
      operationId?: string;
      attemptCount?: number;
      retryCount?: number;
      recoveryAction?: import('./recoveryTypes').RecoveryAction;
    }
  ): ToolCallResult<TOutput> => {
    const completedAtMs = Date.now();
    try {
      if (toolTraceId && toolSpanId) {
        const tracker = getDefaultObservabilityTracker();
        tracker.endSpan(toolTraceId, toolSpanId, {
          status: 'ERROR',
          attributes: {
            errorCode,
            status: 'ERROR',
            attemptCount: extra?.attemptCount ?? 1,
            retryCount: extra?.retryCount ?? 0,
          },
          error: {
            code: errorCode,
            message: errorMessage,
          },
        });
        if (createdStandaloneTrace) {
          tracker.endTrace(toolTraceId, {
            status: 'ERROR',
            error: {
              code: errorCode,
              message: errorMessage,
            },
          });
        }
      }
    } catch {
      // Non-fatal
    }
    return {
      callId,
      ...(extra?.operationId ? { operationId: extra.operationId } : {}),
      agentId: agentIdStr,
      toolName: toolNameStr,
      status: 'ERROR',
      success: false,
      errorCode,
      errorMessage,
      ...(validationErrors ? { validationErrors } : {}),
      attemptCount: extra?.attemptCount ?? 1,
      retryCount: extra?.retryCount ?? 0,
      ...(extra?.recoveryAction ? { recoveryAction: extra.recoveryAction } : {}),
      provenance: 'DETERMINISTIC_TOOL_ERROR',
      startedAt,
      completedAt: new Date(completedAtMs).toISOString(),
      durationMs: Math.max(1, completedAtMs - startedAtMs),
    };
  };

  const operationId =
    context?.operationId ||
    generateOperationId(
      'TOOL_EXECUTION',
      `${agentIdStr || 'agent'}.${toolNameStr || 'tool'}`,
      context?.idempotencyKey
    );

  const recordNonRetryableBoundaryFailure = async (
    errorCode: ToolErrorCode,
    errorMessage: string
  ) => {
    try {
      const recoveryEngine = getDefaultRecoveryEngine();
      await recoveryEngine.executeWithRecovery({
        workspaceId: resolvedWorkspace,
        workflowId: context?.workflowId || context?.state?.workflowId,
        agentId: isValidAgentId(agentIdStr) ? (agentIdStr as AgentId) : undefined,
        domain: 'TOOL_EXECUTION',
        operationName: `tool.boundary.${toolNameStr || 'unknown'}`,
        operationId,
        isReadOnlyTool: false,
        useCircuitBreaker: false,
        retryPolicy: { maxRetries: 0 },
        operationFn: () => {
          const err: any = new Error(errorMessage);
          err.code = errorCode;
          throw err;
        },
      });
    } catch {
      // Non-fatal
    }
  };

  // 1. Validate Agent ID
  if (!isValidAgentId(agentIdStr)) {
    const msg = `Unknown or unauthorized agentId "${agentIdStr}". Must be one of: ${KNOWN_AGENT_IDS.join(', ')}.`;
    await recordNonRetryableBoundaryFailure('UNKNOWN_AGENT', msg);
    return buildErrorResult('UNKNOWN_AGENT', msg, undefined, {
      operationId,
      attemptCount: 1,
      retryCount: 0,
      recoveryAction: 'ABORT_STAGE',
    });
  }

  // 2. Lookup Tool in Registry
  if (!isKnownToolName(toolNameStr)) {
    const msg = `Unknown tool "${toolNameStr}". Tool is not registered in TOOL_REGISTRY.`;
    await recordNonRetryableBoundaryFailure('UNKNOWN_TOOL', msg);
    return buildErrorResult('UNKNOWN_TOOL', msg, undefined, {
      operationId,
      attemptCount: 1,
      retryCount: 0,
      recoveryAction: 'ABORT_STAGE',
    });
  }

  const toolDef = TOOL_REGISTRY[toolNameStr];

  // 3. Enforce Agent-Level Tool Permission Boundary
  if (!canAgentCallTool(agentIdStr, toolNameStr)) {
    const msg = `Agent "${agentIdStr}" is not permitted to invoke tool "${toolNameStr}". Allowed agents for "${toolNameStr}": [${toolDef.allowedAgents.join(', ')}].`;
    await recordNonRetryableBoundaryFailure('UNAUTHORIZED_TOOL', msg);
    return buildErrorResult('UNAUTHORIZED_TOOL', msg, undefined, {
      operationId,
      attemptCount: 1,
      retryCount: 0,
      recoveryAction: 'ABORT_STAGE',
    });
  }

  // 4. Enforce Approval Gate for tools with requiresApproval: true
  if (toolDef.requiresApproval && !context?.humanApprovalGranted) {
    const msg = `Tool "${toolNameStr}" has sideEffects="${toolDef.sideEffects}" and requires explicit human approval (humanApprovalGranted=true) before execution.`;
    await recordNonRetryableBoundaryFailure('APPROVAL_REQUIRED', msg);
    return buildErrorResult('APPROVAL_REQUIRED', msg, undefined, {
      operationId,
      attemptCount: 1,
      retryCount: 0,
      recoveryAction: 'PAUSE_FOR_APPROVAL',
    });
  }

  // 5. Validate Tool Input Arguments via Zod
  const inputParse = toolDef.inputSchema.safeParse(request.arguments);
  if (!inputParse.success) {
    const details = formatZodIssuesToToolErrors(inputParse.error);
    const msg = `Invalid arguments for tool "${toolNameStr}": ${details
      .map((d) => `${d.field} (${d.message})`)
      .join('; ')}`;
    await recordNonRetryableBoundaryFailure('INVALID_TOOL_ARGUMENTS', msg);
    return buildErrorResult('INVALID_TOOL_ARGUMENTS', msg, details, {
      operationId,
      attemptCount: 1,
      retryCount: 0,
      recoveryAction: 'ABORT_STAGE',
    });
  }

  // 6. Execute Deterministic Tool Function Safely with Stage 2.9 Recovery
  const isReadOnlyTool = toolDef.sideEffects === 'READ_ONLY';
  const effectiveContext: ToolExecutionContext = {
    ...context,
    state: {
      ...(context?.state || {}),
      currentAgent: agentIdStr as AgentId,
    },
  };

  const recoveryEngine = getDefaultRecoveryEngine();
  const recoveryResult = await recoveryEngine.executeWithRecovery<unknown>({
    workspaceId: resolvedWorkspace,
    workflowId: context?.workflowId || context?.state?.workflowId,
    agentId: agentIdStr as AgentId,
    domain: 'TOOL_EXECUTION',
    operationName: `tool.execute.${toolNameStr}`,
    operationId,
    idempotencyKey: context?.idempotencyKey,
    deduplicateSuccess: !isReadOnlyTool || Boolean(context?.idempotencyKey),
    isReadOnlyTool,
    useCircuitBreaker: false,
    retryPolicy: isReadOnlyTool
      ? context?.retryPolicy
      : { maxRetries: 0, ...(context?.retryPolicy || {}) },
    timeoutPolicy: context?.timeoutMs
      ? { domain: 'TOOL_EXECUTION', timeoutMs: context.timeoutMs, retryOnTimeout: isReadOnlyTool }
      : undefined,
    operationFn: async (attemptNumber) => {
      if (context?.simulatedToolExecutor) {
        return await context.simulatedToolExecutor(inputParse.data, effectiveContext, attemptNumber);
      }
      return await toolDef.execute(inputParse.data, effectiveContext);
    },
  });

  if (!recoveryResult.success) {
    return buildErrorResult(
      'TOOL_EXECUTION_ERROR',
      `Tool "${toolNameStr}" threw an execution error: ${recoveryResult.error || 'Tool execution failed'}`,
      undefined,
      {
        operationId: recoveryResult.operationId,
        attemptCount: recoveryResult.attemptCount,
        retryCount: recoveryResult.retryCount,
        recoveryAction: recoveryResult.recoveryAction,
      }
    );
  }

  const rawOutput = recoveryResult.data;

  // 7. Validate Tool Output via Zod
  const outputParse = toolDef.outputSchema.safeParse(rawOutput);
  if (!outputParse.success) {
    const details = formatZodIssuesToToolErrors(outputParse.error);
    return buildErrorResult(
      'INVALID_TOOL_OUTPUT',
      `Tool "${toolNameStr}" returned output that violated its outputSchema: ${details
        .map((d) => `${d.field} (${d.message})`)
        .join('; ')}`,
      details,
      {
        operationId: recoveryResult.operationId,
        attemptCount: recoveryResult.attemptCount,
        retryCount: recoveryResult.retryCount,
        recoveryAction: 'ABORT_STAGE',
      }
    );
  }

  const completedAtMs = Date.now();
  const completedAt = new Date(completedAtMs).toISOString();
  const validatedOutput = outputParse.data as TOutput;
  const outputProvenance =
    validatedOutput &&
    typeof validatedOutput === 'object' &&
    typeof (validatedOutput as any).provenance === 'string'
      ? (validatedOutput as any).provenance
      : 'DETERMINISTIC_TOOL';

  try {
    if (toolTraceId && toolSpanId) {
      const tracker = getDefaultObservabilityTracker();
      tracker.endSpan(toolTraceId, toolSpanId, {
        status: 'OK',
        attributes: {
          status: 'SUCCESS',
          provenance: outputProvenance,
          sideEffects: toolDef.sideEffects,
          attemptCount: recoveryResult.attemptCount,
          retryCount: recoveryResult.retryCount,
          duplicatePrevented: recoveryResult.duplicatePrevented,
        },
      });
      if (createdStandaloneTrace) {
        tracker.endTrace(toolTraceId, {
          status: 'OK',
          provenance: outputProvenance,
        });
      }
    }
  } catch {
    // Non-fatal
  }

  return {
    callId,
    operationId: recoveryResult.operationId,
    agentId: agentIdStr,
    toolName: toolNameStr,
    status: 'SUCCESS',
    success: true,
    data: validatedOutput,
    attemptCount: recoveryResult.attemptCount,
    retryCount: recoveryResult.retryCount,
    recoveryAction: recoveryResult.recoveryAction,
    duplicatePrevented: recoveryResult.duplicatePrevented,
    provenance: outputProvenance,
    startedAt,
    completedAt,
    durationMs: Math.max(1, completedAtMs - startedAtMs),
  };
}

/**
 * Converts a ToolCallResult + ToolCallRequest into a compact, auditable ToolExecutionLogEntry
 */
export function toToolExecutionLogEntry(
  result: ToolCallResult,
  request: ToolCallRequest,
  workflowId?: string
): ToolExecutionLogEntry {
  return {
    callId: result.callId,
    ...(workflowId ? { workflowId } : {}),
    agentId: (isValidAgentId(result.agentId) ? result.agentId : 'research') as AgentId,
    toolName: result.toolName,
    argumentsSummary: summarizeValue(request.arguments),
    resultSummary: result.success
      ? summarizeValue(result.data)
      : `[${result.errorCode}] ${result.errorMessage}`,
    status: result.status,
    ...(result.errorCode ? { errorCode: result.errorCode } : {}),
    ...(result.errorMessage ? { errorMessage: result.errorMessage } : {}),
    provenance: result.provenance,
    startedAt: result.startedAt,
    completedAt: result.completedAt,
    durationMs: result.durationMs,
  };
}

/**
 * Executes a batch of tool calls in sequence and returns both full results and log entries.
 */
export async function executeToolCallBatch(
  requests: ToolCallRequest[],
  context?: ToolExecutionContext
): Promise<{
  results: ToolCallResult[];
  logs: ToolExecutionLogEntry[];
}> {
  const results: ToolCallResult[] = [];
  const logs: ToolExecutionLogEntry[] = [];

  for (const req of requests) {
    const res = await executeToolCall(req, context);
    results.push(res);
    logs.push(toToolExecutionLogEntry(res, req, context?.workflowId));
  }

  return { results, logs };
}

// ==========================================
// 9. DETERMINISTIC PRE-COMPUTATION PIPELINE PER AGENT
// ==========================================

/**
 * Builds the default semantic retrieval query for a given agent based on its role and the Business Brief.
 */
export function buildDefaultRetrievalQueryForAgent(
  agentId: AgentId,
  brief?: Partial<BusinessBrief>
): string {
  const offer = brief?.whatISell?.trim() || 'B2B product and service offer';
  const icp = brief?.whoItIsFor?.trim() || 'target customers';
  const channel = brief?.whereCustomersAre?.trim() || 'acquisition channels';
  const goal = brief?.thirtyDayGoal?.trim() || '30-day revenue goal';

  switch (agentId) {
    case 'research':
      return `Market research, competitor analysis, demand signals, and customer problems for ${offer} targeting ${icp}`;
    case 'product':
      return `Product strategy, offer positioning, pricing tiers, deliverables, and SLA for ${offer} targeting ${icp}`;
    case 'leads':
      return `Lead intelligence, ideal customer profile, buyer roles, sourcing channels (${channel}), and qualification criteria for ${icp}`;
    case 'content':
      return `Content strategy, brand voice, authority hooks, case studies, and messaging assets for ${offer} on ${channel}`;
    case 'ads':
      return `Paid acquisition playbook, ad creative angles, budget allocation, target CPA/ROAS benchmarks for ${offer}`;
    case 'sales':
      return `Sales playbook, outreach sequences, discovery call script, objection handling, and pricing terms for ${offer}`;
    case 'operations':
      return `Operations SOP, 30-day execution roadmap, sprint tasks, milestones, and delivery dependencies for ${goal}`;
    case 'auditor':
      return `Quality and feasibility audit, verified pricing, compliance evidence, SLA commitments, and risk constraints for ${offer}`;
  }
}

/**
 * Builds the canonical set of deterministic tool calls that should run for a given agent
 * before/during its execution so that verified metrics, readiness states, blockers,
 * and RAG business knowledge are deterministically retrieved rather than guessed by the LLM.
 */
export function buildDefaultToolRequestsForAgent(
  agentId: AgentId,
  state: Partial<AgentWorkflowState>,
  options?: {
    targetLead?: Partial<LeadItem> | null;
    isTeamRun?: boolean;
    workspaceId?: string;
    ragQuery?: string;
    additionalToolCalls?: Array<{
      toolName: string;
      arguments: unknown;
      reason?: string;
    }>;
  }
): ToolCallRequest[] {
  const brief = (state.brief || {}) as Record<string, unknown>;
  const outputs = (state.outputs || {}) as Record<string, unknown>;
  const approvals = (state.approvals || {}) as Record<string, StageApproval>;
  const approvedContext = (state.approvedContext || {}) as Record<string, unknown>;
  const leadsList = (state.leadsList || []) as LeadItem[];
  const tasks = (state.tasks || []) as any[];
  const targetLead = options?.targetLead ?? leadsList[0] ?? null;
  const workspaceId = options?.workspaceId || state.workspaceId || 'real';
  const ragQuery =
    options?.ragQuery?.trim() ||
    buildDefaultRetrievalQueryForAgent(agentId, brief as Partial<BusinessBrief>);

  const requests: ToolCallRequest[] = [
    {
      agentId,
      toolName: 'get_approved_upstream_context',
      arguments: {
        targetAgentId: agentId,
        outputs,
        approvals,
        brief,
        isTeamRun: Boolean(options?.isTeamRun),
      },
      reason: `Verify approved upstream context and gate status for ${agentId}`,
    },
    {
      agentId,
      toolName: 'retrieve_business_knowledge',
      arguments: {
        query: ragQuery,
        workspaceId,
        topK: 4,
      },
      reason: `Retrieve domain-scoped RAG business knowledge and citations for ${agentId} in workspace "${workspaceId}"`,
    },
    {
      agentId,
      toolName: 'retrieve_agent_memory',
      arguments: {
        query: ragQuery,
        workspaceId,
        topK: 5,
      },
      reason: `Retrieve domain-scoped retained Agent Memory (decisions, preferences, experiment outcomes, and revision feedback) for ${agentId} in workspace "${workspaceId}"`,
    },
  ];

  switch (agentId) {
    case 'research': {
      requests.push({
        agentId: 'research',
        toolName: 'calculate_business_readiness',
        arguments: { brief, outputs, approvals, leadsList: leadsList as any, tasks },
        reason: 'Compute baseline business readiness before market research synthesis',
      });
      break;
    }

    case 'product': {
      requests.push({
        agentId: 'product',
        toolName: 'calculate_business_readiness',
        arguments: { brief, outputs, approvals, leadsList: leadsList as any, tasks },
        reason: 'Compute Market & Product readiness score from approved research',
      });
      break;
    }

    case 'leads': {
      requests.push({
        agentId: 'leads',
        toolName: 'evaluate_lead_readiness',
        arguments: { lead: (targetLead as any) || null },
        reason: 'Evaluate existing lead readiness and missing CRM fields',
      });
      break;
    }

    case 'content': {
      requests.push({
        agentId: 'content',
        toolName: 'recommend_next_workflow_action',
        arguments: { brief, outputs, approvals, leadsList: leadsList as any, tasks },
        reason: 'Align content calendar priorities with current workflow bottlenecks',
      });
      break;
    }

    case 'ads': {
      const existingAdsMetrics = (outputs.ads as any)?.deterministicMetrics;
      requests.push({
        agentId: 'ads',
        toolName: 'calculate_ads_metrics',
        arguments: {
          campaigns: existingAdsMetrics
            ? {
                budget: Number(existingAdsMetrics.budget) || 0,
                spend: Number(existingAdsMetrics.spend) || 0,
                impressions: Number(existingAdsMetrics.impressions) || 0,
                clicks: Number(existingAdsMetrics.clicks) || 0,
                leads: Number(existingAdsMetrics.leads) || 0,
                conversions: Number(existingAdsMetrics.conversions) || 0,
                revenue: Number(existingAdsMetrics.revenue) || 0,
                provenance: existingAdsMetrics.provenance || 'NEEDS VERIFICATION',
              }
            : { budget: 150, spend: 0, impressions: 0, clicks: 0, leads: 0, conversions: 0, revenue: 0 },
          currencySymbol: '$',
        },
        reason: 'Deterministically compute baseline Ads KPIs and zero-division guards',
      });
      break;
    }

    case 'sales': {
      requests.push(
        {
          agentId: 'sales',
          toolName: 'evaluate_lead_readiness',
          arguments: { lead: (targetLead as any) || null },
          reason: 'Run deterministic Sales Readiness, Deal Stage, and Follow-Up state machines',
        },
        {
          agentId: 'sales',
          toolName: 'calculate_sales_pipeline_metrics',
          arguments: {
            leads: leadsList as any,
            includeDemo: false,
            currency: '$',
          },
          reason: 'Deterministically compute verified CRM pipeline metrics (isolating demo leads)',
        }
      );
      break;
    }

    case 'operations': {
      const existingOpsTasks = (outputs.operations as any)?.tasks || [];
      requests.push(
        {
          agentId: 'operations',
          toolName: 'detect_operational_blockers',
          arguments: {
            tasks: existingOpsTasks,
            approvedContext,
            approvals: approvals as any,
            brief,
          },
          reason: 'Detect operational blockers across tasks, dependencies, and Sales readiness',
        },
        {
          agentId: 'operations',
          toolName: 'calculate_operations_metrics',
          arguments: {
            tasks: existingOpsTasks,
            blockers: [],
            includeDemo: false,
            sprintDaysElapsed: 7,
          },
          reason: 'Compute deterministic operational velocity and completion metrics',
        }
      );
      break;
    }

    case 'auditor': {
      requests.push(
        {
          agentId: 'auditor',
          toolName: 'detect_cross_stage_contradictions',
          arguments: { brief, outputs, approvals, leadsList: leadsList as any },
          reason: 'Audit all 7 upstream stages for pricing contradictions and unsubstantiated claims',
        },
        {
          agentId: 'auditor',
          toolName: 'calculate_business_readiness',
          arguments: { brief, outputs, approvals, leadsList: leadsList as any, tasks },
          reason: 'Compute 8-category readiness scorecard for final audit verification',
        }
      );
      break;
    }
  }

  // Append any caller-requested or LLM-requested tool calls
  if (Array.isArray(options?.additionalToolCalls)) {
    for (const tc of options.additionalToolCalls) {
      if (tc && typeof tc === 'object' && typeof tc.toolName === 'string') {
        requests.push({
          agentId,
          toolName: tc.toolName,
          arguments: tc.arguments,
          reason: tc.reason || 'Requested tool call',
        });
      }
    }
  }

  return requests;
}

/**
 * Executes the pre-computation and requested tools for an agent, returning:
 * - `resultsByTool`: map of toolName -> ToolCallResult
 * - `allResults`: ordered list of ToolCallResult
 * - `logs`: ordered list of ToolExecutionLogEntry
 * - `summaryForPrompt`: compact deterministic context block for Gemini prompt grounding
 */
export async function runAgentPreComputationTools(
  agentId: AgentId,
  state: Partial<AgentWorkflowState>,
  options?: {
    targetLead?: Partial<LeadItem> | null;
    isTeamRun?: boolean;
    humanApprovalGranted?: boolean;
    workspaceId?: string;
    ragQuery?: string;
    additionalToolCalls?: Array<{
      toolName: string;
      arguments: unknown;
      reason?: string;
    }>;
  }
): Promise<{
  resultsByTool: Record<string, ToolCallResult>;
  allResults: ToolCallResult[];
  logs: ToolExecutionLogEntry[];
  summaryForPrompt: string;
  ragContext?: RAGContext;
  citations: RAGCitation[];
  memoryContext?: AgentMemoryContext;
  memoryCitations: MemoryCitation[];
}> {
  const workspaceId = options?.workspaceId || state.workspaceId || 'real';
  const requests = buildDefaultToolRequestsForAgent(agentId, state, {
    ...options,
    workspaceId,
  });
  const { results, logs } = await executeToolCallBatch(requests, {
    workflowId: state.workflowId,
    workspaceId,
    state,
    isTeamRun: options?.isTeamRun,
    humanApprovalGranted: options?.humanApprovalGranted,
  });

  const resultsByTool: Record<string, ToolCallResult> = {};
  const promptLines: string[] = [];
  let ragContext: RAGContext | undefined;
  let citations: RAGCitation[] = [];
  let memoryContext: AgentMemoryContext | undefined;
  let memoryCitations: MemoryCitation[] = [];

  for (const res of results) {
    resultsByTool[res.toolName] = res;
    if (res.toolName === 'retrieve_business_knowledge' && res.success && res.data?.ragContext) {
      ragContext = res.data.ragContext as RAGContext;
      citations = ragContext.citations || [];
      continue;
    }
    if (res.toolName === 'retrieve_agent_memory' && res.success && res.data?.memoryContext) {
      memoryContext = res.data.memoryContext as AgentMemoryContext;
      memoryCitations = memoryContext.citations || [];
      continue;
    }
    if (res.success && res.data !== undefined) {
      promptLines.push(
        `- [${res.toolName}] (PROVENANCE: ${res.provenance}): ${summarizeValue(res.data, 260)}`
      );
    }
  }

  let summaryForPrompt =
    promptLines.length > 0
      ? `\nDETERMINISTIC TOOL OUTPUTS (AUTHORITATIVE — DO NOT CONTRADICT OR FABRICATE):\n${promptLines.join('\n')}\n`
      : '';

  if (ragContext) {
    if (ragContext.hasEvidence && ragContext.formattedContext) {
      summaryForPrompt += `\nRETRIEVED BUSINESS KNOWLEDGE (RAG EVIDENCE — WORKSPACE: ${ragContext.workspaceId}):\n${ragContext.formattedContext}\n`;
    } else {
      summaryForPrompt += `\nRETRIEVED BUSINESS KNOWLEDGE STATUS: ${
        ragContext.insufficientEvidenceNotice || 'Insufficient retrieved evidence.'
      } (${ragContext.status}) — Do not invent document citations.\n`;
    }
  }

  if (memoryContext) {
    if (memoryContext.hasMemories && memoryContext.formattedContext) {
      summaryForPrompt += `\nRETRIEVED AGENT MEMORY (HISTORICAL DECISIONS, PREFERENCES & OUTCOMES — WORKSPACE: ${memoryContext.workspaceId}):\n${memoryContext.formattedContext}\n`;
    } else {
      summaryForPrompt += `\nRETRIEVED AGENT MEMORY STATUS: ${
        memoryContext.emptyMemoryNotice || 'No matching retained agent memories found.'
      } (${memoryContext.status})\n`;
    }
  }

  return {
    resultsByTool,
    allResults: results,
    logs,
    summaryForPrompt,
    ragContext,
    citations,
    memoryContext,
    memoryCitations,
  };
}
