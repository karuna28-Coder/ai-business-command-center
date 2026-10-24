/**
 * PHASE 4.0 — ADVANCED AI INTELLIGENCE REPOSITORY
 * SQLite persistence layer for multi-agent coordination messages, decomposition plans,
 * shared reasoning contexts, and continuous self-improvement records.
 */

import type { DatabaseProvider } from '../data/database';
import type {
  CoordinationMessage,
  TaskDecompositionPlan,
  SharedReasoningContext,
  SelfImprovementMetric,
} from './intelligenceTypes';

export class IntelligenceRepository {
  constructor(private readonly db: DatabaseProvider) {}

  // =========================================================================
  // 1. COORDINATION MESSAGES
  // =========================================================================

  public recordCoordinationMessage(msg: CoordinationMessage): void {
    this.db.execute(
      `INSERT OR REPLACE INTO intelligence_coordination_messages (
        message_id, conversation_id, workspace_id, sender_agent_id, recipient_agent_id,
        intent, topic, payload_json, confidence, uncertainty_score,
        reasoning_chain_json, shared_context_ref, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        msg.messageId,
        msg.conversationId,
        msg.workspaceId,
        msg.senderAgentId,
        msg.recipientAgentId,
        msg.intent,
        msg.topic,
        JSON.stringify(msg.payload || {}),
        msg.confidence,
        msg.uncertaintyScore,
        JSON.stringify(msg.reasoningChain || []),
        msg.sharedContextRef || null,
        msg.createdAt,
      ]
    );
  }

  public listCoordinationMessages(
    workspaceId: string,
    options?: { conversationId?: string; limit?: number; topic?: string }
  ): CoordinationMessage[] {
    const ws = workspaceId || 'real';
    const limit = options?.limit ?? 50;

    let sql = `SELECT * FROM intelligence_coordination_messages WHERE workspace_id = ?`;
    const params: unknown[] = [ws];

    if (options?.conversationId) {
      sql += ` AND conversation_id = ?`;
      params.push(options.conversationId);
    }
    if (options?.topic) {
      sql += ` AND topic = ?`;
      params.push(options.topic);
    }

    sql += ` ORDER BY created_at DESC LIMIT ?`;
    params.push(limit);

    const rows = this.db.query<any>(sql, params);
    return rows.map((r) => ({
      messageId: r.message_id,
      conversationId: r.conversation_id,
      workspaceId: r.workspace_id,
      senderAgentId: r.sender_agent_id,
      recipientAgentId: r.recipient_agent_id,
      intent: r.intent,
      topic: r.topic,
      payload: JSON.parse(r.payload_json || '{}'),
      confidence: Number(r.confidence),
      uncertaintyScore: Number(r.uncertainty_score),
      reasoningChain: JSON.parse(r.reasoning_chain_json || '[]'),
      sharedContextRef: r.shared_context_ref || undefined,
      createdAt: r.created_at,
    }));
  }

  // =========================================================================
  // 2. TASK DECOMPOSITION PLANS
  // =========================================================================

  public saveDecompositionPlan(plan: TaskDecompositionPlan): void {
    this.db.execute(
      `INSERT OR REPLACE INTO intelligence_decomposition_plans (
        plan_id, workspace_id, root_goal, subtasks_json, critical_path_json,
        overall_confidence, composite_uncertainty, status, provenance_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        plan.planId,
        plan.workspaceId,
        plan.rootGoal,
        JSON.stringify(plan.subtasks || []),
        JSON.stringify(plan.criticalPath || []),
        plan.overallConfidence,
        plan.compositeUncertainty,
        plan.status,
        JSON.stringify(plan.provenance),
        plan.createdAt,
      ]
    );
  }

  public getDecompositionPlan(planId: string): TaskDecompositionPlan | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM intelligence_decomposition_plans WHERE plan_id = ?`,
      [planId]
    );
    if (!row) return null;

    const subtasks = JSON.parse(row.subtasks_json || '[]');
    const totalEstimatedDurationMs = subtasks.reduce(
      (sum: number, s: any) => sum + (s.estimatedDurationMs || 0),
      0
    );
    return {
      planId: row.plan_id,
      workspaceId: row.workspace_id,
      rootGoal: row.root_goal,
      subtasks,
      criticalPath: JSON.parse(row.critical_path_json || '[]'),
      totalEstimatedDurationMs,
      overallConfidence: Number(row.overall_confidence),
      compositeUncertainty: Number(row.composite_uncertainty),
      status: row.status,
      provenance: JSON.parse(row.provenance_json || '{}'),
      createdAt: row.created_at,
    };
  }

  public listDecompositionPlans(workspaceId: string, limit = 20): TaskDecompositionPlan[] {
    const ws = workspaceId || 'real';
    const rows = this.db.query<any>(
      `SELECT * FROM intelligence_decomposition_plans WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
      [ws, limit]
    );
    return rows.map((r) => {
      const subtasks = JSON.parse(r.subtasks_json || '[]');
      const totalEstimatedDurationMs = subtasks.reduce(
        (sum: number, s: any) => sum + (s.estimatedDurationMs || 0),
        0
      );
      return {
        planId: r.plan_id,
        workspaceId: r.workspace_id,
        rootGoal: r.root_goal,
        subtasks,
        criticalPath: JSON.parse(r.critical_path_json || '[]'),
        totalEstimatedDurationMs,
        overallConfidence: Number(r.overall_confidence),
        compositeUncertainty: Number(r.composite_uncertainty),
        status: r.status,
        provenance: JSON.parse(r.provenance_json || '{}'),
        createdAt: r.created_at,
      };
    });
  }

  // =========================================================================
  // 3. SHARED REASONING CONTEXTS
  // =========================================================================

  public saveSharedContext(ctx: SharedReasoningContext): void {
    this.db.execute(
      `INSERT OR REPLACE INTO intelligence_shared_contexts (
        context_id, workspace_id, topic, graph_entity_ids_json, memory_ids_json,
        rag_chunk_ids_json, hypotheses_json, belief_state_json,
        participating_agents_json, version, last_updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ctx.contextId,
        ctx.workspaceId,
        ctx.topic,
        JSON.stringify(ctx.graphEntityIds || []),
        JSON.stringify(ctx.retrievedMemoryIds || []),
        JSON.stringify(ctx.retrievedRagChunkIds || []),
        JSON.stringify(ctx.activeHypotheses || []),
        JSON.stringify(ctx.sharedBeliefState || {}),
        JSON.stringify(ctx.participatingAgents || []),
        ctx.version,
        ctx.lastUpdatedBy,
        ctx.updatedAt,
      ]
    );
  }

  public getSharedContext(contextId: string): SharedReasoningContext | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM intelligence_shared_contexts WHERE context_id = ?`,
      [contextId]
    );
    if (!row) return null;

    return {
      contextId: row.context_id,
      workspaceId: row.workspace_id,
      topic: row.topic,
      graphEntityIds: JSON.parse(row.graph_entity_ids_json || '[]'),
      retrievedMemoryIds: JSON.parse(row.memory_ids_json || '[]'),
      retrievedRagChunkIds: JSON.parse(row.rag_chunk_ids_json || '[]'),
      activeHypotheses: JSON.parse(row.hypotheses_json || '[]'),
      sharedBeliefState: JSON.parse(row.belief_state_json || '{}'),
      participatingAgents: JSON.parse(row.participating_agents_json || '[]'),
      version: Number(row.version),
      lastUpdatedBy: row.last_updated_by,
      updatedAt: row.updated_at,
    };
  }

  public getSharedContextByTopic(workspaceId: string, topic: string): SharedReasoningContext | null {
    const ws = workspaceId || 'real';
    const row = this.db.queryOne<any>(
      `SELECT * FROM intelligence_shared_contexts WHERE workspace_id = ? AND topic = ? ORDER BY updated_at DESC LIMIT 1`,
      [ws, topic]
    );
    if (!row) return null;

    return {
      contextId: row.context_id,
      workspaceId: row.workspace_id,
      topic: row.topic,
      graphEntityIds: JSON.parse(row.graph_entity_ids_json || '[]'),
      retrievedMemoryIds: JSON.parse(row.memory_ids_json || '[]'),
      retrievedRagChunkIds: JSON.parse(row.rag_chunk_ids_json || '[]'),
      activeHypotheses: JSON.parse(row.hypotheses_json || '[]'),
      sharedBeliefState: JSON.parse(row.belief_state_json || '{}'),
      participatingAgents: JSON.parse(row.participating_agents_json || '[]'),
      version: Number(row.version),
      lastUpdatedBy: row.last_updated_by,
      updatedAt: row.updated_at,
    };
  }

  public listSharedContexts(workspaceId: string, limit = 20): SharedReasoningContext[] {
    const ws = workspaceId || 'real';
    const rows = this.db.query<any>(
      `SELECT * FROM intelligence_shared_contexts WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT ?`,
      [ws, limit]
    );
    return rows.map((r) => ({
      contextId: r.context_id,
      workspaceId: r.workspace_id,
      topic: r.topic,
      graphEntityIds: JSON.parse(r.graph_entity_ids_json || '[]'),
      retrievedMemoryIds: JSON.parse(r.memory_ids_json || '[]'),
      retrievedRagChunkIds: JSON.parse(r.rag_chunk_ids_json || '[]'),
      activeHypotheses: JSON.parse(r.hypotheses_json || '[]'),
      sharedBeliefState: JSON.parse(r.belief_state_json || '{}'),
      participatingAgents: JSON.parse(r.participating_agents_json || '[]'),
      version: Number(r.version),
      lastUpdatedBy: r.last_updated_by,
      updatedAt: r.updated_at,
    }));
  }

  // =========================================================================
  // 4. SELF-IMPROVEMENT METRICS
  // =========================================================================

  public recordSelfImprovement(metric: SelfImprovementMetric): void {
    this.db.execute(
      `INSERT OR REPLACE INTO intelligence_self_improvement_records (
        evaluation_id, workspace_id, cycle_number, task_accuracy_score,
        reasoning_consistency_score, forecast_error_variance,
        recovery_efficiency_score, tuning_adjustments_json, tuning_rationale, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        metric.evaluationId,
        metric.workspaceId,
        metric.cycleNumber,
        metric.taskAccuracyScore,
        metric.reasoningConsistencyScore,
        metric.forecastErrorVariance,
        metric.recoveryEfficiencyScore,
        JSON.stringify(metric.selfTuningAdjustments || {}),
        metric.tuningRationale,
        metric.recordedAt,
      ]
    );
  }

  public listSelfImprovementRecords(workspaceId: string, limit = 20): SelfImprovementMetric[] {
    const ws = workspaceId || 'real';
    const rows = this.db.query<any>(
      `SELECT * FROM intelligence_self_improvement_records WHERE workspace_id = ? ORDER BY cycle_number DESC, recorded_at DESC LIMIT ?`,
      [ws, limit]
    );
    return rows.map((r) => ({
      evaluationId: r.evaluation_id,
      workspaceId: r.workspace_id,
      cycleNumber: Number(r.cycle_number),
      taskAccuracyScore: Number(r.task_accuracy_score),
      reasoningConsistencyScore: Number(r.reasoning_consistency_score),
      forecastErrorVariance: Number(r.forecast_error_variance),
      recoveryEfficiencyScore: Number(r.recovery_efficiency_score),
      selfTuningAdjustments: JSON.parse(r.tuning_adjustments_json || '{}'),
      tuningRationale: r.tuning_rationale,
      recordedAt: r.recorded_at,
    }));
  }

  public getLatestSelfImprovementRecord(workspaceId: string): SelfImprovementMetric | null {
    const records = this.listSelfImprovementRecords(workspaceId, 1);
    return records.length > 0 ? records[0] : null;
  }
}
