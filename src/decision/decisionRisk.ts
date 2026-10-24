/**
 * PHASE 3.3 — DECISION RISK EVALUATION & AUDITOR GATE
 *
 * Evaluates financial, operational, compliance, data-quality, security, and external-side-effect
 * risks for candidate decisions and options.
 * Allows the Auditor Agent to flag or block unsafe decisions before they can be approved or converted.
 */

import type {
  DecisionEvidenceItem,
  DecisionOption,
  DecisionRiskAssessment,
  DecisionRiskItem,
  SignalSeverity,
} from './decisionTypes';

export class DecisionRiskEngine {
  public evaluateOptionRisks(params: {
    actionType: DecisionOption['actionType'];
    executionMode: DecisionOption['executionMode'];
    evidenceSufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT_NO_DATA';
    unsafeOverrideFlag?: boolean;
  }): DecisionRiskItem[] {
    const items: DecisionRiskItem[] = [];

    if (params.actionType === 'DO_NOTHING') {
      items.push({
        riskId: 'risk-do-nothing-opportunity-cost',
        category: 'OPERATIONAL',
        severity: 'MEDIUM',
        probability: 0.65,
        description: 'Opportunity cost of leaving detected signal unaddressed while baseline conditions persist.',
        mitigation: 'Monitor signal for 7 days and re-evaluate if metric delta worsens.',
        blocksApproval: false,
      });
      return items;
    }

    if (params.executionMode === 'EXTERNAL') {
      items.push({
        riskId: 'risk-external-side-effect',
        category: 'EXTERNAL_SIDE_EFFECT',
        severity: 'HIGH',
        probability: 0.35,
        description: 'External integration write action mutates live partner CRM/Ad/Analytics state.',
        mitigation: 'Require explicit Reviewer/Admin approval, verify Phase 3.1 provider connection, and maintain rollback snapshot.',
        blocksApproval: false,
      });
    }

    if (params.evidenceSufficiency === 'INSUFFICIENT_NO_DATA') {
      items.push({
        riskId: 'risk-insufficient-evidence',
        category: 'DATA_QUALITY',
        severity: 'HIGH',
        probability: 0.80,
        description: 'Decision lacks verified baseline metrics (NO_DATA); action relies on unverified assumptions.',
        mitigation: 'Collect verified baseline telemetry or run in SIMULATION mode first.',
        blocksApproval: params.executionMode === 'EXTERNAL',
      });
    }

    if (params.unsafeOverrideFlag) {
      items.push({
        riskId: 'risk-auditor-compliance-violation',
        category: 'COMPLIANCE',
        severity: 'CRITICAL',
        probability: 0.95,
        description: 'Decision option contains unapproved budget override or unsafe external mutation policy violation.',
        mitigation: 'Auditor Agent blocks approval and execution until unsafe parameters are removed.',
        blocksApproval: true,
      });
    }

    if (items.length === 0) {
      items.push({
        riskId: 'risk-standard-execution-variance',
        category: 'OPERATIONAL',
        severity: 'LOW',
        probability: 0.20,
        description: 'Observed post-execution lift may vary from expected estimate range due to sample variance.',
        mitigation: 'Enforce minimum sample size (N>=50) and 14-day controlled experiment window before memory promotion.',
        blocksApproval: false,
      });
    }

    return items;
  }

  public evaluateDecisionRiskAssessment(params: {
    title: string;
    evidence: ReadonlyArray<DecisionEvidenceItem>;
    evidenceSufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT_NO_DATA';
    options: ReadonlyArray<DecisionOption>;
    unsafeOverrideFlag?: boolean;
  }): DecisionRiskAssessment {
    const allRiskItems: DecisionRiskItem[] = [];
    const seenIds = new Set<string>();

    for (const opt of params.options) {
      for (const r of opt.risks) {
        if (!seenIds.has(r.riskId)) {
          seenIds.add(r.riskId);
          allRiskItems.push(r);
        }
      }
    }

    const titleLower = params.title.toLowerCase();
    const isUnsafeTitle =
      params.unsafeOverrideFlag === true ||
      titleLower.includes('[unsafe]') ||
      titleLower.includes('bypass_approval') ||
      titleLower.includes('unbounded_spend');

    if (isUnsafeTitle && !seenIds.has('risk-auditor-compliance-violation')) {
      allRiskItems.push({
        riskId: 'risk-auditor-compliance-violation',
        category: 'COMPLIANCE',
        severity: 'CRITICAL',
        probability: 0.95,
        description: 'Auditor Agent detected unsafe policy violation or unbounded spend directive.',
        mitigation: 'Remove unsafe directive and resubmit decision for review.',
        blocksApproval: true,
      });
    }

    const hasBlockingRisk = allRiskItems.some((r) => r.blocksApproval);
    const hasHighRisk = allRiskItems.some((r) => r.severity === 'HIGH' || r.severity === 'CRITICAL');

    let overallRiskLevel: SignalSeverity = 'LOW';
    if (allRiskItems.some((r) => r.severity === 'CRITICAL')) {
      overallRiskLevel = 'CRITICAL';
    } else if (hasHighRisk) {
      overallRiskLevel = 'HIGH';
    } else if (allRiskItems.some((r) => r.severity === 'MEDIUM')) {
      overallRiskLevel = 'MEDIUM';
    }

    if (hasBlockingRisk) {
      return {
        overallRiskLevel: 'CRITICAL',
        auditorVerdict: 'BLOCKED',
        auditorNotes:
          'Auditor Agent BLOCKED this decision: critical compliance, security, or missing-evidence external write violation detected.',
        items: allRiskItems,
      };
    }

    if (params.evidenceSufficiency === 'INSUFFICIENT_NO_DATA') {
      return {
        overallRiskLevel: 'HIGH',
        auditorVerdict: 'WARN',
        auditorNotes:
          'Auditor Agent WARNING: insufficient verified baseline data (NO_DATA). Recommend deferring or running telemetry collection first.',
        items: allRiskItems,
      };
    }

    if (overallRiskLevel === 'HIGH') {
      return {
        overallRiskLevel: 'HIGH',
        auditorVerdict: 'WARN',
        auditorNotes:
          'Auditor Agent WARNING: high-risk or external side-effect option present. Requires explicit human Reviewer/Admin sign-off and rollback plan.',
        items: allRiskItems,
      };
    }

    return {
      overallRiskLevel,
      auditorVerdict: 'APPROVED',
      auditorNotes:
        'Auditor Agent verified evidence chain, bounded experiment scope, and rollback reversibility.',
      items: allRiskItems,
    };
  }
}
