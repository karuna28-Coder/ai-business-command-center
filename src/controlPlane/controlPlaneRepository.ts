/**
 * PHASE 3.5 — REAL-TIME OPERATIONS CONTROL PLANE REPOSITORY
 *
 * Normalized transactional persistence for:
 * - business_events
 * - business_rules
 * - realtime_signals
 * - business_opportunities
 * - approval_requests
 * - action_executions
 * - monitoring_runs
 * - alert_suppressions
 * - experiment_measurements
 * - business_learning
 */

import type { DatabaseProvider } from '../data/database';
import { redactSecrets } from '../integrations/integrationSecurity';
import type {
  AlertPriorityLevel,
  BusinessLearningRecord,
  BusinessRuleRecord,
  ControlPlaneActionExecution,
  ControlPlaneApprovalRequest,
  MonitoringRunRecord,
  ProvenanceBadgeLabel,
  RealTimeBusinessEvent,
  RealTimeExperimentMeasurementRecord,
  RealTimeOpportunityRecord,
  RealTimeSignalRecord,
} from './controlPlaneTypes';

export class ControlPlaneRepository {
  private readonly db: DatabaseProvider;

  constructor(db: DatabaseProvider) {
    this.db = db;
  }

  public runInTransaction<T>(fn: () => T): T {
    return this.db.transaction(fn);
  }

  private resolveProvenanceLabel(
    workspaceId: string,
    provenance: any,
    fallback: ProvenanceBadgeLabel = 'DETERMINISTIC'
  ): ProvenanceBadgeLabel {
    if (workspaceId === 'demo' || provenance?.sourceType === 'DEMO') {
      return 'DEMO DATA';
    }
    if (provenance?.sourceType === 'SIMULATED') {
      return 'SIMULATED';
    }
    if (provenance?.sourceType === 'EXTERNAL_INTEGRATION') {
      return 'REAL DATA';
    }
    if (provenance?.sourceType === 'STRUCTURED_IMPORT') {
      return 'VERIFIED';
    }
    if (provenance?.sourceType === 'AGENT_DERIVED') {
      return 'AI GENERATED';
    }
    return fallback;
  }

  // ===========================================================================
  // 1. BUSINESS EVENTS
  // ===========================================================================

  public getBusinessEventByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): RealTimeBusinessEvent | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM business_events WHERE workspace_id = ? AND idempotency_key = ?`,
      [workspaceId, idempotencyKey]
    );
    return row ? this.mapBusinessEventRow(row) : null;
  }

  public getBusinessEvent(workspaceId: string, eventId: string): RealTimeBusinessEvent | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM business_events WHERE workspace_id = ? AND event_id = ?`,
      [workspaceId, eventId]
    );
    return row ? this.mapBusinessEventRow(row) : null;
  }

  public saveBusinessEvent(event: RealTimeBusinessEvent): RealTimeBusinessEvent {
    const safePayload = redactSecrets(event.payload);
    const safeProvenance = redactSecrets(event.provenance);

    this.db.execute(
      `INSERT INTO business_events (
        event_id, workspace_id, integration_id, provider, domain_category,
        entity_type, entity_id, event_type, sequence_number, occurred_at,
        received_at, is_stale, status, correlation_id, trace_id,
        operation_id, idempotency_key, payload_json, provenance_json,
        last_error, replay_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(event_id) DO UPDATE SET
        status = excluded.status,
        is_stale = excluded.is_stale,
        last_error = excluded.last_error,
        replay_count = excluded.replay_count,
        received_at = excluded.received_at`,
      [
        event.eventId,
        event.workspaceId,
        event.integrationId,
        event.provider,
        event.domainCategory,
        event.entityType,
        event.entityId,
        event.eventType,
        event.sequenceNumber,
        event.occurredAt,
        event.receivedAt,
        event.isStale ? 1 : 0,
        event.status,
        event.correlationId,
        event.traceId,
        event.operationId,
        event.idempotencyKey,
        JSON.stringify(safePayload),
        JSON.stringify(safeProvenance),
        event.lastError || null,
        event.replayCount,
      ]
    );
    return event;
  }

  public listBusinessEvents(
    workspaceId: string,
    filters?: {
      provider?: string;
      entityType?: string;
      eventType?: string;
      status?: string;
      limit?: number;
    }
  ): RealTimeBusinessEvent[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];

    if (filters?.provider) {
      clauses.push(`provider = ?`);
      params.push(filters.provider);
    }
    if (filters?.entityType) {
      clauses.push(`entity_type = ?`);
      params.push(filters.entityType);
    }
    if (filters?.eventType) {
      clauses.push(`event_type = ?`);
      params.push(filters.eventType);
    }
    if (filters?.status) {
      clauses.push(`status = ?`);
      params.push(filters.status);
    }

    const limit = filters?.limit || 100;
    params.push(limit);

    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM business_events
       WHERE ${clauses.join(' AND ')}
       ORDER BY occurred_at DESC, sequence_number ASC
       LIMIT ?`,
      params
    );
    return rows.map((r) => this.mapBusinessEventRow(r));
  }

  private mapBusinessEventRow(r: Record<string, any>): RealTimeBusinessEvent {
    const provenance = JSON.parse(String(r.provenance_json || '{}'));
    const ws = String(r.workspace_id);
    return {
      eventId: String(r.event_id),
      workspaceId: ws,
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      domainCategory: r.domain_category,
      entityType: String(r.entity_type),
      entityId: String(r.entity_id),
      eventType: String(r.event_type),
      sequenceNumber: Number(r.sequence_number || 1),
      occurredAt: String(r.occurred_at),
      receivedAt: String(r.received_at),
      isStale: Boolean(Number(r.is_stale)),
      status: r.status,
      correlationId: String(r.correlation_id),
      traceId: String(r.trace_id),
      operationId: String(r.operation_id),
      idempotencyKey: String(r.idempotency_key),
      payload: JSON.parse(String(r.payload_json || '{}')),
      provenance,
      provenanceLabel: this.resolveProvenanceLabel(ws, provenance, 'REAL DATA'),
      lastError: r.last_error ? String(r.last_error) : null,
      replayCount: Number(r.replay_count || 0),
    };
  }

  // ===========================================================================
  // 2. BUSINESS RULES
  // ===========================================================================

  public saveBusinessRule(rule: BusinessRuleRecord): BusinessRuleRecord {
    this.db.execute(
      `INSERT INTO business_rules (
        rule_id, workspace_id, name, description, enabled, domain_category,
        entity_type, conditions_json, logical_operator, comparison_window_days,
        cooldown_minutes, signal_type, severity, create_recommendation,
        create_approval_request, proposed_action_type, target_agent,
        last_triggered_at, trigger_count, created_by_user_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(rule_id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        enabled = excluded.enabled,
        conditions_json = excluded.conditions_json,
        logical_operator = excluded.logical_operator,
        comparison_window_days = excluded.comparison_window_days,
        cooldown_minutes = excluded.cooldown_minutes,
        severity = excluded.severity,
        create_recommendation = excluded.create_recommendation,
        create_approval_request = excluded.create_approval_request,
        proposed_action_type = excluded.proposed_action_type,
        target_agent = excluded.target_agent,
        last_triggered_at = excluded.last_triggered_at,
        trigger_count = excluded.trigger_count,
        updated_at = excluded.updated_at`,
      [
        rule.ruleId,
        rule.workspaceId,
        rule.name,
        rule.description,
        rule.enabled ? 1 : 0,
        rule.domainCategory,
        rule.entityType,
        JSON.stringify(rule.conditions),
        rule.logicalOperator,
        rule.comparisonWindowDays,
        rule.cooldownMinutes,
        rule.signalType,
        rule.severity,
        rule.createRecommendation ? 1 : 0,
        rule.createApprovalRequest ? 1 : 0,
        rule.proposedActionType,
        rule.targetAgent,
        rule.lastTriggeredAt,
        rule.triggerCount,
        rule.createdByUserId,
        rule.createdAt,
        rule.updatedAt,
      ]
    );
    return rule;
  }

  public getBusinessRule(workspaceId: string, ruleId: string): BusinessRuleRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM business_rules WHERE workspace_id = ? AND rule_id = ?`,
      [workspaceId, ruleId]
    );
    return row ? this.mapBusinessRuleRow(row) : null;
  }

  public listBusinessRules(workspaceId: string, enabledOnly = false): BusinessRuleRecord[] {
    const rows = enabledOnly
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM business_rules WHERE workspace_id = ? AND enabled = 1 ORDER BY updated_at DESC`,
          [workspaceId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM business_rules WHERE workspace_id = ? ORDER BY updated_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => this.mapBusinessRuleRow(r));
  }

  private mapBusinessRuleRow(r: Record<string, any>): BusinessRuleRecord {
    return {
      ruleId: String(r.rule_id),
      workspaceId: String(r.workspace_id),
      name: String(r.name),
      description: String(r.description),
      enabled: Boolean(Number(r.enabled)),
      domainCategory: r.domain_category,
      entityType: String(r.entity_type),
      conditions: JSON.parse(String(r.conditions_json || '[]')),
      logicalOperator: r.logical_operator === 'OR' ? 'OR' : 'AND',
      comparisonWindowDays: Number(r.comparison_window_days || 7),
      cooldownMinutes: Number(r.cooldown_minutes || 30),
      signalType: r.signal_type,
      severity: r.severity,
      createRecommendation: Boolean(Number(r.create_recommendation)),
      createApprovalRequest: Boolean(Number(r.create_approval_request)),
      proposedActionType: r.proposed_action_type,
      targetAgent: r.target_agent,
      lastTriggeredAt: r.last_triggered_at ? String(r.last_triggered_at) : null,
      triggerCount: Number(r.trigger_count || 0),
      createdByUserId: String(r.created_by_user_id),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ===========================================================================
  // 3. REAL-TIME SIGNALS
  // ===========================================================================

  public saveRealtimeSignal(signal: RealTimeSignalRecord): RealTimeSignalRecord {
    this.db.execute(
      `INSERT INTO realtime_signals (
        signal_id, workspace_id, detector_type, title, severity, confidence,
        status, evidence_json, source, provider, detected_at, freshness_status,
        age_minutes, affected_entities_json, deterministic_reason,
        recommended_next_evaluation, rule_id, event_id, trace_id,
        correlation_id, operation_id, owner_agent, provenance_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(signal_id) DO UPDATE SET
        severity = excluded.severity,
        confidence = excluded.confidence,
        status = excluded.status,
        evidence_json = excluded.evidence_json,
        freshness_status = excluded.freshness_status,
        age_minutes = excluded.age_minutes,
        deterministic_reason = excluded.deterministic_reason,
        detected_at = excluded.detected_at`,
      [
        signal.signalId,
        signal.workspaceId,
        signal.type,
        signal.title,
        signal.severity,
        signal.confidence,
        signal.status,
        JSON.stringify(redactSecrets(signal.evidence)),
        signal.source,
        signal.provider,
        signal.timestamp,
        signal.freshness,
        signal.ageMinutes,
        JSON.stringify(signal.affectedEntities),
        signal.deterministicReason,
        signal.recommendedNextEvaluation,
        signal.ruleId || null,
        signal.eventId || null,
        signal.traceId,
        signal.correlationId,
        signal.operationId,
        signal.ownerAgent,
        JSON.stringify(redactSecrets(signal.provenance)),
      ]
    );
    return signal;
  }

  public getRealtimeSignal(workspaceId: string, signalId: string): RealTimeSignalRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM realtime_signals WHERE workspace_id = ? AND signal_id = ?`,
      [workspaceId, signalId]
    );
    return row ? this.mapRealtimeSignalRow(row) : null;
  }

  public listRealtimeSignals(
    workspaceId: string,
    filters?: {
      severity?: string;
      provider?: string;
      status?: string;
      agent?: string;
      limit?: number;
    }
  ): RealTimeSignalRecord[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];

    if (filters?.severity) {
      clauses.push(`severity = ?`);
      params.push(filters.severity);
    }
    if (filters?.provider) {
      clauses.push(`provider = ?`);
      params.push(filters.provider);
    }
    if (filters?.status) {
      clauses.push(`status = ?`);
      params.push(filters.status);
    }
    if (filters?.agent) {
      clauses.push(`owner_agent = ?`);
      params.push(filters.agent);
    }

    params.push(filters?.limit || 100);
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM realtime_signals
       WHERE ${clauses.join(' AND ')}
       ORDER BY detected_at DESC
       LIMIT ?`,
      params
    );
    return rows.map((r) => this.mapRealtimeSignalRow(r));
  }

  private mapRealtimeSignalRow(r: Record<string, any>): RealTimeSignalRecord {
    const provenance = JSON.parse(String(r.provenance_json || '{}'));
    const ws = String(r.workspace_id);
    return {
      signalId: String(r.signal_id),
      workspaceId: ws,
      type: r.detector_type,
      title: String(r.title),
      severity: r.severity,
      confidence: Number(r.confidence),
      status: r.status,
      evidence: JSON.parse(String(r.evidence_json || '[]')),
      source: String(r.source),
      provider: String(r.provider),
      timestamp: String(r.detected_at),
      freshness: r.freshness_status,
      ageMinutes: Number(r.age_minutes || 0),
      affectedEntities: JSON.parse(String(r.affected_entities_json || '[]')),
      deterministicReason: String(r.deterministic_reason),
      recommendedNextEvaluation: String(r.recommended_next_evaluation),
      ruleId: r.rule_id ? String(r.rule_id) : null,
      eventId: r.event_id ? String(r.event_id) : null,
      traceId: String(r.trace_id),
      correlationId: String(r.correlation_id),
      operationId: String(r.operation_id),
      ownerAgent: r.owner_agent,
      provenance,
      provenanceLabel: this.resolveProvenanceLabel(ws, provenance, 'DETERMINISTIC'),
    };
  }

  // ===========================================================================
  // 4. BUSINESS OPPORTUNITIES
  // ===========================================================================

  public saveOpportunity(opp: RealTimeOpportunityRecord): RealTimeOpportunityRecord {
    this.db.execute(
      `INSERT INTO business_opportunities (
        opportunity_id, workspace_id, opportunity_type, title, description,
        status, severity, confidence, source, evidence_json,
        estimated_impact_json, assumptions_json, risks_json, freshness_status,
        affected_entities_json, recommended_action_class, owner_agent,
        signal_id, trace_id, correlation_id, provenance_json, detected_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(opportunity_id) DO UPDATE SET
        status = excluded.status,
        confidence = excluded.confidence,
        freshness_status = excluded.freshness_status,
        updated_at = excluded.updated_at`,
      [
        opp.opportunityId,
        opp.workspaceId,
        opp.opportunityType,
        opp.title,
        opp.description,
        opp.status,
        opp.severity,
        opp.confidence,
        opp.source,
        JSON.stringify(redactSecrets(opp.evidence)),
        JSON.stringify(opp.estimatedImpact),
        JSON.stringify(opp.assumptions),
        JSON.stringify(opp.risks),
        opp.freshness,
        JSON.stringify(opp.affectedEntities),
        opp.recommendedActionClass,
        opp.ownerAgent,
        opp.signalId,
        opp.traceId,
        opp.correlationId,
        JSON.stringify(redactSecrets(opp.provenance)),
        opp.detectedAt,
        opp.updatedAt,
      ]
    );
    return opp;
  }

  public listOpportunities(
    workspaceId: string,
    filters?: { status?: string; severity?: string; agent?: string }
  ): RealTimeOpportunityRecord[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];
    if (filters?.status) {
      clauses.push(`status = ?`);
      params.push(filters.status);
    }
    if (filters?.severity) {
      clauses.push(`severity = ?`);
      params.push(filters.severity);
    }
    if (filters?.agent) {
      clauses.push(`owner_agent = ?`);
      params.push(filters.agent);
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM business_opportunities WHERE ${clauses.join(' AND ')} ORDER BY detected_at DESC`,
      params
    );
    return rows.map((r) => this.mapOpportunityRow(r));
  }

  private mapOpportunityRow(r: Record<string, any>): RealTimeOpportunityRecord {
    const provenance = JSON.parse(String(r.provenance_json || '{}'));
    const ws = String(r.workspace_id);
    return {
      opportunityId: String(r.opportunity_id),
      workspaceId: ws,
      opportunityType: r.opportunity_type,
      title: String(r.title),
      description: String(r.description),
      status: r.status,
      severity: r.severity,
      confidence: Number(r.confidence),
      source: String(r.source),
      evidence: JSON.parse(String(r.evidence_json || '[]')),
      estimatedImpact: JSON.parse(String(r.estimated_impact_json || '{}')),
      assumptions: JSON.parse(String(r.assumptions_json || '[]')),
      risks: JSON.parse(String(r.risks_json || '[]')),
      freshness: r.freshness_status,
      affectedEntities: JSON.parse(String(r.affected_entities_json || '[]')),
      recommendedActionClass: r.recommended_action_class,
      ownerAgent: r.owner_agent,
      signalId: r.signal_id ? String(r.signal_id) : null,
      traceId: String(r.trace_id),
      correlationId: String(r.correlation_id),
      provenance,
      provenanceLabel: 'ESTIMATE',
      detectedAt: String(r.detected_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ===========================================================================
  // 5. APPROVAL REQUESTS
  // ===========================================================================

  public getApprovalByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): ControlPlaneApprovalRequest | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM approval_requests WHERE workspace_id = ? AND idempotency_key = ?`,
      [workspaceId, idempotencyKey]
    );
    return row ? this.mapApprovalRow(row) : null;
  }

  public getApprovalRequest(
    workspaceId: string,
    approvalId: string
  ): ControlPlaneApprovalRequest | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM approval_requests WHERE workspace_id = ? AND approval_id = ?`,
      [workspaceId, approvalId]
    );
    return row ? this.mapApprovalRow(row) : null;
  }

  public saveApprovalRequest(req: ControlPlaneApprovalRequest): ControlPlaneApprovalRequest {
    this.db.execute(
      `INSERT INTO approval_requests (
        approval_id, workspace_id, decision_id, signal_id, opportunity_id, rule_id,
        title, proposed_action, action_classification, provider, integration_id,
        affected_entity_type, affected_entity_id, payload_json, evidence_json,
        expected_effect_json, risks_json, assumptions_json, rollback_strategy,
        expires_at, requester_user_id, requester_role, approver_user_id,
        approver_role, required_role, status, decision_notes, execution_id,
        idempotency_key, trace_id, correlation_id, provenance_json,
        requested_at, decided_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(approval_id) DO UPDATE SET
        approver_user_id = excluded.approver_user_id,
        approver_role = excluded.approver_role,
        status = excluded.status,
        decision_notes = excluded.decision_notes,
        execution_id = excluded.execution_id,
        decided_at = excluded.decided_at,
        updated_at = excluded.updated_at`,
      [
        req.approvalId,
        req.workspaceId,
        req.decisionId,
        req.signalId,
        req.opportunityId,
        req.ruleId,
        req.title,
        req.proposedAction,
        req.actionClassification,
        req.provider,
        req.integrationId,
        req.affectedEntityType,
        req.affectedEntityId,
        JSON.stringify(redactSecrets(req.payload)),
        JSON.stringify(redactSecrets(req.evidence)),
        JSON.stringify(req.expectedEffect),
        JSON.stringify(req.risks),
        JSON.stringify(req.assumptions),
        req.rollbackStrategy,
        req.expiresAt,
        req.requesterUserId,
        req.requesterRole,
        req.approverUserId,
        req.approverRole,
        req.requiredRole,
        req.status,
        req.decisionNotes,
        req.executionId,
        req.idempotencyKey,
        req.traceId,
        req.correlationId,
        JSON.stringify(redactSecrets(req.provenance)),
        req.requestedAt,
        req.decidedAt,
        req.updatedAt,
      ]
    );
    return req;
  }

  public listApprovalRequests(
    workspaceId: string,
    filters?: { status?: string; provider?: string }
  ): ControlPlaneApprovalRequest[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];
    if (filters?.status) {
      clauses.push(`status = ?`);
      params.push(filters.status);
    }
    if (filters?.provider) {
      clauses.push(`provider = ?`);
      params.push(filters.provider);
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM approval_requests WHERE ${clauses.join(' AND ')} ORDER BY requested_at DESC`,
      params
    );
    return rows.map((r) => this.mapApprovalRow(r));
  }

  private mapApprovalRow(r: Record<string, any>): ControlPlaneApprovalRequest {
    const provenance = JSON.parse(String(r.provenance_json || '{}'));
    const ws = String(r.workspace_id);
    return {
      approvalId: String(r.approval_id),
      workspaceId: ws,
      decisionId: r.decision_id ? String(r.decision_id) : null,
      signalId: r.signal_id ? String(r.signal_id) : null,
      opportunityId: r.opportunity_id ? String(r.opportunity_id) : null,
      ruleId: r.rule_id ? String(r.rule_id) : null,
      title: String(r.title),
      proposedAction: String(r.proposed_action),
      actionClassification: r.action_classification,
      provider: String(r.provider),
      integrationId: String(r.integration_id),
      affectedEntityType: String(r.affected_entity_type),
      affectedEntityId: String(r.affected_entity_id),
      payload: JSON.parse(String(r.payload_json || '{}')),
      evidence: JSON.parse(String(r.evidence_json || '[]')),
      expectedEffect: JSON.parse(String(r.expected_effect_json || '{}')),
      risks: JSON.parse(String(r.risks_json || '[]')),
      assumptions: JSON.parse(String(r.assumptions_json || '[]')),
      rollbackStrategy: String(r.rollback_strategy),
      expiresAt: String(r.expires_at),
      requesterUserId: String(r.requester_user_id),
      requesterRole: r.requester_role,
      approverUserId: r.approver_user_id ? String(r.approver_user_id) : null,
      approverRole: r.approver_role ? r.approver_role : null,
      requiredRole: r.required_role,
      status: r.status,
      decisionNotes: r.decision_notes ? String(r.decision_notes) : null,
      executionId: r.execution_id ? String(r.execution_id) : null,
      idempotencyKey: String(r.idempotency_key),
      traceId: String(r.trace_id),
      correlationId: String(r.correlation_id),
      provenance,
      provenanceLabel: this.resolveProvenanceLabel(ws, provenance, 'DETERMINISTIC'),
      requestedAt: String(r.requested_at),
      decidedAt: r.decided_at ? String(r.decided_at) : null,
      updatedAt: String(r.updated_at),
    };
  }

  // ===========================================================================
  // 6. ACTION EXECUTIONS
  // ===========================================================================

  public getActionExecutionByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): ControlPlaneActionExecution | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM action_executions WHERE workspace_id = ? AND idempotency_key = ?`,
      [workspaceId, idempotencyKey]
    );
    return row ? this.mapExecutionRow(row) : null;
  }

  public getActionExecution(
    workspaceId: string,
    executionId: string
  ): ControlPlaneActionExecution | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM action_executions WHERE workspace_id = ? AND execution_id = ?`,
      [workspaceId, executionId]
    );
    return row ? this.mapExecutionRow(row) : null;
  }

  public saveActionExecution(exec: ControlPlaneActionExecution): ControlPlaneActionExecution {
    this.db.execute(
      `INSERT INTO action_executions (
        execution_id, workspace_id, approval_id, decision_id, opportunity_id, signal_id,
        action_classification, operation, integration_id, provider,
        target_entity_type, target_entity_id, status, idempotency_key, lock_key,
        preconditions_json, request_payload_json, provider_response_json,
        rollback_payload_json, attempts, max_attempts, timeout_ms, error_message,
        executed_by_user_id, approved_by_user_id, trace_id, correlation_id,
        operation_id, provenance_json, started_at, completed_at, rolled_back_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(execution_id) DO UPDATE SET
        status = excluded.status,
        preconditions_json = excluded.preconditions_json,
        provider_response_json = excluded.provider_response_json,
        rollback_payload_json = excluded.rollback_payload_json,
        attempts = excluded.attempts,
        error_message = excluded.error_message,
        completed_at = excluded.completed_at,
        rolled_back_at = excluded.rolled_back_at`,
      [
        exec.executionId,
        exec.workspaceId,
        exec.approvalId,
        exec.decisionId,
        exec.opportunityId,
        exec.signalId,
        exec.actionClassification,
        exec.operation,
        exec.integrationId,
        exec.provider,
        exec.targetEntityType,
        exec.targetEntityId,
        exec.status,
        exec.idempotencyKey,
        exec.lockKey,
        JSON.stringify(exec.preconditions),
        JSON.stringify(redactSecrets(exec.requestPayload)),
        exec.providerResponse ? JSON.stringify(redactSecrets(exec.providerResponse)) : null,
        exec.rollbackPayload ? JSON.stringify(redactSecrets(exec.rollbackPayload)) : null,
        exec.attempts,
        exec.maxAttempts,
        exec.timeoutMs,
        exec.errorMessage,
        exec.executedByUserId,
        exec.approvedByUserId,
        exec.traceId,
        exec.correlationId,
        exec.operationId,
        JSON.stringify(redactSecrets(exec.provenance)),
        exec.startedAt,
        exec.completedAt,
        exec.rolledBackAt,
      ]
    );
    return exec;
  }

  public listActionExecutions(
    workspaceId: string,
    filters?: { status?: string; provider?: string }
  ): ControlPlaneActionExecution[] {
    const clauses: string[] = [`workspace_id = ?`];
    const params: any[] = [workspaceId];
    if (filters?.status) {
      clauses.push(`status = ?`);
      params.push(filters.status);
    }
    if (filters?.provider) {
      clauses.push(`provider = ?`);
      params.push(filters.provider);
    }
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM action_executions WHERE ${clauses.join(' AND ')} ORDER BY started_at DESC`,
      params
    );
    return rows.map((r) => this.mapExecutionRow(r));
  }

  private mapExecutionRow(r: Record<string, any>): ControlPlaneActionExecution {
    const provenance = JSON.parse(String(r.provenance_json || '{}'));
    const ws = String(r.workspace_id);
    return {
      executionId: String(r.execution_id),
      workspaceId: ws,
      approvalId: r.approval_id ? String(r.approval_id) : null,
      decisionId: r.decision_id ? String(r.decision_id) : null,
      opportunityId: r.opportunity_id ? String(r.opportunity_id) : null,
      signalId: r.signal_id ? String(r.signal_id) : null,
      actionClassification: r.action_classification,
      operation: String(r.operation),
      integrationId: String(r.integration_id),
      provider: String(r.provider),
      targetEntityType: String(r.target_entity_type),
      targetEntityId: String(r.target_entity_id),
      status: r.status,
      idempotencyKey: String(r.idempotency_key),
      lockKey: String(r.lock_key),
      preconditions: JSON.parse(String(r.preconditions_json || '{}')),
      requestPayload: JSON.parse(String(r.request_payload_json || '{}')),
      providerResponse: r.provider_response_json
        ? JSON.parse(String(r.provider_response_json))
        : null,
      rollbackPayload: r.rollback_payload_json
        ? JSON.parse(String(r.rollback_payload_json))
        : null,
      attempts: Number(r.attempts || 1),
      maxAttempts: Number(r.max_attempts || 3),
      timeoutMs: Number(r.timeout_ms || 5000),
      errorMessage: r.error_message ? String(r.error_message) : null,
      executedByUserId: String(r.executed_by_user_id),
      approvedByUserId: r.approved_by_user_id ? String(r.approved_by_user_id) : null,
      traceId: String(r.trace_id),
      correlationId: String(r.correlation_id),
      operationId: String(r.operation_id),
      provenance,
      provenanceLabel:
        r.action_classification === 'SIMULATED_ACTION'
          ? 'SIMULATED'
          : this.resolveProvenanceLabel(ws, provenance, 'VERIFIED'),
      startedAt: String(r.started_at),
      completedAt: r.completed_at ? String(r.completed_at) : null,
      rolledBackAt: r.rolled_back_at ? String(r.rolled_back_at) : null,
    };
  }

  // ===========================================================================
  // 7. MONITORING RUNS & ALERT SUPPRESSIONS
  // ===========================================================================

  public saveMonitoringRun(run: MonitoringRunRecord): MonitoringRunRecord {
    this.db.execute(
      `INSERT INTO monitoring_runs (
        run_id, workspace_id, trigger_type, status, domains_evaluated_json,
        events_processed, signals_detected, rules_triggered,
        opportunities_detected, approvals_created, alerts_fired,
        duration_ms, trace_id, correlation_id, error_message,
        started_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        run.runId,
        run.workspaceId,
        run.triggerType,
        run.status,
        JSON.stringify(run.domainsEvaluated),
        run.eventsProcessed,
        run.signalsDetected,
        run.rulesTriggered,
        run.opportunitiesDetected,
        run.approvalsCreated,
        run.alertsFired,
        run.durationMs,
        run.traceId,
        run.correlationId,
        run.errorMessage,
        run.startedAt,
        run.completedAt,
      ]
    );
    return run;
  }

  public listMonitoringRuns(workspaceId: string, limit = 30): MonitoringRunRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM monitoring_runs WHERE workspace_id = ? ORDER BY started_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => ({
      runId: String(r.run_id),
      workspaceId: String(r.workspace_id),
      triggerType: r.trigger_type,
      status: r.status,
      domainsEvaluated: JSON.parse(String(r.domains_evaluated_json || '[]')),
      eventsProcessed: Number(r.events_processed || 0),
      signalsDetected: Number(r.signals_detected || 0),
      rulesTriggered: Number(r.rules_triggered || 0),
      opportunitiesDetected: Number(r.opportunities_detected || 0),
      approvalsCreated: Number(r.approvals_created || 0),
      alertsFired: Number(r.alerts_fired || 0),
      durationMs: Number(r.duration_ms || 1),
      traceId: String(r.trace_id),
      correlationId: String(r.correlation_id),
      errorMessage: r.error_message ? String(r.error_message) : null,
      startedAt: String(r.started_at),
      completedAt: String(r.completed_at),
    }));
  }

  public checkOrRecordAlertSuppression(params: {
    workspaceId: string;
    ruleKey: string;
    priorityLevel: AlertPriorityLevel;
    category: string;
    cooldownMinutes: number;
  }): { suppressed: boolean; suppressedCount: number } {
    const now = new Date();
    const nowIso = now.toISOString();
    const existing = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM alert_suppressions WHERE workspace_id = ? AND rule_key = ?`,
      [params.workspaceId, params.ruleKey]
    );

    if (existing) {
      const cooldownUntil = new Date(String(existing.cooldown_until));
      if (cooldownUntil.getTime() > now.getTime()) {
        const nextCount = Number(existing.suppressed_count || 0) + 1;
        this.db.execute(
          `UPDATE alert_suppressions SET suppressed_count = ?, updated_at = ? WHERE workspace_id = ? AND rule_key = ?`,
          [nextCount, nowIso, params.workspaceId, params.ruleKey]
        );
        return { suppressed: true, suppressedCount: nextCount };
      }
    }

    const nextCooldownIso = new Date(now.getTime() + params.cooldownMinutes * 60_000).toISOString();
    const suppressionId = existing
      ? String(existing.suppression_id)
      : `sup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    this.db.execute(
      `INSERT INTO alert_suppressions (
        suppression_id, workspace_id, rule_key, priority_level, category,
        cooldown_until, suppressed_count, last_fired_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
      ON CONFLICT(workspace_id, rule_key) DO UPDATE SET
        priority_level = excluded.priority_level,
        cooldown_until = excluded.cooldown_until,
        last_fired_at = excluded.last_fired_at,
        updated_at = excluded.updated_at`,
      [
        suppressionId,
        params.workspaceId,
        params.ruleKey,
        params.priorityLevel,
        params.category,
        nextCooldownIso,
        nowIso,
        nowIso,
      ]
    );
    return { suppressed: false, suppressedCount: Number(existing?.suppressed_count || 0) };
  }

  // ===========================================================================
  // 8. EXPERIMENT MEASUREMENTS & BUSINESS LEARNING
  // ===========================================================================

  public saveExperimentMeasurement(
    m: RealTimeExperimentMeasurementRecord
  ): RealTimeExperimentMeasurementRecord {
    this.db.execute(
      `INSERT INTO experiment_measurements (
        measurement_id, workspace_id, experiment_id, decision_id, signal_id,
        execution_id, hypothesis, metric_name, baseline_value, treatment_value,
        control_value, delta_value, delta_percent, sample_size,
        measurement_window_days, confidence, conclusion, limitations_json,
        promoted_to_memory, memory_id, trace_id, correlation_id,
        provenance_json, measured_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        m.measurementId,
        m.workspaceId,
        m.experimentId,
        m.decisionId,
        m.signalId,
        m.executionId,
        m.hypothesis,
        m.metricName,
        m.baselineValue,
        m.treatmentValue,
        m.controlValue,
        m.deltaValue,
        m.deltaPercent,
        m.sampleSize,
        m.measurementWindowDays,
        m.confidence,
        m.conclusion,
        JSON.stringify(m.limitations),
        m.promotedToMemory ? 1 : 0,
        m.memoryId,
        m.traceId,
        m.correlationId,
        JSON.stringify(redactSecrets(m.provenance)),
        m.measuredAt,
      ]
    );
    return m;
  }

  public listExperimentMeasurements(
    workspaceId: string,
    experimentId?: string
  ): RealTimeExperimentMeasurementRecord[] {
    const rows = experimentId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM experiment_measurements WHERE workspace_id = ? AND experiment_id = ? ORDER BY measured_at DESC`,
          [workspaceId, experimentId]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM experiment_measurements WHERE workspace_id = ? ORDER BY measured_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => {
      const provenance = JSON.parse(String(r.provenance_json || '{}'));
      const ws = String(r.workspace_id);
      return {
        measurementId: String(r.measurement_id),
        workspaceId: ws,
        experimentId: String(r.experiment_id),
        decisionId: r.decision_id ? String(r.decision_id) : null,
        signalId: r.signal_id ? String(r.signal_id) : null,
        executionId: r.execution_id ? String(r.execution_id) : null,
        hypothesis: String(r.hypothesis),
        metricName: String(r.metric_name),
        baselineValue: Number(r.baseline_value),
        treatmentValue: Number(r.treatment_value),
        controlValue: r.control_value !== null ? Number(r.control_value) : null,
        deltaValue: Number(r.delta_value),
        deltaPercent: Number(r.delta_percent),
        sampleSize: Number(r.sample_size),
        measurementWindowDays: Number(r.measurement_window_days),
        confidence: Number(r.confidence),
        conclusion: r.conclusion,
        limitations: JSON.parse(String(r.limitations_json || '[]')),
        promotedToMemory: Boolean(Number(r.promoted_to_memory)),
        memoryId: r.memory_id ? String(r.memory_id) : null,
        traceId: String(r.trace_id),
        correlationId: String(r.correlation_id),
        provenance,
        provenanceLabel: this.resolveProvenanceLabel(ws, provenance, 'VERIFIED'),
        measuredAt: String(r.measured_at),
      };
    });
  }

  public saveBusinessLearning(l: BusinessLearningRecord): BusinessLearningRecord {
    this.db.execute(
      `INSERT INTO business_learning (
        learning_id, workspace_id, pattern_type, category, title, summary,
        source_type, verification_status, confidence, signal_id, decision_id,
        opportunity_id, execution_id, experiment_id, memory_id,
        evidence_json, trace_id, correlation_id, provenance_json, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        l.learningId,
        l.workspaceId,
        l.patternType,
        l.category,
        l.title,
        l.summary,
        l.sourceType,
        l.verificationStatus,
        l.confidence,
        l.signalId,
        l.decisionId,
        l.opportunityId,
        l.executionId,
        l.experimentId,
        l.memoryId,
        JSON.stringify(redactSecrets(l.evidence)),
        l.traceId,
        l.correlationId,
        JSON.stringify(redactSecrets(l.provenance)),
        l.recordedAt,
      ]
    );
    return l;
  }

  public listBusinessLearning(workspaceId: string): BusinessLearningRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM business_learning WHERE workspace_id = ? ORDER BY recorded_at DESC`,
      [workspaceId]
    );
    return rows.map((r) => {
      const provenance = JSON.parse(String(r.provenance_json || '{}'));
      const ws = String(r.workspace_id);
      return {
        learningId: String(r.learning_id),
        workspaceId: ws,
        patternType: r.pattern_type,
        category: String(r.category),
        title: String(r.title),
        summary: String(r.summary),
        sourceType: String(r.source_type),
        verificationStatus: String(r.verification_status),
        confidence: Number(r.confidence),
        signalId: r.signal_id ? String(r.signal_id) : null,
        decisionId: r.decision_id ? String(r.decision_id) : null,
        opportunityId: r.opportunity_id ? String(r.opportunity_id) : null,
        executionId: r.execution_id ? String(r.execution_id) : null,
        experimentId: r.experiment_id ? String(r.experiment_id) : null,
        memoryId: r.memory_id ? String(r.memory_id) : null,
        evidence: JSON.parse(String(r.evidence_json || '[]')),
        traceId: String(r.trace_id),
        correlationId: String(r.correlation_id),
        provenance,
        provenanceLabel: this.resolveProvenanceLabel(ws, provenance, 'VERIFIED'),
        recordedAt: String(r.recorded_at),
      };
    });
  }
}
