/**
 * PHASE 3.3 — AI BUSINESS INTELLIGENCE & DECISION INTELLIGENCE ENGINE
 *
 * Orchestrates the complete closed-loop intelligence pipeline:
 * DATA -> SIGNAL -> INSIGHT -> OPPORTUNITY -> DECISION -> RECOMMENDATION
 * -> HUMAN APPROVAL -> EXECUTION -> MEASUREMENT -> LEARNING
 *
 * Strictly reuses existing infrastructure without duplication:
 * - BusinessPersistenceService & SQLite DatabaseProvider
 * - SecurityService (RBAC & Workspace Isolation)
 * - IntegrationManager (Phase 3.1 External Records & Sync Jobs)
 * - ExecutionEngine (Phase 3.2 Opportunities, Recommendations, Plans, Runs, Experiments, Outcomes)
 * - RagEngine (with prompt-injection protection)
 * - MemoryEngine (durable verified memory with superseding)
 * - ProductionSREService (alerts & incidents)
 * - ToolRegistry (governed tool execution with Zod & audit logs)
 * - TransactionalOutbox & OutboxPublisher (Stage 2.16 Event System)
 * - ObservabilityService (traces & metrics)
 */

import type { BusinessPersistenceService } from '../data/persistenceLayer';
import { getDefaultPersistenceService } from '../data/persistenceLayer';
import type { ExecutionEngine } from '../execution/executionEngine';
import type {
  ExecutionMode,
  ExecutionOutcome,
  ExecutionPlan,
  Experiment,
  Opportunity,
  Recommendation,
} from '../execution/executionTypes';
import type { IntegrationManager } from '../integrations/integrationManager';
import { SecurityService, DEFAULT_PRINCIPALS } from '../security/securityService';
import type { SecurityPrincipal } from '../security/securityTypes';
import type { ProductionSREService } from '../sre/sreService';
import { MemoryEngine } from '../utils/memoryEngine';
import { globalObservability } from '../utils/observability';
import { RagEngine } from '../utils/ragEngine';
import { globalToolRegistry } from '../utils/toolRegistry';
import {
  DecisionEventDispatcher,
  type DecisionEventInfrastructure,
} from './decisionEvents';
import { DecisionEvidenceValidator } from './decisionEvidence';
import { DecisionPlanner } from './decisionPlanner';
import { DecisionRepository } from './decisionRepository';
import { DecisionRiskEngine } from './decisionRisk';
import {
  ConvertDecisionToExecutionRequestSchema,
  DecisionCopilotRequestSchema,
  DecisionTraceRequestSchema,
  DetectSignalsRequestSchema,
  GenerateInsightsRequestSchema,
  ProposeDecisionRequestSchema,
  RecordDecisionLearningRequestSchema,
  ReEvaluateDecisionRequestSchema,
  ReviewDecisionRequestSchema,
  UpdateSignalStatusRequestSchema,
} from './decisionSchemas';
import { DecisionScoringEngine } from './decisionScoring';
import type {
  DecisionCopilotResponse,
  DecisionFreshnessEvaluation,
  DecisionOutcomeLearning,
  DecisionRecord,
  DecisionTrace,
  ExecutiveBriefing,
  Insight,
  Signal,
} from './decisionTypes';
import { InsightEngine } from './insightEngine';
import { SignalEngine } from './signalEngine';

export interface DecisionEngineOptions {
  persistence?: BusinessPersistenceService;
  security?: SecurityService;
  integrations?: IntegrationManager;
  execution?: ExecutionEngine;
  rag?: RagEngine;
  memory?: MemoryEngine;
  sre?: ProductionSREService;
}

export class DecisionEngine {
  public readonly persistence: BusinessPersistenceService;
  public readonly security: SecurityService;
  public readonly integrations?: IntegrationManager;
  public readonly execution?: ExecutionEngine;
  public readonly rag: RagEngine;
  public readonly memory: MemoryEngine;
  public readonly sre?: ProductionSREService;
  public readonly repo: DecisionRepository;
  public readonly signalEngine: SignalEngine;
  public readonly insightEngine: InsightEngine;
  public readonly planner: DecisionPlanner;
  public readonly evidenceValidator: DecisionEvidenceValidator;
  public readonly riskEngine: DecisionRiskEngine;
  public readonly scoringEngine: DecisionScoringEngine;
  private readonly events: DecisionEventDispatcher;

  constructor(options?: DecisionEngineOptions) {
    this.persistence = options?.persistence || getDefaultPersistenceService();
    const db = this.persistence.getDatabaseProvider();
    this.security = options?.security || new SecurityService(db);
    this.integrations = options?.integrations;
    this.execution = options?.execution;
    this.rag = options?.rag || new RagEngine(db);
    this.memory = options?.memory || new MemoryEngine(db);
    this.sre = options?.sre;

    this.repo = new DecisionRepository(db);
    this.signalEngine = new SignalEngine();
    this.insightEngine = new InsightEngine();
    this.planner = new DecisionPlanner();
    this.evidenceValidator = new DecisionEvidenceValidator();
    this.riskEngine = new DecisionRiskEngine();
    this.scoringEngine = new DecisionScoringEngine();
    this.events = new DecisionEventDispatcher();
  }

  public attachEventInfrastructure(infra: DecisionEventInfrastructure): void {
    this.events.attach(infra);
  }

  // ---------------------------------------------------------------------------
  // 1. Deterministic Signal Detection (DATA -> SIGNAL)
  // ---------------------------------------------------------------------------
  public async detectSignals(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    includeExternalRecords?: boolean;
    includeWorkflowState?: boolean;
    includeExecutionAndExperiments?: boolean;
    includeSreAndDataQuality?: boolean;
  }): Promise<{
    workspaceId: string;
    detectedCount: number;
    signals: Signal[];
  }> {
    const parsed = DetectSignalsRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      includeExternalRecords: params.includeExternalRecords,
      includeWorkflowState: params.includeWorkflowState,
      includeExecutionAndExperiments: params.includeExecutionAndExperiments,
      includeSreAndDataQuality: params.includeSreAndDataQuality,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'decision:analyze',
      ws,
      'decision:signals:detect'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const span = globalObservability.startSpan({
      operationName: 'decision.detect_signals',
      component: 'DecisionEngine',
      workspaceId: ws,
      attributes: { actorUserId: params.principal.userId },
    });

    try {
      const stateRecord = this.persistence.getOrSeedBusinessState(ws);
      const externalRecords = this.integrations
        ? this.integrations.listExternalRecords(ws, undefined, 250)
        : [];
      const integrations = this.integrations
        ? this.integrations.listWorkspaceIntegrations(ws)
        : [];
      const syncJobs = this.integrations
        ? this.integrations.listSyncJobs(ws, 100)
        : [];
      const executionRuns = this.execution
        ? this.execution.repo.listExecutionRuns(ws)
        : [];
      const experiments = this.execution
        ? this.execution.repo.listExperiments(ws)
        : [];
      const executionOutcomes = this.execution
        ? this.execution.repo.listOutcomes(ws)
        : [];
      const sreAlerts = this.sre ? this.sre.listAlerts(ws) : [];
      const sreIncidents = this.sre ? this.sre.listIncidents(ws) : [];
      const memories = this.memory.listAllMemories(ws);

      const candidates = this.signalEngine.detectSignals({
        workspaceId: ws,
        actorUserId: params.principal.userId,
        businessState: stateRecord.state,
        externalRecords,
        integrations,
        syncJobs,
        executionRuns,
        experiments,
        executionOutcomes,
        sreAlerts,
        sreIncidents,
        memories,
        includeExternalRecords: parsed.includeExternalRecords,
        includeWorkflowState: parsed.includeWorkflowState,
        includeExecutionAndExperiments: parsed.includeExecutionAndExperiments,
        includeSreAndDataQuality: parsed.includeSreAndDataQuality,
      });

      globalToolRegistry.executeGovernedTool({
        toolName: 'detect_business_signals',
        args: {
          workspaceId: ws,
          signalCount: candidates.length,
        },
        agentId: 'research',
        principal: params.principal,
        workspaceId: ws,
        security: this.security,
      });

      const saved: Signal[] = [];
      this.repo.runInTransaction(() => {
        for (const sig of candidates) {
          const existing = this.repo.getSignal(ws, sig.signalId);
          const merged: Signal = existing
            ? {
                ...sig,
                status:
                  existing.status === 'ACKNOWLEDGED' ||
                  existing.status === 'DISMISSED' ||
                  existing.status === 'PROMOTED' ||
                  existing.status === 'RESOLVED'
                    ? existing.status
                    : sig.status,
                detectedAt: existing.detectedAt,
              }
            : sig;
          this.repo.saveSignal(merged);
          saved.push(merged);

          if (
            sig.status !== 'NO_DATA' &&
            (sig.detectorCategory === 'MEMORY_CONTRADICTION' ||
              sig.signalType === 'CONTRADICTION')
          ) {
            this.repo.saveContradiction({
              contradictionId: `ctr-${sig.signalId}`,
              workspaceId: ws,
              decisionId: null,
              signalIds: [sig.signalId],
              memoryIds: sig.evidence
                .filter((e) => e.sourceType === 'AGENT_MEMORY')
                .map((e) => e.sourceRef),
              severity: sig.severity,
              description: sig.description,
              resolutionStatus: 'OPEN',
              detectedAt: merged.detectedAt,
            });
          }

          if (!existing) {
            this.events.enqueueInCurrentTransaction({
              eventType: 'signal.detected',
              workspaceId: ws,
              orderingScope: sig.signalId,
              actorUserId: params.principal.userId,
              actorRole: params.principal.role,
              payload: {
                signalId: sig.signalId,
                signalType: sig.signalType,
                detectorCategory: sig.detectorCategory,
                title: sig.title,
                severity: sig.severity,
                status: sig.status,
                observedValue: sig.observedValue,
                baselineValue: sig.baselineValue,
                deltaPercent: sig.deltaPercent,
              },
            });
          }
        }
      });

      await this.events.flushOutbox(ws);
      globalObservability.endSpan(span, 'OK', { detectedCount: saved.length });

      return {
        workspaceId: ws,
        detectedCount: saved.length,
        signals: this.repo.listSignals(ws),
      };
    } catch (err: any) {
      globalObservability.endSpan(span, 'ERROR', {}, err?.message || String(err));
      throw err;
    }
  }

  public async updateSignalStatus(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    signalId: string;
    status: 'ACKNOWLEDGED' | 'DISMISSED' | 'PROMOTED' | 'RESOLVED';
    reason?: string;
  }): Promise<Signal> {
    const parsed = UpdateSignalStatusRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      signalId: params.signalId,
      status: params.status,
      reason: params.reason,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'decision:analyze',
      ws,
      `decision:signal:${parsed.signalId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getSignal(ws, parsed.signalId);
    if (!existing) {
      throw new Error(`Signal '${parsed.signalId}' not found in workspace '${ws}'`);
    }

    const updated = this.repo.runInTransaction(() => {
      const next: Signal = {
        ...existing,
        status: parsed.status,
      };
      this.repo.saveSignal(next);

      const evType =
        parsed.status === 'DISMISSED' ? 'signal.dismissed' : 'signal.acknowledged';
      this.events.enqueueInCurrentTransaction({
        eventType: evType,
        workspaceId: ws,
        orderingScope: next.signalId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          signalId: next.signalId,
          status: next.status,
          reason: parsed.reason || null,
        },
      });
      return next;
    });

    await this.events.flushOutbox(ws);
    return updated;
  }

  // ---------------------------------------------------------------------------
  // 2. Insight Generation (SIGNAL -> INSIGHT)
  // ---------------------------------------------------------------------------
  public async generateInsights(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    signalIds?: string[];
  }): Promise<{
    workspaceId: string;
    generatedCount: number;
    insights: Insight[];
  }> {
    const parsed = GenerateInsightsRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      signalIds: params.signalIds,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'decision:analyze',
      ws,
      'decision:insights:generate'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const span = globalObservability.startSpan({
      operationName: 'decision.generate_insights',
      component: 'DecisionEngine',
      workspaceId: ws,
      attributes: { actorUserId: params.principal.userId },
    });

    try {
      const allSignals = this.repo.listSignals(ws);
      const targetSignals =
        parsed.signalIds && parsed.signalIds.length > 0
          ? allSignals.filter((s) => parsed.signalIds!.includes(s.signalId))
          : allSignals.filter((s) => s.status !== 'DISMISSED');

      if (targetSignals.length === 0) {
        globalObservability.endSpan(span, 'OK', { generatedCount: 0 });
        return {
          workspaceId: ws,
          generatedCount: 0,
          insights: this.repo.listInsights(ws),
        };
      }

      globalToolRegistry.executeGovernedTool({
        toolName: 'synthesize_business_insight',
        args: {
          workspaceId: ws,
          signalIds: targetSignals.map((s) => s.signalId),
        },
        agentId: 'research',
        principal: params.principal,
        workspaceId: ws,
        security: this.security,
      });

      const memories = this.memory.listAllMemories(ws);
      const candidates = this.insightEngine.generateInsightsFromSignals({
        workspaceId: ws,
        actorUserId: params.principal.userId,
        signals: targetSignals,
        rag: this.rag,
        memories,
      });

      const saved: Insight[] = [];
      this.repo.runInTransaction(() => {
        for (const ins of candidates) {
          const existing = this.repo.getInsight(ws, ins.insightId);
          const merged: Insight = existing
            ? {
                ...ins,
                status:
                  existing.status === 'PROMOTED_TO_DECISION' ||
                  existing.status === 'DISMISSED'
                    ? existing.status
                    : ins.status,
                createdAt: existing.createdAt,
              }
            : ins;
          this.repo.saveInsight(merged);
          saved.push(merged);

          if (!existing) {
            this.events.enqueueInCurrentTransaction({
              eventType: 'insight.generated',
              workspaceId: ws,
              orderingScope: ins.insightId,
              actorUserId: params.principal.userId,
              actorRole: params.principal.role,
              payload: {
                insightId: ins.insightId,
                title: ins.title,
                category: ins.category,
                signalIds: ins.signalIds,
                confidence: ins.confidence,
                status: ins.status,
              },
            });
          }
        }
      });

      await this.events.flushOutbox(ws);
      globalObservability.endSpan(span, 'OK', { generatedCount: saved.length });

      return {
        workspaceId: ws,
        generatedCount: saved.length,
        insights: this.repo.listInsights(ws),
      };
    } catch (err: any) {
      globalObservability.endSpan(span, 'ERROR', {}, err?.message || String(err));
      throw err;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Decision Proposal & Planning (INSIGHT -> OPPORTUNITY -> DECISION)
  // ---------------------------------------------------------------------------
  public async proposeDecisions(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    insightId?: string;
    signalIds?: string[];
    title?: string;
    unsafeOverrideFlag?: boolean;
  }): Promise<{
    workspaceId: string;
    proposedCount: number;
    decisions: DecisionRecord[];
  }> {
    const parsed = ProposeDecisionRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      insightId: params.insightId,
      signalIds: params.signalIds,
      title: params.title,
      unsafeOverrideFlag: params.unsafeOverrideFlag,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'decision:analyze',
      ws,
      'decision:propose'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const span = globalObservability.startSpan({
      operationName: 'decision.propose_decisions',
      component: 'DecisionEngine',
      workspaceId: ws,
      attributes: { actorUserId: params.principal.userId },
    });

    try {
      const allInsights = this.repo.listInsights(ws);
      const allSignals = this.repo.listSignals(ws);
      const existingOpportunities = this.execution
        ? this.execution.repo.listOpportunities(ws)
        : [];

      const targetInsights = parsed.insightId
        ? allInsights.filter((i) => i.insightId === parsed.insightId)
        : allInsights.filter((i) => i.status !== 'DISMISSED');

      const createdOrUpdated: DecisionRecord[] = [];

      for (const ins of targetInsights) {
        const relatedSignals = allSignals.filter((s) =>
          ins.signalIds.includes(s.signalId)
        );
        const linkedOpp = existingOpportunities.find((o) =>
          o.evidence.some((e) =>
            ins.evidence.some(
              (ie) => ie.sourceRef === e.recordId || ie.sourceRef === e.evidenceId
            )
          )
        );

        const candidate = this.planner.buildDecisionFromInsight({
          workspaceId: ws,
          actorUserId: params.principal.userId,
          insight: ins,
          signals: relatedSignals,
          linkedOpportunity: linkedOpp || null,
          customTitle: parsed.insightId ? parsed.title : undefined,
          unsafeOverrideFlag: parsed.unsafeOverrideFlag,
        });

        // Governed tool executions for scoring & auditor risk check
        globalToolRegistry.executeGovernedTool({
          toolName: 'score_decision_options',
          args: {
            workspaceId: ws,
            optionCount: candidate.options.length,
          },
          agentId: 'product',
          principal: params.principal,
          workspaceId: ws,
          security: this.security,
        });

        globalToolRegistry.executeGovernedTool({
          toolName: 'auditor_decision_risk_gate',
          args: {
            workspaceId: ws,
            decisionTitle: candidate.title,
          },
          agentId: 'auditor',
          principal: params.principal,
          workspaceId: ws,
          security: this.security,
        });

        this.repo.runInTransaction(() => {
          const existing = this.repo.getDecision(ws, candidate.decisionId);
          const toSave: DecisionRecord =
            existing && !parsed.unsafeOverrideFlag && !parsed.title
              ? {
                  ...candidate,
                  version: existing.version,
                  approvalStatus: existing.approvalStatus,
                  approvedVersion: existing.approvedVersion,
                  selectedOptionId: existing.selectedOptionId,
                  decidedByUserId: existing.decidedByUserId,
                  decidedByRole: existing.decidedByRole,
                  decisionNotes: existing.decisionNotes,
                  idempotencyKey: existing.idempotencyKey,
                  opportunityId: existing.opportunityId || candidate.opportunityId,
                  recommendationId: existing.recommendationId,
                  planId: existing.planId,
                  experimentId: existing.experimentId,
                  status: existing.status,
                  createdAt: existing.createdAt,
                  decidedAt: existing.decidedAt,
                }
              : candidate;

          this.repo.saveDecision(toSave);
          this.repo.saveInsight({
            ...ins,
            status: 'PROMOTED_TO_DECISION',
            updatedAt: new Date().toISOString(),
          });

          for (const sig of relatedSignals) {
            if (sig.status === 'NEW' || sig.status === 'ACKNOWLEDGED') {
              this.repo.saveSignal({
                ...sig,
                status: 'PROMOTED',
              });
            }
          }

          createdOrUpdated.push(toSave);

          if (!existing) {
            this.events.enqueueInCurrentTransaction({
              eventType: 'insight.promoted',
              workspaceId: ws,
              orderingScope: toSave.decisionId,
              actorUserId: params.principal.userId,
              actorRole: params.principal.role,
              payload: {
                insightId: ins.insightId,
                decisionId: toSave.decisionId,
              },
            });

            this.events.enqueueInCurrentTransaction({
              eventType: 'decision.created',
              workspaceId: ws,
              orderingScope: toSave.decisionId,
              actorUserId: params.principal.userId,
              actorRole: params.principal.role,
              payload: {
                decisionId: toSave.decisionId,
                title: toSave.title,
                priorityTier: toSave.score.priorityTier,
                compositeScore: toSave.score.compositeScore,
                auditorVerdict: toSave.riskAssessment.auditorVerdict,
              },
            });

            this.events.enqueueInCurrentTransaction({
              eventType: 'decision.proposed',
              workspaceId: ws,
              orderingScope: toSave.decisionId,
              actorUserId: params.principal.userId,
              actorRole: params.principal.role,
              payload: {
                decisionId: toSave.decisionId,
                version: toSave.version,
                recommendedOptionId: toSave.recommendedOptionId,
                approvalRequired: toSave.approvalRequired,
              },
            });
          }
        });
      }

      await this.events.flushOutbox(ws);
      globalObservability.endSpan(span, 'OK', {
        proposedCount: createdOrUpdated.length,
      });

      return {
        workspaceId: ws,
        proposedCount: createdOrUpdated.length,
        decisions: this.repo.listDecisions(ws),
      };
    } catch (err: any) {
      globalObservability.endSpan(span, 'ERROR', {}, err?.message || String(err));
      throw err;
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Stale Decision Version Protection
  // ---------------------------------------------------------------------------
  public mutateDecisionVersion(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    decisionId: string;
    updatedProblemStatement?: string;
    updatedAssumptions?: string[];
  }): DecisionRecord {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'decision:analyze',
      ws,
      `decision:mutate:${params.decisionId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getDecision(ws, params.decisionId);
    if (!existing) {
      throw new Error(`Decision '${params.decisionId}' not found in workspace '${ws}'`);
    }

    const nowIso = new Date().toISOString();
    const nextVersion = existing.version + 1;

    return this.repo.runInTransaction(() => {
      const updated: DecisionRecord = {
        ...existing,
        version: nextVersion,
        problemStatement: params.updatedProblemStatement || existing.problemStatement,
        assumptions: params.updatedAssumptions || existing.assumptions,
        approvalStatus:
          existing.approvalStatus === 'APPROVED' ? 'STALE' : existing.approvalStatus,
        status: 'UNDER_REVIEW',
        updatedAt: nowIso,
      };
      this.repo.saveDecision(updated);

      this.events.enqueueInCurrentTransaction({
        eventType: 'decision.updated',
        workspaceId: ws,
        orderingScope: updated.decisionId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          decisionId: updated.decisionId,
          version: updated.version,
          approvalStatus: updated.approvalStatus,
        },
      });
      return updated;
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Human-in-the-Loop Decision Review & Approval Gate
  // ---------------------------------------------------------------------------
  public async reviewDecision(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    decisionId: string;
    decision: 'APPROVED' | 'REJECTED' | 'DEFERRED';
    selectedOptionId?: string;
    expectedVersion?: number;
    idempotencyKey?: string;
    notes?: string;
  }): Promise<DecisionRecord> {
    const parsed = ReviewDecisionRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      decisionId: params.decisionId,
      decision: params.decision,
      selectedOptionId: params.selectedOptionId,
      expectedVersion: params.expectedVersion,
      idempotencyKey: params.idempotencyKey,
      notes: params.notes,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'decision:approve',
      ws,
      `decision:review:${parsed.decisionId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const existing = this.repo.getDecision(ws, parsed.decisionId);
    if (!existing) {
      throw new Error(`Decision '${parsed.decisionId}' not found in workspace '${ws}'`);
    }

    if ( existing.status === 'CANCELLED') {
      throw new Error(`Cannot review cancelled decision '${existing.decisionId}'`);
    }

    // 1. Stale version check
    if (
      parsed.expectedVersion !== undefined &&
      parsed.expectedVersion !== existing.version
    ) {
      throw new Error(
        `Stale decision version error: decision '${existing.decisionId}' is at version ${existing.version}, but review specified expectedVersion ${parsed.expectedVersion}`
      );
    }

    // 2. Idempotency & Replay Protection
    if (
      existing.approvalStatus === 'APPROVED' ||
      existing.approvalStatus === 'REJECTED'
    ) {
      if (
        parsed.idempotencyKey &&
        existing.idempotencyKey === parsed.idempotencyKey &&
        existing.approvalStatus === parsed.decision
      ) {
        return existing;
      }
      throw new Error(
        `Decision replay violation: decision '${existing.decisionId}' (v${existing.version}) has already been decided as '${existing.approvalStatus}' by '${existing.decidedByUserId}'`
      );
    }

    // 3. Auditor Safety Gate check when approving
    if (
      parsed.decision === 'APPROVED' &&
      existing.riskAssessment.auditorVerdict === 'BLOCKED'
    ) {
      if (this.sre) {
        this.sre.fireAlert({
          ruleId: `decision_auditor_blocked_${existing.decisionId}`,
          workspaceId: ws,
          severity: 'CRITICAL',
          subsystem: 'decision_intelligence',
          title: `Auditor Agent Blocked Decision '${existing.decisionId}'`,
          message: existing.riskAssessment.auditorNotes,
        });
      }
      throw new Error(
        `Auditor Agent blocked approval for decision '${existing.decisionId}': ${existing.riskAssessment.auditorNotes}`
      );
    }

    const chosenOptionId =
      parsed.selectedOptionId ||
      existing.recommendedOptionId ||
      existing.options[0]?.optionId ||
      null;
    const chosenOption = existing.options.find((o) => o.optionId === chosenOptionId);

    // 4. External option role check: EXTERNAL option requires admin or reviewer with explicit sign-off
    if (
      parsed.decision === 'APPROVED' &&
      chosenOption?.executionMode === 'EXTERNAL' &&
      params.principal.role !== 'admin' &&
      params.principal.role !== 'reviewer'
    ) {
      throw new Error(
        `Role '${params.principal.role}' is not authorized to approve EXTERNAL execution decision options`
      );
    }

    const nowIso = new Date().toISOString();
    const updated = this.repo.runInTransaction(() => {
      const next: DecisionRecord = {
        ...existing,
        selectedOptionId: chosenOptionId,
        approvalStatus: parsed.decision,
        approvedVersion: parsed.decision === 'APPROVED' ? existing.version : null,
        decidedByUserId: params.principal.userId,
        decidedByRole: params.principal.role,
        decisionNotes: parsed.notes || null,
        idempotencyKey: parsed.idempotencyKey || existing.idempotencyKey,
        status:
          parsed.decision === 'APPROVED'
            ? 'APPROVED'
            : parsed.decision === 'REJECTED'
            ? 'REJECTED'
            : 'DEFERRED',
        updatedAt: nowIso,
        decidedAt: nowIso,
      };
      this.repo.saveDecision(next);
      this.repo.saveApprovalRecord({
        approvalId: `dap-${next.decisionId}-v${next.version}-${Date.now()}`,
        decisionId: next.decisionId,
        workspaceId: ws,
        version: next.version,
        decision: parsed.decision,
        selectedOptionId: next.selectedOptionId,
        decidedByUserId: params.principal.userId,
        decidedByRole: params.principal.role,
        notes: next.decisionNotes,
        idempotencyKey: next.idempotencyKey,
        decidedAt: nowIso,
      });

      const evType =
        parsed.decision === 'APPROVED'
          ? 'decision.approved'
          : parsed.decision === 'REJECTED'
          ? 'decision.rejected'
          : 'decision.deferred';

      this.events.enqueueInCurrentTransaction({
        eventType: evType,
        workspaceId: ws,
        orderingScope: next.decisionId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          decisionId: next.decisionId,
          version: next.version,
          decision: parsed.decision,
          selectedOptionId: next.selectedOptionId,
          decidedByUserId: params.principal.userId,
          decidedByRole: params.principal.role,
        },
      });

      return next;
    });

    await this.events.flushOutbox(ws);
    return updated;
  }

  // ---------------------------------------------------------------------------
  // 6. Controlled Bridge to Phase 3.2 Execution Layer
  //    (DECISION -> RECOMMENDATION -> HUMAN APPROVAL -> EXECUTION PLAN -> EXPERIMENT)
  // ---------------------------------------------------------------------------
  public async convertApprovedDecisionToExecution(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    decisionId: string;
    executionMode?: ExecutionMode;
    idempotencyKey?: string;
  }): Promise<{
    decision: DecisionRecord;
    opportunity: Opportunity;
    recommendation: Recommendation;
    plan: ExecutionPlan;
    experiment: Experiment | null;
    deduplicated: boolean;
  }> {
    const parsed = ConvertDecisionToExecutionRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      decisionId: params.decisionId,
      executionMode: params.executionMode,
      idempotencyKey: params.idempotencyKey,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'decision:convert',
      ws,
      `decision:convert:${parsed.decisionId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    if (!this.execution) {
      throw new Error('ExecutionEngine is not attached to DecisionEngine');
    }

    const existing = this.repo.getDecision(ws, parsed.decisionId);
    if (!existing) {
      throw new Error(`Decision '${parsed.decisionId}' not found in workspace '${ws}'`);
    }

    // Idempotent check if already converted
    if (
      existing.status === 'CONVERTED_TO_EXECUTION' &&
      existing.opportunityId &&
      existing.recommendationId &&
      existing.planId
    ) {
      const opp = this.execution.repo.getOpportunity(ws, existing.opportunityId)!;
      const rec = this.execution.repo.getRecommendation(ws, existing.recommendationId)!;
      const plan = this.execution.repo.getExecutionPlan(ws, existing.planId)!;
      const exp = existing.experimentId
        ? this.execution.repo.getExperiment(ws, existing.experimentId)
        : null;
      return {
        decision: existing,
        opportunity: opp,
        recommendation: rec,
        plan,
        experiment: exp,
        deduplicated: true,
      };
    }

    // 1. Verify Human Approval Gate
    if (existing.approvalStatus !== 'APPROVED') {
      throw new Error(
        `Cannot convert decision '${existing.decisionId}' to execution before human approval (current approvalStatus: ${existing.approvalStatus})`
      );
    }

    // 2. Verify Stale Approval Version Protection
    if (
      existing.approvedVersion !== null &&
      existing.approvedVersion !== existing.version
    ) {
      throw new Error(
        `Stale decision approval rejected: decision '${existing.decisionId}' was approved at v${existing.approvedVersion} but is now at v${existing.version}`
      );
    }

    // 3. Verify Auditor Gate
    if (existing.riskAssessment.auditorVerdict === 'BLOCKED') {
      throw new Error(
        `Auditor Agent blocked execution conversion for decision '${existing.decisionId}'`
      );
    }

    const selectedOption =
      existing.options.find((o) => o.optionId === existing.selectedOptionId) ||
      existing.options.find((o) => o.optionId === existing.recommendedOptionId) ||
      existing.options[0];

    const mode: ExecutionMode =
      parsed.executionMode || selectedOption?.executionMode || 'INTERNAL';

    // Step A: Ensure a Phase 3.2 Opportunity exists
    let opportunity: Opportunity | null = existing.opportunityId
      ? this.execution.repo.getOpportunity(ws, existing.opportunityId)
      : null;

    if (!opportunity) {
      const validEv = existing.evidence.filter((e) => e.observedValue !== null);
      if (validEv.length === 0) {
        throw new Error(
          `Cannot convert decision '${existing.decisionId}' with NO_DATA evidence into an execution opportunity`
        );
      }
      opportunity = await this.execution.createManualOpportunity({
        principal: params.principal,
        workspaceId: ws,
        title: existing.title,
        description: existing.problemStatement,
        category: 'GROWTH',
        ownerAgent: existing.ownerAgent,
        evidence: validEv.map((e) => ({
          entityType: e.entityType,
          metricOrField: e.metricOrField,
          observedValue:
            typeof e.observedValue === 'boolean'
              ? String(e.observedValue)
              : e.observedValue ?? 0,
          thresholdOrBenchmark: e.baselineOrThreshold ?? undefined,
          summary: e.summary,
        })),
      });
    }

    // Step B: Generate Phase 3.2 Recommendation
    const recOut = await this.execution.generateRecommendation({
      principal: params.principal,
      workspaceId: ws,
      opportunityId: opportunity.opportunityId,
    });

    // Step C: Apply the verified human reviewer approval from the Decision review
    const approverPrincipal: SecurityPrincipal =
      existing.decidedByRole === 'admin'
        ? DEFAULT_PRINCIPALS.admin
        : DEFAULT_PRINCIPALS.reviewer;

    await this.execution.decideApproval({
      principal: {
        ...approverPrincipal,
        userId: existing.decidedByUserId || approverPrincipal.userId,
        workspaceIds: [ws, 'real', 'demo'],
      },
      workspaceId: ws,
      approvalId: recOut.approvalRequest.approvalId,
      expectedVersion: recOut.recommendation.version,
      decision: 'APPROVED',
      notes: `Approved via Phase 3.3 Decision '${existing.decisionId}' (v${existing.version})`,
    });

    // Step D: Create Phase 3.2 Execution Plan
    const planOut = await this.execution.createExecutionPlan({
      principal: params.principal,
      workspaceId: ws,
      recommendationId: recOut.recommendation.recommendationId,
      executionMode: mode,
    });

    // Step E: If INTERNAL or SIMULATION, also create the controlled Experiment
    let experiment: Experiment | null = null;
    if (planOut.plan.status === 'APPROVED') {
      experiment = await this.execution.createExperiment({
        principal: params.principal,
        workspaceId: ws,
        planId: planOut.plan.planId,
        name: `Decision Experiment: ${existing.title}`,
        primaryMetricName: existing.measurementPlan.targetMetric,
        baselineValue: existing.measurementPlan.baselineValue ?? undefined,
        minimumSampleSize: existing.measurementPlan.minimumSampleSize,
      });
    }

    const nowIso = new Date().toISOString();
    const updatedDecision = this.repo.runInTransaction(() => {
      const next: DecisionRecord = {
        ...existing,
        opportunityId: opportunity!.opportunityId,
        recommendationId: recOut.recommendation.recommendationId,
        planId: planOut.plan.planId,
        experimentId: experiment?.experimentId || null,
        status: 'CONVERTED_TO_EXECUTION',
        updatedAt: nowIso,
      };
      this.repo.saveDecision(next);

      this.events.enqueueInCurrentTransaction({
        eventType: 'decision.converted_to_execution',
        workspaceId: ws,
        orderingScope: next.decisionId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          decisionId: next.decisionId,
          opportunityId: next.opportunityId,
          recommendationId: next.recommendationId,
          planId: next.planId,
          experimentId: next.experimentId,
          executionMode: mode,
        },
      });

      return next;
    });

    await this.events.flushOutbox(ws);

    return {
      decision: updatedDecision,
      opportunity,
      recommendation: this.execution.repo.getRecommendation(
        ws,
        recOut.recommendation.recommendationId
      )!,
      plan: planOut.plan,
      experiment,
      deduplicated: false,
    };
  }

  // ---------------------------------------------------------------------------
  // 7. Post-Execution Outcome & Verified Decision Learning Loop
  //    (MEASUREMENT -> LEARNING -> MEMORY)
  // ---------------------------------------------------------------------------
  public async recordDecisionOutcomeLearning(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    decisionId: string;
    experimentId?: string;
    promoteToMemory?: boolean;
  }): Promise<DecisionOutcomeLearning> {
    const parsed = RecordDecisionLearningRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      decisionId: params.decisionId,
      experimentId: params.experimentId,
      promoteToMemory: params.promoteToMemory,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'decision:analyze',
      ws,
      `decision:learning:${parsed.decisionId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    if (!this.execution) {
      throw new Error('ExecutionEngine is not attached to DecisionEngine');
    }

    const decision = this.repo.getDecision(ws, parsed.decisionId);
    if (!decision) {
      throw new Error(`Decision '${parsed.decisionId}' not found in workspace '${ws}'`);
    }

    const targetExpId = parsed.experimentId || decision.experimentId;
    if (!targetExpId) {
      throw new Error(
        `Decision '${decision.decisionId}' has no linked experimentId to evaluate learning from`
      );
    }

    const outcomes: ExecutionOutcome[] = this.execution.repo
      .listOutcomes(ws)
      .filter((o) => o.experimentId === targetExpId);
    const latestOutcome = outcomes[0] || null;

    const selectedOpt =
      decision.options.find((o) => o.optionId === decision.selectedOptionId) ||
      decision.options.find((o) => o.optionId === decision.recommendedOptionId) ||
      decision.options[0];
    const expectedDelta = selectedOpt
      ? selectedOpt.expectedBenefitRange.expectedDelta
      : null;

    const nowIso = new Date().toISOString();

    if (
      !latestOutcome ||
      latestOutcome.result.outcomeStatus === 'NO_DATA' ||
      latestOutcome.result.verdict === 'AWAITING_REAL_MEASUREMENT'
    ) {
      const noDataLearning: DecisionOutcomeLearning = {
        learningId: `lrn-${decision.decisionId}-${Date.now()}`,
        workspaceId: ws,
        decisionId: decision.decisionId,
        opportunityId: decision.opportunityId,
        recommendationId: decision.recommendationId,
        planId: decision.planId,
        experimentId: targetExpId,
        outcomeId: latestOutcome?.outcomeId || null,
        whatHappened:
          'Awaiting real post-execution measurement (NO_DATA). No observed metric delta has been recorded yet.',
        whatWasLearned:
          'No verified learning can be promoted to durable memory until real post-execution measurements are observed.',
        expectedDelta,
        observedDelta: null,
        predictionError: null,
        outcomeStatus: 'NO_DATA',
        isVerifiedOutcome: false,
        memoryPromoted: false,
        memoryId: null,
        recordedAt: nowIso,
      };

      this.repo.runInTransaction(() => {
        this.repo.saveLearning(noDataLearning);
        this.events.enqueueInCurrentTransaction({
          eventType: 'decision.outcome.recorded',
          workspaceId: ws,
          orderingScope: decision.decisionId,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: {
            decisionId: decision.decisionId,
            learningId: noDataLearning.learningId,
            outcomeStatus: 'NO_DATA',
            memoryPromoted: false,
          },
        });
      });
      await this.events.flushOutbox(ws);
      return noDataLearning;
    }

    const res = latestOutcome.result;
    const observedDelta = res.primaryMetricDeltaPercent;
    const predictionError =
      expectedDelta !== null && Number.isFinite(observedDelta)
        ? Number((observedDelta - expectedDelta).toFixed(2))
        : null;

    const isVerifiedOutcome =
      !res.isFabricated &&
      (res.outcomeStatus === 'SUCCESS' ||
        res.outcomeStatus === 'FAILED' ||
        res.outcomeStatus === 'PARTIAL');

    const shouldPromoteMemory =
      parsed.promoteToMemory !== false &&
      isVerifiedOutcome &&
      (res.outcomeStatus === 'SUCCESS' || res.outcomeStatus === 'FAILED');

    let memoryPromoted = false;
    let memoryId: string | null = null;

    const whatHappened = `Experiment '${targetExpId}' recorded observed delta ${
      observedDelta >= 0 ? '+' : ''
    }${observedDelta}% vs expected +${expectedDelta ?? 0}% (${res.outcomeStatus} / ${res.verdict}).`;

    const whatWasLearned =
      res.outcomeStatus === 'SUCCESS'
        ? `Validated decision '${decision.title}': observed +${observedDelta}% lift met or exceeded threshold (prediction error: ${predictionError !== null && predictionError >= 0 ? '+' : ''}${predictionError}%).`
        : res.outcomeStatus === 'FAILED'
        ? `Invalidated decision hypothesis for '${decision.title}': observed ${observedDelta}% delta underperformed baseline. Prior assumption superseded.`
        : `Decision '${decision.title}' yielded ${res.outcomeStatus} result (${observedDelta}% delta). Additional sample size or refinement required before durable memory promotion.`;

    if (shouldPromoteMemory) {
      const memWrite = this.memory.writeMemory({
        workspaceId: ws,
        category: 'experiment_learning',
        key: `decision_learning_${decision.decisionId}`,
        content: `[VERIFIED DECISION LEARNING] ${whatHappened} ${whatWasLearned}`,
        confidence: res.statisticalConfidence,
        sourceAgent: decision.ownerAgent,
        stageApproved: true,
      });
      memoryPromoted = true;
      memoryId = memWrite.written.memoryId;
    }

    const learning: DecisionOutcomeLearning = {
      learningId: `lrn-${decision.decisionId}-${Date.now()}`,
      workspaceId: ws,
      decisionId: decision.decisionId,
      opportunityId: decision.opportunityId,
      recommendationId: decision.recommendationId,
      planId: decision.planId,
      experimentId: targetExpId,
      outcomeId: latestOutcome.outcomeId,
      whatHappened,
      whatWasLearned,
      expectedDelta,
      observedDelta,
      predictionError,
      outcomeStatus:
        res.outcomeStatus === 'SIMULATED'
          ? 'INCONCLUSIVE'
          : res.outcomeStatus,
      isVerifiedOutcome,
      memoryPromoted,
      memoryId,
      recordedAt: nowIso,
    };

    this.repo.runInTransaction(() => {
      this.repo.saveLearning(learning);
      this.repo.saveDecision({
        ...decision,
        status: memoryPromoted ? 'LEARNED' : 'MEASURED',
        updatedAt: nowIso,
      });

      this.events.enqueueInCurrentTransaction({
        eventType: 'decision.outcome.recorded',
        workspaceId: ws,
        orderingScope: decision.decisionId,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        payload: {
          decisionId: decision.decisionId,
          learningId: learning.learningId,
          outcomeStatus: learning.outcomeStatus,
          observedDelta: learning.observedDelta,
          predictionError: learning.predictionError,
          memoryPromoted: learning.memoryPromoted,
        },
      });

      if (memoryPromoted && memoryId) {
        this.events.enqueueInCurrentTransaction({
          eventType: 'decision.learning.promoted',
          workspaceId: ws,
          orderingScope: decision.decisionId,
          actorUserId: params.principal.userId,
          actorRole: params.principal.role,
          payload: {
            decisionId: decision.decisionId,
            learningId: learning.learningId,
            memoryId,
          },
        });
      }
    });

    await this.events.flushOutbox(ws);
    return learning;
  }

  // ---------------------------------------------------------------------------
  // 8. Full Pipeline Orchestration & 11-Question Executive Briefing
  // ---------------------------------------------------------------------------
  public async runDecisionIntelligenceCycle(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
  }): Promise<{
    workspaceId: string;
    signals: Signal[];
    insights: Insight[];
    decisions: DecisionRecord[];
    learnings: DecisionOutcomeLearning[];
    briefing: ExecutiveBriefing;
  }> {
    const ws = params.workspaceId || 'real';
    await this.detectSignals({ principal: params.principal, workspaceId: ws });
    await this.generateInsights({ principal: params.principal, workspaceId: ws });
    await this.proposeDecisions({ principal: params.principal, workspaceId: ws });

    return this.getWorkspaceDecisionState({
      principal: params.principal,
      workspaceId: ws,
    });
  }

  public getWorkspaceDecisionState(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
  }): {
    workspaceId: string;
    signals: Signal[];
    insights: Insight[];
    decisions: DecisionRecord[];
    learnings: DecisionOutcomeLearning[];
    briefing: ExecutiveBriefing;
  } {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'decision:read',
      ws,
      'decision:state:read'
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const signals = this.repo.listSignals(ws);
    const insights = this.repo.listInsights(ws);
    const decisions = this.repo.listDecisions(ws);
    const learnings = this.repo.listLearnings(ws);
    const briefing = this.planner.buildExecutiveBriefing({
      workspaceId: ws,
      signals,
      insights,
      decisions,
      learnings,
    });

    return {
      workspaceId: ws,
      signals,
      insights,
      decisions,
      learnings,
      briefing,
    };
  }

  // ---------------------------------------------------------------------------
  // 9. Decision Freshness & Re-Evaluation Engine
  // ---------------------------------------------------------------------------
  public evaluateDecisionFreshness(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    decisionId: string;
    maxEvidenceAgeHours?: number;
  }): DecisionFreshnessEvaluation {
    const ws = params.workspaceId || 'real';
    const auth = this.security.authorize(
      params.principal,
      'decision:read',
      ws,
      `decision:freshness:${params.decisionId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const decision = this.repo.getDecision(ws, params.decisionId);
    if (!decision) {
      throw new Error(`Decision '${params.decisionId}' not found in workspace '${ws}'`);
    }

    const maxAgeHours = params.maxEvidenceAgeHours ?? 72;
    const nowMs = Date.now();
    const updatedMs = Date.parse(decision.updatedAt);
    const ageHours = Number.isFinite(updatedMs)
      ? Math.max(0, Number(((nowMs - updatedMs) / (1000 * 60 * 60)).toFixed(2)))
      : 0;

    const staleEvidenceIds = decision.evidence
      .filter((e) => {
        const obsMs = Date.parse(e.observedAt);
        if (!Number.isFinite(obsMs)) return false;
        const evAgeHours = (nowMs - obsMs) / (1000 * 60 * 60);
        return evAgeHours > maxAgeHours;
      })
      .map((e) => e.evidenceId);

    const invalidatedAssumptions = decision.assumptions.filter((a) =>
      a.toLowerCase().includes('[invalidated]')
    );

    const status =
      decision.approvalStatus === 'STALE' || invalidatedAssumptions.length > 0
        ? 'INVALIDATED'
        : staleEvidenceIds.length > 0 || ageHours > maxAgeHours
        ? 'STALE'
        : ageHours > maxAgeHours * 0.5
        ? 'AGING'
        : 'FRESH';

    return {
      decisionId: decision.decisionId,
      workspaceId: ws,
      status,
      ageHours,
      staleEvidenceIds,
      invalidatedAssumptions,
      requiresReEvaluation: status === 'STALE' || status === 'INVALIDATED',
      evaluatedAt: new Date().toISOString(),
    };
  }

  public async reEvaluateDecision(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    decisionId: string;
    updatedProblemStatement?: string;
    invalidatedAssumptions?: string[];
    maxEvidenceAgeHours?: number;
  }): Promise<{
    decision: DecisionRecord;
    freshness: DecisionFreshnessEvaluation;
  }> {
    const parsed = ReEvaluateDecisionRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      decisionId: params.decisionId,
      updatedProblemStatement: params.updatedProblemStatement,
      invalidatedAssumptions: params.invalidatedAssumptions,
      maxEvidenceAgeHours: params.maxEvidenceAgeHours,
    });
    const ws = parsed.workspaceId;

    const existing = this.repo.getDecision(ws, parsed.decisionId);
    if (!existing) {
      throw new Error(`Decision '${parsed.decisionId}' not found in workspace '${ws}'`);
    }

    const updatedAssumptions = parsed.invalidatedAssumptions
      ? [
          ...existing.assumptions,
          ...parsed.invalidatedAssumptions.map((a) => `[INVALIDATED] ${a}`),
        ]
      : existing.assumptions;

    const updated = this.mutateDecisionVersion({
      principal: params.principal,
      workspaceId: ws,
      decisionId: parsed.decisionId,
      updatedProblemStatement: parsed.updatedProblemStatement,
      updatedAssumptions: [...updatedAssumptions],
    });

    await this.events.flushOutbox(ws);

    const freshness = this.evaluateDecisionFreshness({
      principal: params.principal,
      workspaceId: ws,
      decisionId: updated.decisionId,
      maxEvidenceAgeHours: parsed.maxEvidenceAgeHours,
    });

    return { decision: updated, freshness };
  }

  // ---------------------------------------------------------------------------
  // 10. End-to-End Decision Traceability Graph (Decision -> Insight -> Signal -> Evidence)
  // ---------------------------------------------------------------------------
  public getDecisionTrace(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    decisionId: string;
  }): DecisionTrace {
    const parsed = DecisionTraceRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      decisionId: params.decisionId,
    });
    const ws = parsed.workspaceId;

    const auth = this.security.authorize(
      params.principal,
      'decision:read',
      ws,
      `decision:trace:${parsed.decisionId}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    const decision = this.repo.getDecision(ws, parsed.decisionId);
    if (!decision) {
      throw new Error(`Decision '${parsed.decisionId}' not found in workspace '${ws}'`);
    }

    const allInsights = this.repo.listInsights(ws);
    const allSignals = this.repo.listSignals(ws);
    const insights = allInsights.filter((i) => decision.insightIds.includes(i.insightId));
    const signals = allSignals.filter((s) => decision.signalIds.includes(s.signalId));
    const learnings = this.repo.listLearnings(ws, decision.decisionId);
    const contradictions = this.repo.listContradictions(ws, decision.decisionId);
    const freshness = this.evaluateDecisionFreshness({
      principal: params.principal,
      workspaceId: ws,
      decisionId: decision.decisionId,
    });

    const traceChecksum = `chk-${decision.decisionId}-v${decision.version}-i${insights.length}-s${signals.length}-e${decision.evidence.length}`;
    const integrityVerified =
      insights.length > 0 && signals.length > 0 && decision.options.length >= 2;

    return {
      traceId: `dtr-${decision.decisionId}-v${decision.version}`,
      decisionId: decision.decisionId,
      workspaceId: ws,
      version: decision.version,
      decision,
      insights,
      signals,
      evidence: decision.evidence,
      contradictions,
      freshness,
      opportunityId: decision.opportunityId,
      recommendationId: decision.recommendationId,
      planId: decision.planId,
      experimentId: decision.experimentId,
      learnings,
      traceChecksum,
      integrityVerified,
      generatedAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // 11. Grounded Decision Copilot (Deterministic Citation-Backed Q&A)
  // ---------------------------------------------------------------------------
  public askDecisionCopilot(params: {
    principal: SecurityPrincipal;
    workspaceId?: string;
    question: string;
  }): DecisionCopilotResponse {
    const parsed = DecisionCopilotRequestSchema.parse({
      workspaceId: params.workspaceId || 'real',
      question: params.question,
    });
    const ws = parsed.workspaceId;

    const state = this.getWorkspaceDecisionState({
      principal: params.principal,
      workspaceId: ws,
    });

    const activeSignals = state.signals.filter((s) => s.status !== 'NO_DATA');
    const citedSignalIds = activeSignals.slice(0, 4).map((s) => s.signalId);
    const citedInsightIds = state.insights.slice(0, 3).map((i) => i.insightId);
    const citedDecisionIds = state.decisions.slice(0, 3).map((d) => d.decisionId);
    const citedEvidenceIds = state.decisions
      .flatMap((d) => d.evidence)
      .slice(0, 5)
      .map((e) => e.evidenceId);

    const q = parsed.question.toLowerCase();
    const b = state.briefing.questionsAnswered;

    let answer: string;
    if (q.includes('why') || q.includes('cause')) {
      answer = `${b.q2_whyIsItHappening} Supporting evidence: ${b.q3_supportingEvidenceSummary}`;
    } else if (q.includes('risk') || q.includes('assumption') || q.includes('auditor')) {
      answer = `${b.q6_assumptionsAndRisksSummary} Approval requirement: ${b.q8_approvalRequirementsSummary}`;
    } else if (q.includes('learn') || q.includes('outcome') || q.includes('experiment')) {
      answer = `${b.q10_postExecutionOutcomeSummary} Learning: ${b.q11_verifiedLearningSummary}`;
    } else if (q.includes('recommend') || q.includes('action') || q.includes('next')) {
      answer = `${b.q7_recommendedActionSummary} Success measurement: ${b.q9_successMeasurementSummary}`;
    } else {
      answer = `${b.q1_whatIsHappening} Root cause: ${b.q2_whyIsItHappening} Recommended action: ${b.q7_recommendedActionSummary}`;
    }

    return {
      workspaceId: ws,
      question: parsed.question,
      answer,
      citedSignalIds,
      citedInsightIds,
      citedDecisionIds,
      citedEvidenceIds,
      dataClassification: state.briefing.dataClassification,
      generatedAt: new Date().toISOString(),
    };
  }
}
