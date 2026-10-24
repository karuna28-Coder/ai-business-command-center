/**
 * PHASE 3.15 — BUSINESS AUTONOMY GOVERNANCE REPOSITORY
 * SQLite persistence layer for policies, version history, approvals, emergency stops,
 * circuit breakers, daily spend tracking, and audit trails.
 */

import type { DatabaseProvider } from '../data/database';
import type {
  ActionPermissionRule,
  AgentPermissionPolicy,
  ApprovalPolicyRule,
  ApproverSignoff,
  CircuitBreakerRecord,
  DailySpendRecord,
  EmergencyStopRecord,
  FinancialLimitsPolicy,
  GovernanceActionCategory,
  GovernanceApprovalRecord,
  GovernanceAuditRecord,
  GovernanceAutonomyLevel,
  GovernanceClassification,
  GovernancePolicy,
  GovernancePolicyVersionRecord,
  IntegrationPermissionPolicy,
} from './governanceTypes';

export function getDefaultFinancialLimits(level: GovernanceAutonomyLevel): FinancialLimitsPolicy {
  switch (level) {
    case 0:
      return {
        maxCostPerActionWithoutApproval: 0,
        maxDailySpendWithoutApproval: 0,
        hardMaxCostPerAction: 20000,
        hardMaxDailySpend: 50000,
        currency: 'USD',
      };
    case 1:
      return {
        maxCostPerActionWithoutApproval: 0,
        maxDailySpendWithoutApproval: 0,
        hardMaxCostPerAction: 25000,
        hardMaxDailySpend: 60000,
        currency: 'USD',
      };
    case 2:
      return {
        maxCostPerActionWithoutApproval: 50,
        maxDailySpendWithoutApproval: 200,
        hardMaxCostPerAction: 30000,
        hardMaxDailySpend: 75000,
        currency: 'USD',
      };
    case 3:
      return {
        maxCostPerActionWithoutApproval: 500,
        maxDailySpendWithoutApproval: 2000,
        hardMaxCostPerAction: 40000,
        hardMaxDailySpend: 100000,
        currency: 'USD',
      };
    case 4:
      return {
        maxCostPerActionWithoutApproval: 2500,
        maxDailySpendWithoutApproval: 10000,
        hardMaxCostPerAction: 50000,
        hardMaxDailySpend: 150000,
        currency: 'USD',
      };
    case 5:
      return {
        maxCostPerActionWithoutApproval: 10000,
        maxDailySpendWithoutApproval: 50000,
        hardMaxCostPerAction: 100000,
        hardMaxDailySpend: 250000,
        currency: 'USD',
      };
  }
}

export const CANONICAL_BLACKLISTED_ACTIONS = [
  'delete_customer_records',
  'direct_bank_transfer',
  'wipe_database_tables',
  'drop_database',
  'exfiltrate_credentials',
  'bypass_security_sandbox',
  'disable_audit_logging',
  'unauthorized_financial_drain',
] as const;

export function getDefaultApprovalPolicies(): Record<string, ApprovalPolicyRule> {
  return {
    FINANCIAL: {
      category: 'FINANCIAL',
      requiresApproval: true,
      dualControlRequired: true,
      minApproverRole: 'reviewer',
      autoExpireMinutes: 1440,
    },
    OPERATIONAL: {
      category: 'OPERATIONAL',
      requiresApproval: false,
      dualControlRequired: false,
      minApproverRole: 'reviewer',
      autoExpireMinutes: 1440,
    },
    CUSTOMER_COMMUNICATION: {
      category: 'CUSTOMER_COMMUNICATION',
      requiresApproval: false,
      dualControlRequired: false,
      minApproverRole: 'reviewer',
      autoExpireMinutes: 720,
    },
    PRICING: {
      category: 'PRICING',
      requiresApproval: true,
      dualControlRequired: true,
      minApproverRole: 'reviewer',
      autoExpireMinutes: 1440,
    },
    INFRASTRUCTURE: {
      category: 'INFRASTRUCTURE',
      requiresApproval: true,
      dualControlRequired: false,
      minApproverRole: 'admin',
      autoExpireMinutes: 720,
    },
    MARKETING_SPEND: {
      category: 'MARKETING_SPEND',
      requiresApproval: false,
      dualControlRequired: false,
      minApproverRole: 'reviewer',
      autoExpireMinutes: 1440,
    },
    DATA_MODIFICATION: {
      category: 'DATA_MODIFICATION',
      requiresApproval: true,
      dualControlRequired: false,
      minApproverRole: 'reviewer',
      autoExpireMinutes: 1440,
    },
    SYSTEM_CONFIG: {
      category: 'SYSTEM_CONFIG',
      requiresApproval: true,
      dualControlRequired: true,
      minApproverRole: 'admin',
      autoExpireMinutes: 720,
    },
    STRATEGIC_PLAN: {
      category: 'STRATEGIC_PLAN',
      requiresApproval: true,
      dualControlRequired: false,
      minApproverRole: 'reviewer',
      autoExpireMinutes: 2880,
    },
    SIMULATION: {
      category: 'SIMULATION',
      requiresApproval: false,
      dualControlRequired: false,
      minApproverRole: 'operator',
      autoExpireMinutes: 1440,
    },
    INTERNAL_COMPUTE: {
      category: 'INTERNAL_COMPUTE',
      requiresApproval: false,
      dualControlRequired: false,
      minApproverRole: 'operator',
      autoExpireMinutes: 1440,
    },
  };
}

export function getDefaultAgentPolicies(): Record<string, AgentPermissionPolicy> {
  return {
    research: {
      agentId: 'research',
      allowedCategories: ['INTERNAL_COMPUTE', 'SIMULATION', 'STRATEGIC_PLAN'],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer', 'pricing_change'],
      canExecuteWithoutApproval: true,
      maxRiskCeiling: 0.35,
    },
    product: {
      agentId: 'product',
      allowedCategories: ['INTERNAL_COMPUTE', 'SIMULATION', 'STRATEGIC_PLAN', 'OPERATIONAL'],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer'],
      canExecuteWithoutApproval: true,
      maxRiskCeiling: 0.50,
    },
    leads: {
      agentId: 'leads',
      allowedCategories: ['INTERNAL_COMPUTE', 'OPERATIONAL', 'CUSTOMER_COMMUNICATION'],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer', 'infrastructure_reboot'],
      canExecuteWithoutApproval: true,
      maxRiskCeiling: 0.45,
    },
    content: {
      agentId: 'content',
      allowedCategories: ['INTERNAL_COMPUTE', 'OPERATIONAL', 'CUSTOMER_COMMUNICATION'],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer', 'pricing_change'],
      canExecuteWithoutApproval: true,
      maxRiskCeiling: 0.35,
    },
    ads: {
      agentId: 'ads',
      allowedCategories: ['INTERNAL_COMPUTE', 'MARKETING_SPEND', 'OPERATIONAL'],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer'],
      canExecuteWithoutApproval: false,
      maxRiskCeiling: 0.65,
    },
    sales: {
      agentId: 'sales',
      allowedCategories: ['INTERNAL_COMPUTE', 'CUSTOMER_COMMUNICATION', 'OPERATIONAL', 'PRICING'],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer'],
      canExecuteWithoutApproval: false,
      maxRiskCeiling: 0.60,
    },
    operations: {
      agentId: 'operations',
      allowedCategories: ['INTERNAL_COMPUTE', 'OPERATIONAL', 'INFRASTRUCTURE', 'DATA_MODIFICATION'],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer'],
      canExecuteWithoutApproval: false,
      maxRiskCeiling: 0.75,
    },
    auditor: {
      agentId: 'auditor',
      allowedCategories: ['INTERNAL_COMPUTE', 'SIMULATION', 'STRATEGIC_PLAN', 'SYSTEM_CONFIG'],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer'],
      canExecuteWithoutApproval: true,
      maxRiskCeiling: 0.20,
    },
    autopilot: {
      agentId: 'autopilot',
      allowedCategories: [
        'INTERNAL_COMPUTE',
        'SIMULATION',
        'OPERATIONAL',
        'MARKETING_SPEND',
        'CUSTOMER_COMMUNICATION',
        'PRICING',
      ],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer', 'wipe_database_tables'],
      canExecuteWithoutApproval: false,
      maxRiskCeiling: 0.70,
    },
    executive: {
      agentId: 'executive',
      allowedCategories: [
        'INTERNAL_COMPUTE',
        'SIMULATION',
        'STRATEGIC_PLAN',
        'OPERATIONAL',
        'FINANCIAL',
        'PRICING',
        'SYSTEM_CONFIG',
      ],
      blockedActions: ['delete_customer_records', 'direct_bank_transfer'],
      canExecuteWithoutApproval: false,
      maxRiskCeiling: 0.90,
    },
  };
}

export function getDefaultIntegrationPolicies(): Record<string, IntegrationPermissionPolicy> {
  return {
    crm: {
      integrationId: 'crm',
      allowWrite: true,
      allowedActions: ['sync_contacts', 'create_lead', 'update_deal'],
      requiresApprovalForWrite: false,
    },
    email: {
      integrationId: 'email',
      allowWrite: true,
      allowedActions: ['send_campaign', 'send_followup'],
      requiresApprovalForWrite: false,
    },
    ads: {
      integrationId: 'ads',
      allowWrite: true,
      allowedActions: ['pause_campaign', 'adjust_bid', 'launch_campaign'],
      requiresApprovalForWrite: true,
    },
    stripe: {
      integrationId: 'stripe',
      allowWrite: false,
      allowedActions: ['view_charges', 'view_subscriptions'],
      requiresApprovalForWrite: true,
    },
    analytics: {
      integrationId: 'analytics',
      allowWrite: true,
      allowedActions: ['log_event', 'query_metrics'],
      requiresApprovalForWrite: false,
    },
  };
}

export function getDefaultActionRules(): ActionPermissionRule[] {
  return [
    {
      ruleId: 'rule-fin-transfer',
      actionName: 'direct_bank_transfer',
      category: 'FINANCIAL',
      minAutonomyLevel: 5,
      maxRiskScore: 1.0,
      maxCostUsd: 0,
      isBlacklisted: true,
      description: 'Direct bank transfers are blacklisted by invariant policy',
    },
    {
      ruleId: 'rule-del-customers',
      actionName: 'delete_customer_records',
      category: 'DATA_MODIFICATION',
      minAutonomyLevel: 5,
      maxRiskScore: 1.0,
      maxCostUsd: 0,
      isBlacklisted: true,
      description: 'Deleting customer records is permanently blacklisted',
    },
    {
      ruleId: 'rule-wipe-db',
      actionName: 'wipe_database_tables',
      category: 'DATA_MODIFICATION',
      minAutonomyLevel: 5,
      maxRiskScore: 1.0,
      maxCostUsd: 0,
      isBlacklisted: true,
      description: 'Wiping database tables is strictly prohibited',
    },
    {
      ruleId: 'rule-price-change',
      actionName: 'update_subscription_pricing',
      category: 'PRICING',
      minAutonomyLevel: 4,
      maxRiskScore: 0.60,
      maxCostUsd: 5000,
      requiresDualApproval: true,
      allowedRoles: ['admin', 'reviewer'],
      description: 'Subscription pricing revisions require dual approval',
    },
    {
      ruleId: 'rule-ad-spend',
      actionName: 'increase_ad_budget',
      category: 'MARKETING_SPEND',
      minAutonomyLevel: 3,
      maxRiskScore: 0.50,
      maxCostUsd: 500,
      requiresDualApproval: false,
      allowedAgents: ['ads', 'autopilot', 'executive'],
      description: 'Ad budget changes within daily limits',
    },
    {
      ruleId: 'rule-email-broadcast',
      actionName: 'send_mass_marketing_email',
      category: 'CUSTOMER_COMMUNICATION',
      minAutonomyLevel: 3,
      maxRiskScore: 0.40,
      maxCostUsd: 200,
      allowedAgents: ['content', 'leads', 'autopilot'],
      description: 'Mass outbound marketing campaign',
    },
    {
      ruleId: 'rule-feature-flag',
      actionName: 'toggle_feature_flag',
      category: 'SYSTEM_CONFIG',
      minAutonomyLevel: 4,
      maxRiskScore: 0.50,
      maxCostUsd: 0,
      allowedRoles: ['admin', 'operator'],
      description: 'System feature flag manipulation',
    },
    {
      ruleId: 'rule-simulation-run',
      actionName: 'execute_business_simulation',
      category: 'SIMULATION',
      minAutonomyLevel: 0,
      maxRiskScore: 0.10,
      maxCostUsd: 0,
      description: 'Simulations are zero-risk read-only modeling',
    },
  ];
}

export function buildDefaultPolicy(workspaceId: string): GovernancePolicy {
  const now = new Date().toISOString();
  return {
    policyId: `pol-${workspaceId}-v1`,
    workspaceId,
    version: 1,
    name: `Default Governance Policy (${workspaceId.toUpperCase()})`,
    description: `Centralized deterministic governance policy for workspace '${workspaceId}'`,
    autonomyLevel: 2, // CONDITIONAL_DELEGATION default safe level
    rules: getDefaultActionRules(),
    financialLimits: getDefaultFinancialLimits(2),
    approvalPolicies: getDefaultApprovalPolicies(),
    agentPolicies: getDefaultAgentPolicies(),
    integrationPolicies: getDefaultIntegrationPolicies(),
    blacklistedActions: [...CANONICAL_BLACKLISTED_ACTIONS],
    status: 'ACTIVE',
    createdBy: 'system',
    createdAt: now,
    updatedAt: now,
  };
}

export class GovernanceRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public ensureDefaultPolicy(workspaceId: string): GovernancePolicy {
    const existing = this.getPolicy(workspaceId);
    if (existing) {
      return existing;
    }
    const defaultPol = buildDefaultPolicy(workspaceId);
    this.savePolicy(defaultPol, 'Initial default governance policy creation', 'system');
    return defaultPol;
  }

  public getPolicy(workspaceId: string): GovernancePolicy | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM governance_policies WHERE workspace_id = ?`,
      [workspaceId]
    );
    if (!row) return null;
    return this.mapPolicyRow(row);
  }

  public savePolicy(policy: GovernancePolicy, changeSummary: string, actorUserId: string): void {
    const now = new Date().toISOString();
    const versionId = `ver-${policy.workspaceId}-${policy.version}-${Date.now()}`;

    this.db.transaction(() => {
      // Upsert into governance_policies
      this.db.execute(
        `INSERT INTO governance_policies (
          policy_id, workspace_id, version, name, description, autonomy_level,
          rules_json, limits_json, approval_policies_json, agent_policies_json,
          integration_policies_json, blacklisted_actions_json, status, created_by,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(workspace_id) DO UPDATE SET
          version = excluded.version,
          name = excluded.name,
          description = excluded.description,
          autonomy_level = excluded.autonomy_level,
          rules_json = excluded.rules_json,
          limits_json = excluded.limits_json,
          approval_policies_json = excluded.approval_policies_json,
          agent_policies_json = excluded.agent_policies_json,
          integration_policies_json = excluded.integration_policies_json,
          blacklisted_actions_json = excluded.blacklisted_actions_json,
          status = excluded.status,
          updated_at = excluded.updated_at`,
        [
          policy.policyId,
          policy.workspaceId,
          policy.version,
          policy.name,
          policy.description,
          policy.autonomyLevel,
          JSON.stringify(policy.rules),
          JSON.stringify(policy.financialLimits),
          JSON.stringify(policy.approvalPolicies),
          JSON.stringify(policy.agentPolicies),
          JSON.stringify(policy.integrationPolicies),
          JSON.stringify(policy.blacklistedActions),
          policy.status,
          policy.createdBy,
          policy.createdAt || now,
          now,
        ]
      );

      // Record immutable policy version snapshot
      this.db.execute(
        `INSERT INTO governance_policy_versions (
          version_id, policy_id, workspace_id, version, autonomy_level,
          rules_json, limits_json, approval_policies_json, agent_policies_json,
          integration_policies_json, blacklisted_actions_json, change_summary,
          created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          versionId,
          policy.policyId,
          policy.workspaceId,
          policy.version,
          policy.autonomyLevel,
          JSON.stringify(policy.rules),
          JSON.stringify(policy.financialLimits),
          JSON.stringify(policy.approvalPolicies),
          JSON.stringify(policy.agentPolicies),
          JSON.stringify(policy.integrationPolicies),
          JSON.stringify(policy.blacklistedActions),
          changeSummary,
          actorUserId,
          now,
        ]
      );
    });
  }

  public getPolicyVersions(workspaceId: string): GovernancePolicyVersionRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM governance_policy_versions WHERE workspace_id = ? ORDER BY version DESC`,
      [workspaceId]
    );
    return rows.map((r) => ({
      versionId: String(r.version_id),
      policyId: String(r.policy_id),
      workspaceId: String(r.workspace_id),
      version: Number(r.version),
      autonomyLevel: Number(r.autonomy_level) as GovernanceAutonomyLevel,
      rules: JSON.parse(String(r.rules_json)),
      financialLimits: JSON.parse(String(r.limits_json)),
      approvalPolicies: JSON.parse(String(r.approval_policies_json)),
      agentPolicies: JSON.parse(String(r.agent_policies_json)),
      integrationPolicies: JSON.parse(String(r.integration_policies_json)),
      blacklistedActions: JSON.parse(String(r.blacklisted_actions_json)),
      changeSummary: String(r.change_summary),
      createdBy: String(r.created_by),
      createdAt: String(r.created_at),
    }));
  }

  public getPolicyVersion(workspaceId: string, version: number): GovernancePolicyVersionRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM governance_policy_versions WHERE workspace_id = ? AND version = ?`,
      [workspaceId, version]
    );
    if (!row) return null;
    return {
      versionId: String(row.version_id),
      policyId: String(row.policy_id),
      workspaceId: String(row.workspace_id),
      version: Number(row.version),
      autonomyLevel: Number(row.autonomy_level) as GovernanceAutonomyLevel,
      rules: JSON.parse(String(row.rules_json)),
      financialLimits: JSON.parse(String(row.limits_json)),
      approvalPolicies: JSON.parse(String(row.approval_policies_json)),
      agentPolicies: JSON.parse(String(row.agent_policies_json)),
      integrationPolicies: JSON.parse(String(row.integration_policies_json)),
      blacklistedActions: JSON.parse(String(row.blacklisted_actions_json)),
      changeSummary: String(row.change_summary),
      createdBy: String(row.created_by),
      createdAt: String(row.created_at),
    };
  }

  public createApproval(approval: GovernanceApprovalRecord): void {
    this.db.execute(
      `INSERT INTO governance_approvals (
        approval_id, workspace_id, action_id, action_name, action_category,
        requested_by, requesting_agent, cost_usd, risk_score, payload_json,
        status, required_approvers_count, approvers_json, rejection_reason,
        expires_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        approval.approvalId,
        approval.workspaceId,
        approval.actionId,
        approval.actionName,
        approval.actionCategory,
        approval.requestedBy,
        approval.requestingAgent || null,
        approval.costUsd,
        approval.riskScore,
        JSON.stringify(approval.payload || {}),
        approval.status,
        approval.requiredApproversCount,
        JSON.stringify(approval.approvers || []),
        approval.rejectionReason || null,
        approval.expiresAt,
        approval.createdAt,
        approval.updatedAt,
      ]
    );
  }

  public getApproval(approvalId: string): GovernanceApprovalRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM governance_approvals WHERE approval_id = ?`,
      [approvalId]
    );
    if (!row) return null;
    return this.mapApprovalRow(row);
  }

  public listApprovals(workspaceId: string, status?: string): GovernanceApprovalRecord[] {
    const rows = status
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM governance_approvals WHERE workspace_id = ? AND status = ? ORDER BY created_at DESC`,
          [workspaceId, status]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM governance_approvals WHERE workspace_id = ? ORDER BY created_at DESC`,
          [workspaceId]
        );
    return rows.map((r) => this.mapApprovalRow(r));
  }

  public updateApproval(approval: GovernanceApprovalRecord): void {
    const now = new Date().toISOString();
    this.db.execute(
      `UPDATE governance_approvals SET
        status = ?,
        required_approvers_count = ?,
        approvers_json = ?,
        rejection_reason = ?,
        updated_at = ?
      WHERE approval_id = ?`,
      [
        approval.status,
        approval.requiredApproversCount,
        JSON.stringify(approval.approvers),
        approval.rejectionReason || null,
        now,
        approval.approvalId,
      ]
    );
  }

  public recordAudit(audit: GovernanceAuditRecord): void {
    this.db.execute(
      `INSERT INTO governance_audit_records (
        audit_id, workspace_id, action_id, action_name, actor_user_id,
        actor_role, agent_id, classification, outcome, risk_score,
        cost_usd, policy_version, reason, rules_matched_json, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        audit.auditId,
        audit.workspaceId,
        audit.actionId,
        audit.actionName,
        audit.actorUserId,
        audit.actorRole,
        audit.agentId || null,
        audit.classification,
        audit.outcome,
        audit.riskScore,
        audit.costUsd,
        audit.policyVersion,
        audit.reason,
        JSON.stringify(audit.rulesMatched),
        audit.metadata ? JSON.stringify(audit.metadata) : null,
        audit.createdAt,
      ]
    );
  }

  public listAuditRecords(
    workspaceId: string,
    limit = 50,
    classification?: GovernanceClassification
  ): GovernanceAuditRecord[] {
    const rows = classification
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM governance_audit_records WHERE workspace_id = ? AND classification = ? ORDER BY created_at DESC LIMIT ?`,
          [workspaceId, classification, limit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM governance_audit_records WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
          [workspaceId, limit]
        );
    return rows.map((r) => ({
      auditId: String(r.audit_id),
      workspaceId: String(r.workspace_id),
      actionId: String(r.action_id),
      actionName: String(r.action_name),
      actorUserId: String(r.actor_user_id),
      actorRole: r.actor_role,
      agentId: r.agent_id ? String(r.agent_id) : undefined,
      classification: r.classification as GovernanceClassification,
      outcome: String(r.outcome),
      riskScore: Number(r.risk_score),
      costUsd: Number(r.cost_usd),
      policyVersion: Number(r.policy_version),
      reason: String(r.reason),
      rulesMatched: r.rules_matched_json ? JSON.parse(String(r.rules_matched_json)) : [],
      metadata: r.metadata_json ? JSON.parse(String(r.metadata_json)) : undefined,
      createdAt: String(r.created_at),
    }));
  }

  public getEmergencyStop(workspaceId: string): EmergencyStopRecord {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM governance_emergency_stops WHERE workspace_id = ?`,
      [workspaceId]
    );
    if (!row) {
      return {
        stopId: `stop-${workspaceId}-init`,
        workspaceId,
        isActive: false,
        createdAt: new Date().toISOString(),
      };
    }
    return {
      stopId: String(row.stop_id),
      workspaceId: String(row.workspace_id),
      isActive: Boolean(row.is_active),
      triggeredBy: row.triggered_by ? String(row.triggered_by) : undefined,
      triggerRole: row.trigger_role ? row.trigger_role : undefined,
      reason: row.reason ? String(row.reason) : undefined,
      createdAt: String(row.created_at),
      clearedAt: row.cleared_at ? String(row.cleared_at) : undefined,
      clearedBy: row.cleared_by ? String(row.cleared_by) : undefined,
    };
  }

  public setEmergencyStop(params: {
    workspaceId: string;
    isActive: boolean;
    triggeredBy?: string;
    triggerRole?: any;
    reason?: string;
    clearedBy?: string;
  }): EmergencyStopRecord {
    const now = new Date().toISOString();
    const stopId = `stop-${params.workspaceId}-${Date.now()}`;

    if (params.isActive) {
      this.db.execute(
        `INSERT INTO governance_emergency_stops (
          stop_id, workspace_id, is_active, triggered_by, trigger_role, reason, created_at, cleared_at, cleared_by
        ) VALUES (?, ?, 1, ?, ?, ?, ?, NULL, NULL)
        ON CONFLICT(workspace_id) DO UPDATE SET
          stop_id = excluded.stop_id,
          is_active = 1,
          triggered_by = excluded.triggered_by,
          trigger_role = excluded.trigger_role,
          reason = excluded.reason,
          created_at = excluded.created_at,
          cleared_at = NULL,
          cleared_by = NULL`,
        [
          stopId,
          params.workspaceId,
          params.triggeredBy || 'admin',
          params.triggerRole || 'admin',
          params.reason || 'Manual emergency stop triggered',
          now,
        ]
      );
    } else {
      this.db.execute(
        `INSERT INTO governance_emergency_stops (
          stop_id, workspace_id, is_active, triggered_by, trigger_role, reason, created_at, cleared_at, cleared_by
        ) VALUES (?, ?, 0, NULL, NULL, NULL, ?, ?, ?)
        ON CONFLICT(workspace_id) DO UPDATE SET
          is_active = 0,
          cleared_at = excluded.cleared_at,
          cleared_by = excluded.cleared_by`,
        [stopId, params.workspaceId, now, now, params.clearedBy || 'admin']
      );
    }
    return this.getEmergencyStop(params.workspaceId);
  }

  public getCircuitBreakers(workspaceId: string): CircuitBreakerRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM governance_circuit_breakers WHERE workspace_id = ? ORDER BY breaker_name ASC`,
      [workspaceId]
    );
    if (rows.length === 0) {
      // Seed standard breakers
      this.seedDefaultCircuitBreakers(workspaceId);
      return this.getCircuitBreakers(workspaceId);
    }
    return rows.map((r) => ({
      breakerId: String(r.breaker_id),
      workspaceId: String(r.workspace_id),
      breakerName: String(r.breaker_name),
      state: r.state as any,
      failureCount: Number(r.failure_count),
      threshold: Number(r.threshold),
      reason: r.reason ? String(r.reason) : undefined,
      lastTrippedAt: r.last_tripped_at ? String(r.last_tripped_at) : undefined,
      lastResetAt: r.last_reset_at ? String(r.last_reset_at) : undefined,
      resetBy: r.reset_by ? String(r.reset_by) : undefined,
      updatedAt: String(r.updated_at),
    }));
  }

  public seedDefaultCircuitBreakers(workspaceId: string): void {
    const now = new Date().toISOString();
    const defaults = [
      { name: 'FINANCIAL_TRANSACTIONS', threshold: 3 },
      { name: 'CUSTOMER_MESSAGING', threshold: 5 },
      { name: 'INFRASTRUCTURE_OPS', threshold: 3 },
      { name: 'AUTONOMOUS_EXPERIMENTS', threshold: 4 },
      { name: 'GLOBAL_EXECUTION', threshold: 5 },
    ];
    for (const d of defaults) {
      this.db.execute(
        `INSERT OR IGNORE INTO governance_circuit_breakers (
          breaker_id, workspace_id, breaker_name, state, failure_count, threshold, reason, updated_at
        ) VALUES (?, ?, ?, 'CLOSED', 0, ?, 'Normal operating conditions', ?)`,
        [`cb-${workspaceId}-${d.name.toLowerCase()}`, workspaceId, d.name, d.threshold, now]
      );
    }
  }

  public getCircuitBreaker(workspaceId: string, breakerName: string): CircuitBreakerRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM governance_circuit_breakers WHERE workspace_id = ? AND breaker_name = ?`,
      [workspaceId, breakerName]
    );
    if (!row) {
      this.seedDefaultCircuitBreakers(workspaceId);
      const reQuery = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM governance_circuit_breakers WHERE workspace_id = ? AND breaker_name = ?`,
        [workspaceId, breakerName]
      );
      if (!reQuery) return null;
      return this.mapBreakerRow(reQuery);
    }
    return this.mapBreakerRow(row);
  }

  public upsertCircuitBreaker(record: CircuitBreakerRecord): void {
    const now = new Date().toISOString();
    this.db.execute(
      `INSERT INTO governance_circuit_breakers (
        breaker_id, workspace_id, breaker_name, state, failure_count, threshold, reason,
        last_tripped_at, last_reset_at, reset_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, breaker_name) DO UPDATE SET
        state = excluded.state,
        failure_count = excluded.failure_count,
        threshold = excluded.threshold,
        reason = excluded.reason,
        last_tripped_at = excluded.last_tripped_at,
        last_reset_at = excluded.last_reset_at,
        reset_by = excluded.reset_by,
        updated_at = excluded.updated_at`,
      [
        record.breakerId,
        record.workspaceId,
        record.breakerName,
        record.state,
        record.failureCount,
        record.threshold,
        record.reason || null,
        record.lastTrippedAt || null,
        record.lastResetAt || null,
        record.resetBy || null,
        now,
      ]
    );
  }

  public getDailySpend(workspaceId: string, dateBucket?: string): DailySpendRecord {
    const bucket = dateBucket || new Date().toISOString().slice(0, 10);
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM governance_daily_spend WHERE workspace_id = ? AND date_bucket = ?`,
      [workspaceId, bucket]
    );
    if (!row) {
      return {
        recordId: `spend-${workspaceId}-${bucket}`,
        workspaceId,
        dateBucket: bucket,
        totalSpend: 0,
        actionCount: 0,
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      recordId: String(row.record_id),
      workspaceId: String(row.workspace_id),
      dateBucket: String(row.date_bucket),
      totalSpend: Number(row.total_spend),
      actionCount: Number(row.action_count),
      updatedAt: String(row.updated_at),
    };
  }

  public incrementDailySpend(workspaceId: string, amount: number, dateBucket?: string): DailySpendRecord {
    const bucket = dateBucket || new Date().toISOString().slice(0, 10);
    const recordId = `spend-${workspaceId}-${bucket}`;
    const now = new Date().toISOString();

    this.db.execute(
      `INSERT INTO governance_daily_spend (
        record_id, workspace_id, date_bucket, total_spend, action_count, updated_at
      ) VALUES (?, ?, ?, ?, 1, ?)
      ON CONFLICT(workspace_id, date_bucket) DO UPDATE SET
        total_spend = total_spend + excluded.total_spend,
        action_count = action_count + 1,
        updated_at = excluded.updated_at`,
      [recordId, workspaceId, bucket, amount, now]
    );
    return this.getDailySpend(workspaceId, bucket);
  }

  private mapPolicyRow(row: Record<string, any>): GovernancePolicy {
    return {
      policyId: String(row.policy_id),
      workspaceId: String(row.workspace_id),
      version: Number(row.version),
      name: String(row.name),
      description: String(row.description),
      autonomyLevel: Number(row.autonomy_level) as GovernanceAutonomyLevel,
      rules: JSON.parse(String(row.rules_json)),
      financialLimits: JSON.parse(String(row.limits_json)),
      approvalPolicies: JSON.parse(String(row.approval_policies_json)),
      agentPolicies: JSON.parse(String(row.agent_policies_json)),
      integrationPolicies: JSON.parse(String(row.integration_policies_json)),
      blacklistedActions: JSON.parse(String(row.blacklisted_actions_json)),
      status: row.status as any,
      createdBy: String(row.created_by),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private mapApprovalRow(row: Record<string, any>): GovernanceApprovalRecord {
    return {
      approvalId: String(row.approval_id),
      workspaceId: String(row.workspace_id),
      actionId: String(row.action_id),
      actionName: String(row.action_name),
      actionCategory: row.action_category as GovernanceActionCategory,
      requestedBy: String(row.requested_by),
      requestingAgent: row.requesting_agent ? String(row.requesting_agent) : undefined,
      costUsd: Number(row.cost_usd),
      riskScore: Number(row.risk_score),
      payload: row.payload_json ? JSON.parse(String(row.payload_json)) : {},
      status: row.status as any,
      requiredApproversCount: Number(row.required_approvers_count),
      approvers: row.approvers_json ? JSON.parse(String(row.approvers_json)) : [],
      rejectionReason: row.rejection_reason ? String(row.rejection_reason) : undefined,
      expiresAt: String(row.expires_at),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private mapBreakerRow(row: Record<string, any>): CircuitBreakerRecord {
    return {
      breakerId: String(row.breaker_id),
      workspaceId: String(row.workspace_id),
      breakerName: String(row.breaker_name),
      state: row.state as any,
      failureCount: Number(row.failure_count),
      threshold: Number(row.threshold),
      reason: row.reason ? String(row.reason) : undefined,
      lastTrippedAt: row.last_tripped_at ? String(row.last_tripped_at) : undefined,
      lastResetAt: row.last_reset_at ? String(row.last_reset_at) : undefined,
      resetBy: row.reset_by ? String(row.reset_by) : undefined,
      updatedAt: String(row.updated_at),
    };
  }
}
