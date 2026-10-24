/**
 * STAGE 2.11 — SECURITY, AUTHENTICATION & RBAC TYPES
 */

export type UserRole = 'admin' | 'operator' | 'reviewer' | 'viewer';

export type PermissionAction =
  | 'workflow:execute'
  | 'workflow:approve'
  | 'workflow:reject'
  | 'state:read'
  | 'state:write'
  | 'rag:ingest'
  | 'rag:query'
  | 'memory:read'
  | 'memory:write'
  | 'events:publish'
  | 'events:manage'
  | 'sre:manage'
  | 'cluster:manage'
  | 'integrations:read'
  | 'integrations:connect'
  | 'integrations:sync'
  | 'integrations:write_approve'
  | 'execution:read'
  | 'execution:propose'
  | 'execution:approve'
  | 'execution:run'
  | 'execution:measure'
  | 'execution:evaluate'
  | 'decision:read'
  | 'decision:analyze'
  | 'decision:propose'
  | 'decision:approve'
  | 'decision:convert'
  | 'control_plane:read'
  | 'control_plane:evaluate'
  | 'control_plane:rules'
  | 'control_plane:approve'
  | 'control_plane:execute'
  | 'control_plane:replay'
  | 'strategy:read'
  | 'strategy:create'
  | 'strategy:simulate'
  | 'strategy:approve'
  | 'strategy:execute'
  | 'strategy:replan'
  | 'growth:read'
  | 'growth:objectives'
  | 'growth:optimize'
  | 'growth:experiments'
  | 'growth:guardrails'
  | 'growth:autonomy'
  | 'growth:approve'
  | 'revenue:read'
  | 'revenue:analyze'
  | 'revenue:forecast'
  | 'revenue:propose'
  | 'revenue:approve'
  | 'revenue:execute'
  | 'customer:read'
  | 'customer:analyze'
  | 'customer:segment'
  | 'customer:forecast'
  | 'customer:propose'
  | 'customer:approve'
  | 'customer:execute'
  | 'marketing:read'
  | 'marketing:analyze'
  | 'marketing:propose'
  | 'marketing:approve'
  | 'marketing:execute'
  | 'sales:read'
  | 'sales:analyze'
  | 'sales:propose'
  | 'sales:approve'
  | 'sales:execute'
  | 'graph:read'
  | 'graph:query'
  | 'graph:diagnose'
  | 'graph:audit'
  | 'simulation:read'
  | 'simulation:run'
  | 'simulation:compare'
  | 'simulation:propose'
  | 'simulation:audit'
  | 'autopilot:read'
  | 'autopilot:policy'
  | 'autopilot:trigger'
  | 'autopilot:propose'
  | 'autopilot:approve'
  | 'autopilot:execute'
  | 'executive:read'
  | 'executive:briefing'
  | 'executive:decide'
  | 'executive:alert'
  | 'executive:copilot'
  | 'governance:read'
  | 'governance:policy'
  | 'governance:evaluate'
  | 'governance:approve'
  | 'governance:override'
  | 'governance:emergency_stop'
  | 'governance:circuit_breaker'
  | 'governance:audit'
  | 'os:read'
  | 'os:cycle'
  | 'os:recover'
  | 'os:audit'
  | 'intelligence:read'
  | 'intelligence:decompose'
  | 'intelligence:coordinate'
  | 'intelligence:reason'
  | 'intelligence:improve'
  | 'predictive:read'
  | 'predictive:forecast'
  | 'predictive:backtest'
  | 'predictive:integrate'
  | 'collaboration:read'
  | 'collaboration:execute'
  | 'collaboration:resolve'
  | 'collaboration:audit';

export interface SecurityPrincipal {
  userId: string;
  email: string;
  displayName: string;
  role: UserRole;
  workspaceIds: string[];
  sessionId?: string;
}

export interface AuthorizationDecision {
  allowed: boolean;
  principal: SecurityPrincipal;
  action: PermissionAction;
  workspaceId: string;
  reason: string;
  evaluatedAt: string;
}

export interface SecurityAuditEntry {
  auditId: string;
  workspaceId: string;
  actorUserId: string;
  actorRole: UserRole;
  action: string;
  resource: string;
  outcome: 'ALLOWED' | 'DENIED' | 'VIOLATION';
  reason: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}
