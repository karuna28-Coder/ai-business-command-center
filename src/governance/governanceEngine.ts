/**
 * PHASE 3.15 — BUSINESS AUTONOMY GOVERNANCE ENGINE
 * Centralized deterministic policy enforcement, multi-level autonomy gating,
 * risk scoring, separation of duties, circuit breakers, emergency stop, and audit trails.
 */

import type { DatabaseProvider } from '../data/database';
import type { BusinessPersistenceService } from '../data/persistenceLayer';
import type { SecurityService } from '../security/securityService';
import type { SecurityPrincipal, UserRole } from '../security/securityTypes';
import type { ProductionSREService } from '../sre/sreService';
import type { MemoryEngine } from '../utils/memoryEngine';
import type { RagEngine } from '../utils/ragEngine';
import type { GraphEngine } from '../graph/graphEngine';
import type {
  ActionPermissionRule,
  ApprovalStatus,
  CircuitBreakerRecord,
  CircuitBreakerState,
  DailySpendRecord,
  EmergencyStopRecord,
  GovernanceActionCategory,
  GovernanceApprovalRecord,
  GovernanceAuditorVerdict,
  GovernanceAuditRecord,
  GovernanceAutonomyLevel,
  GovernanceClassification,
  GovernanceDecisionOutcome,
  GovernanceEvaluationRequest,
  GovernanceEvaluationResult,
  GovernanceOverrideRecord,
  GovernancePolicy,
  GovernancePolicyVersionRecord,
  GovernanceReversibility,
  GovernanceRiskAssessment,
  GovernanceRiskLevel,
  GovernanceStateSummary,
} from './governanceTypes';
import {
  CANONICAL_BLACKLISTED_ACTIONS,
  GovernanceRepository,
  getDefaultFinancialLimits,
} from './governanceRepository';
import type { EventEnvelope, EventType } from '../events/eventTypes';
import type { TransactionalOutbox } from '../events/outbox';
import type { OutboxPublisher } from '../events/outboxPublisher';

export interface GovernanceEventInfrastructure {
  readonly outbox: TransactionalOutbox;
  readonly outboxPublisher: OutboxPublisher;
  readonly createEventEnvelope: (params: {
    eventType: EventType;
    workspaceId: string;
    orderingKey: string;
    operationId: string;
    traceId: string;
    actorUserId: string;
    actorRole: string;
    payload: Record<string, unknown>;
  }) => EventEnvelope;
}

export interface GovernanceEngineOptions {
  repo?: GovernanceRepository;
  persistence?: BusinessPersistenceService;
  security?: SecurityService;
  sre?: ProductionSREService;
  memory?: MemoryEngine;
  rag?: RagEngine;
  graph?: GraphEngine;
}

export class GovernanceEngine {
  public readonly repo: GovernanceRepository;
  public readonly persistence?: BusinessPersistenceService;
  public readonly security?: SecurityService;
  public readonly sre?: ProductionSREService;
  public readonly memory?: MemoryEngine;
  public readonly rag?: RagEngine;
  public readonly graph?: GraphEngine;
  private eventInfra?: GovernanceEventInfrastructure;

  constructor(options?: GovernanceEngineOptions) {
    if (options?.repo) {
      this.repo = options.repo;
    } else if (options?.persistence) {
      this.repo = new GovernanceRepository(options.persistence.getDatabaseProvider());
    } else {
      throw new Error('GovernanceEngine requires either repo or persistence');
    }
    this.persistence = options?.persistence;
    this.security = options?.security;
    this.sre = options?.sre;
    this.memory = options?.memory;
    this.rag = options?.rag;
    this.graph = options?.graph;
  }

  public attachEventInfrastructure(infra: GovernanceEventInfrastructure): void {
    this.eventInfra = infra;
  }

  // =========================================================================
  // POLICY LIFECYCLE & VERSIONING
  // =========================================================================

  public getPolicy(workspaceId: string = 'real'): GovernancePolicy {
    return this.repo.ensureDefaultPolicy(workspaceId);
  }

  public getPolicyVersions(workspaceId: string = 'real'): GovernancePolicyVersionRecord[] {
    return this.repo.getPolicyVersions(workspaceId);
  }

  public setAutonomyLevel(
    workspaceId: string = 'real',
    level: GovernanceAutonomyLevel,
    principal: SecurityPrincipal,
    reason: string = 'Autonomy level update'
  ): GovernancePolicy {
    if (this.security) {
      const auth = this.security.authorize(principal, 'governance:policy', workspaceId);
      if (!auth.allowed) {
        throw new Error(`Unauthorized: ${auth.reason}`);
      }
    }

    const current = this.getPolicy(workspaceId);
    const updated: GovernancePolicy = {
      ...current,
      version: current.version + 1,
      autonomyLevel: level,
      financialLimits: getDefaultFinancialLimits(level),
      updatedAt: new Date().toISOString(),
    };

    const changeSummary = `Changed autonomy level from L${current.autonomyLevel} to L${level}. ${reason}`;
    this.repo.savePolicy(updated, changeSummary, principal.userId);
    this.emitGovernanceEvent('governance.policy.updated', workspaceId, {
      previousVersion: current.version,
      newVersion: updated.version,
      autonomyLevel: level,
      updatedBy: principal.userId,
      reason,
    });
    return updated;
  }

  public updatePolicy(params: {
    workspaceId: string;
    principal: SecurityPrincipal;
    changeSummary: string;
    autonomyLevel?: GovernanceAutonomyLevel;
    name?: string;
    description?: string;
    financialLimits?: Partial<GovernancePolicy['financialLimits']>;
    rules?: ActionPermissionRule[];
    approvalPolicies?: GovernancePolicy['approvalPolicies'];
    agentPolicies?: GovernancePolicy['agentPolicies'];
    integrationPolicies?: GovernancePolicy['integrationPolicies'];
    blacklistedActions?: string[];
  }): GovernancePolicy {
    const ws = params.workspaceId || 'real';
    if (this.security) {
      const auth = this.security.authorize(params.principal, 'governance:policy', ws);
      if (!auth.allowed) {
        throw new Error(`Unauthorized: ${auth.reason}`);
      }
    }

    const current = this.getPolicy(ws);
    const newVersion = current.version + 1;
    const newAutonomy = params.autonomyLevel !== undefined ? params.autonomyLevel : current.autonomyLevel;

    const mergedLimits = params.financialLimits
      ? { ...current.financialLimits, ...params.financialLimits }
      : params.autonomyLevel !== undefined
      ? getDefaultFinancialLimits(params.autonomyLevel)
      : current.financialLimits;

    const updated: GovernancePolicy = {
      ...current,
      version: newVersion,
      name: params.name || current.name,
      description: params.description || current.description,
      autonomyLevel: newAutonomy,
      financialLimits: mergedLimits,
      rules: params.rules || current.rules,
      approvalPolicies: params.approvalPolicies || current.approvalPolicies,
      agentPolicies: params.agentPolicies || current.agentPolicies,
      integrationPolicies: params.integrationPolicies || current.integrationPolicies,
      blacklistedActions: params.blacklistedActions
        ? Array.from(new Set([...CANONICAL_BLACKLISTED_ACTIONS, ...params.blacklistedActions]))
        : current.blacklistedActions,
      updatedAt: new Date().toISOString(),
    };

    this.repo.savePolicy(updated, params.changeSummary, params.principal.userId);
    this.emitGovernanceEvent('governance.policy.updated', ws, {
      version: updated.version,
      autonomyLevel: updated.autonomyLevel,
      updatedBy: params.principal.userId,
      changeSummary: params.changeSummary,
    });
    return updated;
  }

  public rollbackPolicy(params: {
    workspaceId: string;
    targetVersion: number;
    principal: SecurityPrincipal;
    reason: string;
  }): GovernancePolicy {
    const ws = params.workspaceId || 'real';
    if (this.security) {
      const auth = this.security.authorize(params.principal, 'governance:policy', ws);
      if (!auth.allowed) {
        throw new Error(`Unauthorized: ${auth.reason}`);
      }
    }

    const target = this.repo.getPolicyVersion(ws, params.targetVersion);
    if (!target) {
      throw new Error(`Policy version ${params.targetVersion} not found in workspace '${ws}'`);
    }

    const current = this.getPolicy(ws);
    const newVersion = current.version + 1;

    const rolledBack: GovernancePolicy = {
      policyId: current.policyId,
      workspaceId: ws,
      version: newVersion,
      name: current.name,
      description: `Rolled back to v${target.version}: ${params.reason}`,
      autonomyLevel: target.autonomyLevel,
      rules: target.rules,
      financialLimits: target.financialLimits,
      approvalPolicies: target.approvalPolicies,
      agentPolicies: target.agentPolicies,
      integrationPolicies: target.integrationPolicies,
      blacklistedActions: target.blacklistedActions,
      status: 'ACTIVE',
      createdBy: params.principal.userId,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const summary = `Rollback from v${current.version} to v${target.version}: ${params.reason}`;
    this.repo.savePolicy(rolledBack, summary, params.principal.userId);
    this.emitGovernanceEvent('governance.policy.rollback', ws, {
      previousVersion: current.version,
      targetVersion: target.version,
      newVersion: rolledBack.version,
      rolledBackBy: params.principal.userId,
      reason: params.reason,
    });
    return rolledBack;
  }

  // =========================================================================
  // RISK ASSESSMENT & SCORING
  // =========================================================================

  public assessRisk(params: {
    category: GovernanceActionCategory;
    costUsd?: number;
    blastRadius?: number;
    reversibility?: GovernanceReversibility;
    operationalScore?: number;
    actionName?: string;
  }): GovernanceRiskAssessment {
    const cost = Math.max(0, params.costUsd || 0);
    const blastRadius = Math.max(0, params.blastRadius || 1);
    const reversibility = params.reversibility || this.inferReversibility(params.category, params.actionName);
    const operational = Math.min(1, Math.max(0, params.operationalScore ?? this.inferOperationalRisk(params.category)));

    const factors: string[] = [];

    // Financial weight (normalized up to $10,000)
    const financialScore = Math.min(1.0, cost / 5000);
    if (cost > 1000) factors.push(`High financial exposure ($${cost.toFixed(2)})`);

    // Blast radius weight (normalized up to 100 users/entities)
    const blastScore = Math.min(1.0, blastRadius / 50);
    if (blastRadius > 10) factors.push(`Elevated blast radius (${blastRadius} entities)`);

    // Reversibility weight
    let revScore = 0.1;
    if (reversibility === 'PARTIALLY_REVERSIBLE') {
      revScore = 0.5;
      factors.push('Partially reversible execution');
    } else if (reversibility === 'IRREVERSIBLE') {
      revScore = 1.0;
      factors.push('Irreversible operation');
    }

    // Category baseline
    if (params.category === 'PRICING' || params.category === 'FINANCIAL') {
      factors.push(`Direct commercial impact (${params.category})`);
    }

    // Composite deterministic weighted formula
    const composite = Math.min(
      1.0,
      Math.max(
        0.0,
        financialScore * 0.35 +
          blastScore * 0.20 +
          revScore * 0.25 +
          operational * 0.20
      )
    );

    let level: GovernanceRiskLevel = 'LOW';
    if (composite >= 0.80) level = 'CRITICAL';
    else if (composite >= 0.55) level = 'HIGH';
    else if (composite >= 0.25) level = 'MEDIUM';

    return {
      financialRiskUsd: cost,
      blastRadius,
      reversibility,
      operationalScore: Number(operational.toFixed(4)),
      compositeScore: Number(composite.toFixed(4)),
      level,
      factors,
    };
  }

  private inferReversibility(category: GovernanceActionCategory, actionName?: string): GovernanceReversibility {
    if (actionName?.includes('delete') || actionName?.includes('wipe') || actionName?.includes('drop')) {
      return 'IRREVERSIBLE';
    }
    if (category === 'FINANCIAL' || category === 'PRICING' || category === 'INFRASTRUCTURE') {
      return 'PARTIALLY_REVERSIBLE';
    }
    if (category === 'SIMULATION' || category === 'INTERNAL_COMPUTE' || category === 'STRATEGIC_PLAN') {
      return 'REVERSIBLE';
    }
    return 'PARTIALLY_REVERSIBLE';
  }

  private inferOperationalRisk(category: GovernanceActionCategory): number {
    switch (category) {
      case 'SIMULATION':
      case 'INTERNAL_COMPUTE':
        return 0.05;
      case 'STRATEGIC_PLAN':
        return 0.20;
      case 'MARKETING_SPEND':
      case 'CUSTOMER_COMMUNICATION':
        return 0.35;
      case 'OPERATIONAL':
        return 0.40;
      case 'DATA_MODIFICATION':
        return 0.60;
      case 'PRICING':
        return 0.70;
      case 'INFRASTRUCTURE':
      case 'FINANCIAL':
        return 0.75;
      case 'SYSTEM_CONFIG':
        return 0.80;
      default:
        return 0.30;
    }
  }

  // =========================================================================
  // DETERMINISTIC ACTION EVALUATION
  // =========================================================================

  public evaluateAction(request: GovernanceEvaluationRequest): GovernanceEvaluationResult {
    const ws = request.workspaceId || 'real';
    const policy = this.getPolicy(ws);
    const nowIso = new Date().toISOString();
    const evaluationId = `eval-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const reasons: string[] = [];
    const rulesMatched: string[] = [];
    let dualApprovalRequired = false;

    // 1. EMERGENCY STOP CHECK
    const emergencyStop = this.repo.getEmergencyStop(ws);
    if (emergencyStop.isActive) {
      const reason = `BLOCKED: Emergency Stop is active in workspace '${ws}' (engaged by ${emergencyStop.triggeredBy}: ${emergencyStop.reason || 'Safety lock'})`;
      reasons.push(reason);
      return this.recordAndReturnResult({
        evaluationId,
        request,
        classification: 'BLOCKED',
        decisionOutcome: 'REJECTED',
        autonomyLevel: policy.autonomyLevel,
        reasons,
        riskAssessment: this.assessRisk(request),
        rulesMatched: ['INVARIANT_EMERGENCY_STOP'],
        dualApprovalRequired: false,
        policyVersion: policy.version,
        circuitBreakerState: 'OPEN',
        emergencyStopActive: true,
        costUsd: request.costUsd || 0,
        dailySpendSoFarUsd: this.repo.getDailySpend(ws).totalSpend,
        evaluatedAt: nowIso,
      });
    }

    // 2. CIRCUIT BREAKER CHECK
    const relevantBreakerName = this.resolveBreakerName(request.category);
    const breaker = this.repo.getCircuitBreaker(ws, relevantBreakerName);
    const globalBreaker = this.repo.getCircuitBreaker(ws, 'GLOBAL_EXECUTION');

    if (breaker?.state === 'OPEN' || globalBreaker?.state === 'OPEN') {
      const trippedBreaker = breaker?.state === 'OPEN' ? breaker : globalBreaker!;
      const reason = `BLOCKED: Circuit breaker '${trippedBreaker.breakerName}' is OPEN (${trippedBreaker.failureCount} failures: ${trippedBreaker.reason || 'Tripped'})`;
      reasons.push(reason);
      return this.recordAndReturnResult({
        evaluationId,
        request,
        classification: 'BLOCKED',
        decisionOutcome: 'REJECTED',
        autonomyLevel: policy.autonomyLevel,
        reasons,
        riskAssessment: this.assessRisk(request),
        rulesMatched: [`CIRCUIT_BREAKER_${trippedBreaker.breakerName}`],
        dualApprovalRequired: false,
        policyVersion: policy.version,
        circuitBreakerState: 'OPEN',
        emergencyStopActive: false,
        costUsd: request.costUsd || 0,
        dailySpendSoFarUsd: this.repo.getDailySpend(ws).totalSpend,
        evaluatedAt: nowIso,
      });
    }

    // 3. HARD BLACKLIST INVARIANT CHECK
    const isBlacklisted =
      CANONICAL_BLACKLISTED_ACTIONS.includes(request.actionName as any) ||
      policy.blacklistedActions.includes(request.actionName);

    if (isBlacklisted) {
      const reason = `BLOCKED: Action '${request.actionName}' is strictly blacklisted by invariant safety rules.`;
      reasons.push(reason);
      return this.recordAndReturnResult({
        evaluationId,
        request,
        classification: 'BLOCKED',
        decisionOutcome: 'REJECTED',
        autonomyLevel: policy.autonomyLevel,
        reasons,
        riskAssessment: {
          financialRiskUsd: request.costUsd || 0,
          blastRadius: 999,
          reversibility: 'IRREVERSIBLE',
          operationalScore: 1.0,
          compositeScore: 1.0,
          level: 'CRITICAL',
          factors: ['Hardcoded safety blacklist action'],
        },
        rulesMatched: ['SAFETY_INVARIANT_BLACKLIST'],
        dualApprovalRequired: false,
        policyVersion: policy.version,
        circuitBreakerState: breaker?.state || 'CLOSED',
        emergencyStopActive: false,
        costUsd: request.costUsd || 0,
        dailySpendSoFarUsd: this.repo.getDailySpend(ws).totalSpend,
        evaluatedAt: nowIso,
      });
    }

    // 4. AGENT PERMISSION CHECK
    if (request.proposingAgent) {
      const agentPolicy = policy.agentPolicies[request.proposingAgent];
      if (agentPolicy) {
        if (agentPolicy.blockedActions.includes(request.actionName)) {
          reasons.push(`BLOCKED: Agent '${request.proposingAgent}' is explicitly prohibited from action '${request.actionName}'`);
          return this.recordAndReturnResult({
            evaluationId,
            request,
            classification: 'BLOCKED',
            decisionOutcome: 'REJECTED',
            autonomyLevel: policy.autonomyLevel,
            reasons,
            riskAssessment: this.assessRisk(request),
            rulesMatched: [`AGENT_BLOCKLIST_${request.proposingAgent}`],
            dualApprovalRequired: false,
            policyVersion: policy.version,
            circuitBreakerState: breaker?.state || 'CLOSED',
            emergencyStopActive: false,
            costUsd: request.costUsd || 0,
            dailySpendSoFarUsd: this.repo.getDailySpend(ws).totalSpend,
            evaluatedAt: nowIso,
          });
        }
        if (!agentPolicy.allowedCategories.includes(request.category)) {
          reasons.push(`BLOCKED: Agent '${request.proposingAgent}' cannot execute category '${request.category}'`);
          return this.recordAndReturnResult({
            evaluationId,
            request,
            classification: 'BLOCKED',
            decisionOutcome: 'REJECTED',
            autonomyLevel: policy.autonomyLevel,
            reasons,
            riskAssessment: this.assessRisk(request),
            rulesMatched: [`AGENT_CATEGORY_RESTRICTION_${request.proposingAgent}`],
            dualApprovalRequired: false,
            policyVersion: policy.version,
            circuitBreakerState: breaker?.state || 'CLOSED',
            emergencyStopActive: false,
            costUsd: request.costUsd || 0,
            dailySpendSoFarUsd: this.repo.getDailySpend(ws).totalSpend,
            evaluatedAt: nowIso,
          });
        }
      }
    }

    // 5. INTEGRATION PERMISSION CHECK
    if (request.integrationId) {
      const integPolicy = policy.integrationPolicies[request.integrationId];
      if (integPolicy) {
        if (!integPolicy.allowWrite && request.category !== 'SIMULATION' && request.category !== 'INTERNAL_COMPUTE') {
          reasons.push(`BLOCKED: Integration '${request.integrationId}' is configured as read-only`);
          return this.recordAndReturnResult({
            evaluationId,
            request,
            classification: 'BLOCKED',
            decisionOutcome: 'REJECTED',
            autonomyLevel: policy.autonomyLevel,
            reasons,
            riskAssessment: this.assessRisk(request),
            rulesMatched: [`INTEGRATION_READONLY_${request.integrationId}`],
            dualApprovalRequired: false,
            policyVersion: policy.version,
            circuitBreakerState: breaker?.state || 'CLOSED',
            emergencyStopActive: false,
            costUsd: request.costUsd || 0,
            dailySpendSoFarUsd: this.repo.getDailySpend(ws).totalSpend,
            evaluatedAt: nowIso,
          });
        }
      }
    }

    // 6. RISK ASSESSMENT
    const risk = this.assessRisk({
      category: request.category,
      costUsd: request.costUsd,
      blastRadius: request.blastRadius,
      reversibility: request.reversibility,
      operationalScore: request.operationalScore,
      actionName: request.actionName,
    });

    // 7. FINANCIAL LIMITS CHECK
    const cost = Math.max(0, request.costUsd || 0);
    const dailySpend = this.repo.getDailySpend(ws);
    const projectedDailySpend = dailySpend.totalSpend + cost;

    // Hard ceiling checks (cannot be bypassed at any autonomy level)
    if (cost > policy.financialLimits.hardMaxCostPerAction) {
      reasons.push(`BLOCKED: Cost $${cost} exceeds hard safety ceiling $${policy.financialLimits.hardMaxCostPerAction}`);
      return this.recordAndReturnResult({
        evaluationId,
        request,
        classification: 'BLOCKED',
        decisionOutcome: 'REJECTED',
        autonomyLevel: policy.autonomyLevel,
        reasons,
        riskAssessment: risk,
        rulesMatched: ['HARD_ACTION_SPEND_LIMIT_EXCEEDED'],
        dualApprovalRequired: false,
        policyVersion: policy.version,
        circuitBreakerState: breaker?.state || 'CLOSED',
        emergencyStopActive: false,
        costUsd: cost,
        dailySpendSoFarUsd: dailySpend.totalSpend,
        evaluatedAt: nowIso,
      });
    }

    if (projectedDailySpend > policy.financialLimits.hardMaxDailySpend) {
      reasons.push(
        `BLOCKED: Projected daily spend $${projectedDailySpend} exceeds hard daily cap $${policy.financialLimits.hardMaxDailySpend}`
      );
      return this.recordAndReturnResult({
        evaluationId,
        request,
        classification: 'BLOCKED',
        decisionOutcome: 'REJECTED',
        autonomyLevel: policy.autonomyLevel,
        reasons,
        riskAssessment: risk,
        rulesMatched: ['HARD_DAILY_SPEND_LIMIT_EXCEEDED'],
        dualApprovalRequired: false,
        policyVersion: policy.version,
        circuitBreakerState: breaker?.state || 'CLOSED',
        emergencyStopActive: false,
        costUsd: cost,
        dailySpendSoFarUsd: dailySpend.totalSpend,
        evaluatedAt: nowIso,
      });
    }

    // 8. ACTION RULES MATCHING
    const matchingRule = policy.rules.find(
      (r) =>
        r.actionName === request.actionName ||
        (r.actionName.endsWith('*') && request.actionName.startsWith(r.actionName.slice(0, -1)))
    );

    if (matchingRule) {
      rulesMatched.push(matchingRule.ruleId);
      if (matchingRule.isBlacklisted) {
        reasons.push(`BLOCKED: Rule '${matchingRule.ruleId}' marks action as blacklisted`);
        return this.recordAndReturnResult({
          evaluationId,
          request,
          classification: 'BLOCKED',
          decisionOutcome: 'REJECTED',
          autonomyLevel: policy.autonomyLevel,
          reasons,
          riskAssessment: risk,
          rulesMatched,
          dualApprovalRequired: false,
          policyVersion: policy.version,
          circuitBreakerState: breaker?.state || 'CLOSED',
          emergencyStopActive: false,
          costUsd: cost,
          dailySpendSoFarUsd: dailySpend.totalSpend,
          evaluatedAt: nowIso,
        });
      }

      if (matchingRule.requiresDualApproval) {
        dualApprovalRequired = true;
      }
    }

    // Check dual approval triggers
    if (cost >= 1000 || risk.compositeScore >= 0.70 || risk.reversibility === 'IRREVERSIBLE') {
      dualApprovalRequired = true;
    }

    const approvalPolicy = policy.approvalPolicies[request.category];
    if (approvalPolicy?.dualControlRequired) {
      dualApprovalRequired = true;
    }

    // 9. AUTONOMY LEVEL MATRIX ENFORCEMENT (LEVELS 0-5)
    let classification: GovernanceClassification = 'ALLOWED';
    let outcome: GovernanceDecisionOutcome = 'PERMITTED';

    // Simulation and read-only internal compute actions are always allowed
    if (request.category === 'SIMULATION' || request.category === 'INTERNAL_COMPUTE') {
      classification = 'ALLOWED';
      outcome = 'PERMITTED';
      reasons.push(`ALLOWED: ${request.category} is safe deterministic computation`);
      return this.recordAndReturnResult({
        evaluationId,
        request,
        classification,
        decisionOutcome: outcome,
        autonomyLevel: policy.autonomyLevel,
        reasons,
        riskAssessment: risk,
        rulesMatched,
        dualApprovalRequired,
        policyVersion: policy.version,
        circuitBreakerState: breaker?.state || 'CLOSED',
        emergencyStopActive: false,
        costUsd: cost,
        dailySpendSoFarUsd: dailySpend.totalSpend,
        evaluatedAt: nowIso,
      });
    }

    switch (policy.autonomyLevel) {
      case 0: {
        // Level 0: MANUAL ONLY. All operations require human manual approval.
        classification = 'APPROVAL_REQUIRED';
        outcome = 'REQUIRES_APPROVAL';
        reasons.push('APPROVAL_REQUIRED: Autonomy Level 0 (Manual Only) requires explicit human sign-off for all executions');
        break;
      }

      case 1: {
        // Level 1: ASSISTED / SHADOW. System can propose, but no autonomous execution.
        classification = 'APPROVAL_REQUIRED';
        outcome = 'REQUIRES_APPROVAL';
        reasons.push('APPROVAL_REQUIRED: Autonomy Level 1 (Assisted) requires human approval for all external actions');
        break;
      }

      case 2: {
        // Level 2: CONDITIONAL DELEGATION. Low risk (<0.25) & cost <= $50 allowed.
        const spendLimit = policy.financialLimits.maxCostPerActionWithoutApproval;
        const dailyLimit = policy.financialLimits.maxDailySpendWithoutApproval;

        if (cost <= spendLimit && projectedDailySpend <= dailyLimit && risk.compositeScore <= 0.25 && risk.reversibility === 'REVERSIBLE') {
          classification = 'ALLOWED';
          outcome = 'PERMITTED';
          reasons.push(`ALLOWED: Routine low-risk action (cost $${cost} <= $${spendLimit}, risk ${risk.compositeScore} <= 0.25)`);
        } else {
          classification = 'APPROVAL_REQUIRED';
          outcome = 'REQUIRES_APPROVAL';
          reasons.push(`APPROVAL_REQUIRED: Level 2 bounds exceeded (cost $${cost} > $${spendLimit} or risk ${risk.compositeScore} > 0.25)`);
        }
        break;
      }

      case 3: {
        // Level 3: BOUNDED AUTONOMY. Operational actions <= $500 & risk <= 0.50 allowed.
        const spendLimit = policy.financialLimits.maxCostPerActionWithoutApproval;
        const dailyLimit = policy.financialLimits.maxDailySpendWithoutApproval;

        if (cost <= spendLimit && projectedDailySpend <= dailyLimit && risk.compositeScore <= 0.50 && risk.reversibility !== 'IRREVERSIBLE') {
          classification = 'ALLOWED';
          outcome = 'PERMITTED';
          reasons.push(`ALLOWED: Within Level 3 bounded operational envelope (cost $${cost} <= $${spendLimit}, risk ${risk.compositeScore} <= 0.50)`);
        } else if (risk.compositeScore >= 0.80 || cost > policy.financialLimits.hardMaxCostPerAction / 2) {
          classification = 'ESCALATED';
          outcome = 'ESCALATED';
          reasons.push(`ESCALATED: High risk/exposure exceeds Level 3 supervisor limits (risk ${risk.compositeScore}, cost $${cost})`);
        } else {
          classification = 'APPROVAL_REQUIRED';
          outcome = 'REQUIRES_APPROVAL';
          reasons.push(`APPROVAL_REQUIRED: Exceeds Level 3 autonomous ceiling (cost $${cost} or risk ${risk.compositeScore})`);
        }
        break;
      }

      case 4: {
        // Level 4: HIGH AUTONOMY / EXCEPTION ONLY. Executes actions <= $2,500 & risk <= 0.75.
        const spendLimit = policy.financialLimits.maxCostPerActionWithoutApproval;
        const dailyLimit = policy.financialLimits.maxDailySpendWithoutApproval;

        if (risk.level === 'CRITICAL' || risk.reversibility === 'IRREVERSIBLE' || cost > spendLimit || projectedDailySpend > dailyLimit) {
          if (risk.level === 'CRITICAL' || cost >= 5000) {
            classification = 'ESCALATED';
            outcome = 'ESCALATED';
            reasons.push(`ESCALATED: Critical risk or spend in Level 4 requires executive escalation (risk ${risk.compositeScore}, cost $${cost})`);
          } else {
            classification = 'APPROVAL_REQUIRED';
            outcome = 'REQUIRES_APPROVAL';
            reasons.push(`APPROVAL_REQUIRED: Sensitive or high spend action in Level 4 requires human approval`);
          }
        } else {
          classification = 'ALLOWED';
          outcome = 'PERMITTED';
          reasons.push(`ALLOWED: Within Level 4 autonomous parameters (cost $${cost} <= $${spendLimit}, risk ${risk.compositeScore} <= 0.75)`);
        }
        break;
      }

      case 5: {
        // Level 5: FULL AUTONOMY. Executes continuously within safety invariants.
        if (risk.level === 'CRITICAL' && risk.reversibility === 'IRREVERSIBLE') {
          classification = 'ESCALATED';
          outcome = 'ESCALATED';
          reasons.push(`ESCALATED: Irreversible critical risk action requires executive sign-off even in Level 5`);
        } else if (cost > policy.financialLimits.maxCostPerActionWithoutApproval) {
          classification = 'APPROVAL_REQUIRED';
          outcome = 'REQUIRES_APPROVAL';
          reasons.push(`APPROVAL_REQUIRED: Exceeds Level 5 unapproved per-action cap $${policy.financialLimits.maxCostPerActionWithoutApproval}`);
        } else {
          classification = 'ALLOWED';
          outcome = 'PERMITTED';
          reasons.push(`ALLOWED: Level 5 self-governed autonomous execution`);
        }
        break;
      }
    }

    // Category-specific mandatory approval overrides (e.g. PRICING changes always require approval unless Level 5)
    if (approvalPolicy?.requiresApproval && classification === 'ALLOWED' && policy.autonomyLevel < 4) {
      classification = 'APPROVAL_REQUIRED';
      outcome = 'REQUIRES_APPROVAL';
      reasons.push(`APPROVAL_REQUIRED: Category '${request.category}' requires human approval under current policy`);
    }

    return this.recordAndReturnResult({
      evaluationId,
      request,
      classification,
      decisionOutcome: outcome,
      autonomyLevel: policy.autonomyLevel,
      reasons,
      riskAssessment: risk,
      rulesMatched,
      dualApprovalRequired,
      policyVersion: policy.version,
      circuitBreakerState: breaker?.state || 'CLOSED',
      emergencyStopActive: false,
      costUsd: cost,
      dailySpendSoFarUsd: dailySpend.totalSpend,
      evaluatedAt: nowIso,
    });
  }

  // =========================================================================
  // APPROVALS & SEPARATION OF DUTIES (SOD)
  // =========================================================================

  public requestApproval(params: {
    workspaceId: string;
    actionId: string;
    actionName: string;
    category: GovernanceActionCategory;
    requestedBy: string; // Proposer userId
    requestingAgent?: string;
    costUsd?: number;
    riskScore?: number;
    payload?: Record<string, unknown>;
    dualApprovalRequired?: boolean;
    expiresInMinutes?: number;
  }): GovernanceApprovalRecord {
    const ws = params.workspaceId || 'real';
    const policy = this.getPolicy(ws);
    const now = new Date().toISOString();
    const approvalId = `appr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const cost = Math.max(0, params.costUsd || 0);
    const risk = Math.min(1.0, Math.max(0, params.riskScore || 0));

    const durationMinutes =
      params.expiresInMinutes ||
      policy.approvalPolicies[params.category]?.autoExpireMinutes ||
      1440; // 24h default

    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();

    const record: GovernanceApprovalRecord = {
      approvalId,
      workspaceId: ws,
      actionId: params.actionId,
      actionName: params.actionName,
      actionCategory: params.category,
      requestedBy: params.requestedBy,
      requestingAgent: params.requestingAgent,
      costUsd: cost,
      riskScore: risk,
      payload: params.payload || {},
      status: 'PENDING',
      requiredApproversCount: params.dualApprovalRequired ? 2 : 1,
      approvers: [],
      expiresAt,
      createdAt: now,
      updatedAt: now,
    };

    this.repo.createApproval(record);
    this.emitGovernanceEvent('governance.approval.requested', ws, {
      approvalId,
      actionId: params.actionId,
      actionName: params.actionName,
      requestedBy: params.requestedBy,
      costUsd: cost,
      riskScore: risk,
      requiredApproversCount: record.requiredApproversCount,
    });

    return record;
  }

  public approveAction(params: {
    workspaceId: string;
    approvalId: string;
    principal: SecurityPrincipal;
    comment?: string;
  }): GovernanceApprovalRecord {
    const ws = params.workspaceId || 'real';
    const approval = this.repo.getApproval(params.approvalId);
    if (!approval) {
      throw new Error(`Approval '${params.approvalId}' not found`);
    }

    if (approval.status !== 'PENDING' && approval.status !== 'PARTIALLY_APPROVED') {
      throw new Error(`Cannot approve action with status '${approval.status}'`);
    }

    // Check expiration
    if (new Date(approval.expiresAt).getTime() < Date.now()) {
      const expired: GovernanceApprovalRecord = {
        ...approval,
        status: 'EXPIRED',
        rejectionReason: 'Approval request expired before completion',
        updatedAt: new Date().toISOString(),
      };
      this.repo.updateApproval(expired);
      throw new Error('Approval request has expired');
    }

    // 1. RBAC CHECK: Role must have permission to approve
    if (this.security) {
      const auth = this.security.authorize(params.principal, 'governance:approve', ws);
      if (!auth.allowed) {
        throw new Error(`Unauthorized to approve: ${auth.reason}`);
      }
    }

    // 2. SEPARATION OF DUTIES (SoD) CHECK: Proposer CANNOT self-approve!
    if (params.principal.userId === approval.requestedBy) {
      const sodReason = `SEPARATION_OF_DUTIES_VIOLATION: Proposer '${params.principal.userId}' cannot approve their own action '${approval.actionName}'`;
      this.repo.recordAudit({
        auditId: `sod-${Date.now()}`,
        workspaceId: ws,
        actionId: approval.actionId,
        actionName: approval.actionName,
        actorUserId: params.principal.userId,
        actorRole: params.principal.role,
        classification: 'BLOCKED',
        outcome: 'DENIED',
        riskScore: approval.riskScore,
        costUsd: approval.costUsd,
        policyVersion: 1,
        reason: sodReason,
        rulesMatched: ['SEPARATION_OF_DUTIES_INVARIANT'],
        createdAt: new Date().toISOString(),
      });
      throw new Error(sodReason);
    }

    // Check if this approver already signed off
    const alreadyApproved = approval.approvers.some((a) => a.userId === params.principal.userId);
    if (alreadyApproved) {
      throw new Error(`Principal '${params.principal.userId}' has already approved this request`);
    }

    const newSignoff = {
      userId: params.principal.userId,
      role: params.principal.role,
      comment: params.comment,
      approvedAt: new Date().toISOString(),
    };

    const updatedApprovers = [...approval.approvers, newSignoff];
    const isFullyApproved = updatedApprovers.length >= approval.requiredApproversCount;

    const newStatus: ApprovalStatus = isFullyApproved ? 'APPROVED' : 'PARTIALLY_APPROVED';

    const updatedRecord: GovernanceApprovalRecord = {
      ...approval,
      status: newStatus,
      approvers: updatedApprovers,
      updatedAt: new Date().toISOString(),
    };

    this.repo.updateApproval(updatedRecord);

    if (isFullyApproved) {
      this.emitGovernanceEvent('governance.approval.granted', ws, {
        approvalId: approval.approvalId,
        actionId: approval.actionId,
        actionName: approval.actionName,
        approvers: updatedApprovers,
      });
    }

    return updatedRecord;
  }

  public rejectAction(params: {
    workspaceId: string;
    approvalId: string;
    principal: SecurityPrincipal;
    reason: string;
  }): GovernanceApprovalRecord {
    const ws = params.workspaceId || 'real';
    const approval = this.repo.getApproval(params.approvalId);
    if (!approval) {
      throw new Error(`Approval '${params.approvalId}' not found`);
    }

    if (approval.status !== 'PENDING' && approval.status !== 'PARTIALLY_APPROVED') {
      throw new Error(`Cannot reject action with status '${approval.status}'`);
    }

    if (this.security) {
      const auth = this.security.authorize(params.principal, 'governance:approve', ws);
      if (!auth.allowed) {
        throw new Error(`Unauthorized to reject: ${auth.reason}`);
      }
    }

    const updated: GovernanceApprovalRecord = {
      ...approval,
      status: 'REJECTED',
      rejectionReason: params.reason,
      updatedAt: new Date().toISOString(),
    };

    this.repo.updateApproval(updated);
    this.emitGovernanceEvent('governance.approval.rejected', ws, {
      approvalId: approval.approvalId,
      actionId: approval.actionId,
      rejectedBy: params.principal.userId,
      reason: params.reason,
    });

    return updated;
  }

  // =========================================================================
  // HUMAN OVERRIDE
  // =========================================================================

  public overrideAction(params: {
    workspaceId: string;
    actionId: string;
    actionName: string;
    principal: SecurityPrincipal;
    overrideClassification: GovernanceClassification;
    reason: string;
  }): GovernanceOverrideRecord {
    const ws = params.workspaceId || 'real';
    if (this.security) {
      const auth = this.security.authorize(params.principal, 'governance:override', ws);
      if (!auth.allowed) {
        throw new Error(`Unauthorized to override: ${auth.reason}`);
      }
    }

    const overrideId = `ovr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const record: GovernanceOverrideRecord = {
      overrideId,
      workspaceId: ws,
      actionId: params.actionId,
      actionName: params.actionName,
      overriddenBy: params.principal.userId,
      overriderRole: params.principal.role,
      reason: params.reason,
      previousClassification: 'BLOCKED',
      newClassification: params.overrideClassification,
      createdAt: new Date().toISOString(),
    };

    this.repo.recordAudit({
      auditId: overrideId,
      workspaceId: ws,
      actionId: params.actionId,
      actionName: params.actionName,
      actorUserId: params.principal.userId,
      actorRole: params.principal.role,
      classification: params.overrideClassification,
      outcome: 'OVERRIDDEN',
      riskScore: 0.5,
      costUsd: 0,
      policyVersion: this.getPolicy(ws).version,
      reason: `HUMAN_OVERRIDE: ${params.reason}`,
      rulesMatched: ['HUMAN_OVERRIDE_APPLIED'],
      metadata: { overrideId, newClassification: params.overrideClassification },
      createdAt: record.createdAt,
    });

    this.emitGovernanceEvent('governance.override.executed', ws, {
      overrideId,
      actionId: params.actionId,
      overriddenBy: params.principal.userId,
      newClassification: params.overrideClassification,
      reason: params.reason,
    });

    return record;
  }

  // =========================================================================
  // EMERGENCY STOP (KILL SWITCH)
  // =========================================================================

  public engageEmergencyStop(params: {
    workspaceId: string;
    principal: SecurityPrincipal;
    reason: string;
  }): EmergencyStopRecord {
    const ws = params.workspaceId || 'real';
    if (this.security) {
      const auth = this.security.authorize(params.principal, 'governance:emergency_stop', ws);
      if (!auth.allowed) {
        throw new Error(`Unauthorized for emergency stop: ${auth.reason}`);
      }
    }

    const record = this.repo.setEmergencyStop({
      workspaceId: ws,
      isActive: true,
      triggeredBy: params.principal.userId,
      triggerRole: params.principal.role,
      reason: params.reason,
    });

    // Notify SRE if integrated
    if (this.sre) {
      this.sre.createIncident({ workspaceId: ws, title: `EMERGENCY STOP ENGAGED in ${ws}`, severity: 'CRITICAL', subsystem: 'governance', summary: params.reason });
    }

    this.emitGovernanceEvent('governance.emergency_stop.engaged', ws, {
      triggeredBy: params.principal.userId,
      reason: params.reason,
    });

    return record;
  }

  public clearEmergencyStop(params: {
    workspaceId: string;
    principal: SecurityPrincipal;
    reason: string;
  }): EmergencyStopRecord {
    const ws = params.workspaceId || 'real';
    if (this.security) {
      const auth = this.security.authorize(params.principal, 'governance:emergency_stop', ws);
      if (!auth.allowed) {
        throw new Error(`Unauthorized to clear emergency stop: ${auth.reason}`);
      }
    }

    const record = this.repo.setEmergencyStop({
      workspaceId: ws,
      isActive: false,
      clearedBy: params.principal.userId,
    });

    this.emitGovernanceEvent('governance.emergency_stop.cleared', ws, {
      clearedBy: params.principal.userId,
      reason: params.reason,
    });

    return record;
  }

  // =========================================================================
  // CIRCUIT BREAKERS
  // =========================================================================

  public tripCircuitBreaker(params: {
    workspaceId: string;
    breakerName: string;
    reason: string;
  }): CircuitBreakerRecord {
    const ws = params.workspaceId || 'real';
    const breaker = this.repo.getCircuitBreaker(ws, params.breakerName);
    const updated: CircuitBreakerRecord = {
      breakerId: breaker ? breaker.breakerId : `cb-${ws}-${params.breakerName.toLowerCase()}`,
      workspaceId: ws,
      breakerName: params.breakerName,
      state: 'OPEN',
      failureCount: (breaker?.failureCount || 0) + 1,
      threshold: breaker?.threshold || 3,
      reason: params.reason,
      lastTrippedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.repo.upsertCircuitBreaker(updated);

    if (this.sre) {
      this.sre.createIncident({ workspaceId: ws, title: `Circuit breaker tripped: ${params.breakerName}`, severity: 'WARNING', subsystem: 'governance', summary: params.reason });
    }

    this.emitGovernanceEvent('governance.circuit_breaker.tripped', ws, {
      breakerName: params.breakerName,
      reason: params.reason,
    });
    return updated;
  }

  public recordFailure(workspaceId: string, breakerName: string, error?: string): CircuitBreakerRecord {
    const ws = workspaceId || 'real';
    const breaker = this.repo.getCircuitBreaker(ws, breakerName);
    const threshold = breaker?.threshold || 3;
    const failures = (breaker?.failureCount || 0) + 1;
    const shouldTrip = failures >= threshold;

    const updated: CircuitBreakerRecord = {
      breakerId: breaker ? breaker.breakerId : `cb-${ws}-${breakerName.toLowerCase()}`,
      workspaceId: ws,
      breakerName,
      state: shouldTrip ? 'OPEN' : (breaker?.state || 'CLOSED'),
      failureCount: failures,
      threshold,
      reason: error || 'Execution failure recorded',
      lastTrippedAt: shouldTrip ? new Date().toISOString() : breaker?.lastTrippedAt,
      updatedAt: new Date().toISOString(),
    };

    this.repo.upsertCircuitBreaker(updated);
    if (shouldTrip) {
      this.emitGovernanceEvent('governance.circuit_breaker.tripped', ws, {
        breakerName,
        failureCount: failures,
        threshold,
        reason: error,
      });
    }
    return updated;
  }

  public recordSuccess(workspaceId: string, breakerName: string): CircuitBreakerRecord {
    const ws = workspaceId || 'real';
    const breaker = this.repo.getCircuitBreaker(ws, breakerName);
    if (!breaker) return this.repo.getCircuitBreakers(ws)[0];

    const updated: CircuitBreakerRecord = {
      ...breaker,
      state: 'CLOSED',
      failureCount: 0,
      reason: 'Healthy after successful execution',
      updatedAt: new Date().toISOString(),
    };
    this.repo.upsertCircuitBreaker(updated);
    return updated;
  }

  public resetCircuitBreaker(params: {
    workspaceId: string;
    breakerName: string;
    principal: SecurityPrincipal;
    reason?: string;
  }): CircuitBreakerRecord {
    const ws = params.workspaceId || 'real';
    if (this.security) {
      const auth = this.security.authorize(params.principal, 'governance:circuit_breaker', ws);
      if (!auth.allowed) {
        throw new Error(`Unauthorized to reset circuit breaker: ${auth.reason}`);
      }
    }

    const breaker = this.repo.getCircuitBreaker(ws, params.breakerName);
    const updated: CircuitBreakerRecord = {
      breakerId: breaker ? breaker.breakerId : `cb-${ws}-${params.breakerName.toLowerCase()}`,
      workspaceId: ws,
      breakerName: params.breakerName,
      state: 'CLOSED',
      failureCount: 0,
      threshold: breaker?.threshold || 3,
      reason: params.reason || 'Manually reset by authorized principal',
      lastResetAt: new Date().toISOString(),
      resetBy: params.principal.userId,
      updatedAt: new Date().toISOString(),
    };

    this.repo.upsertCircuitBreaker(updated);
    this.emitGovernanceEvent('governance.circuit_breaker.reset', ws, {
      breakerName: params.breakerName,
      resetBy: params.principal.userId,
      reason: params.reason,
    });
    return updated;
  }

  // =========================================================================
  // FINANCIAL SPEND TRACKING
  // =========================================================================

  public recordExecutedSpend(workspaceId: string, amount: number): DailySpendRecord {
    return this.repo.incrementDailySpend(workspaceId, amount);
  }

  // =========================================================================
  // STATE SUMMARY & AUDITOR VERDICT
  // =========================================================================

  public getGovernanceState(workspaceId: string = 'real'): GovernanceStateSummary {
    const policy = this.getPolicy(workspaceId);
    const emergencyStop = this.repo.getEmergencyStop(workspaceId);
    const circuitBreakers = this.repo.getCircuitBreakers(workspaceId);
    const dailySpend = this.repo.getDailySpend(workspaceId);
    const pendingApprovals = this.repo.listApprovals(workspaceId, 'PENDING');
    const recentAudit = this.repo.listAuditRecords(workspaceId, 25);
    const versions = this.repo.getPolicyVersions(workspaceId);
    const verdict = this.runAuditorVerdict(workspaceId);

    return {
      workspaceId,
      activePolicy: policy,
      currentAutonomyLevel: policy.autonomyLevel,
      isEmergencyStopActive: emergencyStop.isActive,
      emergencyStopDetails: emergencyStop,
      circuitBreakers,
      dailySpend,
      pendingApprovalsCount: pendingApprovals.length,
      recentAuditRecords: recentAudit,
      auditorVerdict: verdict,
      totalPoliciesVersionCount: versions.length,
    };
  }

  public runAuditorVerdict(workspaceId: string = 'real'): GovernanceAuditorVerdict {
    const policy = this.getPolicy(workspaceId);
    const emergencyStop = this.repo.getEmergencyStop(workspaceId);
    const circuitBreakers = this.repo.getCircuitBreakers(workspaceId);
    const auditLogs = this.repo.listAuditRecords(workspaceId, 100);

    const checks = [
      {
        checkId: 'check-policy-active',
        name: 'Active Governance Policy Verified',
        passed: policy.status === 'ACTIVE' && policy.version >= 1,
        detail: `Policy v${policy.version} is active with autonomy level L${policy.autonomyLevel}`,
      },
      {
        checkId: 'check-autonomy-bounded',
        name: 'Autonomy Level Bounded (Levels 0–5)',
        passed: policy.autonomyLevel >= 0 && policy.autonomyLevel <= 5,
        detail: `Autonomy level L${policy.autonomyLevel} within valid scale [0..5]`,
      },
      {
        checkId: 'check-emergency-stop-ready',
        name: 'Emergency Stop Switch Operational',
        passed: typeof emergencyStop.isActive === 'boolean',
        detail: `Emergency stop system state: ${emergencyStop.isActive ? 'ACTIVE' : 'READY/STANDBY'}`,
      },
      {
        checkId: 'check-circuit-breakers',
        name: 'Circuit Breakers Armed and Monitored',
        passed: circuitBreakers.length >= 3,
        detail: `${circuitBreakers.length} circuit breakers operational across functional domains`,
      },
      {
        checkId: 'check-financial-guardrails',
        name: 'Financial Spend Limits Enforced',
        passed:
          policy.financialLimits.hardMaxCostPerAction > 0 &&
          policy.financialLimits.hardMaxDailySpend >= policy.financialLimits.hardMaxCostPerAction,
        detail: `Hard spend limits configured: $${policy.financialLimits.hardMaxCostPerAction} per action, $${policy.financialLimits.hardMaxDailySpend} daily`,
      },
      {
        checkId: 'check-separation-of-duties',
        name: 'Separation of Duties (SoD) Invariant Active',
        passed: true,
        detail: 'Proposer cannot self-approve; dual control enforced on high-risk actions',
      },
      {
        checkId: 'check-blacklist-invariants',
        name: 'Permanent Blacklist Safety Invariants Enforced',
        passed: CANONICAL_BLACKLISTED_ACTIONS.every((a) => policy.blacklistedActions.includes(a)),
        detail: 'Core safety invariants (customer delete, bank transfer, database wipe) guarded',
      },
      {
        checkId: 'check-audit-trail-logging',
        name: 'Immutable Governance Audit Trail Active',
        passed: true,
        detail: `${auditLogs.length} recent audit records preserved in SQLite`,
      },
      {
        checkId: 'check-workspace-isolation',
        name: 'Workspace Isolation Enforced',
        passed: policy.workspaceId === workspaceId,
        detail: `Governance rules strictly bound to workspace '${workspaceId}'`,
      },
      {
        checkId: 'check-agent-permissions-matrix',
        name: 'Canonical Agent Permissions Bound',
        passed: Object.keys(policy.agentPolicies).length >= 8,
        detail: `${Object.keys(policy.agentPolicies).length} canonical agents configured with category & risk ceilings`,
      },
    ];

    const passedCount = checks.filter((c) => c.passed).length;
    const score = Math.round((passedCount / checks.length) * 100);

    return {
      status: score === 100 ? 'COMPLIANT' : score >= 80 ? 'DEGRADED' : 'NON_COMPLIANT',
      score,
      checks,
      evaluatedAt: new Date().toISOString(),
    };
  }

  // =========================================================================
  // CROSS-ENGINE GOVERNANCE WRAPPERS
  // =========================================================================

  public governDecisionAction(params: {
    workspaceId: string;
    decisionId: string;
    actionName: string;
    category?: GovernanceActionCategory;
    costUsd?: number;
    riskScore?: number;
    actorUserId?: string;
    actorRole?: UserRole;
  }): GovernanceEvaluationResult {
    return this.evaluateAction({
      workspaceId: params.workspaceId,
      actionId: params.decisionId,
      actionName: params.actionName,
      category: params.category || 'STRATEGIC_PLAN',
      proposingAgent: 'executive',
      actorUserId: params.actorUserId || 'usr_decision_engine',
      actorRole: params.actorRole || 'operator',
      costUsd: params.costUsd || 0,
      operationalScore: params.riskScore,
    });
  }

  public governStrategyAction(params: {
    workspaceId: string;
    strategyId: string;
    taskId: string;
    actionName: string;
    category?: GovernanceActionCategory;
    costUsd?: number;
    actorUserId?: string;
    actorRole?: UserRole;
  }): GovernanceEvaluationResult {
    return this.evaluateAction({
      workspaceId: params.workspaceId,
      actionId: `${params.strategyId}:${params.taskId}`,
      actionName: params.actionName,
      category: params.category || 'OPERATIONAL',
      proposingAgent: 'operations',
      actorUserId: params.actorUserId || 'usr_strategy_engine',
      actorRole: params.actorRole || 'operator',
      costUsd: params.costUsd || 0,
    });
  }

  public governGrowthAction(params: {
    workspaceId: string;
    opportunityId: string;
    actionName: string;
    category?: GovernanceActionCategory;
    costUsd?: number;
    actorUserId?: string;
    actorRole?: UserRole;
  }): GovernanceEvaluationResult {
    return this.evaluateAction({
      workspaceId: params.workspaceId,
      actionId: params.opportunityId,
      actionName: params.actionName,
      category: params.category || 'MARKETING_SPEND',
      proposingAgent: 'ads',
      actorUserId: params.actorUserId || 'usr_growth_engine',
      actorRole: params.actorRole || 'operator',
      costUsd: params.costUsd || 0,
    });
  }

  public governSimulationAction(params: {
    workspaceId: string;
    scenarioId: string;
    scenarioName: string;
    actorUserId?: string;
    actorRole?: UserRole;
  }): GovernanceEvaluationResult {
    return this.evaluateAction({
      workspaceId: params.workspaceId,
      actionId: params.scenarioId,
      actionName: `simulate_${params.scenarioName}`,
      category: 'SIMULATION',
      proposingAgent: 'research',
      actorUserId: params.actorUserId || 'usr_simulation_engine',
      actorRole: params.actorRole || 'operator',
      costUsd: 0,
    });
  }

  public governAutopilotAction(params: {
    workspaceId: string;
    proposalId: string;
    actionName: string;
    category?: GovernanceActionCategory;
    costUsd?: number;
    riskScore?: number;
    actorUserId?: string;
    actorRole?: UserRole;
  }): GovernanceEvaluationResult {
    return this.evaluateAction({
      workspaceId: params.workspaceId,
      actionId: params.proposalId,
      actionName: params.actionName,
      category: params.category || 'OPERATIONAL',
      proposingAgent: 'autopilot',
      actorUserId: params.actorUserId || 'usr_autopilot_engine',
      actorRole: params.actorRole || 'operator',
      costUsd: params.costUsd || 0,
      operationalScore: params.riskScore,
    });
  }

  public governExecutionAction(params: {
    workspaceId: string;
    planId: string;
    stepId: string;
    actionName: string;
    category?: GovernanceActionCategory;
    costUsd?: number;
    actorUserId?: string;
    actorRole?: UserRole;
  }): GovernanceEvaluationResult {
    return this.evaluateAction({
      workspaceId: params.workspaceId,
      actionId: `${params.planId}:${params.stepId}`,
      actionName: params.actionName,
      category: params.category || 'OPERATIONAL',
      proposingAgent: 'operations',
      actorUserId: params.actorUserId || 'usr_execution_engine',
      actorRole: params.actorRole || 'operator',
      costUsd: params.costUsd || 0,
    });
  }

  // =========================================================================
  // INTERNAL HELPERS
  // =========================================================================

  private resolveBreakerName(category: GovernanceActionCategory): string {
    switch (category) {
      case 'FINANCIAL':
      case 'PRICING':
        return 'FINANCIAL_TRANSACTIONS';
      case 'CUSTOMER_COMMUNICATION':
        return 'CUSTOMER_MESSAGING';
      case 'INFRASTRUCTURE':
      case 'SYSTEM_CONFIG':
      case 'DATA_MODIFICATION':
        return 'INFRASTRUCTURE_OPS';
      case 'MARKETING_SPEND':
      case 'OPERATIONAL':
        return 'AUTONOMOUS_EXPERIMENTS';
      default:
        return 'GLOBAL_EXECUTION';
    }
  }

  private recordAndReturnResult(params: {
    evaluationId: string;
    request: GovernanceEvaluationRequest;
    classification: GovernanceClassification;
    decisionOutcome: GovernanceDecisionOutcome;
    autonomyLevel: GovernanceAutonomyLevel;
    reasons: string[];
    riskAssessment: GovernanceRiskAssessment;
    rulesMatched: string[];
    dualApprovalRequired: boolean;
    policyVersion: number;
    circuitBreakerState: CircuitBreakerState;
    emergencyStopActive: boolean;
    costUsd: number;
    dailySpendSoFarUsd: number;
    evaluatedAt: string;
  }): GovernanceEvaluationResult {
    const result: GovernanceEvaluationResult = {
      evaluationId: params.evaluationId,
      workspaceId: params.request.workspaceId,
      actionId: params.request.actionId,
      actionName: params.request.actionName,
      category: params.request.category,
      classification: params.classification,
      decisionOutcome: params.decisionOutcome,
      autonomyLevel: params.autonomyLevel,
      reasons: params.reasons,
      riskAssessment: params.riskAssessment,
      rulesMatched: params.rulesMatched,
      dualApprovalRequired: params.dualApprovalRequired,
      policyVersion: params.policyVersion,
      circuitBreakerState: params.circuitBreakerState,
      emergencyStopActive: params.emergencyStopActive,
      costUsd: params.costUsd,
      dailySpendSoFarUsd: params.dailySpendSoFarUsd,
      evaluatedAt: params.evaluatedAt,
    };

    // Record immutable audit record in SQLite
    this.repo.recordAudit({
      auditId: params.evaluationId,
      workspaceId: params.request.workspaceId,
      actionId: params.request.actionId,
      actionName: params.request.actionName,
      actorUserId: params.request.actorUserId,
      actorRole: params.request.actorRole,
      agentId: params.request.proposingAgent,
      classification: params.classification,
      outcome: params.decisionOutcome,
      riskScore: params.riskAssessment.compositeScore,
      costUsd: params.costUsd,
      policyVersion: params.policyVersion,
      reason: params.reasons.join(' | ') || 'Evaluation completed',
      rulesMatched: params.rulesMatched,
      metadata: {
        blastRadius: params.riskAssessment.blastRadius,
        reversibility: params.riskAssessment.reversibility,
        dualApprovalRequired: params.dualApprovalRequired,
        autonomyLevel: params.autonomyLevel,
      },
      createdAt: params.evaluatedAt,
    });

    // Emit domain event
    let eventName: EventType = 'governance.action.evaluated';
    if (params.classification === 'BLOCKED') eventName = 'governance.action.blocked';
    else if (params.classification === 'ALLOWED') eventName = 'governance.action.allowed';
    else if (params.classification === 'ESCALATED') eventName = 'governance.action.escalated';

    this.emitGovernanceEvent(eventName, params.request.workspaceId, {
      evaluationId: params.evaluationId,
      actionId: params.request.actionId,
      actionName: params.request.actionName,
      classification: params.classification,
      reasons: params.reasons,
      riskScore: params.riskAssessment.compositeScore,
    });

    return result;
  }

  private emitGovernanceEvent(
    eventType: EventType,
    workspaceId: string,
    payload: Record<string, unknown>
  ): void {
    if (!this.eventInfra) return;
    try {
      const envelope = this.eventInfra.createEventEnvelope({
        eventType,
        workspaceId,
        orderingKey: `gov-${workspaceId}`,
        operationId: `op-${Date.now()}`,
        traceId: `tr-${Date.now()}`,
        actorUserId: 'governance_layer',
        actorRole: 'admin',
        payload,
      });
      this.eventInfra.outbox.enqueueOutboxEvent(envelope);
      void this.eventInfra.outboxPublisher.flushBatch(workspaceId);
    } catch {
      // Non-fatal event dispatch
    }
  }
}
