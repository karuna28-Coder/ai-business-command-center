/**
 * STAGE 2.11 — SECURITY & RBAC SERVICE
 */

import type { DatabaseProvider } from '../data/database';
import { getDefaultPersistenceService } from '../data/persistenceLayer';
import type {
  AuthorizationDecision,
  PermissionAction,
  SecurityAuditEntry,
  SecurityPrincipal,
  UserRole,
} from './securityTypes';

export const ROLE_PERMISSIONS: Record<UserRole, ReadonlyArray<PermissionAction>> = {
  admin: [
    'workflow:execute',
    'workflow:approve',
    'workflow:reject',
    'state:read',
    'state:write',
    'rag:ingest',
    'rag:query',
    'memory:read',
    'memory:write',
    'events:publish',
    'events:manage',
    'sre:manage',
    'cluster:manage',
    'integrations:read',
    'integrations:connect',
    'integrations:sync',
    'integrations:write_approve',
    'execution:read',
    'execution:propose',
    'execution:approve',
    'execution:run',
    'execution:measure',
    'execution:evaluate',
    'decision:read',
    'decision:analyze',
    'decision:propose',
    'decision:approve',
    'decision:convert',
    'control_plane:read',
    'control_plane:evaluate',
    'control_plane:rules',
    'control_plane:approve',
    'control_plane:execute',
    'control_plane:replay',
    'strategy:read',
    'strategy:create',
    'strategy:simulate',
    'strategy:approve',
    'strategy:execute',
    'strategy:replan',
    'growth:read',
    'growth:objectives',
    'growth:optimize',
    'growth:experiments',
    'growth:guardrails',
    'growth:autonomy',
    'growth:approve',
    'revenue:read',
    'revenue:analyze',
    'revenue:forecast',
    'revenue:propose',
    'revenue:approve',
    'revenue:execute',
    'customer:read',
    'customer:analyze',
    'customer:segment',
    'customer:forecast',
    'customer:propose',
    'customer:approve',
    'customer:execute',
    'marketing:read',
    'marketing:analyze',
    'marketing:propose',
    'marketing:approve',
    'marketing:execute',
    'sales:read',
    'sales:analyze',
    'sales:propose',
    'sales:approve',
    'sales:execute',
    'graph:read',
    'graph:query',
    'graph:diagnose',
    'graph:audit',
    'simulation:read',
    'simulation:run',
    'simulation:compare',
    'simulation:propose',
    'simulation:audit',
    'autopilot:read',
    'autopilot:policy',
    'autopilot:trigger',
    'autopilot:propose',
    'autopilot:approve',
    'autopilot:execute',
    'executive:read',
    'executive:briefing',
    'executive:decide',
    'executive:alert',
    'executive:copilot',
    'governance:read',
    'governance:policy',
    'governance:evaluate',
    'governance:approve',
    'governance:override',
    'governance:emergency_stop',
    'governance:circuit_breaker',
    'governance:audit',
    'os:read',
    'os:cycle',
    'os:recover',
    'os:audit',
    'intelligence:read',
    'intelligence:decompose',
    'intelligence:coordinate',
    'intelligence:reason',
    'predictive:read',
    'predictive:forecast',
    'collaboration:read',
    'collaboration:audit',
    'predictive:backtest',
    'predictive:integrate',
    'collaboration:read',
    'collaboration:execute',
    'collaboration:resolve',
    'collaboration:audit',
    'collaboration:read',
    'collaboration:execute',
    'collaboration:resolve',
    'collaboration:audit',
    'intelligence:improve',
    'predictive:read',
    'predictive:forecast',
    'predictive:backtest',
    'predictive:integrate',
  ],
  operator: [
    'workflow:execute',
    'state:read',
    'state:write',
    'rag:ingest',
    'rag:query',
    'memory:read',
    'memory:write',
    'events:publish',
    'integrations:read',
    'integrations:sync',
    'execution:read',
    'execution:propose',
    'execution:run',
    'execution:measure',
    'execution:evaluate',
    'decision:read',
    'decision:analyze',
    'decision:propose',
    'decision:convert',
    'control_plane:read',
    'control_plane:evaluate',
    'control_plane:rules',
    'control_plane:execute',
    'control_plane:replay',
    'strategy:read',
    'strategy:create',
    'strategy:simulate',
    'strategy:execute',
    'strategy:replan',
    'growth:read',
    'growth:objectives',
    'growth:optimize',
    'growth:experiments',
    'growth:guardrails',
    'revenue:read',
    'revenue:analyze',
    'revenue:forecast',
    'revenue:propose',
    'revenue:execute',
    'customer:read',
    'customer:analyze',
    'customer:segment',
    'customer:forecast',
    'customer:propose',
    'customer:execute',
    'marketing:read',
    'marketing:analyze',
    'marketing:propose',
    'marketing:execute',
    'sales:read',
    'sales:analyze',
    'sales:propose',
    'sales:execute',
    'graph:read',
    'graph:query',
    'graph:diagnose',
    'simulation:read',
    'simulation:run',
    'simulation:compare',
    'simulation:audit',
    'autopilot:read',
    'autopilot:trigger',
    'autopilot:propose',
    'autopilot:execute',
    'executive:read',
    'executive:briefing',
    'executive:alert',
    'executive:copilot',
    'governance:read',
    'governance:evaluate',
    'os:read',
    'os:cycle',
    'intelligence:read',
    'intelligence:decompose',
    'intelligence:coordinate',
    'intelligence:reason',
  ],
  reviewer: [
    'workflow:approve',
    'workflow:reject',
    'state:read',
    'rag:query',
    'memory:read',
    'integrations:read',
    'integrations:write_approve',
    'execution:read',
    'execution:approve',
    'execution:evaluate',
    'decision:read',
    'decision:approve',
    'control_plane:read',
    'control_plane:approve',
    'strategy:read',
    'strategy:simulate',
    'strategy:approve',
    'growth:read',
    'growth:approve',
    'revenue:read',
    'revenue:forecast',
    'revenue:approve',
    'customer:read',
    'customer:forecast',
    'customer:approve',
    'marketing:read',
    'marketing:analyze',
    'marketing:approve',
    'sales:read',
    'sales:analyze',
    'sales:approve',
    'graph:read',
    'graph:query',
    'graph:diagnose',
    'graph:audit',
    'simulation:read',
    'simulation:run',
    'simulation:compare',
    'simulation:propose',
    'simulation:audit',
    'autopilot:read',
    'autopilot:propose',
    'autopilot:approve',
    'executive:read',
    'executive:briefing',
    'executive:decide',
    'executive:alert',
    'executive:copilot',
    'governance:read',
    'governance:evaluate',
    'governance:approve',
    'governance:audit',
    'os:read',
    'os:audit',
    'intelligence:read',
    'intelligence:reason',
    'predictive:read',
    'predictive:forecast',
  ],
  viewer: [
    'state:read',
    'rag:query',
    'memory:read',
    'integrations:read',
    'execution:read',
    'decision:read',
    'control_plane:read',
    'strategy:read',
    'growth:read',
    'revenue:read',
    'customer:read',
    'marketing:read',
    'sales:read',
    'graph:read',
    'graph:query',
    'simulation:read',
    'autopilot:read',
    'executive:read',
    'executive:copilot',
    'governance:read',
    'os:read',
    'intelligence:read',
    'predictive:read',
    'collaboration:read',
  ],
};

export const DEFAULT_PRINCIPALS: Record<UserRole, SecurityPrincipal> = {
  admin: {
    userId: 'usr_admin_default',
    email: 'admin@nexus-command.io',
    displayName: 'Principal Architect (Admin)',
    role: 'admin',
    workspaceIds: ['real', 'demo'],
  },
  operator: {
    userId: 'usr_operator_default',
    email: 'operator@nexus-command.io',
    displayName: 'Workflow Operator',
    role: 'operator',
    workspaceIds: ['real', 'demo'],
  },
  reviewer: {
    userId: 'usr_reviewer_default',
    email: 'reviewer@nexus-command.io',
    displayName: 'Compliance Reviewer',
    role: 'reviewer',
    workspaceIds: ['real', 'demo'],
  },
  viewer: {
    userId: 'usr_viewer_default',
    email: 'viewer@nexus-command.io',
    displayName: 'Executive Read-Only Viewer',
    role: 'viewer',
    workspaceIds: ['real', 'demo'],
  },
};

export class SecurityService {
  private readonly db: DatabaseProvider;

  constructor(db?: DatabaseProvider) {
    this.db = db || getDefaultPersistenceService().getDatabaseProvider();
  }

  public resolvePrincipalFromHeaders(headers: Record<string, any> = {}): SecurityPrincipal {
    const requestedRole = String(
      headers['x-actor-role'] || headers['x-user-role'] || 'admin'
    ).toLowerCase() as UserRole;
    const base = DEFAULT_PRINCIPALS[requestedRole] || DEFAULT_PRINCIPALS.admin;
    const customUserId = headers['x-actor-user-id'] || headers['x-user-id'];
    const customWorkspaces = headers['x-actor-workspaces']
      ? String(headers['x-actor-workspaces'])
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : base.workspaceIds;

    return {
      ...base,
      userId: customUserId ? String(customUserId) : base.userId,
      workspaceIds: customWorkspaces,
    };
  }

  public authorize(
    principal: SecurityPrincipal,
    action: PermissionAction,
    workspaceId: string = 'real',
    resource: string = action
  ): AuthorizationDecision {
    const nowIso = new Date().toISOString();

    if (!principal.workspaceIds.includes(workspaceId) && !principal.workspaceIds.includes('*')) {
      const reason = `Principal '${principal.userId}' (${principal.role}) is not authorized for workspace '${workspaceId}'`;
      this.recordAudit({
        workspaceId,
        actorUserId: principal.userId,
        actorRole: principal.role,
        action,
        resource,
        outcome: 'DENIED',
        reason,
      });
      return {
        allowed: false,
        principal,
        action,
        workspaceId,
        reason,
        evaluatedAt: nowIso,
      };
    }

    const allowedActions = ROLE_PERMISSIONS[principal.role] || [];
    if (!allowedActions.includes(action)) {
      const reason = `Role '${principal.role}' lacks required permission '${action}'`;
      this.recordAudit({
        workspaceId,
        actorUserId: principal.userId,
        actorRole: principal.role,
        action,
        resource,
        outcome: 'DENIED',
        reason,
      });
      return {
        allowed: false,
        principal,
        action,
        workspaceId,
        reason,
        evaluatedAt: nowIso,
      };
    }

    const reason = `Authorized '${principal.userId}' (${principal.role}) for '${action}' in '${workspaceId}'`;
    this.recordAudit({
      workspaceId,
      actorUserId: principal.userId,
      actorRole: principal.role,
      action,
      resource,
      outcome: 'ALLOWED',
      reason,
    });

    return {
      allowed: true,
      principal,
      action,
      workspaceId,
      reason,
      evaluatedAt: nowIso,
    };
  }

  public recordAudit(params: {
    workspaceId: string;
    actorUserId: string;
    actorRole: UserRole;
    action: string;
    resource: string;
    outcome: 'ALLOWED' | 'DENIED' | 'VIOLATION';
    reason: string;
    metadata?: Record<string, unknown>;
  }): SecurityAuditEntry {
    const auditId = `aud-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const createdAt = new Date().toISOString();

    this.db.execute(
      `INSERT INTO security_audit_logs (
        audit_id, workspace_id, actor_user_id, actor_role, action, resource, outcome, reason, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        auditId,
        params.workspaceId,
        params.actorUserId,
        params.actorRole,
        params.action,
        params.resource,
        params.outcome,
        params.reason,
        params.metadata ? JSON.stringify(params.metadata) : null,
        createdAt,
      ]
    );

    return {
      auditId,
      ...params,
      createdAt,
    };
  }

  public listAuditLogs(workspaceId?: string, limit = 50): SecurityAuditEntry[] {
    const rows = workspaceId
      ? this.db.query<Record<string, any>>(
          `SELECT * FROM security_audit_logs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?`,
          [workspaceId, limit]
        )
      : this.db.query<Record<string, any>>(
          `SELECT * FROM security_audit_logs ORDER BY created_at DESC LIMIT ?`,
          [limit]
        );

    return rows.map((r) => ({
      auditId: String(r.audit_id),
      workspaceId: String(r.workspace_id),
      actorUserId: String(r.actor_user_id),
      actorRole: r.actor_role as UserRole,
      action: String(r.action),
      resource: String(r.resource),
      outcome: r.outcome as SecurityAuditEntry['outcome'],
      reason: String(r.reason),
      metadata: r.metadata_json ? JSON.parse(String(r.metadata_json)) : undefined,
      createdAt: String(r.created_at),
    }));
  }
}
