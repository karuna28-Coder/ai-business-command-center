/**
 * STAGE 2.12 & 2.13 — VERSIONED DATABASE MIGRATIONS & COMPOSITE PERFORMANCE INDEXES
 */

import type { DatabaseProvider } from '../database';
import { DataLayerError } from '../database';
import type { AppliedMigrationRecord, DatabaseMigration, MigrationStatusReport } from '../dataTypes';

export const CANONICAL_MIGRATIONS: DatabaseMigration[] = [
  {
    version: 1,
    name: '001_core_identity_and_workspaces',
    checksum: 'chk_001_v1',
    upSql: [
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        workspace_type TEXT NOT NULL CHECK (workspace_type IN ('real', 'demo', 'demo_eval_sandbox')),
        owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS workspace_members (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'operator', 'viewer')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(workspace_id, user_id)
      );`,
      `CREATE TABLE IF NOT EXISTS idempotency_keys (
        idempotency_key TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        operation TEXT NOT NULL,
        request_hash TEXT NOT NULL,
        response_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        PRIMARY KEY (idempotency_key, workspace_id, operation)
      );`,
      `CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON workspace_members(user_id);`,
      `CREATE INDEX IF NOT EXISTS idx_workspace_members_ws ON workspace_members(workspace_id);`,
    ],
    downSql: [
      `DROP TABLE IF EXISTS idempotency_keys;`,
      `DROP TABLE IF EXISTS workspace_members;`,
      `DROP TABLE IF EXISTS workspaces;`,
      `DROP TABLE IF EXISTS users;`,
    ],
  },
  {
    version: 2,
    name: '002_domain_entities_and_workflows',
    checksum: 'chk_001_v2',
    upSql: [
      `CREATE TABLE IF NOT EXISTS business_states (
        workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        schema_version INTEGER NOT NULL DEFAULT 6,
        is_demo_mode INTEGER NOT NULL DEFAULT 0 CHECK (is_demo_mode IN (0, 1)),
        state_json TEXT NOT NULL,
        updated_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS workflow_executions (
        workflow_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        current_stage TEXT,
        status TEXT NOT NULL CHECK (status IN ('idle', 'running', 'awaiting_approval', 'completed', 'failed', 'degraded')),
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        execution_history_json TEXT NOT NULL DEFAULT '[]',
        failure_classification TEXT,
        fallback_status INTEGER NOT NULL DEFAULT 0 CHECK (fallback_status IN (0, 1)),
        approval_status_json TEXT NOT NULL DEFAULT '{}',
        invalidation_info_json TEXT NOT NULL DEFAULT '[]',
        tool_execution_refs_json TEXT NOT NULL DEFAULT '[]',
        validation_metadata_json TEXT NOT NULL DEFAULT '{}',
        recovery_refs_json TEXT NOT NULL DEFAULT '[]',
        started_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS workflow_approvals (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        workflow_id TEXT REFERENCES workflow_executions(workflow_id) ON DELETE SET NULL,
        stage TEXT NOT NULL CHECK (stage IN ('research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor')),
        status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'needs_revision')),
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        approved_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        notes TEXT,
        invalidated_downstream_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(workspace_id, stage)
      );`,
      `CREATE TABLE IF NOT EXISTS leads (
        id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        company_name TEXT NOT NULL,
        status TEXT NOT NULL,
        provenance TEXT NOT NULL,
        is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        lead_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (workspace_id, id)
      );`,
      `CREATE TABLE IF NOT EXISTS tasks (
        id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done')),
        priority TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        task_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (workspace_id, id)
      );`,
      `CREATE TABLE IF NOT EXISTS experiments (
        id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        decision TEXT,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        experiment_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (workspace_id, id)
      );`,
      `CREATE TABLE IF NOT EXISTS decisions (
        id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        decision TEXT NOT NULL,
        status TEXT NOT NULL,
        confirmed_by_user INTEGER NOT NULL DEFAULT 0 CHECK (confirmed_by_user IN (0, 1)),
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        decision_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (workspace_id, id)
      );`,
      `CREATE INDEX IF NOT EXISTS idx_workflows_ws_status ON workflow_executions(workspace_id, status, updated_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_approvals_ws_stage ON workflow_approvals(workspace_id, stage);`,
      `CREATE INDEX IF NOT EXISTS idx_leads_ws_status ON leads(workspace_id, status, created_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_tasks_ws_status ON tasks(workspace_id, status, created_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_experiments_ws_status ON experiments(workspace_id, status, created_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_decisions_ws_status ON decisions(workspace_id, status, created_at DESC);`,
    ],
    downSql: [
      `DROP TABLE IF EXISTS decisions;`,
      `DROP TABLE IF EXISTS experiments;`,
      `DROP TABLE IF EXISTS tasks;`,
      `DROP TABLE IF EXISTS leads;`,
      `DROP TABLE IF EXISTS workflow_approvals;`,
      `DROP TABLE IF EXISTS workflow_executions;`,
      `DROP TABLE IF EXISTS business_states;`,
    ],
  },
  {
    version: 3,
    name: '003_ai_subsystems_and_telemetry',
    checksum: 'chk_001_v3',
    upSql: [
      `CREATE TABLE IF NOT EXISTS memory_items (
        memory_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        memory_type TEXT NOT NULL CHECK (memory_type IN ('working', 'episodic', 'semantic', 'procedural')),
        scope TEXT NOT NULL CHECK (scope IN ('session', 'workspace', 'agent', 'shared_team')),
        category TEXT NOT NULL,
        provenance TEXT NOT NULL,
        verification_status TEXT NOT NULL CHECK (verification_status IN ('VERIFIED', 'UNVERIFIED', 'NEEDS_REVIEW', 'QUARANTINED', 'SUPERSEDED')),
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        summary TEXT NOT NULL,
        confidence_score REAL NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
        source_agent_id TEXT,
        supersedes_memory_id TEXT,
        superseded_by_memory_id TEXT,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        expires_at TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS rag_documents (
        document_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        source_type TEXT NOT NULL,
        status TEXT NOT NULL,
        ingestion_status TEXT NOT NULL CHECK (ingestion_status IN ('INGESTED', 'FAILED', 'QUARANTINED')),
        indexing_state TEXT NOT NULL CHECK (indexing_state IN ('INDEXED', 'PENDING', 'SKIPPED')),
        chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (chunk_count >= 0),
        content_hash TEXT NOT NULL,
        provenance TEXT NOT NULL,
        is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS rag_chunks (
        chunk_id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL REFERENCES rag_documents(document_id) ON DELETE CASCADE,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
        content_preview TEXT NOT NULL,
        token_estimate INTEGER NOT NULL DEFAULT 0,
        sanitized INTEGER NOT NULL DEFAULT 1 CHECK (sanitized IN (0, 1)),
        injection_flagged INTEGER NOT NULL DEFAULT 0 CHECK (injection_flagged IN (0, 1)),
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        UNIQUE(document_id, chunk_index)
      );`,
      `CREATE TABLE IF NOT EXISTS evaluation_runs (
        evaluation_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE CHECK (workspace_id = 'demo_eval_sandbox'),
        dataset_version TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        overall_score REAL NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
        passed INTEGER NOT NULL CHECK (passed IN (0, 1)),
        deterministic_metrics_json TEXT NOT NULL DEFAULT '{}',
        llm_judge_result_json TEXT,
        regression_comparison_json TEXT,
        security_result_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS evaluation_cases (
        case_record_id TEXT PRIMARY KEY,
        evaluation_id TEXT NOT NULL REFERENCES evaluation_runs(evaluation_id) ON DELETE CASCADE,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE CHECK (workspace_id = 'demo_eval_sandbox'),
        case_id TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        score REAL NOT NULL CHECK (score >= 0 AND score <= 100),
        passed INTEGER NOT NULL CHECK (passed IN (0, 1)),
        details_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS observability_traces (
        trace_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        agent_id TEXT,
        operation_name TEXT NOT NULL,
        status TEXT NOT NULL,
        duration_ms REAL NOT NULL DEFAULT 0,
        provenance TEXT,
        is_fallback INTEGER NOT NULL DEFAULT 0 CHECK (is_fallback IN (0, 1)),
        error_message TEXT,
        spans_summary_json TEXT NOT NULL DEFAULT '[]',
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS security_audit_events (
        event_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        action TEXT NOT NULL,
        resource_type TEXT NOT NULL,
        resource_id TEXT,
        outcome TEXT NOT NULL CHECK (outcome IN ('ALLOW', 'DENY', 'ERROR')),
        reason TEXT NOT NULL,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS recovery_events (
        operation_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        agent_id TEXT,
        domain TEXT NOT NULL,
        operation_name TEXT NOT NULL,
        attempt_count INTEGER NOT NULL CHECK (attempt_count >= 1),
        retry_count INTEGER NOT NULL CHECK (retry_count >= 0),
        failure_classification TEXT,
        recovery_action TEXT NOT NULL,
        final_status TEXT NOT NULL,
        duration_ms REAL NOT NULL DEFAULT 0,
        circuit_state_after TEXT NOT NULL,
        error_summary TEXT,
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_memory_ws_scope_cat ON memory_items(workspace_id, scope, category, is_active, created_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_rag_docs_ws_status ON rag_documents(workspace_id, status, created_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_rag_docs_ws_hash ON rag_documents(workspace_id, content_hash);`,
      `CREATE INDEX IF NOT EXISTS idx_rag_chunks_doc ON rag_chunks(document_id, chunk_index);`,
      `CREATE INDEX IF NOT EXISTS idx_eval_runs_ws_agent ON evaluation_runs(workspace_id, agent_id, created_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_obs_traces_ws_started ON observability_traces(workspace_id, started_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_audit_ws_created ON security_audit_events(workspace_id, created_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_recovery_ws_created ON recovery_events(workspace_id, created_at DESC);`,
    ],
    downSql: [
      `DROP TABLE IF EXISTS recovery_events;`,
      `DROP TABLE IF EXISTS security_audit_events;`,
      `DROP TABLE IF EXISTS observability_traces;`,
      `DROP TABLE IF EXISTS evaluation_cases;`,
      `DROP TABLE IF EXISTS evaluation_runs;`,
      `DROP TABLE IF EXISTS rag_chunks;`,
      `DROP TABLE IF EXISTS rag_documents;`,
      `DROP TABLE IF EXISTS memory_items;`,
    ],
  },
  {
    version: 4,
    name: '004_sre_monitoring_and_incidents',
    checksum: 'chk_001_v4',
    upSql: [
      `CREATE TABLE IF NOT EXISTS sre_slo_definitions (
        slo_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        sli_key TEXT NOT NULL,
        name TEXT NOT NULL,
        target REAL NOT NULL,
        comparison TEXT NOT NULL CHECK (comparison IN ('GTE', 'LTE')),
        window_minutes INTEGER NOT NULL CHECK (window_minutes >= 1),
        warning_burn_rate REAL NOT NULL DEFAULT 2.0,
        critical_burn_rate REAL NOT NULL DEFAULT 5.0,
        enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        updated_by_user_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (workspace_id, slo_id)
      );`,
      `CREATE TABLE IF NOT EXISTS sre_alert_rules (
        rule_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('P0', 'P1', 'P2', 'P3')),
        service TEXT NOT NULL,
        condition_type TEXT NOT NULL,
        threshold REAL NOT NULL,
        comparison TEXT NOT NULL CHECK (comparison IN ('GT', 'GTE', 'LT', 'LTE', 'EQ')),
        cooldown_seconds INTEGER NOT NULL DEFAULT 60,
        enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        runbook_id TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (workspace_id, rule_id)
      );`,
      `CREATE TABLE IF NOT EXISTS sre_alert_events (
        alert_id TEXT PRIMARY KEY,
        rule_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        severity TEXT NOT NULL CHECK (severity IN ('P0', 'P1', 'P2', 'P3')),
        status TEXT NOT NULL CHECK (status IN ('FIRING', 'ACKNOWLEDGED', 'RESOLVED', 'SUPPRESSED')),
        service TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        observed_value REAL NOT NULL,
        threshold REAL NOT NULL,
        correlation_key TEXT NOT NULL,
        root_cause_alert_id TEXT,
        trace_id TEXT,
        operation_id TEXT,
        runbook_id TEXT NOT NULL,
        data_classification TEXT NOT NULL CHECK (data_classification IN ('OBSERVED', 'DEMO', 'SIMULATED')),
        acknowledged_by TEXT,
        acknowledged_at TEXT,
        resolved_by TEXT,
        resolved_at TEXT,
        suppressed_by_maintenance_id TEXT,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        fired_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS sre_incidents (
        incident_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('P0', 'P1', 'P2', 'P3')),
        status TEXT NOT NULL CHECK (status IN ('DETECTED', 'TRIAGED', 'INVESTIGATING', 'MITIGATING', 'MONITORING', 'RESOLVED', 'POSTMORTEM_REQUIRED', 'CLOSED')),
        owner_user_id TEXT NOT NULL,
        affected_services_json TEXT NOT NULL DEFAULT '[]',
        linked_alert_ids_json TEXT NOT NULL DEFAULT '[]',
        linked_trace_ids_json TEXT NOT NULL DEFAULT '[]',
        linked_recovery_ids_json TEXT NOT NULL DEFAULT '[]',
        mitigation_actions_json TEXT NOT NULL DEFAULT '[]',
        resolution_summary TEXT,
        data_classification TEXT NOT NULL CHECK (data_classification IN ('OBSERVED', 'DEMO', 'SIMULATED')),
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        started_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        resolved_at TEXT,
        closed_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS sre_incident_timeline (
        entry_id TEXT PRIMARY KEY,
        incident_id TEXT NOT NULL REFERENCES sre_incidents(incident_id) ON DELETE CASCADE,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        actor TEXT NOT NULL,
        source TEXT NOT NULL,
        message TEXT NOT NULL,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS sre_maintenance_windows (
        maintenance_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        reason TEXT NOT NULL,
        affected_services_json TEXT NOT NULL DEFAULT '[]',
        suppress_severities_json TEXT NOT NULL DEFAULT '["P2","P3"]',
        status TEXT NOT NULL CHECK (status IN ('SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED')),
        created_by_user_id TEXT NOT NULL,
        starts_at TEXT NOT NULL,
        ends_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS sre_postmortems (
        postmortem_id TEXT PRIMARY KEY,
        incident_id TEXT NOT NULL REFERENCES sre_incidents(incident_id) ON DELETE CASCADE,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        incident_summary TEXT NOT NULL,
        impact TEXT NOT NULL,
        root_cause TEXT NOT NULL,
        contributing_factors_json TEXT NOT NULL DEFAULT '[]',
        detection_summary TEXT NOT NULL,
        mitigation_summary TEXT NOT NULL,
        resolution_summary TEXT NOT NULL,
        corrective_actions_json TEXT NOT NULL DEFAULT '[]',
        prevention_plan TEXT NOT NULL,
        owner_user_id TEXT NOT NULL,
        follow_up_date TEXT NOT NULL,
        timeline_snapshot_json TEXT NOT NULL DEFAULT '[]',
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS sre_configurations (
        workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
        config_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        updated_by_user_id TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_sre_alerts_ws_status ON sre_alert_events(workspace_id, status, fired_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_sre_incidents_ws_status ON sre_incidents(workspace_id, status, started_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_sre_timeline_incident ON sre_incident_timeline(incident_id, created_at ASC);`,
      `CREATE INDEX IF NOT EXISTS idx_sre_maint_ws_status ON sre_maintenance_windows(workspace_id, status, starts_at ASC);`,
    ],
    downSql: [
      `DROP TABLE IF EXISTS sre_configurations;`,
      `DROP TABLE IF EXISTS sre_postmortems;`,
      `DROP TABLE IF EXISTS sre_maintenance_windows;`,
      `DROP TABLE IF EXISTS sre_incident_timeline;`,
      `DROP TABLE IF EXISTS sre_incidents;`,
      `DROP TABLE IF EXISTS sre_alert_events;`,
      `DROP TABLE IF EXISTS sre_alert_rules;`,
      `DROP TABLE IF EXISTS sre_slo_definitions;`,
    ],
  },
  {
    version: 6,
    name: '006_event_driven_architecture',
    checksum: 'chk_001_v6',
    upSql: [
      `CREATE TABLE IF NOT EXISTS event_outbox (
        outbox_id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL UNIQUE,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        event_version INTEGER NOT NULL DEFAULT 2 CHECK (event_version >= 1),
        schema_version INTEGER NOT NULL DEFAULT 2 CHECK (schema_version >= 1),
        ordering_key TEXT NOT NULL,
        partition_key TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('PENDING', 'LEASED', 'PUBLISHED', 'RETRY_WAIT', 'DEAD_LETTERED')),
        attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
        max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
        next_retry_at TEXT NOT NULL,
        lease_owner_node_id TEXT,
        lease_fencing_token INTEGER NOT NULL DEFAULT 0,
        lease_expires_at TEXT,
        last_error TEXT,
        envelope_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        published_at TEXT,
        UNIQUE(workspace_id, idempotency_key)
      );`,
      `CREATE TABLE IF NOT EXISTS event_delivery (
        delivery_id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        event_version INTEGER NOT NULL DEFAULT 2,
        ordering_key TEXT NOT NULL,
        partition_key TEXT NOT NULL,
        partition_offset INTEGER NOT NULL DEFAULT 1,
        delivery_status TEXT NOT NULL CHECK (delivery_status IN ('PENDING', 'IN_FLIGHT', 'ACKNOWLEDGED', 'REJECTED', 'RETRYING', 'DEAD_LETTERED')),
        producer_node_id TEXT NOT NULL,
        publish_latency_ms INTEGER NOT NULL DEFAULT 1,
        envelope_json TEXT NOT NULL,
        published_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(workspace_id, event_id)
      );`,
      `CREATE TABLE IF NOT EXISTS event_processing (
        processing_key TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        consumer_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        event_version INTEGER NOT NULL DEFAULT 2,
        ordering_key TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('LEASED', 'COMPLETED', 'RETRY_WAIT', 'DEAD_LETTERED')),
        attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
        max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
        worker_node_id TEXT NOT NULL,
        fencing_token INTEGER NOT NULL DEFAULT 0,
        lease_expires_at TEXT,
        processing_latency_ms INTEGER NOT NULL DEFAULT 0,
        result_json TEXT,
        last_error TEXT,
        started_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT,
        UNIQUE(event_id, consumer_id, event_version)
      );`,
      `CREATE TABLE IF NOT EXISTS dead_letter_events (
        dead_letter_id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        consumer_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        event_version INTEGER NOT NULL DEFAULT 2,
        ordering_key TEXT NOT NULL,
        failure_stage TEXT NOT NULL CHECK (failure_stage IN ('OUTBOX_PUBLISH', 'CONSUMER_EXECUTION', 'SCHEMA_VERSION_INCOMPATIBLE')),
        attempts_made INTEGER NOT NULL DEFAULT 1,
        reason TEXT NOT NULL,
        last_error TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('QUARANTINED', 'REPLAYED', 'DISCARDED')),
        envelope_json TEXT NOT NULL,
        failed_at TEXT NOT NULL,
        replayed_at TEXT,
        discarded_at TEXT,
        resolved_by_user_id TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS event_subscriptions (
        subscription_id TEXT PRIMARY KEY,
        consumer_id TEXT NOT NULL UNIQUE,
        consumer_name TEXT NOT NULL,
        workspace_id TEXT,
        event_types_json TEXT NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('ACTIVE', 'PAUSED', 'DRAINING', 'FAILED')),
        concurrency_limit INTEGER NOT NULL DEFAULT 4,
        retry_policy_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS event_offsets (
        consumer_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        partition_key TEXT NOT NULL,
        last_processed_offset INTEGER NOT NULL DEFAULT 0,
        last_processed_event_id TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (consumer_id, workspace_id, partition_key)
      );`,
      `CREATE INDEX IF NOT EXISTS idx_event_outbox_status_retry ON event_outbox(workspace_id, status, next_retry_at ASC, created_at ASC);`,
      `CREATE INDEX IF NOT EXISTS idx_event_outbox_ordering ON event_outbox(workspace_id, ordering_key, created_at ASC);`,
      `CREATE INDEX IF NOT EXISTS idx_event_delivery_ws_offset ON event_delivery(workspace_id, partition_key, partition_offset ASC);`,
      `CREATE INDEX IF NOT EXISTS idx_event_processing_ws_status ON event_processing(workspace_id, consumer_id, status, updated_at DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_dead_letter_ws_status ON dead_letter_events(workspace_id, status, failed_at DESC);`,
    ],
    downSql: [
      `DROP TABLE IF EXISTS event_offsets;`,
      `DROP TABLE IF EXISTS event_subscriptions;`,
      `DROP TABLE IF EXISTS dead_letter_events;`,
      `DROP TABLE IF EXISTS event_processing;`,
      `DROP TABLE IF EXISTS event_delivery;`,
      `DROP TABLE IF EXISTS event_outbox;`,
    ],
  },
];

export class MigrationRunner {
  private readonly db: DatabaseProvider;
  private readonly migrations: DatabaseMigration[];

  constructor(db: DatabaseProvider, customMigrations?: DatabaseMigration[]) {
    this.db = db;
    this.migrations = [...(customMigrations || CANONICAL_MIGRATIONS)].sort(
      (a, b) => a.version - b.version
    );
    this.ensureMigrationsTable();
  }

  private ensureMigrationsTable(): void {
    this.db.execute(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        checksum TEXT NOT NULL,
        applied_at TEXT NOT NULL,
        execution_ms INTEGER NOT NULL DEFAULT 0
      );
    `);
  }

  public getStatus(): MigrationStatusReport {
    this.ensureMigrationsTable();
    const rows = this.db.query<{
      version: number;
      name: string;
      checksum: string;
      applied_at: string;
      execution_ms: number;
    }>(`SELECT version, name, checksum, applied_at, execution_ms FROM schema_migrations ORDER BY version ASC`);

    const appliedMap = new Map<number, AppliedMigrationRecord>();
    for (const r of rows) {
      appliedMap.set(Number(r.version), {
        version: Number(r.version),
        name: r.name,
        checksum: r.checksum,
        appliedAt: r.applied_at,
        executionMs: Number(r.execution_ms),
      });
    }

    const pendingMigrations: Array<{ version: number; name: string; checksum: string }> = [];
    for (const m of this.migrations) {
      const existing = appliedMap.get(m.version);
      if (!existing) {
        pendingMigrations.push({ version: m.version, name: m.name, checksum: m.checksum });
      } else if (existing.checksum !== m.checksum) {
        throw new DataLayerError(
          'MIGRATION_CHECKSUM_MISMATCH',
          `Migration v${m.version} (${m.name}) checksum mismatch: expected ${existing.checksum}, found ${m.checksum}`
        );
      }
    }

    const appliedList = Array.from(appliedMap.values());
    const currentVersion =
      appliedList.length > 0 ? appliedList[appliedList.length - 1].version : 0;

    return {
      currentVersion,
      appliedCount: appliedList.length,
      pendingCount: pendingMigrations.length,
      appliedMigrations: appliedList,
      pendingMigrations,
    };
  }

  public migrateUp(targetVersion?: number): MigrationStatusReport {
    const status = this.getStatus();
    const appliedVersions = new Set(status.appliedMigrations.map((m) => m.version));

    for (const migration of this.migrations) {
      if (targetVersion !== undefined && migration.version > targetVersion) {
        break;
      }
      if (appliedVersions.has(migration.version)) {
        continue;
      }

      const startMs = Date.now();
      this.db.beginTransaction();
      try {
        for (const stmt of migration.upSql) {
          this.db.execute(stmt);
        }
        const elapsed = Math.max(1, Date.now() - startMs);
        this.db.execute(
          `INSERT INTO schema_migrations (version, name, checksum, applied_at, execution_ms)
           VALUES (?, ?, ?, ?, ?)`,
          [
            migration.version,
            migration.name,
            migration.checksum,
            new Date().toISOString(),
            elapsed,
          ]
        );
        this.db.commitTransaction();
      } catch (err: any) {
        this.db.rollbackTransaction();
        throw new DataLayerError(
          'MIGRATION_EXECUTION_FAILED',
          `Migration v${migration.version} (${migration.name}) failed and was rolled back: ${err?.message || err}`
        );
      }
    }

    return this.getStatus();
  }

  public rollbackLast(steps = 1): MigrationStatusReport {
    const count = Math.max(1, steps);
    for (let i = 0; i < count; i++) {
      const status = this.getStatus();
      if (status.appliedMigrations.length === 0) {
        break;
      }
      const lastApplied = status.appliedMigrations[status.appliedMigrations.length - 1];
      const migrationDef = this.migrations.find((m) => m.version === lastApplied.version);
      if (!migrationDef) {
        throw new DataLayerError(
          'MIGRATION_DEFINITION_MISSING',
          `Cannot rollback migration v${lastApplied.version}: definition not found.`
        );
      }

      this.db.beginTransaction();
      try {
        for (const stmt of migrationDef.downSql) {
          this.db.execute(stmt);
        }
        this.db.execute(`DELETE FROM schema_migrations WHERE version = ?`, [lastApplied.version]);
        this.db.commitTransaction();
      } catch (err: any) {
        this.db.rollbackTransaction();
        throw new DataLayerError(
          'MIGRATION_ROLLBACK_FAILED',
          `Rollback of v${lastApplied.version} failed: ${err?.message || err}`
        );
      }
    }
    return this.getStatus();
  }
}
