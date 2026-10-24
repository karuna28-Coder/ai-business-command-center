/**
 * PHASE 3.2 — DETERMINISTIC OPPORTUNITY DETECTION, RECOMMENDATION & EXECUTION PLANNER
 *
 * Strictly enforces:
 * - Opportunities require real evidence from external records, imported datasets, or approved workflow stages
 * - Expected metric ranges are explicitly marked `isEstimateOnly: true` (never presented as actual results)
 * - Execution plans decompose approved recommendations into auditable steps with explicit human-approval flags,
 *   step dependencies, rollback plans, success criteria, and agent ownership across all 8 agents:
 *   (`research`, `product`, `leads`, `content`, `ads`, `sales`, `operations`, `auditor`)
 */

import type { DataProvenanceMetadata, NormalizedExternalRecord } from '../integrations/integrationTypes';
import { computePayloadChecksum } from '../integrations/integrationSecurity';
import type { AgentId, BusinessPersistentState } from '../types';
import type { RagEngine } from '../utils/ragEngine';
import type {
  ExecutionMode,
  ExecutionPlan,
  ExecutionStep,
  Opportunity,
  OpportunityEvidenceItem,
  Recommendation,
} from './executionTypes';

export class ExecutionPlanner {
  public mapCategoryToAgent(
    category: Opportunity['category'],
    stageId?: string
  ): AgentId {
    if (stageId) {
      const validAgents: AgentId[] = [
        'research',
        'product',
        'leads',
        'content',
        'ads',
        'sales',
        'operations',
        'auditor',
      ];
      if (validAgents.includes(stageId as AgentId)) {
        return stageId as AgentId;
      }
    }
    switch (category) {
      case 'CONVERSION':
        return 'leads';
      case 'PRICING':
        return 'product';
      case 'RETENTION':
        return 'sales';
      case 'EFFICIENCY':
        return 'operations';
      case 'GROWTH':
      default:
        return 'ads';
    }
  }

  /**
   * Detects deterministic business opportunities strictly from verified evidence:
   * 1. Ingested external data / structured imports (leads, analytics metrics, campaigns)
   * 2. Human-approved workflow stages (`state.approvals[stage]?.status === 'approved'`)
   * Never fabricates opportunities when no verified evidence exists.
   */
  public detectOpportunitiesFromEvidence(params: {
    workspaceId: string;
    externalRecords: ReadonlyArray<NormalizedExternalRecord>;
    businessState?: BusinessPersistentState;
    includeWorkflowStages?: boolean;
    includeExternalRecords?: boolean;
  }): Opportunity[] {
    const nowIso = new Date().toISOString();
    const detected: Opportunity[] = [];
    const ws = params.workspaceId;

    // 1. Inspect external / imported records if enabled
    if (params.includeExternalRecords !== false && params.externalRecords.length > 0) {
      const leads = params.externalRecords.filter((r) => r.entityType === 'lead');
      const highScoreLeads = leads.filter(
        (r) => Number((r.data as any)?.score ?? 0) >= 80
      );

      if (highScoreLeads.length > 0) {
        const evidence: OpportunityEvidenceItem[] = highScoreLeads.slice(0, 5).map((r) => ({
          evidenceId: `evd-lead-${r.recordId}`,
          recordId: r.recordId,
          entityType: 'lead',
          metricOrField: 'intentScore',
          observedValue: Number((r.data as any)?.score ?? 85),
          thresholdOrBenchmark: 80,
          summary: `High-intent lead '${(r.data as any)?.company || r.externalId}' scored ${(r.data as any)?.score ?? 85}/100`,
          provenance: r.provenance,
        }));

        const firstProv = highScoreLeads[0].provenance;
        const oppId = `opp-${ws}-high-intent-leads-${computePayloadChecksum(
          highScoreLeads.map((l) => l.externalId)
        ).slice(0, 8)}`;

        detected.push({
          opportunityId: oppId,
          workspaceId: ws,
          title: `Accelerate ${highScoreLeads.length} High-Intent Enterprise Pipeline Lead(s)`,
          description: `Verified ${highScoreLeads.length} lead record(s) scoring >= 80 ICP intent threshold from ${firstProv.provider}. Fast-tracking executive outreach can reduce sales cycle latency.`,
          category: 'CONVERSION',
          source:
            firstProv.sourceType === 'STRUCTURED_IMPORT'
              ? 'STRUCTURED_IMPORT'
              : firstProv.isSimulatedOrDemo
              ? 'DEMO_SIMULATION'
              : 'EXTERNAL_INTEGRATION',
          evidence,
          provenance: firstProv,
          confidence: 0.88,
          detectedAt: nowIso,
          updatedAt: nowIso,
          status: 'DETECTED',
          ownerAgent: 'leads',
        });
      }

      const campaigns = params.externalRecords.filter(
        (r) => r.entityType === 'marketing_campaign'
      );
      for (const camp of campaigns) {
        const d = camp.data as Record<string, any>;
        const spend = Number(d.spendUsd ?? 0);
        const conversions = Number(d.conversions ?? 0);
        if (spend > 0) {
          const cpa = conversions > 0 ? Number((spend / conversions).toFixed(2)) : spend;
          const oppId = `opp-${ws}-campaign-${camp.externalId}`;
          detected.push({
            opportunityId: oppId,
            workspaceId: ws,
            title: `Optimize Campaign Efficiency for '${d.name || camp.externalId}'`,
            description: `Observed campaign spend of $${spend} with ${conversions} conversion(s) (observed CPA: $${cpa}) via ${camp.provider}. Controlled landing-page & audience split-testing can improve conversion efficiency.`,
            category: 'GROWTH',
            source:
              camp.provenance.sourceType === 'STRUCTURED_IMPORT'
                ? 'STRUCTURED_IMPORT'
                : camp.provenance.isSimulatedOrDemo
                ? 'DEMO_SIMULATION'
                : 'EXTERNAL_INTEGRATION',
            evidence: [
              {
                evidenceId: `evd-camp-${camp.recordId}`,
                recordId: camp.recordId,
                entityType: 'marketing_campaign',
                metricOrField: 'cpaUsd',
                observedValue: cpa,
                thresholdOrBenchmark: 150,
                summary: `Campaign '${d.name || camp.externalId}' recorded $${spend} spend and ${conversions} conversion(s)`,
                provenance: camp.provenance,
              },
            ],
            provenance: camp.provenance,
            confidence: 0.84,
            detectedAt: nowIso,
            updatedAt: nowIso,
            status: 'DETECTED',
            ownerAgent: 'ads',
          });
        }
      }

      const metrics = params.externalRecords.filter(
        (r) => r.entityType === 'analytics_metric'
      );
      for (const met of metrics) {
        const d = met.data as Record<string, any>;
        const metricName = String(d.metricName || met.externalId);
        const value = Number(d.value ?? 0);
        const oppId = `opp-${ws}-metric-${met.externalId}`;
        detected.push({
          opportunityId: oppId,
          workspaceId: ws,
          title: `Capitalize on Verified Metric Signal: ${metricName}`,
          description: `Observed '${metricName}' at ${value} ${d.unit || ''} from ${met.provider}. Structured experimentation can validate lever sensitivity.`,
          category: 'RETENTION',
          source:
            met.provenance.sourceType === 'STRUCTURED_IMPORT'
              ? 'STRUCTURED_IMPORT'
              : met.provenance.isSimulatedOrDemo
              ? 'DEMO_SIMULATION'
              : 'EXTERNAL_INTEGRATION',
          evidence: [
            {
              evidenceId: `evd-met-${met.recordId}`,
              recordId: met.recordId,
              entityType: 'analytics_metric',
              metricOrField: metricName,
              observedValue: value,
              summary: `Observed metric '${metricName}' = ${value} ${d.unit || ''}`,
              provenance: met.provenance,
            },
          ],
          provenance: met.provenance,
          confidence: 0.82,
          detectedAt: nowIso,
          updatedAt: nowIso,
          status: 'DETECTED',
          ownerAgent: 'sales',
        });
      }
    }

    // 2. Inspect human-approved workflow stages if enabled
    if (params.includeWorkflowStages !== false && params.businessState) {
      const approvals = params.businessState.approvals || {};
      const outputs = params.businessState.outputs || {};
      for (const [stageId, approval] of Object.entries(approvals)) {
        if (approval?.status !== 'approved') continue;
        const output = (outputs as Record<string, any>)[stageId];
        if (!output) continue;

        const summary =
          typeof output.summary === 'string'
            ? output.summary
            : `Approved ${stageId} strategic output`;
        const prov: DataProvenanceMetadata = {
          sourceType: ws === 'demo' ? 'DEMO' : 'AGENT_DERIVED',
          provider: 'agent_orchestrator',
          integrationId: `workflow_stage_${stageId}`,
          workspaceId: ws,
          externalRecordId: `stage:${stageId}`,
          fetchedAt: approval.updatedAt || nowIso,
          ingestedAt: nowIso,
          schemaVersion: '1.0.0',
          checksum: computePayloadChecksum({ stageId, summary }),
          actorUserId: approval.approvedBy || 'usr_admin_default',
          isSimulatedOrDemo: ws === 'demo',
        };

        const category: Opportunity['category'] =
          stageId === 'product'
            ? 'PRICING'
            : stageId === 'leads' || stageId === 'sales'
            ? 'CONVERSION'
            : stageId === 'operations' || stageId === 'auditor'
            ? 'EFFICIENCY'
            : 'GROWTH';

        detected.push({
          opportunityId: `opp-${ws}-stage-${stageId}`,
          workspaceId: ws,
          title: `Execute Approved '${stageId.toUpperCase()}' Strategic Initiative`,
          description: summary,
          category,
          source: ws === 'demo' ? 'DEMO_SIMULATION' : 'APPROVED_WORKFLOW_STAGE',
          evidence: [
            {
              evidenceId: `evd-stage-${stageId}`,
              entityType: 'workflow_stage',
              metricOrField: `${stageId}.approvalStatus`,
              observedValue: 'approved',
              thresholdOrBenchmark: 'approved',
              summary: `Human-approved workflow stage '${stageId}': ${summary.slice(0, 140)}`,
              provenance: prov,
            },
          ],
          provenance: prov,
          confidence: 0.9,
          detectedAt: nowIso,
          updatedAt: nowIso,
          status: 'DETECTED',
          ownerAgent: this.mapCategoryToAgent(category, stageId),
        });
      }
    }

    return detected;
  }

  /**
   * Builds a deterministic Recommendation for a verified Opportunity.
   * Expected impact is strictly represented as an estimate range (`isEstimateOnly: true`).
   */
  public buildRecommendation(
    opportunity: Opportunity,
    options?: {
      ownerAgent?: AgentId;
      ragEngine?: RagEngine;
    }
  ): Recommendation {
    const nowIso = new Date().toISOString();
    const firstEvidence = opportunity.evidence[0];
    const numericObserved =
      typeof firstEvidence?.observedValue === 'number'
        ? firstEvidence.observedValue
        : null;

    const metricName =
      opportunity.category === 'CONVERSION'
        ? 'lead_to_qualified_conversion_rate_pct'
        : opportunity.category === 'PRICING'
        ? 'average_contract_value_usd'
        : opportunity.category === 'RETENTION'
        ? 'net_retention_rate_pct'
        : opportunity.category === 'EFFICIENCY'
        ? 'cycle_time_reduction_pct'
        : 'qualified_pipeline_velocity_pct';

    const ownerAgent =
      options?.ownerAgent ||
      opportunity.ownerAgent ||
      this.mapCategoryToAgent(opportunity.category);

    let ragContextUsed: string[] = [];
    if (options?.ragEngine) {
      const retrieved = options.ragEngine.retrieveContext(
        `${opportunity.title} ${opportunity.category}`,
        opportunity.workspaceId,
        2
      );
      ragContextUsed = retrieved.map(
        (c) => `[${c.docId}] ${c.sanitizedContent.slice(0, 120)}`
      );
    }

    const proposedActions = [
      `Lock baseline snapshot for '${metricName}' from verified provenance (${opportunity.provenance.provider})`,
      `Configure controlled treatment cohort and operational guardrails with ${ownerAgent.toUpperCase()} agent`,
      `Execute human-approved intervention steps and record real post-intervention observations`,
    ];

    const hypothesis = `If we execute a targeted intervention addressing '${opportunity.title}' grounded in ${opportunity.evidence.length} verified evidence item(s), then '${metricName}' will improve within the projected estimate range without degrading unit economics.`;

    return {
      recommendationId: `rec-${opportunity.opportunityId}-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .substring(2, 6)}`,
      opportunityId: opportunity.opportunityId,
      workspaceId: opportunity.workspaceId,
      title: `Controlled Experiment & Execution Recommendation: ${opportunity.title}`,
      reasoningSummary: `Deterministic synthesis by '${ownerAgent}' agent from ${opportunity.evidence.length} verified evidence item(s) (${opportunity.source}). Expected impact is an estimate range requiring human approval and empirical experiment validation.`,
      hypothesis,
      supportingEvidence: opportunity.evidence,
      proposedActions,
      requiredActions: proposedActions,
      assumptions: [
        'Baseline telemetry remains stable during the 14-day intervention window',
        'Sample cohort size reaches minimum statistical threshold before final evaluation',
      ],
      expectedImpactRange: {
        metricName,
        unit: metricName.endsWith('_usd') ? 'USD' : 'PERCENT',
        baselineValue: numericObserved,
        conservativeDelta: 4.5,
        expectedDelta: 11.0,
        optimisticDelta: 18.5,
        isEstimateOnly: true,
      },
      requiredResources: [
        'Human Reviewer Approval (`execution:approve`)',
        'Verified Baseline & Post-Execution Telemetry',
      ],
      risks: [
        'Insufficient sample size could yield inconclusive statistical confidence',
        'External channel saturation if treatment cohort is not bounded',
      ],
      confidence: opportunity.confidence,
      provenance: opportunity.provenance,
      status: 'PENDING_APPROVAL',
      version: 1,
      ownerAgent,
      ragContextUsed,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  /**
   * Builds a deterministic, step-by-step ExecutionPlan from an APPROVED Recommendation.
   */
  public buildExecutionPlan(params: {
    opportunity: Opportunity;
    recommendation: Recommendation;
    createdByUserId: string;
    approvalId: string | null;
    approvedByUserId: string | null;
    executionMode?: ExecutionMode;
    externalIntegrationId?: string;
    unsafeActionFlag?: boolean;
  }): ExecutionPlan {
    const nowIso = new Date().toISOString();
    const planId = `pln-${params.recommendation.recommendationId}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .substring(2, 6)}`;
    const metricName = params.recommendation.expectedImpactRange.metricName;
    const mode: ExecutionMode = params.executionMode || 'INTERNAL';
    const primaryAgent: AgentId =
      params.recommendation.ownerAgent ||
      params.opportunity.ownerAgent ||
      this.mapCategoryToAgent(params.opportunity.category);

    const step1Id = `${planId}-step-1`;
    const step2Id = `${planId}-step-2`;
    const step3Id = `${planId}-step-3`;

    const steps: ExecutionStep[] = [
      {
        stepId: step1Id,
        planId,
        stepNumber: 1,
        title: 'Capture Verified Baseline Telemetry',
        description: `Record pre-intervention baseline for '${metricName}' and verify provenance integrity.`,
        stepType: 'RECORD_BASELINE',
        ownerAgent: 'research',
        executionMode: mode === 'SIMULATION' ? 'SIMULATION' : 'INTERNAL',
        dependencyStepIds: [],
        expectedOutput: `Verified baseline snapshot for ${metricName}`,
        reversible: true,
        requiresHumanApproval: false,
        status: 'READY',
        toolOrActionName: 'query_external_records',
        inputPayload: {
          metricName,
          baselineValue: params.recommendation.expectedImpactRange.baselineValue,
          unsafeActionFlag: params.unsafeActionFlag || false,
        },
        outputResult: null,
        errorMessage: null,
        approvedByUserId: params.approvedByUserId,
        startedAt: null,
        completedAt: null,
      },
      {
        stepId: step2Id,
        planId,
        stepNumber: 2,
        title:
          mode === 'EXTERNAL'
            ? 'Execute Governed External Provider Action'
            : 'Synthesize Treatment Assets & Operational Playbook',
        description: `Prepare and execute artifacts for: ${params.recommendation.proposedActions.join(' | ')}`,
        stepType:
          mode === 'EXTERNAL' ? 'PROPOSE_INTEGRATION_WRITE' : 'GENERATE_ASSET',
        ownerAgent: mode === 'EXTERNAL' ? 'sales' : primaryAgent,
        executionMode: mode,
        dependencyStepIds: [step1Id],
        expectedOutput:
          mode === 'EXTERNAL'
            ? 'Governed external write receipt or NOT_CONFIGURED status'
            : 'Validated operational playbook and unit economics check',
        reversible: true,
        requiresHumanApproval: mode === 'EXTERNAL',
        status: 'PENDING',
        toolOrActionName:
          mode === 'EXTERNAL'
            ? 'propose_external_crm_action'
            : 'calculate_unit_economics',
        externalIntegrationId:
          mode === 'EXTERNAL'
            ? params.externalIntegrationId || 'crm_rest_connector'
            : undefined,
        inputPayload: {
          opportunityId: params.opportunity.opportunityId,
          recommendationId: params.recommendation.recommendationId,
          integrationId: params.externalIntegrationId || 'crm_rest_connector',
        },
        outputResult: null,
        errorMessage: null,
        approvedByUserId: params.approvedByUserId,
        startedAt: null,
        completedAt: null,
      },
      {
        stepId: step3Id,
        planId,
        stepNumber: 3,
        title: 'Auditor Safety Guardrails & Launch Readiness Verification',
        description:
          'Auditor agent confirms human approval chain, sample-size thresholds, and rollback criteria before experiment measurement.',
        stepType: 'VERIFY_GUARDRAILS',
        ownerAgent: 'auditor',
        executionMode: mode === 'SIMULATION' ? 'SIMULATION' : 'INTERNAL',
        dependencyStepIds: [step1Id, step2Id],
        expectedOutput: 'Auditor safety sign-off and launch readiness confirmation',
        reversible: true,
        requiresHumanApproval: false,
        status: 'PENDING',
        toolOrActionName: 'score_icp_intent',
        inputPayload: {
          hypothesis: params.recommendation.hypothesis,
          risks: params.recommendation.risks,
        },
        outputResult: null,
        errorMessage: null,
        approvedByUserId: params.approvedByUserId,
        startedAt: null,
        completedAt: null,
      },
    ];

    return {
      planId,
      workspaceId: params.recommendation.workspaceId,
      opportunityId: params.opportunity.opportunityId,
      recommendationId: params.recommendation.recommendationId,
      title: `Execution Plan: ${params.recommendation.title}`,
      summary: `3-step governed ${mode} execution plan for '${params.opportunity.title}'`,
      executionMode: mode,
      status: params.approvedByUserId ? 'APPROVED' : 'PENDING_APPROVAL',
      version: 1,
      steps,
      dependencies: [`${step1Id} -> ${step2Id}`, `${step2Id} -> ${step3Id}`],
      estimatedDuration: '14 days',
      requiredApprovals:
        mode === 'EXTERNAL'
          ? ['execution:approve', 'integrations:write_approve']
          : ['execution:approve'],
      rollbackPlan:
        'Immediately revert treatment cohort routing to baseline control and revoke any staged external write actions.',
      successCriteria: [
        `Primary metric '${metricName}' achieves positive statistically valid delta across >= 50 observations`,
        'Zero Auditor guardrail or unit-economics violations',
      ],
      ragContextCitations: params.recommendation.ragContextUsed || [],
      approvalId: params.approvalId,
      approvedByUserId: params.approvedByUserId,
      approvedVersion: params.recommendation.version ?? 1,
      createdByUserId: params.createdByUserId,
      provenance: params.recommendation.provenance,
      createdAt: nowIso,
      updatedAt: nowIso,
      completedAt: null,
    };
  }
}
