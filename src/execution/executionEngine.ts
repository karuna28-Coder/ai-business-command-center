/**
 * PHASE 3.2 — AI BUSINESS EXECUTION & EXPERIMENT LOOP ENGINE
 *
 * Orchestrates the controlled execution loop:
 * Opportunity -> Recommendation -> Human Approval -> Execution Plan -> Experiment
 * -> Measurement -> Result -> Evaluation -> Business Memory
 *
 * Reuses existing Stage 2.2-2.16 and Phase 3.1 infrastructure:
 * - BusinessPersistenceService & SQLite DatabaseProvider
 * - SecurityService (RBAC & Workspace Isolation)
 * - IntegrationManager & Provenance System
 * - TransactionalOutbox & OutboxPublisher
 * - MemoryEngine
 * - RagEngine (with prompt-injection protection)
 * - ToolRegistry (with Zod validation, agent permissions, RBAC & audit log)
 * - EvaluationEngine, ObservabilityService & RecoveryEngine
 */

import type { BusinessPersistenceService } from '../data/persistenceLayer';
import { getDefaultPersistenceService } from '../data/persistenceLayer';
import type { IntegrationManager } from '../integrations/integrationManager';
import { computePayloadChecksum } from '../integrations/integrationSecurity';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import { SecurityService } from '../security/securityService';
import type { SecurityPrincipal } from '../security/securityTypes';
import type { AgentId } from '../types';
import { MemoryEngine } from '../utils/memoryEngine';
import { globalObservability } from '../utils/observability';
import { RagEngine } from '../utils/ragEngine';
import { globalRecoveryEngine } from '../utils/recoveryEngine';
import { globalToolRegistry } from '../utils/toolRegistry';
import { ExecutionApprovalService } from './executionApproval';
import { ExecutionEvaluator } from './executionEvaluator';
import {
  ExecutionEventDispatcher,
  type ExecutionEventInfrastructure,
} from './executionEvents';
import { ExecutionPlanner } from './executionPlanner';
import { ExecutionRepository } from './executionRepository';
import {
  CreateExecutionPlanRequestSchema,
  CreateExperimentRequestSchema,
  CreateManualOpportunityRequestSchema,
  DetectOpportunitiesRequestSchema,
  EvaluateExperimentRequestSchema,
  ExecutePlanRequestSchema,
  ExecutionApprovalDecisionSchema,
  GenerateRecommendationRequestSchema,
  RecordExperimentMeasurementRequestSchema,
} from './executionSchemas';
import type {
  ApprovalRequest,
  ExecutionMode,
  ExecutionOutcome,
  ExecutionPlan,
  ExecutionRun,
  ExecutionStep,
  Experiment,
  ExperimentMetric,
  Opportunity,
  Recommendation,
} from './executionTypes';

export interface ExecutionEngineOptions {
  persistence?: BusinessPersistenceService;
  security?: SecurityService;
  integrations?: IntegrationManager;
  memory?: MemoryEngine;
  rag?: RagEngine;
}

export class ExecutionEngine {
  public readonly persistence: BusinessPersistenceService;
  public readonly security: SecurityService;
  public readonly integrations?: IntegrationManager;
  public readonly memory: MemoryEngine;
  public readonly rag: RagEngine;
  public readonly repo: ExecutionRepository;
  public readonly planner: ExecutionPlanner;
  public readonly approvals: ExecutionApprovalService;
  public readonly evaluator: ExecutionEvaluator;
  private readonly events: ExecutionEventDispatcher;

  constructor(options?: ExecutionEngineOptions) {
    this.persistence = options?.persistence || getDefaultPersistenceService();
    const db = this.persistence.getDatabaseProvider();
    this.security = options?.security || new SecurityService(db);
    this.integrations = options?.integrations;
    this.memory = options?.memory || new MemoryEngine(db);
    this.rag = options?.rag || new RagEngine(db);
    this.repo = new ExecutionRepository(db);
    this.planner = new ExecutionPlanner();
    this.approvals = new ExecutionApprovalService(this.repo, this.security);
    this.evaluator = new ExecutionEvaluator();
    this.events = new ExecutionEventDispatcher();
  }

  public attachEventInfrastructure(infra: ExecutionEventInfrastructure): void {
    this.events.attach(infra);
  }

  // ---------------------------------------------------------------------------
  // 1. Opportunity Detection & Creation
  // ---------------------------------------------------------------------------
  public async detectOpportunities(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    includeWorkflowStages?: boolean;
    includeExternalRecords?: boolean;
  }): Promise<{
    workspaceId: string;
    detectedCount: number;
    opportunities: Opportunity[];
  }> {
    const parsed = DetectOpportunitiesRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      includeWorkflowStages: params.includeWorkflowStages,
      includeExternalRecords: params.includeExternalRecords,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'execution:propose',
      ws,
      'execution:opportunities:detect'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const span = globalObservability.startSpan({
      operationName: 'execution.detect_opportunities',
      component: 'ExecutionEngine',
      workspaceId: ws,
      attributes: { actorUserId: params.principal.userId },
    });

    try {
      const externalRecords = this.integrations
        ? this.integrations.listExternalRecords(ws, undefined, 200)
        : [];
      const stateRecord = this.persistence.getOrSeedBusinessState(ws);

      const candidates = this.planner.detectOpportunitiesFromEvidence({
        workspaceId: ws,
        externalRecords,
        businessState: stateRecord.state,
        includeWorkflowStages: parsed.includeWorkflowStages,
        includeExternalRecords: parsed.includeExternalRecords,
      });

      const saved: Opportunity[] = [];
      for (const opp of candidates) {
        const existing = this.repo.getOpportunity(ws, opp.opportunityId);
        const merged: Opportunity = existing
          ? {
              ...opp,
              status: existing.status,
              detectedAt: existing.detectedAt,
            }
          : opp;
        this.repo.saveOpportunity(merged);
        saved.push(merged);

        if (!existing) {
          this.events.enqueueInCurrentTransaction({
            eventType: 'opportunity.detected',
            workspaceId: ws,
            orderingScope: opp.opportunityId,
            actorUserId: params.principal.userId,
            actorRole: params.principal.role,
            payload: {
              opportunityId: opp.opportunityId,
              title: opp.title,
              category: opp.category,
              source: opp.source,
              evidenceCount: opp.evidence.length,
              confidence: opp.confidence,
            },
          });
        }
      }

      await this.events.flushOutbox(ws);
      globalObservability.endSpan(span, 'OK', { detectedCount: saved.length });

      return {
        workspaceId: ws,
        detectedCount: saved.length,
        opportunities: this.repo.listOpportunities(ws),
      };
    } catch (err: any) {
      globalObservability.endSpan(span, 'ERROR', {}, err?.message || String(err));
      throw err;
    }
  }

  public async createManualOpportunity(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    title: string;
    description: string;
    category?: Opportunity['category'];
    ownerAgent?: AgentId;
    evidence: Array<{
      entityType: string;
      metricOrField: string;
      observedValue: string | number;
      thresholdOrBenchmark?: string | number;
      summary: string;
    }>;
  }): Promise<Opportunity> {
    const parsed = CreateManualOpportunityRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      title: params.title,
      description: params.description,
      category: params.category || 'GROWTH',
      ownerAgent: params.ownerAgent,
      evidence: params.evidence,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'execution:propose',
      ws,
      'execution:opportunities:create'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const nowIso = new Date().toISOString();
    const prov: DataProvenanceMetadata = {
      sourceType: ws === 'demo' ? 'DEMO' : 'USER_INPUT',
      provider: 'manual_operator_evidence',
      integrationId: 'operator_evidence',
      workspaceId: ws,
      externalRecordId: `manual:${Date.now()}`,
      fetchedAt: nowIso,
      ingestedAt: nowIso,
      schemaVersion: '1.0.0',
      checksum: computePayloadChecksum(parsed),
      actorUserId: params.principal.userId,
      isSimulatedOrDemo: ws === 'demo',
    };

    const opp: Opportunity = {
      opportunityId: `opp-${ws}-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .substring(2, 6)}`,
      workspaceId: ws,
      title: parsed.title,
      description: parsed.description,
      category: parsed.category,
      source: ws === 'demo' ? 'DEMO_SIMULATION' : 'MANUAL_OPERATOR_EVIDENCE',
      evidence: parsed.evidence.map((e, idx) => ({
        evidenceId: `evd-${idx + 1}-${Date.now().toString(36)}`,
        entityType: e.entityType,
        metricOrField: e.metricOrField,
        observedValue: e.observedValue,
        thresholdOrBenchmark: e.thresholdOrBenchmark,
        summary: e.summary,
        provenance: prov,
      })),
      provenance: prov,
      confidence: 0.85,
      detectedAt: nowIso,
      updatedAt: nowIso,
      status: 'DETECTED',
      ownerAgent:
        parsed.ownerAgent || this.planner.mapCategoryToAgent(parsed.category),
    };

    this.repo.saveOpportunity(opp);
    this.events.enqueueInCurrentTransaction({
      eventType: 'opportunity.detected',
      workspaceId: ws,
      orderingScope: opp.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        opportunityId: opp.opportunityId,
        title: opp.title,
        category: opp.category,
        source: opp.source,
        evidenceCount: opp.evidence.length,
        ownerAgent: opp.ownerAgent,
      },
    });
    await this.events.flushOutbox(ws);
    return opp;
  }

  // ---------------------------------------------------------------------------
  // 2. Recommendation Generation + Mandatory Approval Request
  // ---------------------------------------------------------------------------
  public async generateRecommendation(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    opportunityId: string;
    ownerAgent?: AgentId;
  }): Promise<{
    opportunity: Opportunity;
    recommendation: Recommendation;
    approvalRequest: ApprovalRequest;
  }> {
    const parsed = GenerateRecommendationRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      opportunityId: params.opportunityId,
      ownerAgent: params.ownerAgent,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'execution:propose',
      ws,
      `execution:recommendation:${parsed.opportunityId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const opp = this.repo.getOpportunity(ws, parsed.opportunityId);
    if (!opp) {
      throw new Error(
        `Opportunity '${parsed.opportunityId}' not found in workspace '${ws}'`
      );
    }
    if (!opp.evidence || opp.evidence.length === 0) {
      throw new Error(
        `Cannot generate recommendation for opportunity '${opp.opportunityId}' without verified evidence`
      );
    }

    const recommendation = this.planner.buildRecommendation(opp, {
      ownerAgent: parsed.ownerAgent,
      ragEngine: this.rag,
    });
    this.repo.saveRecommendation(recommendation);

    const updatedOpp: Opportunity = {
      ...opp,
      status: 'REVIEWING',
      updatedAt: new Date().toISOString(),
    };
    this.repo.saveOpportunity(updatedOpp);

    const approvalRequest = this.approvals.requestApproval({
      workspaceId: ws,
      targetType: 'RECOMMENDATION',
      targetId: recommendation.recommendationId,
      targetVersion: recommendation.version,
      opportunityId: opp.opportunityId,
      recommendationId: recommendation.recommendationId,
      requestedByUserId: params.principal.userId,
    });

    this.events.enqueueInCurrentTransaction({
      eventType: 'recommendation.created',
      workspaceId: ws,
      orderingScope: opp.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        recommendationId: recommendation.recommendationId,
        opportunityId: opp.opportunityId,
        title: recommendation.title,
        expectedImpactRange: recommendation.expectedImpactRange,
        status: recommendation.status,
        version: recommendation.version,
      },
    });

    this.events.enqueueInCurrentTransaction({
      eventType: 'recommendation.approval_requested',
      workspaceId: ws,
      orderingScope: opp.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        approvalId: approvalRequest.approvalId,
        recommendationId: recommendation.recommendationId,
        opportunityId: opp.opportunityId,
        targetVersion: approvalRequest.targetVersion,
        status: 'PENDING',
      },
    });

    this.events.enqueueInCurrentTransaction({
      eventType: 'execution.approval.requested',
      workspaceId: ws,
      orderingScope: opp.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        approvalId: approvalRequest.approvalId,
        targetType: 'RECOMMENDATION',
        targetId: recommendation.recommendationId,
        targetVersion: approvalRequest.targetVersion,
      },
    });

    await this.events.flushOutbox(ws);

    return {
      opportunity: updatedOpp,
      recommendation,
      approvalRequest,
    };
  }

  /**
   * Mutates a Recommendation's hypothesis/actions and increments its version,
   * invalidating any prior approval (stale approval protection).
   */
  public mutateRecommendationVersion(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    recommendationId: string;
    updatedHypothesis: string;
  }): Recommendation {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'execution:propose',
      ws,
      `execution:recommendation:mutate:${params.recommendationId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }
    const rec = this.repo.getRecommendation(ws, params.recommendationId);
    if (!rec) {
      throw new Error(`Recommendation '${params.recommendationId}' not found in workspace '${ws}'`);
    }
    const mutated: Recommendation = {
      ...rec,
      hypothesis: params.updatedHypothesis,
      version: (rec.version ?? 1) + 1,
      status: 'PENDING_APPROVAL',
      updatedAt: new Date().toISOString(),
    };
    return this.repo.saveRecommendation(mutated);
  }

  /**
   * Mutates an ExecutionPlan and increments its version,
   * invalidating any prior approval (stale approval protection).
   */
  public mutatePlanVersion(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    planId: string;
    updatedSummary: string;
  }): ExecutionPlan {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'execution:propose',
      ws,
      `execution:plan:mutate:${params.planId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }
    const plan = this.repo.getExecutionPlan(ws, params.planId);
    if (!plan) {
      throw new Error(`Execution plan '${params.planId}' not found in workspace '${ws}'`);
    }
    const mutated: ExecutionPlan = {
      ...plan,
      summary: params.updatedSummary,
      version: (plan.version ?? 1) + 1,
      status: 'PENDING_APPROVAL',
      updatedAt: new Date().toISOString(),
    };
    return this.repo.saveExecutionPlan(mutated);
  }

  // ---------------------------------------------------------------------------
  // 3. Human Approval Gate Decision
  // ---------------------------------------------------------------------------
  public async decideApproval(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    approvalId?: string;
    targetType?: ApprovalRequest['targetType'];
    targetId?: string;
    expectedVersion?: number;
    idempotencyKey?: string;
    decision: 'APPROVED' | 'REJECTED';
    notes?: string;
  }): Promise<{
    approval: ApprovalRequest;
    opportunity?: Opportunity | null;
    recommendation?: Recommendation | null;
    plan?: ExecutionPlan | null;
  }> {
    const parsed = ExecutionApprovalDecisionSchema.parse({
      workspaceId: params.workspaceId || 'real',
      approvalId: params.approvalId,
      targetType: params.targetType,
      targetId: params.targetId,
      expectedVersion: params.expectedVersion,
      idempotencyKey: params.idempotencyKey,
      decision: params.decision,
      notes: params.notes,
    });
    const ws = parsed.workspaceId;

    const approval = this.approvals.decideApproval({
      principal: params.principal,
      workspaceId: ws,
      approvalId: parsed.approvalId,
      targetType: parsed.targetType,
      targetId: parsed.targetId,
      expectedVersion: parsed.expectedVersion,
      idempotencyKey: parsed.idempotencyKey,
      decision: parsed.decision,
      notes: parsed.notes,
    });

    const nowIso = new Date().toISOString();
    let updatedOpp = this.repo.getOpportunity(ws, approval.opportunityId);
    let updatedRec = approval.recommendationId
      ? this.repo.getRecommendation(ws, approval.recommendationId)
      : null;
    let updatedPlan = approval.planId
      ? this.repo.getExecutionPlan(ws, approval.planId)
      : null;

    if (updatedPlan && updatedPlan.status === 'CANCELLED') {
      throw new Error(
        `Cannot approve or modify cancelled execution plan '${updatedPlan.planId}'`
      );
    }

    if (approval.targetType === 'RECOMMENDATION' && updatedRec) {
      updatedRec = {
        ...updatedRec,
        status: parsed.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        updatedAt: nowIso,
      };
      this.repo.saveRecommendation(updatedRec);

      if (updatedOpp) {
        updatedOpp = {
          ...updatedOpp,
          status: parsed.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
          updatedAt: nowIso,
        };
        this.repo.saveOpportunity(updatedOpp);
      }

      this.events.enqueueInCurrentTransaction({
        eventType:
          parsed.decision === 'APPROVED'
            ? 'recommendation.approved'
            : 'recommendation.rejected',
        workspaceId: ws,
        orderingScope: approval.opportunityId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          approvalId: approval.approvalId,
          recommendationId: updatedRec.recommendationId,
          opportunityId: approval.opportunityId,
          decidedBy: params.principal.userId,
          notes: approval.decisionNotes,
        },
      });
    }

    if (approval.targetType === 'EXECUTION_PLAN' && updatedPlan) {
      updatedPlan = {
        ...updatedPlan,
        status: parsed.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        approvalId: approval.approvalId,
        approvedByUserId:
          parsed.decision === 'APPROVED' ? params.principal.userId : null,
        approvedVersion: updatedPlan.version,
        updatedAt: nowIso,
      };
      this.repo.saveExecutionPlan(updatedPlan);

      this.events.enqueueInCurrentTransaction({
        eventType:
          parsed.decision === 'APPROVED'
            ? 'execution.plan.approved'
            : 'execution.plan.rejected',
        workspaceId: ws,
        orderingScope: approval.opportunityId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          approvalId: approval.approvalId,
          planId: updatedPlan.planId,
          recommendationId: updatedPlan.recommendationId,
          opportunityId: updatedPlan.opportunityId,
          decidedBy: params.principal.userId,
        },
      });
    }

    this.events.enqueueInCurrentTransaction({
      eventType:
        parsed.decision === 'APPROVED' ? 'execution.approved' : 'execution.rejected',
      workspaceId: ws,
      orderingScope: approval.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        approvalId: approval.approvalId,
        targetType: approval.targetType,
        targetId: approval.targetId,
        targetVersion: approval.targetVersion,
        decidedBy: params.principal.userId,
      },
    });

    await this.events.flushOutbox(ws);

    return {
      approval,
      opportunity: updatedOpp,
      recommendation: updatedRec,
      plan: updatedPlan,
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Execution Plan Creation, Pause/Resume/Cancel & Governed Execution
  // ---------------------------------------------------------------------------
  public async createExecutionPlan(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    recommendationId: string;
    executionMode?: ExecutionMode;
    externalIntegrationId?: string;
    unsafeActionFlag?: boolean;
  }): Promise<{
    plan: ExecutionPlan;
    approvalRequest: ApprovalRequest;
  }> {
    const parsed = CreateExecutionPlanRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      recommendationId: params.recommendationId,
      executionMode: params.executionMode || 'INTERNAL',
      externalIntegrationId: params.externalIntegrationId,
      unsafeActionFlag: params.unsafeActionFlag,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'execution:propose',
      ws,
      `execution:plan:create:${parsed.recommendationId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const rec = this.repo.getRecommendation(ws, parsed.recommendationId);
    if (!rec) {
      throw new Error(
        `Recommendation '${parsed.recommendationId}' not found in workspace '${ws}'`
      );
    }

    const recApproval = this.approvals.verifyApproved(
      ws,
      'RECOMMENDATION',
      rec.recommendationId,
      rec.version
    );

    if (rec.status !== 'APPROVED' || !recApproval.approved) {
      throw new Error(
        recApproval.reason ||
          `Cannot create an active execution plan for recommendation '${rec.recommendationId}' before human approval (current status: ${rec.status})`
      );
    }

    const opp = this.repo.getOpportunity(ws, rec.opportunityId);
    if (!opp) {
      throw new Error(`Opportunity '${rec.opportunityId}' not found`);
    }

    const plan = this.planner.buildExecutionPlan({
      opportunity: opp,
      recommendation: rec,
      createdByUserId: params.principal.userId,
      approvalId: recApproval.approval?.approvalId || null,
      approvedByUserId: recApproval.approval?.decisionByUserId || null,
      executionMode: parsed.executionMode,
      externalIntegrationId: parsed.externalIntegrationId,
      unsafeActionFlag: parsed.unsafeActionFlag,
    });

    this.repo.saveExecutionPlan(plan);

    const planApproval = this.approvals.requestApproval({
      workspaceId: ws,
      targetType: 'EXECUTION_PLAN',
      targetId: plan.planId,
      targetVersion: plan.version,
      opportunityId: opp.opportunityId,
      recommendationId: rec.recommendationId,
      planId: plan.planId,
      requestedByUserId: params.principal.userId,
    });

    // For INTERNAL or SIMULATION plans, inherit recommendation approval;
    // For EXTERNAL plans, require explicit plan/external write approval unless already approved for EXTERNAL
    if (
      parsed.executionMode !== 'EXTERNAL' &&
      recApproval.approved &&
      recApproval.approval
    ) {
      this.repo.saveApprovalRequest({
        ...planApproval,
        status: 'APPROVED',
        decisionByUserId: recApproval.approval.decisionByUserId,
        decisionRole: recApproval.approval.decisionRole,
        decisionNotes: 'Inherited from human-approved recommendation',
        decidedAt: new Date().toISOString(),
      });
    } else if (parsed.executionMode === 'EXTERNAL') {
      // EXTERNAL plans start in PENDING_APPROVAL until explicitly approved!
      this.repo.saveExecutionPlan({
        ...plan,
        status: 'PENDING_APPROVAL',
        approvedByUserId: null,
      });
    }

    const finalSavedPlan = this.repo.getExecutionPlan(ws, plan.planId) || plan;

    this.events.enqueueInCurrentTransaction({
      eventType: 'execution.plan.created',
      workspaceId: ws,
      orderingScope: opp.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        planId: finalSavedPlan.planId,
        recommendationId: rec.recommendationId,
        opportunityId: opp.opportunityId,
        executionMode: finalSavedPlan.executionMode,
        stepCount: finalSavedPlan.steps.length,
        status: finalSavedPlan.status,
      },
    });

    await this.events.flushOutbox(ws);

    return {
      plan: finalSavedPlan,
      approvalRequest:
        this.repo.getApprovalRequest(ws, planApproval.approvalId) || planApproval,
    };
  }

  public async pauseExecutionPlan(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    planId: string;
    reason?: string;
  }): Promise<ExecutionPlan> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'execution:run',
      ws,
      `execution:plan:pause:${params.planId}`
    );
    if (!auth.allowed) throw new Error(auth.reason);

    const plan = this.repo.getExecutionPlan(ws, params.planId);
    if (!plan) {
      throw new Error(`Execution plan '${params.planId}' not found in workspace '${ws}'`);
    }
    if (plan.status === 'CANCELLED' || plan.status === 'COMPLETED') {
      throw new Error(`Cannot pause plan '${plan.planId}' in terminal status '${plan.status}'`);
    }

    const paused: ExecutionPlan = {
      ...plan,
      status: 'PAUSED',
      updatedAt: new Date().toISOString(),
    };
    this.repo.saveExecutionPlan(paused);

    this.events.enqueueInCurrentTransaction({
      eventType: 'execution.paused',
      workspaceId: ws,
      orderingScope: plan.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        planId: plan.planId,
        reason: params.reason || 'Operator paused execution plan',
      },
    });
    await this.events.flushOutbox(ws);
    return paused;
  }

  public async resumeExecutionPlan(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    planId: string;
  }): Promise<ExecutionPlan> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'execution:run',
      ws,
      `execution:plan:resume:${params.planId}`
    );
    if (!auth.allowed) throw new Error(auth.reason);

    const plan = this.repo.getExecutionPlan(ws, params.planId);
    if (!plan) {
      throw new Error(`Execution plan '${params.planId}' not found in workspace '${ws}'`);
    }
    if (plan.status !== 'PAUSED' && plan.status !== 'PAUSED_FOR_APPROVAL') {
      throw new Error(`Cannot resume plan '${plan.planId}' from status '${plan.status}'`);
    }

    const resumed: ExecutionPlan = {
      ...plan,
      status: 'APPROVED',
      updatedAt: new Date().toISOString(),
    };
    this.repo.saveExecutionPlan(resumed);

    this.events.enqueueInCurrentTransaction({
      eventType: 'execution.resumed',
      workspaceId: ws,
      orderingScope: plan.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        planId: plan.planId,
      },
    });
    await this.events.flushOutbox(ws);
    return resumed;
  }

  public async cancelExecutionPlan(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    planId: string;
    reason?: string;
  }): Promise<ExecutionPlan> {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'execution:run',
      ws,
      `execution:plan:cancel:${params.planId}`
    );
    if (!auth.allowed) throw new Error(auth.reason);

    const plan = this.repo.getExecutionPlan(ws, params.planId);
    if (!plan) {
      throw new Error(`Execution plan '${params.planId}' not found in workspace '${ws}'`);
    }

    const cancelled: ExecutionPlan = {
      ...plan,
      status: 'CANCELLED',
      updatedAt: new Date().toISOString(),
    };
    this.repo.saveExecutionPlan(cancelled);

    this.events.enqueueInCurrentTransaction({
      eventType: 'execution.cancelled',
      workspaceId: ws,
      orderingScope: plan.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        planId: plan.planId,
        reason: params.reason || 'Execution plan cancelled by operator',
      },
    });
    await this.events.flushOutbox(ws);
    return cancelled;
  }

  public async executePlan(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    planId: string;
    executionMode?: ExecutionMode;
    idempotencyKey?: string;
    auditorBlockReason?: string;
  }): Promise<{
    plan: ExecutionPlan;
    opportunity: Opportunity | null;
    run: ExecutionRun;
    deduplicated?: boolean;
  }> {
    const parsed = ExecutePlanRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      planId: params.planId,
      executionMode: params.executionMode,
      idempotencyKey: params.idempotencyKey,
      auditorBlockReason: params.auditorBlockReason,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'execution:run',
      ws,
      `execution:plan:run:${parsed.planId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const plan = this.repo.getExecutionPlan(ws, parsed.planId);
    if (!plan) {
      throw new Error(`Execution plan '${parsed.planId}' not found in workspace '${ws}'`);
    }

    if (plan.status === 'CANCELLED') {
      throw new Error(
        `Cannot execute cancelled plan '${plan.planId}' (cancellation protection)`
      );
    }

    // Idempotent execution deduplication
    if (parsed.idempotencyKey) {
      const existingRun = this.repo.findExecutionRunByIdempotencyKey(
        ws,
        plan.planId,
        parsed.idempotencyKey
      );
      if (existingRun) {
        return {
          plan,
          opportunity: this.repo.getOpportunity(ws, plan.opportunityId),
          run: existingRun,
          deduplicated: true,
        };
      }
    }

    // Stale approval & human approval verification
    const rec = this.repo.getRecommendation(ws, plan.recommendationId);
    if (rec) {
      const recCheck = this.approvals.verifyApproved(
        ws,
        'RECOMMENDATION',
        rec.recommendationId,
        rec.version
      );
      if (!recCheck.approved) {
        throw new Error(
          recCheck.reason ||
            `Cannot execute plan '${plan.planId}' — recommendation approval is stale or missing`
        );
      }
    }

    const planApprovalCheck = this.approvals.verifyApproved(
      ws,
      'EXECUTION_PLAN',
      plan.planId,
      plan.version
    );
    if (
      plan.status === 'REJECTED' ||
      plan.status === 'PENDING_APPROVAL' ||
      !planApprovalCheck.approved
    ) {
      throw new Error(
        planApprovalCheck.reason ||
          `Cannot execute plan '${plan.planId}' — human approval is required (current status: ${plan.status})`
      );
    }

    const mode: ExecutionMode = parsed.executionMode || plan.executionMode || 'INTERNAL';
    const nowIso = new Date().toISOString();
    const runId = `run-${plan.planId}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .substring(2, 5)}`;

    // Auditor Safety Gate inspection before executing steps
    const hasUnsafeFlag =
      Boolean(parsed.auditorBlockReason) ||
      plan.steps.some((s) => Boolean(s.inputPayload?.unsafeActionFlag));

    if (hasUnsafeFlag) {
      const blockReason =
        parsed.auditorBlockReason ||
        'Auditor Agent blocked execution: unsafe action flag or guardrail policy violation detected';

      const blockedSteps = plan.steps.map((s) => ({
        ...s,
        status: 'BLOCKED_BY_AUDITOR' as const,
        errorMessage: blockReason,
      }));
      const blockedPlan: ExecutionPlan = {
        ...plan,
        status: 'BLOCKED_BY_AUDITOR',
        steps: blockedSteps,
        updatedAt: nowIso,
      };
      this.repo.saveExecutionPlan(blockedPlan);

      const blockedRun: ExecutionRun = {
        runId,
        workspaceId: ws,
        planId: plan.planId,
        opportunityId: plan.opportunityId,
        recommendationId: plan.recommendationId,
        executionMode: mode,
        status: 'BLOCKED_BY_AUDITOR',
        idempotencyKey: parsed.idempotencyKey || null,
        auditorVerdict: 'BLOCKED',
        auditorReason: blockReason,
        externalExecutionClassification: 'INTERNAL_ACTION',
        triggeredByUserId: params.principal.userId,
        startedAt: nowIso,
        completedAt: nowIso,
      };
      this.repo.saveExecutionRun(blockedRun);

      this.events.enqueueInCurrentTransaction({
        eventType: 'execution.failed',
        workspaceId: ws,
        orderingScope: plan.opportunityId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          planId: plan.planId,
          runId,
          blockedByAgent: 'auditor',
          error: blockReason,
        },
      });
      await this.events.flushOutbox(ws);
      throw new Error(blockReason);
    }

    const span = globalObservability.startSpan({
      operationName: `execution.run_plan.${plan.planId}`,
      component: 'ExecutionEngine',
      workspaceId: ws,
      attributes: { planId: plan.planId, opportunityId: plan.opportunityId, mode },
    });

    const stateRecord = this.persistence.getOrSeedBusinessState(ws);

    this.events.enqueueInCurrentTransaction({
      eventType: 'execution.started',
      workspaceId: ws,
      orderingScope: plan.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        planId: plan.planId,
        runId,
        executionMode: mode,
        recommendationId: plan.recommendationId,
        opportunityId: plan.opportunityId,
      },
    });

    const opp = this.repo.getOpportunity(ws, plan.opportunityId);
    if (opp) {
      this.repo.saveOpportunity({
        ...opp,
        status: 'EXECUTING',
        updatedAt: nowIso,
      });
    }

    let externalClassification: ExecutionRun['externalExecutionClassification'] =
      mode === 'SIMULATION' ? 'SIMULATED_ACTION' : 'INTERNAL_ACTION';

    const completedStepIds = new Set<string>();
    const updatedSteps: ExecutionStep[] = [];

    try {
      for (const step of plan.steps) {
        // Check step dependencies
        const depsMet = (step.dependencyStepIds || []).every((depId) =>
          completedStepIds.has(depId)
        );
        if (!depsMet) {
          throw new Error(
            `Step dependency violation: step '${step.stepId}' requires [${step.dependencyStepIds.join(
              ', '
            )}] to complete first`
          );
        }

        // For EXTERNAL mode steps, verify explicit human approval
        if (
          (step.requiresHumanApproval || step.executionMode === 'EXTERNAL' || mode === 'EXTERNAL') &&
          !step.approvedByUserId &&
          !plan.approvedByUserId
        ) {
          updatedSteps.push({
            ...step,
            status: 'AWAITING_STEP_APPROVAL',
          });
          continue;
        }

        const stepStartedAt = new Date().toISOString();
        let integrationConnected = false;

        if (step.executionMode === 'EXTERNAL' || mode === 'EXTERNAL') {
          const extId = step.externalIntegrationId || 'crm_rest_connector';
          if (this.integrations) {
            const foundProvider = this.integrations
              .listWorkspaceIntegrations(ws)
              .find((p) => p.integrationId === extId);
            integrationConnected = foundProvider?.connectionStatus === 'CONNECTED';
          }
          externalClassification = integrationConnected
            ? 'REAL_EXTERNAL_ACTION'
            : 'NOT_CONFIGURED';
        }

        const res = await globalRecoveryEngine.executeWithResilience(
          `execution:step:${step.stepId}`,
          async () => {
            if (step.toolOrActionName) {
              const toolRec = globalToolRegistry.executeGovernedTool({
                toolName: step.toolOrActionName,
                args: {
                  workspaceId: ws,
                  planId: plan.planId,
                  stepId: step.stepId,
                  integrationConnected,
                  ...step.inputPayload,
                },
                agentId: step.ownerAgent || 'operations',
                principal: params.principal,
                workspaceId: ws,
                executionMode: mode,
                brief: stateRecord.state.brief,
              });
              return toolRec.result;
            }
            return { executed: true, stepType: step.stepType, executionMode: mode };
          },
          { maxAttempts: 2, baseDelayMs: 15, timeoutMs: 5_000 }
        );

        const completedStep: ExecutionStep = {
          ...step,
          executionMode: mode,
          status: 'COMPLETED',
          outputResult: res.result,
          startedAt: stepStartedAt,
          completedAt: new Date().toISOString(),
        };
        updatedSteps.push(completedStep);
        completedStepIds.add(completedStep.stepId);

        this.events.enqueueInCurrentTransaction({
          eventType: 'execution.step.completed',
          workspaceId: ws,
          orderingScope: plan.opportunityId,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: {
            planId: plan.planId,
            runId,
            stepId: completedStep.stepId,
            stepNumber: completedStep.stepNumber,
            ownerAgent: completedStep.ownerAgent,
            executionMode: mode,
            title: completedStep.title,
          },
        });
      }

      const allCompleted = updatedSteps.every((s) => s.status === 'COMPLETED');
      const finalPlan: ExecutionPlan = {
        ...plan,
        executionMode: mode,
        status: allCompleted ? 'COMPLETED' : 'PAUSED_FOR_APPROVAL',
        steps: updatedSteps,
        updatedAt: new Date().toISOString(),
        completedAt: allCompleted ? new Date().toISOString() : null,
      };
      this.repo.saveExecutionPlan(finalPlan);

      const runRecord: ExecutionRun = {
        runId,
        workspaceId: ws,
        planId: finalPlan.planId,
        opportunityId: finalPlan.opportunityId,
        recommendationId: finalPlan.recommendationId,
        executionMode: mode,
        status: allCompleted ? 'COMPLETED' : 'PAUSED',
        idempotencyKey: parsed.idempotencyKey || null,
        auditorVerdict: 'APPROVED',
        auditorReason: 'Auditor guardrails verified',
        externalExecutionClassification: externalClassification,
        triggeredByUserId: params.principal.userId,
        startedAt: nowIso,
        completedAt: allCompleted ? new Date().toISOString() : null,
      };
      this.repo.saveExecutionRun(runRecord);

      if (allCompleted) {
        this.events.enqueueInCurrentTransaction({
          eventType: 'execution.completed',
          workspaceId: ws,
          orderingScope: plan.opportunityId,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: {
            planId: finalPlan.planId,
            runId,
            executionMode: mode,
            externalExecutionClassification: externalClassification,
            opportunityId: finalPlan.opportunityId,
            recommendationId: finalPlan.recommendationId,
            stepsCompleted: updatedSteps.length,
          },
        });
      }

      await this.events.flushOutbox(ws);
      globalObservability.endSpan(span, 'OK', {
        status: finalPlan.status,
        externalClassification,
      });

      return {
        plan: finalPlan,
        opportunity: this.repo.getOpportunity(ws, plan.opportunityId),
        run: runRecord,
        deduplicated: false,
      };
    } catch (err: any) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this.events.enqueueInCurrentTransaction({
        eventType: 'execution.failed',
        workspaceId: ws,
        orderingScope: plan.opportunityId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          planId: plan.planId,
          runId,
          error: errorMessage,
        },
      });
      await this.events.flushOutbox(ws);
      globalObservability.endSpan(span, 'ERROR', {}, errorMessage);
      throw err;
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Experiment Creation, Measurement & Evaluation
  // ---------------------------------------------------------------------------
  public async createExperiment(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    planId: string;
    name?: string;
    primaryMetricName?: string;
    baselineValue?: number | null;
    targetValue?: number;
    successThresholdPercent?: number;
    durationDays?: number;
    minimumSampleSize?: number;
  }): Promise<Experiment> {
    const parsed = CreateExperimentRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      planId: params.planId,
      name: params.name,
      primaryMetricName: params.primaryMetricName,
      baselineValue: params.baselineValue,
      targetValue: params.targetValue,
      successThresholdPercent: params.successThresholdPercent,
      durationDays: params.durationDays,
      minimumSampleSize: params.minimumSampleSize,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'execution:run',
      ws,
      `execution:experiment:create:${parsed.planId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const plan = this.repo.getExecutionPlan(ws, parsed.planId);
    if (!plan) {
      throw new Error(`Execution plan '${parsed.planId}' not found in workspace '${ws}'`);
    }
    if (plan.status !== 'APPROVED' && plan.status !== 'COMPLETED') {
      throw new Error(
        `Cannot launch an experiment for unapproved execution plan '${plan.planId}' (status: ${plan.status})`
      );
    }

    const rec = this.repo.getRecommendation(ws, plan.recommendationId);
    if (!rec) {
      throw new Error(`Recommendation '${plan.recommendationId}' not found`);
    }

    const nowIso = new Date().toISOString();
    const experimentId = `exp-${plan.planId}-${Date.now().toString(36)}`;
    const primaryMetricName =
      parsed.primaryMetricName || rec.expectedImpactRange.metricName;
    const baselineValue =
      parsed.baselineValue !== undefined
        ? parsed.baselineValue
        : rec.expectedImpactRange.baselineValue;
    const targetValue =
      parsed.targetValue !== undefined
        ? parsed.targetValue
        : (baselineValue ?? 0) + rec.expectedImpactRange.expectedDelta;

    const initialMetric: ExperimentMetric = {
      metricId: `met-${experimentId}-1`,
      experimentId,
      metricName: primaryMetricName,
      unit: rec.expectedImpactRange.unit,
      baselineValue,
      targetValue,
      observedValue: null, // Strictly null until a real measurement is recorded!
      deltaAbsolute: null,
      deltaPercent: null,
      sampleSize: 0,
      minimumSampleSize: parsed.minimumSampleSize,
      dataClassification: 'AWAITING_MEASUREMENT',
      provenance: null,
      measuredAt: null,
    };

    const exp: Experiment = {
      experimentId,
      workspaceId: ws,
      opportunityId: plan.opportunityId,
      recommendationId: plan.recommendationId,
      planId: plan.planId,
      name: parsed.name || `Experiment: ${rec.title}`,
      hypothesis: rec.hypothesis,
      controlSummary: `Baseline state prior to plan '${plan.planId}' (${primaryMetricName} = ${
        baselineValue ?? 'unmeasured'
      })`,
      variantSummary: `Treatment cohort executing approved actions: ${rec.proposedActions.join('; ')}`,
      status: 'RUNNING',
      primaryMetricName,
      successThresholdPercent: parsed.successThresholdPercent,
      durationDays: parsed.durationDays,
      minimumSampleSize: parsed.minimumSampleSize,
      metrics: [initialMetric],
      approvedByUserId: plan.approvedByUserId || params.principal.userId,
      startedAt: nowIso,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.repo.saveExperiment(exp);

    this.events.enqueueInCurrentTransaction({
      eventType: 'experiment.created',
      workspaceId: ws,
      orderingScope: plan.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        experimentId: exp.experimentId,
        planId: exp.planId,
        opportunityId: exp.opportunityId,
        primaryMetricName: exp.primaryMetricName,
      },
    });

    this.events.enqueueInCurrentTransaction({
      eventType: 'experiment.started',
      workspaceId: ws,
      orderingScope: plan.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        experimentId: exp.experimentId,
        status: exp.status,
        startedAt: exp.startedAt,
      },
    });

    await this.events.flushOutbox(ws);
    return exp;
  }

  public async recordExperimentMeasurement(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    experimentId: string;
    metricName?: string;
    baselineValue?: number;
    observedValue: number;
    sampleSize: number;
    sourceType?: 'VERIFIED_EXTERNAL' | 'VERIFIED_IMPORT' | 'MANUAL_OBSERVATION' | 'SIMULATED_DEMO';
    externalRecordId?: string;
    notes?: string;
  }): Promise<Experiment> {
    const parsed = RecordExperimentMeasurementRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      experimentId: params.experimentId,
      metricName: params.metricName,
      baselineValue: params.baselineValue,
      observedValue: params.observedValue,
      sampleSize: params.sampleSize,
      sourceType: params.sourceType || 'MANUAL_OBSERVATION',
      externalRecordId: params.externalRecordId,
      notes: params.notes,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'execution:measure',
      ws,
      `execution:experiment:measure:${parsed.experimentId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const exp = this.repo.getExperiment(ws, parsed.experimentId);
    if (!exp) {
      throw new Error(
        `Experiment '${parsed.experimentId}' not found in workspace '${ws}'`
      );
    }

    const nowIso = new Date().toISOString();
    const targetMetricName = parsed.metricName || exp.primaryMetricName;
    const existingMetric =
      exp.metrics.find((m) => m.metricName === targetMetricName) || exp.metrics[0];

    const baseline =
      parsed.baselineValue !== undefined
        ? parsed.baselineValue
        : existingMetric.baselineValue ?? 0;
    const deltaAbsolute = Number((parsed.observedValue - baseline).toFixed(4));
    const zeroDenominatorHandled = baseline === 0;
    const deltaPercent =
      baseline !== 0
        ? Number(((deltaAbsolute / Math.abs(baseline)) * 100).toFixed(2))
        : parsed.observedValue === 0
        ? 0
        : Number((deltaAbsolute * 100).toFixed(2));

    const prov: DataProvenanceMetadata = {
      sourceType:
        ws === 'demo' || parsed.sourceType === 'SIMULATED_DEMO'
          ? 'DEMO'
          : parsed.sourceType === 'VERIFIED_EXTERNAL'
          ? 'EXTERNAL_INTEGRATION'
          : parsed.sourceType === 'VERIFIED_IMPORT'
          ? 'STRUCTURED_IMPORT'
          : 'USER_INPUT',
      provider:
        parsed.sourceType === 'VERIFIED_EXTERNAL'
          ? 'external_integration_telemetry'
          : parsed.sourceType === 'VERIFIED_IMPORT'
          ? 'structured_dataset_import'
          : 'operator_measurement',
      integrationId: 'experiment_measurement',
      workspaceId: ws,
      externalRecordId: parsed.externalRecordId || `meas:${exp.experimentId}:${Date.now()}`,
      fetchedAt: nowIso,
      ingestedAt: nowIso,
      schemaVersion: '1.0.0',
      checksum: computePayloadChecksum(parsed),
      actorUserId: params.principal.userId,
      isSimulatedOrDemo: ws === 'demo' || parsed.sourceType === 'SIMULATED_DEMO',
    };

    const updatedMetric: ExperimentMetric = {
      ...existingMetric,
      metricName: targetMetricName,
      baselineValue: baseline,
      observedValue: parsed.observedValue,
      deltaAbsolute,
      deltaPercent,
      zeroDenominatorHandled,
      sampleSize: parsed.sampleSize,
      dataClassification:
        ws === 'demo' ? 'SIMULATED_DEMO' : parsed.sourceType,
      provenance: prov,
      measuredAt: nowIso,
    };

    const updatedExp: Experiment = {
      ...exp,
      status: 'MEASURING',
      metrics: exp.metrics.map((m) =>
        m.metricId === existingMetric.metricId ? updatedMetric : m
      ),
      updatedAt: nowIso,
    };

    this.repo.saveExperiment(updatedExp);

    this.events.enqueueInCurrentTransaction({
      eventType: 'experiment.measured',
      workspaceId: ws,
      orderingScope: exp.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        experimentId: exp.experimentId,
        metricName: updatedMetric.metricName,
        baselineValue: updatedMetric.baselineValue,
        observedValue: updatedMetric.observedValue,
        deltaPercent: updatedMetric.deltaPercent,
        zeroDenominatorHandled,
        sampleSize: updatedMetric.sampleSize,
        dataClassification: updatedMetric.dataClassification,
      },
    });

    await this.events.flushOutbox(ws);
    return updatedExp;
  }

  public async evaluateAndCompleteExperiment(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    experimentId: string;
    promoteToMemory?: boolean;
  }): Promise<ExecutionOutcome> {
    const parsed = EvaluateExperimentRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      experimentId: params.experimentId,
      promoteToMemory: params.promoteToMemory,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'execution:evaluate',
      ws,
      `execution:experiment:evaluate:${parsed.experimentId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const exp = this.repo.getExperiment(ws, parsed.experimentId);
    if (!exp) {
      throw new Error(
        `Experiment '${parsed.experimentId}' not found in workspace '${ws}'`
      );
    }

    const evalRes = this.evaluator.evaluateExperiment({
      experiment: exp,
      memoryEngine: this.memory,
      promoteToMemory: parsed.promoteToMemory,
    });

    const nowIso = new Date().toISOString();
    const isCompleted =
      evalRes.result.verdict === 'VALIDATED_SUCCESS' ||
      evalRes.result.verdict === 'PARTIAL_SUCCESS' ||
      evalRes.result.verdict === 'INVALIDATED_HYPOTHESIS' ||
      evalRes.result.verdict === 'SIMULATED_SANDBOX_ONLY';

    const updatedExp: Experiment = {
      ...exp,
      status: isCompleted ? 'COMPLETED' : 'INCONCLUSIVE',
      completedAt: isCompleted ? nowIso : null,
      updatedAt: nowIso,
    };
    this.repo.saveExperiment(updatedExp);

    if (isCompleted) {
      const opp = this.repo.getOpportunity(ws, exp.opportunityId);
      if (opp) {
        this.repo.saveOpportunity({
          ...opp,
          status: 'COMPLETED',
          updatedAt: nowIso,
        });
      }
    }

    const outcome: ExecutionOutcome = {
      outcomeId: `out-${exp.experimentId}-${Date.now().toString(36)}`,
      workspaceId: ws,
      opportunityId: exp.opportunityId,
      recommendationId: exp.recommendationId,
      planId: exp.planId,
      experimentId: exp.experimentId,
      result: evalRes.result,
      evaluation: evalRes.evaluation,
      memoryPromoted: Boolean(evalRes.promotedMemoryId),
      memoryId: evalRes.promotedMemoryId,
      recordedAt: nowIso,
    };

    this.repo.saveOutcome(outcome);

    this.events.enqueueInCurrentTransaction({
      eventType: 'experiment.evaluated',
      workspaceId: ws,
      orderingScope: exp.opportunityId,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      payload: {
        experimentId: exp.experimentId,
        resultId: evalRes.result.resultId,
        evaluationId: evalRes.evaluation.evaluationId,
        verdict: evalRes.result.verdict,
        outcomeStatus: evalRes.result.outcomeStatus,
        overallScore: evalRes.evaluation.overallScore,
        memoryPromoted: outcome.memoryPromoted,
        memoryId: outcome.memoryId,
      },
    });

    if (isCompleted) {
      this.events.enqueueInCurrentTransaction({
        eventType: 'experiment.completed',
        workspaceId: ws,
        orderingScope: exp.opportunityId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          experimentId: exp.experimentId,
          verdict: evalRes.result.verdict,
          outcomeStatus: evalRes.result.outcomeStatus,
          primaryMetricDeltaPercent: evalRes.result.primaryMetricDeltaPercent,
        },
      });
    }

    await this.events.flushOutbox(ws);
    return outcome;
  }

  public getExecutionLoopSummary(workspaceId: string = 'real') {
    const opportunities = this.repo.listOpportunities(workspaceId);
    const recommendations = this.repo.listRecommendations(workspaceId);
    const approvals = this.repo.listApprovals(workspaceId);
    const plans = this.repo.listExecutionPlans(workspaceId);
    const runs = this.repo.listExecutionRuns(workspaceId);
    const experiments = this.repo.listExperiments(workspaceId);
    const outcomes = this.repo.listOutcomes(workspaceId);

    return {
      workspaceId,
      counts: {
        opportunities: opportunities.length,
        recommendations: recommendations.length,
        pendingApprovals: approvals.filter((a) => a.status === 'PENDING').length,
        approvedPlans: plans.filter(
          (p) => p.status === 'APPROVED' || p.status === 'COMPLETED'
        ).length,
        executionRuns: runs.length,
        activeExperiments: experiments.filter(
          (e) => e.status === 'RUNNING' || e.status === 'MEASURING'
        ).length,
        completedOutcomes: outcomes.length,
      },
      opportunities,
      recommendations,
      approvals,
      plans,
      runs,
      experiments,
      outcomes,
      generatedAt: new Date().toISOString(),
    };
  }
}
