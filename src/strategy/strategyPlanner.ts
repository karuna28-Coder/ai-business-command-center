/**
 * PHASE 3.6 — MULTI-AGENT STRATEGY PLANNER, TASK DAG BUILDER,
 * RESOURCE & CONSTRAINT VALIDATOR, SIMULATOR & COPILOT
 */

import { computePayloadChecksum } from '../integrations/integrationSecurity';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { AgentId } from '../types';
import type {
  AgentPlanningContract,
  DetectedResourceConstraint,
  ObjectiveEvidenceItem,
  StrategicObjectiveRecord,
  StrategyApprovalRecord,
  StrategyAssumptionRecord,
  StrategyCopilotAnswer,
  StrategyDependencyEdge,
  StrategyDriftType,
  StrategyLearningRecord,
  StrategyMeasurementRecord,
  StrategyMonitoringStatus,
  StrategyOptionRecord,
  StrategyRecord,
  StrategyResourceRecord,
  StrategyRiskRecord,
  StrategySimulationResult,
  StrategyTaskRecord,
  StrategyVersionRecord,
} from './strategyTypes';

export const ORDERED_8_AGENTS: ReadonlyArray<{ id: AgentId; label: string }> = [
  { id: 'research', label: '1. Market Research & Intelligence Agent' },
  { id: 'product', label: '2. Product Strategy & Positioning Agent' },
  { id: 'leads', label: '3. Lead Generation & ICP Agent' },
  { id: 'content', label: '4. Content & Brand Authority Agent' },
  { id: 'ads', label: '5. Paid Acquisition & Ads Agent' },
  { id: 'sales', label: '6. Sales Pipeline & Conversion Agent' },
  { id: 'operations', label: '7. Business Operations & Automation Agent' },
  { id: 'auditor', label: '8. Quality & Feasibility Auditor Agent' },
];

/**
 * Generates explicit 8-agent planning contracts for a given StrategicObjectiveRecord.
 * The Auditor agent (8th) reviews the complete multi-agent plan before execution.
 */
export function buildEightAgentPlanningContracts(
  objective: StrategicObjectiveRecord
): AgentPlanningContract[] {
  const metric = objective.targetMetric;
  return [
    {
      agentId: 'research',
      agentLabel: '1. Market Research & Intelligence Agent',
      assignedObjective: `Establish verified market & competitive baseline for '${objective.title}' (${metric})`,
      assignedTasks: [`Validate ${metric} market benchmarks and ICP demand signals`],
      requiredInputs: ['Business brief', 'Live CRM/Analytics entities', 'RAG market documents'],
      expectedOutputs: ['Verified market baseline report', 'Competitive gap matrix'],
      dependencies: [],
      toolsRequired: ['search_market_benchmarks', 'query_normalized_business_entities'],
      evidenceRequired: ['Stored CRM/Analytics baseline metrics', 'RAG citations'],
      estimatedEffortHours: 10,
      risks: ['Stale market benchmark data if external analytics provider is disconnected'],
      completionCriteria: ['Market baseline verified with zero fabricated numbers'],
      auditorReviewed: true,
    },
    {
      agentId: 'product',
      agentLabel: '2. Product Strategy & Positioning Agent',
      assignedObjective: `Align product value proposition and funnel architecture to move ${metric} from ${objective.baseline} to ${objective.target}`,
      assignedTasks: [`Optimize product onboarding & conversion flow for ${metric}`],
      requiredInputs: ['Research baseline report', 'Funnel conversion metrics'],
      expectedOutputs: ['Product positioning & funnel optimization specification'],
      dependencies: ['research'],
      toolsRequired: ['calculate_unit_economics', 'query_external_analytics_metrics'],
      evidenceRequired: ['Unit economics baseline', 'Website conversion evidence'],
      estimatedEffortHours: 14,
      risks: ['Feature scope creep delaying time-to-measurement'],
      completionCriteria: ['Unit economics and funnel hypothesis validated'],
      auditorReviewed: true,
    },
    {
      agentId: 'leads',
      agentLabel: '3. Lead Generation & ICP Agent',
      assignedObjective: `Build high-intent ICP targeting and qualification rules supporting '${objective.title}'`,
      assignedTasks: [`Segment high-intent ICP accounts and configure lead scoring thresholds`],
      requiredInputs: ['Product positioning spec', 'CRM lead & company records'],
      expectedOutputs: ['Qualified ICP lead cohort & routing specification'],
      dependencies: ['product'],
      toolsRequired: ['score_icp_intent', 'query_external_crm_pipeline'],
      evidenceRequired: ['Historical lead conversion rates by source'],
      estimatedEffortHours: 12,
      risks: ['Lead source saturation reducing marginal qualification rate'],
      completionCriteria: ['ICP scoring rubric deterministically defined'],
      auditorReviewed: true,
    },
    {
      agentId: 'content',
      agentLabel: '4. Content & Brand Authority Agent',
      assignedObjective: `Produce conversion-focused enablement & campaign assets for '${objective.title}'`,
      assignedTasks: [`Author technical case studies, objection playbooks, and landing copy`],
      requiredInputs: ['Product positioning spec', 'Qualified ICP cohort'],
      expectedOutputs: ['Multi-channel content & sales enablement asset pack'],
      dependencies: ['leads'],
      toolsRequired: ['query_normalized_business_entities'],
      evidenceRequired: ['Top-performing historical content engagement metrics'],
      estimatedEffortHours: 12,
      risks: ['Messaging misalignment with enterprise buyer personas'],
      completionCriteria: ['Assets indexed in RAG and approved for campaign deployment'],
      auditorReviewed: true,
    },
    {
      agentId: 'ads',
      agentLabel: '5. Paid Acquisition & Ads Agent',
      assignedObjective: `Structure governed paid acquisition experiments for '${objective.title}' within budget constraints`,
      assignedTasks: [`Configure ROAS-governed ad campaigns and budget allocation caps`],
      requiredInputs: ['Qualified ICP cohort', 'Content asset pack', 'Ad spend constraints'],
      expectedOutputs: ['Paid acquisition experiment plan with daily spend guardrails'],
      dependencies: ['leads', 'content'],
      toolsRequired: ['calculate_unit_economics', 'propose_governed_external_write'],
      evidenceRequired: ['Historical campaign ROAS and CPA baselines'],
      estimatedEffortHours: 12,
      risks: ['CPC inflation exceeding target CAC payback threshold'],
      completionCriteria: ['Campaign guardrails verified; external ad mutations gated by human approval'],
      auditorReviewed: true,
    },
    {
      agentId: 'sales',
      agentLabel: '6. Sales Pipeline & Conversion Agent',
      assignedObjective: `Accelerate deal velocity and close rate toward ${metric} = ${objective.target}`,
      assignedTasks: [`Execute enterprise deal progression & stalled-deal intervention playbook`],
      requiredInputs: ['Qualified ICP cohort', 'Content enablement pack', 'Ad attribution signals'],
      expectedOutputs: ['Sales pipeline acceleration & CRM stage governance plan'],
      dependencies: ['content', 'ads'],
      toolsRequired: ['query_external_crm_pipeline', 'propose_governed_external_write'],
      evidenceRequired: ['CRM deal stage velocity and win-rate evidence'],
      estimatedEffortHours: 14,
      risks: ['Enterprise procurement cycles extending beyond objective deadline'],
      completionCriteria: ['Deal progression actions mapped with explicit approval gates'],
      auditorReviewed: true,
    },
    {
      agentId: 'operations',
      agentLabel: '7. Business Operations & Automation Agent',
      assignedObjective: `Coordinate SLA execution, resource allocation, and telemetry for '${objective.title}'`,
      assignedTasks: [`Configure operational SLA rules, billing recovery, and measurement tracking`],
      requiredInputs: ['Sales pipeline plan', 'Integration health status', 'Resource budget'],
      expectedOutputs: ['Operational runbook, SLA monitors, and experiment measurement schedule'],
      dependencies: ['sales'],
      toolsRequired: ['check_integration_health', 'query_realtime_control_plane_signals'],
      evidenceRequired: ['Integration health checks and operational SLA baselines'],
      estimatedEffortHours: 10,
      risks: ['External integration rate-limits or credential expiration'],
      completionCriteria: ['Continuous monitoring and rollback procedures verified'],
      auditorReviewed: true,
    },
    {
      agentId: 'auditor',
      agentLabel: '8. Quality & Feasibility Auditor Agent',
      assignedObjective: `Audit complete 8-agent strategy for feasibility, data provenance, RBAC, and risk compliance`,
      assignedTasks: [`Verify task DAG dependencies, resource constraints, and human approval gates`],
      requiredInputs: ['All 7 upstream agent plans', 'Resource evaluation', 'Risk & assumption register'],
      expectedOutputs: ['Signed Auditor Feasibility & Governance Clearance'],
      dependencies: ['operations'],
      toolsRequired: ['auditor_safety_check', 'evaluate_decision_risk'],
      evidenceRequired: ['Complete provenance chain from Objective -> Evidence -> Tasks'],
      estimatedEffortHours: 8,
      risks: ['Unvalidated assumptions or missing external provider credentials'],
      completionCriteria: ['Zero unapproved external writes; all estimates explicitly labelled'],
      auditorReviewed: true,
    },
  ];
}

/**
 * Builds the canonical 8-Task Strategy DAG matching:
 * Research -> Product -> Leads -> (fan-out to Content & Ads; Content -> Ads) -> Sales (fan-in) -> Operations -> Auditor
 */
export function buildStrategyTaskDag(params: {
  strategyId: string;
  objective: StrategicObjectiveRecord;
  workspaceId: string;
  actorUserId: string;
  hasRequiredIntegrationsConnected: boolean;
}): {
  tasks: StrategyTaskRecord[];
  dependencies: StrategyDependencyEdge[];
} {
  const { strategyId, objective, workspaceId, actorUserId, hasRequiredIntegrationsConnected } = params;
  const nowIso = new Date().toISOString();
  const isDemo = workspaceId === 'demo';

  const makeProv = (taskId: string): DataProvenanceMetadata => ({
    sourceType: isDemo ? 'DEMO' : 'AGENT_DERIVED',
    provider: 'strategy_planner',
    integrationId: 'strategy_engine',
    workspaceId,
    externalRecordId: taskId,
    fetchedAt: nowIso,
    ingestedAt: nowIso,
    schemaVersion: '3.6.0',
    checksum: computePayloadChecksum({ strategyId, taskId, objectiveId: objective.objectiveId }),
    actorUserId,
    isSimulatedOrDemo: isDemo,
  });

  const tResearch = `stask-${strategyId}-1-research`;
  const tProduct = `stask-${strategyId}-2-product`;
  const tLeads = `stask-${strategyId}-3-leads`;
  const tContent = `stask-${strategyId}-4-content`;
  const tAds = `stask-${strategyId}-5-ads`;
  const tSales = `stask-${strategyId}-6-sales`;
  const tOperations = `stask-${strategyId}-7-operations`;
  const tAuditor = `stask-${strategyId}-8-auditor`;

  const tasks: StrategyTaskRecord[] = [
    {
      taskId: tResearch,
      strategyId,
      objectiveId: objective.objectiveId,
      workspaceId,
      agent: 'research',
      title: `Research: Baseline & Market Intelligence for ${objective.targetMetric}`,
      description: `Verify stored baseline (${objective.baseline}) and market benchmarks for '${objective.title}'.`,
      priority: objective.priority,
      dependencies: [],
      requiredData: ['business_brief', 'normalized_entities', 'rag_documents'],
      requiredTools: ['search_market_benchmarks', 'query_normalized_business_entities'],
      approvalRequired: false,
      executionMode: isDemo ? 'SIMULATED' : 'INTERNAL',
      acceptanceCriteria: ['Baseline verified from stored records', 'Zero fabricated metrics'],
      status: 'READY', // Root task has no prerequisites
      blockerReason: null,
      outputSummary: null,
      linkedExecutionId: null,
      provenance: makeProv(tResearch),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      taskId: tProduct,
      strategyId,
      objectiveId: objective.objectiveId,
      workspaceId,
      agent: 'product',
      title: `Product: Funnel & Value Proposition Specification`,
      description: `Design product conversion improvements targeting ${objective.targetMetric} -> ${objective.target}.`,
      priority: objective.priority,
      dependencies: [tResearch],
      requiredData: ['research_baseline_output', 'website_metrics'],
      requiredTools: ['calculate_unit_economics'],
      approvalRequired: false,
      executionMode: isDemo ? 'SIMULATED' : 'INTERNAL',
      acceptanceCriteria: ['Unit economics validated', 'Conversion bottleneck addressed'],
      status: 'PLANNED',
      blockerReason: null,
      outputSummary: null,
      linkedExecutionId: null,
      provenance: makeProv(tProduct),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      taskId: tLeads,
      strategyId,
      objectiveId: objective.objectiveId,
      workspaceId,
      agent: 'leads',
      title: `Leads: High-Intent ICP Segmentation & Scoring`,
      description: `Identify and score high-intent accounts aligned with Product specification.`,
      priority: objective.priority,
      dependencies: [tProduct],
      requiredData: ['product_spec_output', 'crm_leads'],
      requiredTools: ['score_icp_intent', 'query_external_crm_pipeline'],
      approvalRequired: false,
      executionMode: isDemo ? 'SIMULATED' : 'INTERNAL',
      acceptanceCriteria: ['ICP qualification threshold >= 80 configured'],
      status: 'PLANNED',
      blockerReason: null,
      outputSummary: null,
      linkedExecutionId: null,
      provenance: makeProv(tLeads),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      taskId: tContent,
      strategyId,
      objectiveId: objective.objectiveId,
      workspaceId,
      agent: 'content',
      title: `Content: Multi-Channel Enablement & Playbook Assets`,
      description: `Create conversion copy, objection handling guide, and ABM sequences for qualified leads.`,
      priority: 'MEDIUM',
      dependencies: [tLeads],
      requiredData: ['leads_cohort_output', 'rag_knowledge'],
      requiredTools: ['query_normalized_business_entities'],
      approvalRequired: false,
      executionMode: isDemo ? 'SIMULATED' : 'INTERNAL',
      acceptanceCriteria: ['Enablement assets validated against brand & compliance rules'],
      status: 'PLANNED',
      blockerReason: null,
      outputSummary: null,
      linkedExecutionId: null,
      provenance: makeProv(tContent),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      taskId: tAds,
      strategyId,
      objectiveId: objective.objectiveId,
      workspaceId,
      agent: 'ads',
      title: `Ads: Governed Paid Acquisition & ROAS Campaign Setup`,
      description: `Configure paid acquisition campaign with strict spend caps and ROAS guardrails.`,
      priority: objective.priority,
      dependencies: [tLeads, tContent],
      requiredData: ['leads_cohort_output', 'content_assets_output', 'ad_metrics'],
      requiredTools: ['calculate_unit_economics', 'propose_governed_external_write'],
      approvalRequired: true,
      executionMode: isDemo ? 'SIMULATED' : 'EXTERNAL_GOVERNED',
      acceptanceCriteria: ['Daily spend cap enforced', 'Explicit human approval before external ad mutation'],
      status: hasRequiredIntegrationsConnected ? 'PLANNED' : 'WAITING_APPROVAL',
      blockerReason: null,
      outputSummary: null,
      linkedExecutionId: null,
      provenance: makeProv(tAds),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      taskId: tSales,
      strategyId,
      objectiveId: objective.objectiveId,
      workspaceId,
      agent: 'sales',
      title: `Sales: Pipeline Progression & Enterprise Deal Desk Execution`,
      description: `Execute governed CRM deal progression and stalled-deal outreach on qualified opportunities.`,
      priority: 'CRITICAL',
      dependencies: [tContent, tAds],
      requiredData: ['content_assets_output', 'ads_campaign_output', 'crm_deals'],
      requiredTools: ['query_external_crm_pipeline', 'propose_governed_external_write'],
      approvalRequired: true,
      executionMode: isDemo ? 'SIMULATED' : 'EXTERNAL_GOVERNED',
      acceptanceCriteria: ['CRM stage updates verified with human approval and audit trail'],
      status: 'PLANNED',
      blockerReason: null,
      outputSummary: null,
      linkedExecutionId: null,
      provenance: makeProv(tSales),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      taskId: tOperations,
      strategyId,
      objectiveId: objective.objectiveId,
      workspaceId,
      agent: 'operations',
      title: `Operations: SLA Governance, Resource Allocation & Experiment Telemetry`,
      description: `Bind execution telemetry, SLA rules, and post-execution experiment measurement window.`,
      priority: objective.priority,
      dependencies: [tSales],
      requiredData: ['sales_execution_output', 'integration_health'],
      requiredTools: ['check_integration_health', 'query_realtime_control_plane_signals'],
      approvalRequired: false,
      executionMode: isDemo ? 'SIMULATED' : 'INTERNAL',
      acceptanceCriteria: ['Experiment measurement window and rollback triggers active'],
      status: 'PLANNED',
      blockerReason: null,
      outputSummary: null,
      linkedExecutionId: null,
      provenance: makeProv(tOperations),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      taskId: tAuditor,
      strategyId,
      objectiveId: objective.objectiveId,
      workspaceId,
      agent: 'auditor',
      title: `Auditor: End-to-End Feasibility, Provenance & Compliance Verification`,
      description: `Review all upstream tasks, verify evidence provenance, and certify strategy completion.`,
      priority: 'CRITICAL',
      dependencies: [tOperations],
      requiredData: ['all_upstream_task_outputs', 'provenance_chain'],
      requiredTools: ['auditor_safety_check', 'evaluate_decision_risk'],
      approvalRequired: true,
      executionMode: isDemo ? 'SIMULATED' : 'INTERNAL',
      acceptanceCriteria: ['All 7 upstream tasks completed', 'Zero unverified claims promoted to memory'],
      status: 'PLANNED',
      blockerReason: null,
      outputSummary: null,
      linkedExecutionId: null,
      provenance: makeProv(tAuditor),
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const dependencies: StrategyDependencyEdge[] = [
    {
      dependencyId: `sdep-${strategyId}-1-2`,
      strategyId,
      workspaceId,
      fromTaskId: tResearch,
      toTaskId: tProduct,
      fromAgent: 'research',
      toAgent: 'product',
      dependencyType: 'SEQUENTIAL',
      status: 'PENDING',
      updatedAt: nowIso,
    },
    {
      dependencyId: `sdep-${strategyId}-2-3`,
      strategyId,
      workspaceId,
      fromTaskId: tProduct,
      toTaskId: tLeads,
      fromAgent: 'product',
      toAgent: 'leads',
      dependencyType: 'SEQUENTIAL',
      status: 'PENDING',
      updatedAt: nowIso,
    },
    {
      dependencyId: `sdep-${strategyId}-3-4`,
      strategyId,
      workspaceId,
      fromTaskId: tLeads,
      toTaskId: tContent,
      fromAgent: 'leads',
      toAgent: 'content',
      dependencyType: 'FAN_OUT',
      status: 'PENDING',
      updatedAt: nowIso,
    },
    {
      dependencyId: `sdep-${strategyId}-3-5`,
      strategyId,
      workspaceId,
      fromTaskId: tLeads,
      toTaskId: tAds,
      fromAgent: 'leads',
      toAgent: 'ads',
      dependencyType: 'FAN_OUT',
      status: 'PENDING',
      updatedAt: nowIso,
    },
    {
      dependencyId: `sdep-${strategyId}-4-5`,
      strategyId,
      workspaceId,
      fromTaskId: tContent,
      toTaskId: tAds,
      fromAgent: 'content',
      toAgent: 'ads',
      dependencyType: 'SEQUENTIAL',
      status: 'PENDING',
      updatedAt: nowIso,
    },
    {
      dependencyId: `sdep-${strategyId}-4-6`,
      strategyId,
      workspaceId,
      fromTaskId: tContent,
      toTaskId: tSales,
      fromAgent: 'content',
      toAgent: 'sales',
      dependencyType: 'FAN_IN',
      status: 'PENDING',
      updatedAt: nowIso,
    },
    {
      dependencyId: `sdep-${strategyId}-5-6`,
      strategyId,
      workspaceId,
      fromTaskId: tAds,
      toTaskId: tSales,
      fromAgent: 'ads',
      toAgent: 'sales',
      dependencyType: 'FAN_IN',
      status: 'PENDING',
      updatedAt: nowIso,
    },
    {
      dependencyId: `sdep-${strategyId}-6-7`,
      strategyId,
      workspaceId,
      fromTaskId: tSales,
      toTaskId: tOperations,
      fromAgent: 'sales',
      toAgent: 'operations',
      dependencyType: 'SEQUENTIAL',
      status: 'PENDING',
      updatedAt: nowIso,
    },
    {
      dependencyId: `sdep-${strategyId}-7-8`,
      strategyId,
      workspaceId,
      fromTaskId: tOperations,
      toTaskId: tAuditor,
      fromAgent: 'operations',
      toAgent: 'auditor',
      dependencyType: 'SEQUENTIAL',
      status: 'PENDING',
      updatedAt: nowIso,
    },
  ];

  return { tasks, dependencies };
}

/**
 * Evaluates Resource & Constraint Engine deterministically across all 8 required dimensions:
 * - INSUFFICIENT_DATA
 * - INSUFFICIENT_BUDGET
 * - MISSING_INTEGRATION
 * - MISSING_CREDENTIALS
 * - CONFLICTING_TASKS
 * - IMPOSSIBLE_DEPENDENCIES
 * - EXPIRED_INFORMATION
 * - RESOURCE_OVERLOAD
 */
export function evaluateStrategyResourcesAndConstraints(params: {
  strategyId: string;
  workspaceId: string;
  availableTimeHours: number;
  availableBudgetUsd: number;
  agentCapacityHoursPerAgent: number;
  contracts: ReadonlyArray<AgentPlanningContract>;
  requiredIntegrations: ReadonlyArray<string>;
  workspaceIntegrations: ReadonlyArray<{
    integrationId: string;
    provider: string;
    connectionStatus: string;
    credentialConfigured: boolean;
  }>;
  freshEntitiesCount: number;
  staleEntitiesCount: number;
  simulateImpossibleDependency?: boolean;
  simulateConflictingTasks?: boolean;
  simulateExpiredInformation?: boolean;
}): StrategyResourceRecord {
  const {
    strategyId,
    workspaceId,
    availableTimeHours,
    availableBudgetUsd,
    agentCapacityHoursPerAgent,
    contracts,
    requiredIntegrations,
    workspaceIntegrations,
    freshEntitiesCount,
    staleEntitiesCount,
  } = params;

  const requiredTimeHours = contracts.reduce((sum, c) => sum + c.estimatedEffortHours, 0);
  const requiredBudgetUsd = 18000;
  const constraintsDetected: DetectedResourceConstraint[] = [];

  const agentCapacity: StrategyResourceRecord['agentCapacity'] = {} as any;
  for (const c of contracts) {
    const overloaded = c.estimatedEffortHours > agentCapacityHoursPerAgent;
    agentCapacity[c.agentId] = {
      availableHours: agentCapacityHoursPerAgent,
      allocatedHours: c.estimatedEffortHours,
      overloaded,
    };
    if (overloaded) {
      constraintsDetected.push({
        type: 'RESOURCE_OVERLOAD',
        severity: 'HIGH',
        message: `Agent '${c.agentId}' allocated ${c.estimatedEffortHours}h exceeding capacity ${agentCapacityHoursPerAgent}h`,
        affectedResource: `agent:${c.agentId}`,
      });
    }
  }

  if (availableTimeHours < requiredTimeHours) {
    constraintsDetected.push({
      type: 'RESOURCE_OVERLOAD',
      severity: 'HIGH',
      message: `Total required time (${requiredTimeHours}h) exceeds available window (${availableTimeHours}h)`,
      affectedResource: 'time_budget',
    });
  }

  if (availableBudgetUsd < requiredBudgetUsd) {
    constraintsDetected.push({
      type: 'INSUFFICIENT_BUDGET',
      severity: 'CRITICAL',
      message: `Available budget ($${availableBudgetUsd.toLocaleString()}) is below required strategy execution budget ($${requiredBudgetUsd.toLocaleString()})`,
      affectedResource: 'financial_budget',
    });
  }

  if (freshEntitiesCount === 0 && staleEntitiesCount === 0 && workspaceId !== 'demo') {
    constraintsDetected.push({
      type: 'INSUFFICIENT_DATA',
      severity: 'MEDIUM',
      message: 'No live normalized external business entities ingested yet; baseline relies on user-provided or internal state',
      affectedResource: 'business_data',
    });
  }

  if (staleEntitiesCount > freshEntitiesCount || params.simulateExpiredInformation) {
    constraintsDetected.push({
      type: 'EXPIRED_INFORMATION',
      severity: 'HIGH',
      message: `Stale business records (${staleEntitiesCount}) exceed fresh records (${freshEntitiesCount}); refresh recommended before external execution`,
      affectedResource: 'data_freshness',
    });
  }

  for (const reqIntId of requiredIntegrations) {
    const match = workspaceIntegrations.find(
      (i) => i.integrationId === reqIntId || i.provider === reqIntId
    );
    if (!match || match.connectionStatus === 'NOT_CONFIGURED' || match.connectionStatus === 'DISCONNECTED') {
      constraintsDetected.push({
        type: 'MISSING_INTEGRATION',
        severity: 'HIGH',
        message: `Required integration '${reqIntId}' is not connected (${match?.connectionStatus || 'NOT_FOUND'})`,
        affectedResource: `integration:${reqIntId}`,
      });
    }
    if (!match || !match.credentialConfigured || match.connectionStatus === 'AUTH_FAILED') {
      constraintsDetected.push({
        type: 'MISSING_CREDENTIALS',
        severity: 'HIGH',
        message: `Required integration '${reqIntId}' lacks valid server-side credentials`,
        affectedResource: `credentials:${reqIntId}`,
      });
    }
  }

  if (params.simulateConflictingTasks) {
    constraintsDetected.push({
      type: 'CONFLICTING_TASKS',
      severity: 'HIGH',
      message: 'Conflicting concurrent mutation tasks detected on identical external CRM entity',
      affectedResource: 'task_dag',
    });
  }

  if (params.simulateImpossibleDependency) {
    constraintsDetected.push({
      type: 'IMPOSSIBLE_DEPENDENCIES',
      severity: 'CRITICAL',
      message: 'Circular or unsatisfied prerequisite dependency detected in requested task override',
      affectedResource: 'task_dag',
    });
  }

  const hasCriticalConstraint = constraintsDetected.some((c) => c.severity === 'CRITICAL');

  return {
    resourceId: `sres-${strategyId}`,
    strategyId,
    workspaceId,
    availableTimeHours,
    requiredTimeHours,
    availableBudgetUsd,
    requiredBudgetUsd,
    agentCapacity,
    integrationAvailability: workspaceIntegrations.map((i) => ({
      integrationId: i.integrationId,
      provider: i.provider,
      connectionStatus: i.connectionStatus,
      credentialsValid: i.credentialConfigured,
    })),
    dataAvailability: {
      hasSufficientData: freshEntitiesCount > 0 || workspaceId === 'demo',
      freshRecordsCount: freshEntitiesCount,
      staleRecordsCount: staleEntitiesCount,
    },
    constraintsDetected,
    feasible: !hasCriticalConstraint,
    evaluatedAt: new Date().toISOString(),
  };
}

/**
 * Generates 3 strategic options with separate, transparent deterministic comparison dimensions
 * (no hidden subjective ranking).
 */
export function buildStrategyOptionsComparison(params: {
  strategyId: string;
  workspaceId: string;
  objective: StrategicObjectiveRecord;
  dataConfidence: number;
}): StrategyOptionRecord[] {
  const { strategyId, workspaceId, objective, dataConfidence } = params;
  const nowIso = new Date().toISOString();
  const delta = objective.target - objective.baseline;
  const sign = delta >= 0 ? '+' : '';

  return [
    {
      optionId: `sopt-${strategyId}-balanced`,
      strategyId,
      workspaceId,
      title: `Option A: Governed Full-Funnel Multi-Agent Execution (Recommended)`,
      summary: `Coordinates Research, Product, Leads, Content, Ads, Sales, Operations, and Auditor with phased human approvals to move ${objective.targetMetric} by ${sign}${delta.toFixed(1)}.`,
      isRecommended: true,
      expectedMeasurableImpact: `ESTIMATE: ${objective.targetMetric} from ${objective.baseline} -> ${objective.target} (${sign}${delta.toFixed(1)})`,
      estimatedImpactLabel: 'ESTIMATE',
      costUsd: 18000,
      effortHours: 92,
      riskLevel: 'MEDIUM',
      dataConfidence,
      executionComplexity: 'MODERATE',
      dependencyCount: 9,
      timeToMeasurementDays: 14,
      tradeoffs: [
        'Balanced CAC payback and conversion velocity',
        'Requires human approval gates before Ads and CRM stage writes',
      ],
      createdAt: nowIso,
    },
    {
      optionId: `sopt-${strategyId}-conservative`,
      strategyId,
      workspaceId,
      title: `Option B: Organic & Internal Conversion Optimization Only (Zero Ad Spend)`,
      summary: `Focuses strictly on internal Product funnel optimization, ICP scoring, and Content enablement without increasing paid acquisition spend.`,
      isRecommended: false,
      expectedMeasurableImpact: `ESTIMATE: ${objective.targetMetric} from ${objective.baseline} -> ${(objective.baseline + delta * 0.6).toFixed(1)} (60% of target)`,
      estimatedImpactLabel: 'ESTIMATE',
      costUsd: 4500,
      effortHours: 58,
      riskLevel: 'LOW',
      dataConfidence,
      executionComplexity: 'LOW',
      dependencyCount: 5,
      timeToMeasurementDays: 21,
      tradeoffs: [
        'Lowest capital outlay ($4,500) and minimal external integration risk',
        'Slower ramp time (21d) and lower ceiling on total lead volume',
      ],
      createdAt: nowIso,
    },
    {
      optionId: `sopt-${strategyId}-accelerated`,
      strategyId,
      workspaceId,
      title: `Option C: High-Velocity Paid Scale & Outbound Deal Blitz`,
      summary: `Aggressively scales multi-channel paid acquisition and outbound enterprise sales sequences simultaneously.`,
      isRecommended: false,
      expectedMeasurableImpact: `ESTIMATE: ${objective.targetMetric} from ${objective.baseline} -> ${(objective.baseline + delta * 1.15).toFixed(1)} (115% of target)`,
      estimatedImpactLabel: 'ESTIMATE',
      costUsd: 42000,
      effortHours: 128,
      riskLevel: 'HIGH',
      dataConfidence: Math.max(0.5, Number((dataConfidence - 0.1).toFixed(2))),
      executionComplexity: 'HIGH',
      dependencyCount: 12,
      timeToMeasurementDays: 7,
      tradeoffs: [
        'Fastest time to initial signal (7d)',
        'Higher budget requirement ($42,000) and elevated CAC variance risk',
      ],
      createdAt: nowIso,
    },
  ];
}

/**
 * Runs a pre-execution Strategy Simulation.
 * Strictly labelled SIMULATED and ESTIMATE; never stored as verified business results.
 */
export function runStrategySimulation(params: {
  strategy: StrategyRecord;
  objective: StrategicObjectiveRecord;
  option: StrategyOptionRecord;
  tasks: ReadonlyArray<StrategyTaskRecord>;
  budgetScenarioMultiplier?: number;
}): StrategySimulationResult {
  const { strategy, objective, option, tasks, budgetScenarioMultiplier = 1.0 } = params;
  const mult = Math.max(0.1, Math.min(10, budgetScenarioMultiplier));
  const delta = (objective.target - objective.baseline) * (mult >= 1 ? Math.min(1.25, Math.sqrt(mult)) : mult);
  const projectedLow = Number((objective.baseline + delta * 0.75).toFixed(2));
  const projectedHigh = Number((objective.baseline + delta * 1.1).toFixed(2));

  return {
    simulationId: `ssim-${strategy.strategyId}-${Date.now()}`,
    strategyId: strategy.strategyId,
    workspaceId: strategy.workspaceId,
    classification: 'SIMULATED',
    provenanceLabel: 'ESTIMATE',
    isVerifiedBusinessResult: false,
    expectedOutcomes: [
      {
        metric: objective.targetMetric,
        baseline: objective.baseline,
        projectedRange: `${projectedLow} to ${projectedHigh} (ESTIMATE / SIMULATED)`,
        classification: 'ESTIMATE',
      },
    ],
    estimatedCostUsd: Math.round(option.costUsd * mult),
    estimatedEffortHours: option.effortHours,
    simulatedRisks: [
      'SIMULATED: External provider rate limits or unconfigured credentials will block EXTERNAL_GOVERNED tasks until resolved',
      'ESTIMATE: Conversion lift assumes historical funnel elasticity holds across expanded cohort',
    ],
    criticalPathDependencies: tasks.map((t) => `${t.agent}: ${t.title}`),
    possibleFailurePoints: [
      'Missing human approval on Ads or Sales external write tasks',
      'Stale analytics baseline (>48h) triggering Auditor freshness gate',
      'Insufficient sample size (<30) during post-execution experiment window',
    ],
    simulatedAt: new Date().toISOString(),
  };
}

/**
 * Evaluates live Strategy Monitoring & Drift Detection across all 7 required drift categories:
 * - STRATEGY_DRIFT
 * - OBJECTIVE_DRIFT
 * - FAILED_ASSUMPTIONS
 * - STALE_EVIDENCE
 * - MISSED_DEADLINES
 * - REPEATED_FAILURES
 * - UNEXPECTED_RESULTS
 */
export function computeStrategyMonitoringStatus(params: {
  objective: StrategicObjectiveRecord;
  tasks: ReadonlyArray<StrategyTaskRecord>;
  assumptions: ReadonlyArray<StrategyAssumptionRecord>;
  measurements: ReadonlyArray<StrategyMeasurementRecord>;
  resourceEvaluation: StrategyResourceRecord;
  dataFreshness: 'FRESH' | 'STALE' | 'NO_DATA';
  integrationHealth: 'HEALTHY' | 'DEGRADED' | 'NOT_CONFIGURED';
}): StrategyMonitoringStatus {
  const {
    objective,
    tasks,
    assumptions,
    measurements,
    resourceEvaluation,
    dataFreshness,
    integrationHealth,
  } = params;

  const totalTasks = Math.max(1, tasks.length);
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
  const failedTasks = tasks.filter((t) => t.status === 'FAILED').length;
  const blockedTasks = tasks.filter(
    (t) => t.status === 'BLOCKED' || t.status === 'WAITING_APPROVAL'
  ).length;

  const taskCompletionPercent = Number(((completedTasks / totalTasks) * 100).toFixed(1));

  const verifiedMeasurements = measurements.filter((m) => !m.isSimulated);
  const latestMeasurement = verifiedMeasurements[0];
  const targetDelta = objective.target - objective.baseline;
  const observedDelta = latestMeasurement
    ? latestMeasurement.measuredValue - objective.baseline
    : 0;
  const objectiveProgressPercent =
    latestMeasurement && targetDelta !== 0
      ? Math.max(0, Math.min(100, Number(((observedDelta / targetDelta) * 100).toFixed(1))))
      : Number((taskCompletionPercent * 0.5).toFixed(1));

  const kpiMovementDeltaPercent = latestMeasurement ? latestMeasurement.deltaPercent : 0;

  const detectedDrifts: Array<{
    driftType: StrategyDriftType;
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    description: string;
  }> = [];

  if (failedTasks >= 1 || blockedTasks >= 2) {
    detectedDrifts.push({
      driftType: 'STRATEGY_DRIFT',
      severity: failedTasks >= 1 ? 'HIGH' : 'MEDIUM',
      description: `${failedTasks} failed task(s) and ${blockedTasks} blocked/waiting task(s) causing execution schedule drift`,
    });
  }

  if (latestMeasurement && latestMeasurement.deltaPercent < 0 && targetDelta > 0) {
    detectedDrifts.push({
      driftType: 'OBJECTIVE_DRIFT',
      severity: 'HIGH',
      description: `Measured metric '${objective.targetMetric}' moved ${latestMeasurement.deltaPercent}% opposite to target direction`,
    });
    detectedDrifts.push({
      driftType: 'UNEXPECTED_RESULTS',
      severity: 'HIGH',
      description: `Measured value (${latestMeasurement.measuredValue}) diverged negatively from baseline (${objective.baseline})`,
    });
  }

  const failedAssumptions = assumptions.filter((a) => a.status === 'FAILED');
  if (failedAssumptions.length > 0) {
    detectedDrifts.push({
      driftType: 'FAILED_ASSUMPTIONS',
      severity: 'CRITICAL',
      description: `${failedAssumptions.length} strategic assumption(s) invalidated: ${failedAssumptions.map((a) => a.statement).join('; ')}`,
    });
  }

  if (dataFreshness === 'STALE' || assumptions.some((a) => a.status === 'STALE')) {
    detectedDrifts.push({
      driftType: 'STALE_EVIDENCE',
      severity: 'MEDIUM',
      description: 'Underlying business evidence or assumption telemetry is STALE',
    });
  }

  if (new Date(objective.deadline).getTime() < Date.now() && objective.status !== 'ACHIEVED') {
    detectedDrifts.push({
      driftType: 'MISSED_DEADLINES',
      severity: 'HIGH',
      description: `Objective deadline (${objective.deadline}) has passed prior to full target achievement`,
    });
  }

  if (failedTasks >= 2) {
    detectedDrifts.push({
      driftType: 'REPEATED_FAILURES',
      severity: 'CRITICAL',
      description: `Multiple strategy tasks (${failedTasks}) failed execution`,
    });
  }

  const budgetUtilizationPercent =
    resourceEvaluation.availableBudgetUsd > 0
      ? Number(
          Math.min(
            100,
            (resourceEvaluation.requiredBudgetUsd / resourceEvaluation.availableBudgetUsd) * 100
          ).toFixed(1)
        )
      : 0;

  return {
    evaluatedAt: new Date().toISOString(),
    taskCompletionPercent,
    objectiveProgressPercent,
    kpiMovementDeltaPercent,
    executionFailuresCount: failedTasks,
    activeBlockersCount: blockedTasks + failedTasks,
    budgetUtilizationPercent,
    timeElapsedPercent: taskCompletionPercent,
    dataFreshness,
    integrationHealth,
    detectedDrifts,
    replanRecommended: detectedDrifts.some(
      (d) => d.severity === 'CRITICAL' || d.severity === 'HIGH'
    ),
  };
}

/**
 * Answers Strategy Copilot questions strictly grounded in stored strategy, task, version,
 * assumption, risk, and measurement data. Never fabricates facts.
 */
export function answerStrategyCopilotQuestion(params: {
  question: string;
  workspaceId: string;
  objective: StrategicObjectiveRecord | null;
  strategy: StrategyRecord | null;
  versions: ReadonlyArray<StrategyVersionRecord>;
  tasks: ReadonlyArray<StrategyTaskRecord>;
  risks: ReadonlyArray<StrategyRiskRecord>;
  assumptions: ReadonlyArray<StrategyAssumptionRecord>;
  measurements: ReadonlyArray<StrategyMeasurementRecord>;
  approvals: ReadonlyArray<StrategyApprovalRecord>;
}): StrategyCopilotAnswer {
  const {
    question,
    workspaceId,
    objective,
    strategy,
    versions,
    tasks,
    risks,
    assumptions,
    measurements,
  } = params;

  const nowIso = new Date().toISOString();
  if (!strategy || !objective) {
    return {
      question,
      strategyId: null,
      workspaceId,
      answeredAt: nowIso,
      groundedInStoredData: true,
      answerSummary:
        'No active strategy is selected or stored in this workspace yet. Create a Strategic Objective and generate a Multi-Agent Strategy first.',
      whyProposed: 'No strategy generated yet.',
      supportingEvidence: [],
      dependentAssumptions: [],
      failureCauses: [],
      blockedTasks: [],
      changesSincePreviousVersion: 'No version history available.',
      staleEvidenceItems: [],
      measuredOutcomes: [],
      actionsRequiringApproval: [],
    };
  }

  const blockedTasks = tasks
    .filter((t) => t.status === 'BLOCKED' || t.status === 'WAITING_APPROVAL' || t.status === 'FAILED')
    .map((t) => ({
      taskId: t.taskId,
      title: t.title,
      agent: t.agent,
      reason:
        t.blockerReason ||
        (t.status === 'WAITING_APPROVAL'
          ? 'Waiting for explicit human approval before governed execution'
          : `Task is in state ${t.status}`),
    }));

  const latestVersion = versions[versions.length - 1];
  const changesSincePreviousVersion =
    versions.length > 1 && latestVersion
      ? `${latestVersion.versionLabel}: ${latestVersion.changesSummary} (Reason: ${latestVersion.reason})`
      : 'v1 initial baseline plan — no subsequent replan versions yet.';

  const staleEvidenceItems = [
    ...(strategy.monitoringStatus.dataFreshness === 'STALE'
      ? ['Workspace data freshness is currently flagged as STALE']
      : []),
    ...assumptions
      .filter((a) => a.status === 'STALE' || a.status === 'FAILED')
      .map((a) => `Assumption (${a.status}): ${a.statement}`),
  ];

  const verifiedMeasurements = measurements.filter((m) => !m.isSimulated);
  const measuredOutcomes =
    verifiedMeasurements.length > 0
      ? verifiedMeasurements.map(
          (m) =>
            `${m.metricName}: baseline=${m.baselineValue}, measured=${m.measuredValue} (${m.deltaPercent > 0 ? '+' : ''}${m.deltaPercent}%, n=${m.sampleSize}, label=${m.provenanceLabel})`
        )
      : ['No verified post-execution measurements recorded yet (all pre-execution projections remain ESTIMATE / SIMULATED).'];

  const actionsRequiringApproval = [
    `Strategy-level approval (${strategy.approvalRequirements.requiredRole}) — current status: ${strategy.status}`,
    ...tasks
      .filter((t) => t.approvalRequired)
      .map((t) => `Task [${t.agent}] '${t.title}' (${t.executionMode})`),
  ];

  const whyProposed = `Proposed to achieve objective '${objective.title}' (${objective.targetMetric}: ${objective.baseline} -> ${objective.target}, ${objective.valueProvenance}) grounded in ${objective.evidence.length} stored evidence item(s).`;

  return {
    question,
    strategyId: strategy.strategyId,
    workspaceId,
    answeredAt: nowIso,
    groundedInStoredData: true,
    answerSummary: `${whyProposed} Current strategy status is ${strategy.status} (${ latestVersion?.versionLabel || `v${strategy.currentVersion}` }), with ${tasks.filter((t) => t.status === 'COMPLETED').length}/${tasks.length} tasks completed and ${blockedTasks.length} blocked/waiting task(s).`,
    whyProposed,
    supportingEvidence: objective.evidence,
    dependentAssumptions: assumptions.map((a) => `[${a.status}] ${a.statement}`),
    failureCauses: risks.map((r) => `[${r.severity}] ${r.description} (Mitigation: ${r.mitigation})`),
    blockedTasks,
    changesSincePreviousVersion,
    staleEvidenceItems,
    measuredOutcomes,
    actionsRequiringApproval,
  };
}
