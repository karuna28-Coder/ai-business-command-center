/**
 * PHASE 3.2 — HUMAN-IN-THE-LOOP EXECUTION APPROVAL SERVICE
 *
 * Enforces mandatory human approval gates before:
 * - Recommendations can become approved execution plans
 * - Execution plans can run
 * - External write actions or live experiment launches can execute
 *
 * Includes:
 * - Stale approval protection (version checking)
 * - Approval replay protection & idempotency keys
 * - RBAC (`execution:approve`) & Workspace Isolation
 */

import type { SecurityService } from '../security/securityService';
import type { SecurityPrincipal } from '../security/securityTypes';
import type { ExecutionRepository } from './executionRepository';
import type { ApprovalRequest, ApprovalTargetType } from './executionTypes';

export class ExecutionApprovalService {
  private readonly repo: ExecutionRepository;
  private readonly security: SecurityService;

  constructor(repo: ExecutionRepository, security: SecurityService) {
    this.repo = repo;
    this.security = security;
  }

  public requestApproval(params: {
    workspaceId: string;
    targetType: ApprovalTargetType;
    targetId: string;
    targetVersion?: number;
    opportunityId: string;
    recommendationId?: string;
    planId?: string;
    experimentId?: string;
    requestedByUserId: string;
  }): ApprovalRequest {
    const version = params.targetVersion ?? 1;
    const existing = this.repo.findApprovalByTarget(
      params.workspaceId,
      params.targetType,
      params.targetId
    );
    if (existing && existing.status === 'PENDING' && existing.targetVersion === version) {
      return existing;
    }

    const nowIso = new Date().toISOString();
    const req: ApprovalRequest = {
      approvalId: `apr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      workspaceId: params.workspaceId,
      targetType: params.targetType,
      targetId: params.targetId,
      targetVersion: version,
      opportunityId: params.opportunityId,
      recommendationId: params.recommendationId,
      planId: params.planId,
      experimentId: params.experimentId,
      requestedByUserId: params.requestedByUserId,
      status: 'PENDING',
      decisionByUserId: null,
      decisionRole: null,
      decisionNotes: null,
      idempotencyKey: null,
      requestedAt: nowIso,
      decidedAt: null,
    };

    return this.repo.saveApprovalRequest(req);
  }

  public decideApproval(params: {
    principal: SecurityPrincipal;
    workspaceId: string;
    approvalId?: string;
    targetType?: ApprovalTargetType;
    targetId?: string;
    expectedVersion?: number;
    idempotencyKey?: string;
    decision: 'APPROVED' | 'REJECTED';
    notes?: string;
  }): ApprovalRequest {
    const auth = this.security.authorize(
      params.principal,
      'execution:approve',
      params.workspaceId,
      `execution:approval:${params.approvalId || params.targetId || 'request'}`
    );
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }

    let request: ApprovalRequest | null = null;
    if (params.approvalId) {
      request = this.repo.getApprovalRequest(params.workspaceId, params.approvalId);
    } else if (params.targetType && params.targetId) {
      request = this.repo.findApprovalByTarget(
        params.workspaceId,
        params.targetType,
        params.targetId
      );
    }

    if (!request) {
      throw new Error(
        `Approval request not found in workspace '${params.workspaceId}'`
      );
    }

    // Version check (stale approval protection at decision time)
    if (
      params.expectedVersion !== undefined &&
      request.targetVersion !== params.expectedVersion
    ) {
      throw new Error(
        `Stale approval error: approval request targets version ${request.targetVersion}, but expectedVersion=${params.expectedVersion}`
      );
    }

    // Replay & idempotency protection
    if (request.status !== 'PENDING') {
      if (
        params.idempotencyKey &&
        request.idempotencyKey === params.idempotencyKey &&
        request.status === params.decision
      ) {
        return request;
      }
      throw new Error(
        `Approval replay violation: approval '${request.approvalId}' has already been decided (${request.status})`
      );
    }

    const nowIso = new Date().toISOString();
    const updated: ApprovalRequest = {
      ...request,
      status: params.decision,
      decisionByUserId: params.principal.userId,
      decisionRole: params.principal.role,
      decisionNotes:
        params.notes ||
        `${params.decision} by ${params.principal.userId} (${params.principal.role})`,
      idempotencyKey:
        params.idempotencyKey || `idem-apr-${request.approvalId}-${Date.now()}`,
      decidedAt: nowIso,
    };

    return this.repo.saveApprovalRequest(updated);
  }

  public verifyApproved(
    workspaceId: string,
    targetType: ApprovalTargetType,
    targetId: string,
    currentTargetVersion?: number
  ): { approved: boolean; approval: ApprovalRequest | null; reason?: string } {
    const approval = this.repo.findApprovalByTarget(workspaceId, targetType, targetId);
    if (!approval) {
      return {
        approved: false,
        approval: null,
        reason: `No human approval request exists for ${targetType} '${targetId}'`,
      };
    }
    if (approval.status !== 'APPROVED') {
      return {
        approved: false,
        approval,
        reason: `${targetType} '${targetId}' is not human-approved (current status: ${approval.status})`,
      };
    }
    if (
      currentTargetVersion !== undefined &&
      approval.targetVersion !== currentTargetVersion
    ) {
      return {
        approved: false,
        approval,
        reason: `Stale approval rejected: ${targetType} '${targetId}' is at version ${currentTargetVersion}, but approval '${approval.approvalId}' was granted for version ${approval.targetVersion}`,
      };
    }
    return {
      approved: true,
      approval,
    };
  }
}
