/**
 * STAGE 2.2 - 2.16 — MULTI-AGENT WORKFLOW DAG ORCHESTRATOR WITH APPROVAL GATES & EVENT HOOKS
 *
 * Enforces:
 * - Explicit DAG dependency graph (`research` -> `product` -> `leads`/`content`/`ads` -> `sales` -> `operations` -> `auditor`)
 * - Strict Human-in-the-Loop Approval Gates (downstream stages cannot run until upstream stages are `'approved'`)
 * - Recursive downstream invalidation when an upstream stage is re-executed or rejected
 * - Stage 2.16 Workflow Event emission hooks (`workflow.started`, `workflow.stage.started`, `agent.execution.started`,
 *   `tool.execution.started`, `tool.execution.completed`, `agent.execution.completed`, `workflow.stage.approval_required`,
 *   `workflow.stage.approved`, `workflow.stage.rejected`, `workflow.invalidated`, `workflow.completed`)
 */

import type {
  AgentId,
  ApprovalStatus,
  BusinessBrief,
  BusinessPersistentState,
  StageApproval,
} from '../types';
import {
  AgentOutputSchema,
  buildDeterministicAgentOutput,
} from './agentSchemas';
import { globalEvaluationEngine, type EvaluationResult } from './evaluationEngine';
import { globalObservability } from './observability';
import { globalRecoveryEngine } from './recoveryEngine';
import { globalToolRegistry, type ToolExecutionRecord } from './toolRegistry';
export { WORKFLOW_DAG, type WorkflowNodeDefinition } from './workflowDag';
import { WORKFLOW_DAG } from './workflowDag';

export interface WorkflowLifecycleEvent {
  eventType:
    | 'workflow.started'
    | 'workflow.stage.started'
    | 'workflow.stage.completed'
    | 'workflow.stage.failed'
    | 'workflow.stage.approval_required'
    | 'workflow.stage.approved'
    | 'workflow.stage.rejected'
    | 'workflow.invalidated'
    | 'workflow.completed'
    | 'agent.execution.started'
    | 'agent.execution.completed'
    | 'agent.execution.failed'
    | 'agent.fallback.activated'
    | 'tool.execution.started'
    | 'tool.execution.completed'
    | 'tool.execution.failed';
  agentId?: AgentId;
  workspaceId: string;
  operationId: string;
  traceId: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

export interface AgentOrchestratorConfig {
  workspaceId?: string;
  onWorkflowEvent?: (event: WorkflowLifecycleEvent) => void;
}

export interface AgentExecutionResult {
  agentId: AgentId;
  output: Record<string, any>;
  approval: StageApproval;
  invalidatedDownstream: AgentId[];
  toolCalls: ToolExecutionRecord[];
  evaluation: EvaluationResult;
  attemptsMade: number;
  fallbackUsed: boolean;
  traceId: string;
  operationId: string;
  durationMs: number;
}

export class AgentOrchestrator {
  private readonly workspaceId: string;
  private readonly onWorkflowEvent?: (event: WorkflowLifecycleEvent) => void;
  private readonly workflowEventsLog: WorkflowLifecycleEvent[] = [];

  constructor(config?: AgentOrchestratorConfig) {
    this.workspaceId = config?.workspaceId || 'real';
    this.onWorkflowEvent = config?.onWorkflowEvent;
  }

  public getWorkflowEventsLog(): ReadonlyArray<WorkflowLifecycleEvent> {
    return this.workflowEventsLog;
  }

  private emitLifecycleEvent(
    eventType: WorkflowLifecycleEvent['eventType'],
    payload: Record<string, unknown>,
    options?: {
      agentId?: AgentId;
      workspaceId?: string;
      operationId?: string;
      traceId?: string;
    }
  ): void {
    const ev: WorkflowLifecycleEvent = {
      eventType,
      agentId: options?.agentId,
      workspaceId: options?.workspaceId || this.workspaceId,
      operationId: options?.operationId || `op-${Date.now()}`,
      traceId: options?.traceId || `trc-${Date.now()}`,
      timestamp: new Date().toISOString(),
      payload,
    };
    this.workflowEventsLog.push(ev);
    if (this.onWorkflowEvent) {
      try {
        this.onWorkflowEvent(ev);
      } catch {
        // Non-blocking observer hook
      }
    }
  }

  /**
   * Validates whether a given agent stage can be executed given the current workflow state.
   * Upstream dependencies MUST exist AND have approval status === 'approved'.
   */
  public canExecuteStage(
    agentId: AgentId,
    state: Pick<BusinessPersistentState, 'outputs' | 'approvals'>
  ): { allowed: boolean; missingDependencies: AgentId[]; unapprovedDependencies: AgentId[]; reason?: string } {
    const node = WORKFLOW_DAG[agentId];
    if (!node) {
      return {
        allowed: false,
        missingDependencies: [],
        unapprovedDependencies: [],
        reason: `Unknown agent stage '${agentId}'`,
      };
    }

    const missingDependencies: AgentId[] = [];
    const unapprovedDependencies: AgentId[] = [];

    for (const dep of node.dependencies) {
      if (!state.outputs || !state.outputs[dep]) {
        missingDependencies.push(dep);
      } else {
        const approval = state.approvals?.[dep];
        if (!approval || approval.status !== 'approved') {
          unapprovedDependencies.push(dep);
        }
      }
    }

    if (missingDependencies.length > 0 || unapprovedDependencies.length > 0) {
      const reasons: string[] = [];
      if (missingDependencies.length > 0) {
        reasons.push(`missing upstream outputs: [${missingDependencies.join(', ')}]`);
      }
      if (unapprovedDependencies.length > 0) {
        reasons.push(`awaiting human approval on upstream stages: [${unapprovedDependencies.join(', ')}]`);
      }
      return {
        allowed: false,
        missingDependencies,
        unapprovedDependencies,
        reason: `Cannot execute '${agentId}' — approval gate blocked (${reasons.join('; ')})`,
      };
    }

    return {
      allowed: true,
      missingDependencies: [],
      unapprovedDependencies: [],
    };
  }

  /**
   * Returns all transitive downstream stages that depend on `agentId`.
   */
  public getDownstreamStages(agentId: AgentId): AgentId[] {
    const visited = new Set<AgentId>();
    const queue: AgentId[] = [agentId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const candidate of Object.values(WORKFLOW_DAG)) {
        if (candidate.dependencies.includes(current) && !visited.has(candidate.id)) {
          visited.add(candidate.id);
          queue.push(candidate.id);
        }
      }
    }

    return Array.from(visited);
  }

  /**
   * Executes a single agent stage after verifying upstream approval gates.
   * Sets the executed stage's approval status to `'pending'` and invalidates any existing downstream approvals.
   */
  public async executeStage(params: {
    agentId: AgentId;
    state: BusinessPersistentState;
    workspaceId?: string;
    customInstruction?: string;
    operationId?: string;
    traceId?: string;
    simulateFailuresBeforeSuccess?: number;
    simulatePermanentFailure?: boolean;
  }): Promise<AgentExecutionResult> {
    const startMs = Date.now();
    const workspaceId = params.workspaceId || params.state.workspaceId || this.workspaceId;
    const operationId = params.operationId || `op-${params.agentId}-${Date.now()}`;
    const span = globalObservability.startSpan({
      traceId: params.traceId,
      operationName: `agent.execute.${params.agentId}`,
      component: 'AgentOrchestrator',
      workspaceId,
      attributes: { agentId: params.agentId, operationId },
    });
    const traceId = span.traceId;

    const gateCheck = this.canExecuteStage(params.agentId, params.state);
    if (!gateCheck.allowed) {
      globalObservability.endSpan(span, 'ERROR', {}, gateCheck.reason);
      this.emitLifecycleEvent(
        'workflow.stage.failed',
        {
          agentId: params.agentId,
          reason: gateCheck.reason,
          missingDependencies: gateCheck.missingDependencies,
          unapprovedDependencies: gateCheck.unapprovedDependencies,
        },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );
      throw new Error(gateCheck.reason);
    }

    if (params.agentId === 'research') {
      this.emitLifecycleEvent(
        'workflow.started',
        {
          agentId: params.agentId,
          businessName: params.state.brief.businessName || params.state.brief.name,
        },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );
    }

    this.emitLifecycleEvent(
      'workflow.stage.started',
      { agentId: params.agentId },
      { agentId: params.agentId, workspaceId, operationId, traceId }
    );
    this.emitLifecycleEvent(
      'agent.execution.started',
      { agentId: params.agentId },
      { agentId: params.agentId, workspaceId, operationId, traceId }
    );

    const node = WORKFLOW_DAG[params.agentId];
    const toolCalls: ToolExecutionRecord[] = [];
    for (const toolName of node.tools) {
      this.emitLifecycleEvent(
        'tool.execution.started',
        { agentId: params.agentId, toolName },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );
      const record = globalToolRegistry.executeTool(
        toolName,
        { agentId: params.agentId },
        params.state.brief
      );
      toolCalls.push(record);
      this.emitLifecycleEvent(
        'tool.execution.completed',
        { agentId: params.agentId, toolName, durationMs: record.durationMs },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );
    }

    let remainingSimulatedFailures = params.simulateFailuresBeforeSuccess ?? 0;

    try {
      const resilienceRes = await globalRecoveryEngine.executeWithResilience(
        `agent:${params.agentId}`,
        async () => {
          if (params.simulatePermanentFailure) {
            throw new Error(`Simulated permanent agent failure in '${params.agentId}'`);
          }
          if (remainingSimulatedFailures > 0) {
            remainingSimulatedFailures -= 1;
            throw new Error(`Simulated transient model error in '${params.agentId}'`);
          }
          const rawOutput = buildDeterministicAgentOutput(
            params.agentId,
            params.state.brief,
            params.customInstruction
          );
          return AgentOutputSchema.parse(rawOutput);
        },
        {
          maxAttempts: 3,
          baseDelayMs: 20,
          timeoutMs: 8_000,
          fallbackFn: params.simulatePermanentFailure
            ? undefined
            : () => {
                this.emitLifecycleEvent(
                  'agent.fallback.activated',
                  { agentId: params.agentId },
                  { agentId: params.agentId, workspaceId, operationId, traceId }
                );
                return buildDeterministicAgentOutput(
                  params.agentId,
                  params.state.brief,
                  params.customInstruction
                );
              },
        }
      );

      const validatedOutput = resilienceRes.result;
      const evaluation = globalEvaluationEngine.evaluateOutput(params.agentId, validatedOutput);
      const nowIso = new Date().toISOString();

      const approval: StageApproval = {
        agentId: params.agentId,
        status: 'pending',
        updatedAt: nowIso,
        notes: 'Awaiting human review and approval before downstream stages can execute.',
      };

      const invalidatedDownstream = this.getDownstreamStages(params.agentId).filter(
        (downId) => Boolean(params.state.outputs?.[downId] || params.state.approvals?.[downId])
      );

      if (invalidatedDownstream.length > 0) {
        this.emitLifecycleEvent(
          'workflow.invalidated',
          {
            sourceStage: params.agentId,
            invalidatedStages: invalidatedDownstream,
          },
          { agentId: params.agentId, workspaceId, operationId, traceId }
        );
      }

      this.emitLifecycleEvent(
        'agent.execution.completed',
        {
          agentId: params.agentId,
          evaluationScore: evaluation.overallScore,
          attemptsMade: resilienceRes.attemptsMade,
        },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );

      this.emitLifecycleEvent(
        'workflow.stage.completed',
        {
          agentId: params.agentId,
          approvalStatus: 'pending',
          evaluationScore: evaluation.overallScore,
        },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );

      this.emitLifecycleEvent(
        'workflow.stage.approval_required',
        {
          agentId: params.agentId,
          approvalStatus: 'pending',
          downstreamBlocked: this.getDownstreamStages(params.agentId),
        },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );

      const durationMs = Math.max(1, Date.now() - startMs);
      globalObservability.endSpan(span, 'OK', {
        evaluationScore: evaluation.overallScore,
        attemptsMade: resilienceRes.attemptsMade,
      });

      return {
        agentId: params.agentId,
        output: validatedOutput,
        approval,
        invalidatedDownstream,
        toolCalls,
        evaluation,
        attemptsMade: resilienceRes.attemptsMade,
        fallbackUsed: resilienceRes.fallbackUsed,
        traceId,
        operationId,
        durationMs,
      };
    } catch (err: any) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      globalObservability.endSpan(span, 'ERROR', {}, errorMessage);
      this.emitLifecycleEvent(
        'agent.execution.failed',
        { agentId: params.agentId, error: errorMessage },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );
      this.emitLifecycleEvent(
        'workflow.stage.failed',
        { agentId: params.agentId, error: errorMessage },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );
      throw err;
    }
  }

  public approveStage(params: {
    agentId: AgentId;
    state: BusinessPersistentState;
    actorUserId: string;
    notes?: string;
    workspaceId?: string;
    operationId?: string;
    traceId?: string;
  }): { nextState: BusinessPersistentState; approval: StageApproval; workflowCompleted: boolean } {
    if (!params.state.outputs?.[params.agentId]) {
      throw new Error(`Cannot approve stage '${params.agentId}' before it has produced output`);
    }

    const nowIso = new Date().toISOString();
    const workspaceId = params.workspaceId || params.state.workspaceId || this.workspaceId;
    const operationId = params.operationId || `op-approve-${params.agentId}-${Date.now()}`;
    const traceId = params.traceId || `trc-approve-${Date.now()}`;

    const approval: StageApproval = {
      agentId: params.agentId,
      status: 'approved',
      updatedAt: nowIso,
      approvedBy: params.actorUserId,
      notes: params.notes || `Approved by ${params.actorUserId}`,
      feedback: params.notes,
    };

    const nextApprovals: Partial<Record<AgentId, StageApproval>> = {
      ...params.state.approvals,
      [params.agentId]: approval,
    };

    const nextState: BusinessPersistentState = {
      ...params.state,
      approvals: nextApprovals,
      updatedAt: nowIso,
    };

    this.emitLifecycleEvent(
      'workflow.stage.approved',
      {
        agentId: params.agentId,
        approvedBy: params.actorUserId,
        notes: approval.notes,
      },
      { agentId: params.agentId, workspaceId, operationId, traceId }
    );

    const allStages = Object.keys(WORKFLOW_DAG) as AgentId[];
    const workflowCompleted = allStages.every(
      (id) => nextApprovals[id]?.status === 'approved'
    );

    if (workflowCompleted) {
      this.emitLifecycleEvent(
        'workflow.completed',
        {
          completedByStage: params.agentId,
          approvedBy: params.actorUserId,
        },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );
    }

    return {
      nextState,
      approval,
      workflowCompleted,
    };
  }

  public rejectStage(params: {
    agentId: AgentId;
    state: BusinessPersistentState;
    actorUserId: string;
    reason: string;
    workspaceId?: string;
    operationId?: string;
    traceId?: string;
  }): {
    nextState: BusinessPersistentState;
    approval: StageApproval;
    invalidatedDownstream: AgentId[];
  } {
    const nowIso = new Date().toISOString();
    const workspaceId = params.workspaceId || params.state.workspaceId || this.workspaceId;
    const operationId = params.operationId || `op-reject-${params.agentId}-${Date.now()}`;
    const traceId = params.traceId || `trc-reject-${Date.now()}`;

    const approval: StageApproval = {
      agentId: params.agentId,
      status: 'rejected',
      updatedAt: nowIso,
      rejectedBy: params.actorUserId,
      notes: params.reason,
      feedback: params.reason,
    };

    const nextApprovals: Partial<Record<AgentId, StageApproval>> = {
      ...params.state.approvals,
      [params.agentId]: approval,
    };

    const downstream = this.getDownstreamStages(params.agentId);
    const invalidatedDownstream: AgentId[] = [];
    for (const downId of downstream) {
      if (nextApprovals[downId]) {
        nextApprovals[downId] = {
          ...nextApprovals[downId]!,
          status: 'invalidated',
          updatedAt: nowIso,
          notes: `Invalidated due to upstream rejection of '${params.agentId}'`,
        };
        invalidatedDownstream.push(downId);
      }
    }

    this.emitLifecycleEvent(
      'workflow.stage.rejected',
      {
        agentId: params.agentId,
        rejectedBy: params.actorUserId,
        reason: params.reason,
      },
      { agentId: params.agentId, workspaceId, operationId, traceId }
    );

    if (invalidatedDownstream.length > 0) {
      this.emitLifecycleEvent(
        'workflow.invalidated',
        {
          sourceStage: params.agentId,
          invalidatedStages: invalidatedDownstream,
        },
        { agentId: params.agentId, workspaceId, operationId, traceId }
      );
    }

    return {
      nextState: {
        ...params.state,
        approvals: nextApprovals,
        updatedAt: nowIso,
      },
      approval,
      invalidatedDownstream,
    };
  }
}
