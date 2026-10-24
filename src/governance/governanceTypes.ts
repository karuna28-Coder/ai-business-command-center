/**
 * PHASE 3.15 — BUSINESS AUTONOMY GOVERNANCE
 * Core Governance Types, Controlled Vocabularies, and Policy Contracts
 */

import type { UserRole } from '../security/securityTypes';
import type { AgentId } from '../types';

export type GovernanceAutonomyLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type GovernanceClassification =
  | 'ALLOWED'
  | 'APPROVAL_REQUIRED'
  | 'BLOCKED'
  | 'ESCALATED';

export type GovernanceDecisionOutcome =
  | 'PERMITTED'
  | 'REQUIRES_APPROVAL'
  | 'REJECTED'
  | 'ESCALATED';

export type GovernanceActionCategory =
  | 'FINANCIAL'
  | 'OPERATIONAL'
  | 'CUSTOMER_COMMUNICATION'
  | 'PRICING'
  | 'INFRASTRUCTURE'
  | 'MARKETING_SPEND'
  | 'DATA_MODIFICATION'
  | 'SYSTEM_CONFIG'
  | 'STRATEGIC_PLAN'
  | 'SIMULATION'
  | 'INTERNAL_COMPUTE';

export type GovernanceRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type GovernanceReversibility =
  | 'REVERSIBLE'
  | 'PARTIALLY_REVERSIBLE'
  | 'IRREVERSIBLE';

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type ApprovalStatus =
  | 'PENDING'
  | 'PARTIALLY_APPROVED'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'OVERRIDDEN';

export interface GovernanceRiskAssessment {
  readonly financialRiskUsd: number;
  readonly blastRadius: number; // e.g. number of customers, records, or services impacted
  readonly reversibility: GovernanceReversibility;
  readonly operationalScore: number; // 0.0 - 1.0
  readonly compositeScore: number; // 0.0 - 1.0
  readonly level: GovernanceRiskLevel;
  readonly factors: ReadonlyArray<string>;
}

export interface ActionPermissionRule {
  readonly ruleId: string;
  readonly actionName: string; // Exact action name or wildcard (e.g. 'marketing:*', 'stripe:*')
  readonly category: GovernanceActionCategory;
  readonly minAutonomyLevel: GovernanceAutonomyLevel;
  readonly maxRiskScore: number; // 0.0 - 1.0
  readonly maxCostUsd: number;
  readonly requiresDualApproval?: boolean;
  readonly allowedAgents?: ReadonlyArray<string>;
  readonly allowedRoles?: ReadonlyArray<UserRole>;
  readonly isBlacklisted?: boolean;
  readonly description?: string;
}

export interface FinancialLimitsPolicy {
  readonly maxCostPerActionWithoutApproval: number;
  readonly maxDailySpendWithoutApproval: number;
  readonly hardMaxCostPerAction: number;
  readonly hardMaxDailySpend: number;
  readonly currency: 'USD';
}

export interface ApprovalPolicyRule {
  readonly category: GovernanceActionCategory;
  readonly requiresApproval: boolean;
  readonly dualControlRequired: boolean; // Separation of duties: requires 2 distinct human sign-offs
  readonly minApproverRole: UserRole;
  readonly autoExpireMinutes: number;
}

export interface AgentPermissionPolicy {
  readonly agentId: string;
  readonly allowedCategories: ReadonlyArray<GovernanceActionCategory>;
  readonly blockedActions: ReadonlyArray<string>;
  readonly canExecuteWithoutApproval: boolean;
  readonly maxRiskCeiling: number;
}

export interface IntegrationPermissionPolicy {
  readonly integrationId: string;
  readonly allowWrite: boolean;
  readonly allowedActions: ReadonlyArray<string>;
  readonly requiresApprovalForWrite: boolean;
}

export interface GovernancePolicy {
  readonly policyId: string;
  readonly workspaceId: string;
  readonly version: number;
  readonly name: string;
  readonly description: string;
  readonly autonomyLevel: GovernanceAutonomyLevel;
  readonly rules: ReadonlyArray<ActionPermissionRule>;
  readonly financialLimits: FinancialLimitsPolicy;
  readonly approvalPolicies: Record<string, ApprovalPolicyRule>;
  readonly agentPolicies: Record<string, AgentPermissionPolicy>;
  readonly integrationPolicies: Record<string, IntegrationPermissionPolicy>;
  readonly blacklistedActions: ReadonlyArray<string>;
  readonly status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
  readonly createdBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GovernancePolicyVersionRecord {
  readonly versionId: string;
  readonly policyId: string;
  readonly workspaceId: string;
  readonly version: number;
  readonly autonomyLevel: GovernanceAutonomyLevel;
  readonly rules: ReadonlyArray<ActionPermissionRule>;
  readonly financialLimits: FinancialLimitsPolicy;
  readonly approvalPolicies: Record<string, ApprovalPolicyRule>;
  readonly agentPolicies: Record<string, AgentPermissionPolicy>;
  readonly integrationPolicies: Record<string, IntegrationPermissionPolicy>;
  readonly blacklistedActions: ReadonlyArray<string>;
  readonly changeSummary: string;
  readonly createdBy: string;
  readonly createdAt: string;
}

export interface GovernanceEvaluationRequest {
  readonly workspaceId: string;
  readonly actionId: string;
  readonly actionName: string;
  readonly category: GovernanceActionCategory;
  readonly proposingAgent?: AgentId | string;
  readonly actorUserId: string;
  readonly actorRole: UserRole;
  readonly costUsd?: number;
  readonly blastRadius?: number;
  readonly reversibility?: GovernanceReversibility;
  readonly operationalScore?: number;
  readonly integrationId?: string;
  readonly payload?: Record<string, unknown>;
  readonly contextReason?: string;
}

export interface GovernanceEvaluationResult {
  readonly evaluationId: string;
  readonly workspaceId: string;
  readonly actionId: string;
  readonly actionName: string;
  readonly category: GovernanceActionCategory;
  readonly classification: GovernanceClassification;
  readonly decisionOutcome: GovernanceDecisionOutcome;
  readonly autonomyLevel: GovernanceAutonomyLevel;
  readonly reasons: ReadonlyArray<string>;
  readonly riskAssessment: GovernanceRiskAssessment;
  readonly rulesMatched: ReadonlyArray<string>;
  readonly dualApprovalRequired: boolean;
  readonly policyVersion: number;
  readonly circuitBreakerState: CircuitBreakerState;
  readonly emergencyStopActive: boolean;
  readonly costUsd: number;
  readonly dailySpendSoFarUsd: number;
  readonly evaluatedAt: string;
}

export interface ApproverSignoff {
  readonly userId: string;
  readonly role: UserRole;
  readonly comment?: string;
  readonly approvedAt: string;
}

export interface GovernanceApprovalRecord {
  readonly approvalId: string;
  readonly workspaceId: string;
  readonly actionId: string;
  readonly actionName: string;
  readonly actionCategory: GovernanceActionCategory;
  readonly requestedBy: string; // userId of proposer
  readonly requestingAgent?: string;
  readonly costUsd: number;
  readonly riskScore: number;
  readonly payload: Record<string, unknown>;
  readonly status: ApprovalStatus;
  readonly requiredApproversCount: number; // 1 or 2
  readonly approvers: ReadonlyArray<ApproverSignoff>;
  readonly rejectionReason?: string;
  readonly expiresAt: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GovernanceOverrideRecord {
  readonly overrideId: string;
  readonly workspaceId: string;
  readonly actionId: string;
  readonly actionName: string;
  readonly overriddenBy: string;
  readonly overriderRole: UserRole;
  readonly reason: string;
  readonly previousClassification: GovernanceClassification;
  readonly newClassification: GovernanceClassification;
  readonly createdAt: string;
}

export interface EmergencyStopRecord {
  readonly stopId: string;
  readonly workspaceId: string;
  readonly isActive: boolean;
  readonly triggeredBy?: string;
  readonly triggerRole?: UserRole;
  readonly reason?: string;
  readonly createdAt: string;
  readonly clearedAt?: string;
  readonly clearedBy?: string;
}

export interface CircuitBreakerRecord {
  readonly breakerId: string;
  readonly workspaceId: string;
  readonly breakerName: string;
  readonly state: CircuitBreakerState;
  readonly failureCount: number;
  readonly threshold: number;
  readonly reason?: string;
  readonly lastTrippedAt?: string;
  readonly lastResetAt?: string;
  readonly resetBy?: string;
  readonly updatedAt: string;
}

export interface GovernanceAuditRecord {
  readonly auditId: string;
  readonly workspaceId: string;
  readonly actionId: string;
  readonly actionName: string;
  readonly actorUserId: string;
  readonly actorRole: UserRole;
  readonly agentId?: string;
  readonly classification: GovernanceClassification;
  readonly outcome: string;
  readonly riskScore: number;
  readonly costUsd: number;
  readonly policyVersion: number;
  readonly reason: string;
  readonly rulesMatched: ReadonlyArray<string>;
  readonly metadata?: Record<string, unknown>;
  readonly createdAt: string;
}

export interface DailySpendRecord {
  readonly recordId: string;
  readonly workspaceId: string;
  readonly dateBucket: string; // YYYY-MM-DD
  readonly totalSpend: number;
  readonly actionCount: number;
  readonly updatedAt: string;
}

export interface GovernanceStateSummary {
  readonly workspaceId: string;
  readonly activePolicy: GovernancePolicy;
  readonly currentAutonomyLevel: GovernanceAutonomyLevel;
  readonly isEmergencyStopActive: boolean;
  readonly emergencyStopDetails?: EmergencyStopRecord;
  readonly circuitBreakers: ReadonlyArray<CircuitBreakerRecord>;
  readonly dailySpend: DailySpendRecord;
  readonly pendingApprovalsCount: number;
  readonly recentAuditRecords: ReadonlyArray<GovernanceAuditRecord>;
  readonly auditorVerdict: GovernanceAuditorVerdict;
  readonly totalPoliciesVersionCount: number;
}

export interface GovernanceAuditorVerdict {
  readonly status: 'COMPLIANT' | 'DEGRADED' | 'NON_COMPLIANT';
  readonly score: number; // 0 - 100
  readonly checks: ReadonlyArray<{
    readonly checkId: string;
    readonly name: string;
    readonly passed: boolean;
    readonly detail: string;
  }>;
  readonly evaluatedAt: string;
}
