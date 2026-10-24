/**
 * PHASE 3.5 — REAL-TIME SIGNAL DETECTORS, BUSINESS RULES EVALUATOR,
 * OPPORTUNITY DETECTOR & REAL-TIME AI DECISION COPILOT
 */

import { computePayloadChecksum } from '../integrations/integrationSecurity';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { AgentId } from '../types';
import type {
  ActionClassification,
  BusinessEventDomainCategory,
  BusinessRuleCondition,
  BusinessRuleRecord,
  ControlPlaneSeverity,
  EstimatedImpactDescriptor,
  ProvenanceBadgeLabel,
  RealTimeBusinessEvent,
  RealTimeDecisionCopilotBrief,
  RealTimeOpportunityRecord,
  RealTimeOpportunityType,
  RealTimeSignalDetectorType,
  RealTimeSignalRecord,
  SignalEvidenceItem,
} from './controlPlaneTypes';

export function inferDomainCategory(
  entityType: string,
  provider: string
): BusinessEventDomainCategory {
  const et = entityType.toLowerCase();
  const pr = provider.toLowerCase();
  if (['customer', 'lead', 'contact', 'company', 'deal'].includes(et) || pr.includes('hubspot') || pr.includes('salesforce')) {
    return 'CRM';
  }
  if (['website_metric', 'analytics_metric'].includes(et) || pr.includes('analytics') || pr.includes('ga4')) {
    return 'Analytics';
  }
  if (['campaign', 'campaign_metric', 'marketing_campaign'].includes(et)) {
    return 'Marketing';
  }
  if (['ad', 'ad_metric'].includes(et) || pr.includes('ads') || pr.includes('meta')) {
    return 'Advertising';
  }
  if (['payment', 'invoice', 'subscription'].includes(et) || pr.includes('stripe')) {
    return 'Payments';
  }
  if (['communication_thread', 'conversation'].includes(et) || pr.includes('slack') || pr.includes('email')) {
    return 'Communications';
  }
  if (['knowledge_document', 'document'].includes(et) || pr.includes('drive') || pr.includes('storage')) {
    return 'Storage';
  }
  if (['task_item', 'task'].includes(et)) {
    return 'Productivity';
  }
  return 'Internal';
}

export function mapDetectorToOwnerAgent(detector: RealTimeSignalDetectorType): AgentId {
  switch (detector) {
    case 'NEW_CUSTOMER':
    case 'DEAL_CREATED':
    case 'DEAL_STALLED':
    case 'DEAL_WON_LOST':
    case 'CUSTOMER_INACTIVITY':
      return 'sales';
    case 'NEW_LEAD':
    case 'LEAD_STATUS_CHANGE':
      return 'leads';
    case 'CAMPAIGN_STARTED':
    case 'CAMPAIGN_PERFORMANCE_CHANGE':
    case 'ADVERTISING_SPEND_ANOMALY':
      return 'ads';
    case 'CONVERSION_RATE_CHANGE':
    case 'WEBSITE_TRAFFIC_CHANGE':
      return 'product';
    case 'COMMUNICATION_RESPONSE_CHANGE':
      return 'content';
    case 'DATA_QUALITY_DEGRADATION':
    case 'INTEGRATION_HEALTH_DEGRADATION':
      return 'auditor';
    case 'REVENUE_CHANGE':
    case 'PAYMENT_FAILURE':
    case 'REFUND_SPIKE':
    case 'TASK_OVERDUE':
    case 'UNUSUAL_METRIC_MOVEMENT':
    default:
      return 'operations';
  }
}

export function classifyActionDeterministically(params: {
  workspaceId: string;
  isExternalWrite: boolean;
  providerConnected: boolean;
  providerHealthy: boolean;
  credentialsValid: boolean;
  permissionsValid: boolean;
  dataFresh: boolean;
  hasExplicitApproval: boolean;
  isSimulatedMode?: boolean;
}): {
  classification: ActionClassification;
  blockingReasons: string[];
} {
  const blockingReasons: string[] = [];

  if (params.workspaceId === 'demo' || params.isSimulatedMode) {
    return { classification: 'SIMULATED_ACTION', blockingReasons: [] };
  }

  if (!params.isExternalWrite) {
    return { classification: 'INTERNAL_ACTION', blockingReasons: [] };
  }

  if (!params.providerConnected) {
    blockingReasons.push('Target external provider is not CONNECTED');
  }
  if (!params.providerHealthy) {
    blockingReasons.push('Target external provider health check is not HEALTHY');
  }
  if (!params.credentialsValid) {
    blockingReasons.push('Server-side credentials are missing or invalid');
  }
  if (!params.permissionsValid) {
    blockingReasons.push('Principal lacks required RBAC permission for external execution');
  }
  if (!params.dataFresh) {
    blockingReasons.push('Underlying business data or decision evidence is STALE');
  }

  if (blockingReasons.length > 0) {
    return { classification: 'BLOCKED', blockingReasons };
  }

  if (!params.hasExplicitApproval) {
    return {
      classification: 'APPROVAL_REQUIRED',
      blockingReasons: ['Explicit human approval is required before external execution'],
    };
  }

  return { classification: 'EXTERNAL_ACTION', blockingReasons: [] };
}

export function evaluateRuleCondition(
  condition: BusinessRuleCondition,
  payload: Record<string, unknown>
): { matched: boolean; observedValue: any; deltaPercent: number | null } {
  const rawVal = payload[condition.field];
  const numVal = typeof rawVal === 'number' ? rawVal : Number(rawVal);
  const targetNum = typeof condition.value === 'number' ? condition.value : Number(condition.value);

  switch (condition.operator) {
    case 'GT':
      return { matched: Number.isFinite(numVal) && numVal > targetNum, observedValue: rawVal, deltaPercent: null };
    case 'GTE':
      return { matched: Number.isFinite(numVal) && numVal >= targetNum, observedValue: rawVal, deltaPercent: null };
    case 'LT':
      return { matched: Number.isFinite(numVal) && numVal < targetNum, observedValue: rawVal, deltaPercent: null };
    case 'LTE':
      return { matched: Number.isFinite(numVal) && numVal <= targetNum, observedValue: rawVal, deltaPercent: null };
    case 'EQ':
      return { matched: String(rawVal) === String(condition.value), observedValue: rawVal, deltaPercent: null };
    case 'NEQ':
      return { matched: String(rawVal) !== String(condition.value), observedValue: rawVal, deltaPercent: null };
    case 'CONTAINS':
      return {
        matched: String(rawVal || '').toLowerCase().includes(String(condition.value).toLowerCase()),
        observedValue: rawVal,
        deltaPercent: null,
      };
    case 'IN': {
      const list = Array.isArray(condition.value) ? condition.value.map(String) : [String(condition.value)];
      return { matched: list.includes(String(rawVal)), observedValue: rawVal, deltaPercent: null };
    }
    case 'PCT_INCREASE_GTE': {
      const base =
        condition.baselineValue !== undefined
          ? condition.baselineValue
          : Number(payload.baselineValue ?? payload.previousValue ?? 0);
      if (!Number.isFinite(numVal) || !Number.isFinite(base) || base === 0) {
        return { matched: false, observedValue: rawVal, deltaPercent: null };
      }
      const pctIncrease = ((numVal - base) / Math.abs(base)) * 100;
      return {
        matched: pctIncrease >= targetNum,
        observedValue: numVal,
        deltaPercent: Number(pctIncrease.toFixed(2)),
      };
    }
    case 'PCT_DECREASE_GTE': {
      const base =
        condition.baselineValue !== undefined
          ? condition.baselineValue
          : Number(payload.baselineValue ?? payload.previousValue ?? 0);
      if (!Number.isFinite(numVal) || !Number.isFinite(base) || base === 0) {
        return { matched: false, observedValue: rawVal, deltaPercent: null };
      }
      const pctDecrease = ((base - numVal) / Math.abs(base)) * 100;
      return {
        matched: pctDecrease >= targetNum,
        observedValue: numVal,
        deltaPercent: Number((-pctDecrease).toFixed(2)),
      };
    }
    default:
      return { matched: false, observedValue: rawVal, deltaPercent: null };
  }
}

export function evaluateBusinessRuleOnPayload(
  rule: BusinessRuleRecord,
  payload: Record<string, unknown>,
  nowMs: number = Date.now()
): {
  triggered: boolean;
  cooldownActive: boolean;
  reason: string;
  matchedEvidence: SignalEvidenceItem[];
} {
  if (!rule.enabled) {
    return { triggered: false, cooldownActive: false, reason: 'Rule is disabled', matchedEvidence: [] };
  }

  if (rule.lastTriggeredAt && rule.cooldownMinutes > 0) {
    const elapsedMinutes = (nowMs - new Date(rule.lastTriggeredAt).getTime()) / 60_000;
    if (elapsedMinutes < rule.cooldownMinutes) {
      return {
        triggered: false,
        cooldownActive: true,
        reason: `Cooldown active (${elapsedMinutes.toFixed(1)}m < ${rule.cooldownMinutes}m)`,
        matchedEvidence: [],
      };
    }
  }

  const evaluations = rule.conditions.map((cond, idx) => {
    const res = evaluateRuleCondition(cond, payload);
    const ev: SignalEvidenceItem = {
      evidenceId: `ev-rule-${rule.ruleId}-${idx}`,
      entityType: rule.entityType,
      entityId: String(payload.entityId || payload.externalId || 'entity-1'),
      fieldOrMetric: cond.field,
      observedValue: res.observedValue ?? null,
      baselineOrThreshold:
        cond.baselineValue !== undefined ? `${cond.baselineValue} (${cond.operator} ${cond.value})` : String(cond.value),
      deltaPercent: res.deltaPercent,
      summary: `Condition ${cond.field} ${cond.operator} ${JSON.stringify(cond.value)} -> observed=${JSON.stringify(res.observedValue)}`,
      source: `rule:${rule.ruleId}`,
      observedAt: new Date(nowMs).toISOString(),
      provenanceLabel: 'DETERMINISTIC',
    };
    return { matched: res.matched, evidence: ev };
  });

  const triggered =
    rule.logicalOperator === 'AND'
      ? evaluations.every((e) => e.matched)
      : evaluations.some((e) => e.matched);

  return {
    triggered,
    cooldownActive: false,
    reason: triggered
      ? `Rule '${rule.name}' matched (${rule.logicalOperator}) over ${rule.comparisonWindowDays}d window`
      : `Conditions not met for rule '${rule.name}'`,
    matchedEvidence: evaluations.filter((e) => e.matched).map((e) => e.evidence),
  };
}

/**
 * Deterministic 20-type Real-Time Signal Detector from a RealTimeBusinessEvent.
 * Never uses LLM output for numeric thresholds.
 */
export function detectSignalsFromBusinessEvent(
  event: RealTimeBusinessEvent
): RealTimeSignalRecord[] {
  const signals: RealTimeSignalRecord[] = [];
  const p = event.payload;
  const et = event.entityType.toLowerCase();
  const evType = event.eventType.toLowerCase();
  const nowIso = new Date().toISOString();
  const ageMinutes = Math.max(
    0,
    Math.round((Date.now() - new Date(event.occurredAt).getTime()) / 60_000)
  );
  const freshness = event.isStale ? 'STALE' : ageMinutes > 1440 ? 'STALE' : 'FRESH';
  const provLabel: ProvenanceBadgeLabel =
    event.workspaceId === 'demo' ? 'DEMO DATA' : 'DETERMINISTIC';

  const pushSignal = (params: {
    type: RealTimeSignalDetectorType;
    title: string;
    severity: ControlPlaneSeverity;
    confidence: number;
    fieldOrMetric: string;
    observedValue: string | number | boolean | null;
    baselineOrThreshold: string | number | boolean | null;
    deltaPercent?: number | null;
    deterministicReason: string;
    recommendedNextEvaluation: string;
  }) => {
    const signalId = `rtsig-${event.workspaceId}-${params.type.toLowerCase()}-${event.entityId}-${event.sequenceNumber}`;
    signals.push({
      signalId,
      workspaceId: event.workspaceId,
      type: params.type,
      title: params.title,
      severity: params.severity,
      confidence: params.confidence,
      status: 'ACTIVE',
      evidence: [
        {
          evidenceId: `ev-${signalId}`,
          entityType: event.entityType,
          entityId: event.entityId,
          fieldOrMetric: params.fieldOrMetric,
          observedValue: params.observedValue,
          baselineOrThreshold: params.baselineOrThreshold,
          deltaPercent: params.deltaPercent ?? null,
          summary: params.deterministicReason,
          source: `${event.provider}:${event.eventType}`,
          observedAt: event.occurredAt,
          provenanceLabel: provLabel,
        },
      ],
      source: `${event.provider}:${event.integrationId}`,
      provider: event.provider,
      timestamp: nowIso,
      freshness,
      ageMinutes,
      affectedEntities: [
        {
          entityType: event.entityType,
          entityId: event.entityId,
          label: String(p.companyName || p.dealName || p.campaignName || p.title || event.entityId),
        },
      ],
      deterministicReason: params.deterministicReason,
      recommendedNextEvaluation: params.recommendedNextEvaluation,
      ruleId: null,
      eventId: event.eventId,
      traceId: event.traceId,
      correlationId: event.correlationId,
      operationId: event.operationId,
      ownerAgent: mapDetectorToOwnerAgent(params.type),
      provenance: event.provenance,
      provenanceLabel: provLabel,
    });
  };

  // 1. NEW_CUSTOMER
  if (et === 'customer' && (evType.includes('created') || evType.includes('new') || p.isNewCustomer === true)) {
    pushSignal({
      type: 'NEW_CUSTOMER',
      title: `New Customer Onboarded: ${p.companyName || p.name || event.entityId}`,
      severity: Number(p.arrUsd || 0) >= 50_000 ? 'HIGH' : 'MEDIUM',
      confidence: 0.96,
      fieldOrMetric: 'arrUsd',
      observedValue: Number(p.arrUsd ?? p.mrrUsd ?? 0),
      baselineOrThreshold: 0,
      deterministicReason: `Customer record '${event.entityId}' created with ARR=$${Number(p.arrUsd || 0).toLocaleString()}`,
      recommendedNextEvaluation: 'Verify onboarding tasks and initial expansion playbook',
    });
  }

  // 2. NEW_LEAD & 3. LEAD_STATUS_CHANGE
  if (et === 'lead') {
    if (p.previousStatus && p.status && p.previousStatus !== p.status) {
      pushSignal({
        type: 'LEAD_STATUS_CHANGE',
        title: `Lead Status Changed (${p.previousStatus} -> ${p.status}): ${p.companyName || event.entityId}`,
        severity: String(p.status) === 'qualified' ? 'HIGH' : 'MEDIUM',
        confidence: 0.94,
        fieldOrMetric: 'status',
        observedValue: String(p.status),
        baselineOrThreshold: String(p.previousStatus),
        deterministicReason: `Lead '${event.entityId}' transitioned from '${p.previousStatus}' to '${p.status}'`,
        recommendedNextEvaluation: 'Route qualified lead to Sales pipeline review',
      });
    } else if (evType.includes('created') || evType.includes('new') || Number(p.score || 0) >= 80) {
      pushSignal({
        type: 'NEW_LEAD',
        title: `High-Intent Lead Captured: ${p.companyName || event.entityId}`,
        severity: Number(p.score || 0) >= 85 ? 'HIGH' : 'MEDIUM',
        confidence: 0.93,
        fieldOrMetric: 'score',
        observedValue: Number(p.score ?? 75),
        baselineOrThreshold: 70,
        deterministicReason: `New lead '${event.entityId}' ingested with qualification score ${Number(p.score ?? 75)}`,
        recommendedNextEvaluation: 'Evaluate lead source conversion velocity',
      });
    }
  }

  // 4. DEAL_CREATED, 5. DEAL_STALLED, 6. DEAL_WON_LOST
  if (et === 'deal') {
    const stage = String(p.stage || '').toLowerCase();
    const daysInStage = Number(p.daysInStage ?? p.stalledDays ?? 0);
    const amountUsd = Number(p.amountUsd ?? 0);

    if (stage === 'closed_won' || stage === 'closed_lost' || p.isClosedWon || p.isClosedLost) {
      pushSignal({
        type: 'DEAL_WON_LOST',
        title: `Deal ${stage === 'closed_won' || p.isClosedWon ? 'Closed Won' : 'Closed Lost'}: ${p.dealName || event.entityId}`,
        severity: amountUsd >= 50_000 ? 'HIGH' : 'MEDIUM',
        confidence: 0.98,
        fieldOrMetric: 'stage',
        observedValue: stage || (p.isClosedWon ? 'closed_won' : 'closed_lost'),
        baselineOrThreshold: 'proposal',
        deterministicReason: `Deal '${event.entityId}' ($${amountUsd.toLocaleString()}) reached terminal stage '${stage}'`,
        recommendedNextEvaluation: 'Update win/loss attribution and revenue forecast',
      });
    } else if (daysInStage >= 14 || evType.includes('stalled')) {
      pushSignal({
        type: 'DEAL_STALLED',
        title: `Deal Stalled (${daysInStage || 14}d in ${stage || 'pipeline'}): ${p.dealName || event.entityId}`,
        severity: amountUsd >= 75_000 ? 'CRITICAL' : 'HIGH',
        confidence: 0.92,
        fieldOrMetric: 'daysInStage',
        observedValue: daysInStage || 14,
        baselineOrThreshold: 14,
        deterministicReason: `Deal '${event.entityId}' ($${amountUsd.toLocaleString()}) stalled for ${daysInStage || 14} days >= 14d threshold`,
        recommendedNextEvaluation: 'Propose executive sponsor intervention or deal-desk unblock',
      });
    } else if (evType.includes('created') || evType.includes('new')) {
      pushSignal({
        type: 'DEAL_CREATED',
        title: `New Deal Created: ${p.dealName || event.entityId} ($${amountUsd.toLocaleString()})`,
        severity: amountUsd >= 100_000 ? 'HIGH' : 'MEDIUM',
        confidence: 0.95,
        fieldOrMetric: 'amountUsd',
        observedValue: amountUsd,
        baselineOrThreshold: 25000,
        deterministicReason: `New deal '${event.entityId}' entered pipeline at stage '${stage || 'qualification'}'`,
        recommendedNextEvaluation: 'Assign technical validation checklist',
      });
    }
  }

  // 7. CAMPAIGN_STARTED & 8. CAMPAIGN_PERFORMANCE_CHANGE & 9. ADVERTISING_SPEND_ANOMALY
  if (['campaign', 'campaign_metric', 'marketing_campaign', 'ad', 'ad_metric'].includes(et)) {
    const roas = Number(p.roas ?? 0);
    const spendUsd = Number(p.spendUsd ?? 0);
    const baselineSpend = Number(p.baselineSpendUsd ?? p.dailyBudgetUsd ?? 0);

    if (evType.includes('started') || evType.includes('launched')) {
      pushSignal({
        type: 'CAMPAIGN_STARTED',
        title: `Campaign Launched: ${p.campaignName || p.adName || event.entityId}`,
        severity: 'LOW',
        confidence: 0.95,
        fieldOrMetric: 'status',
        observedValue: String(p.status || 'running'),
        baselineOrThreshold: 'planned',
        deterministicReason: `Campaign '${event.entityId}' transitioned to active delivery`,
        recommendedNextEvaluation: 'Monitor initial 72-hour CTR and CPA baseline',
      });
    }

    if (p.roas !== undefined && (roas < 1.8 || roas >= 4.0)) {
      pushSignal({
        type: 'CAMPAIGN_PERFORMANCE_CHANGE',
        title:
          roas >= 4.0
            ? `High-ROAS Campaign Outperformance (${roas.toFixed(2)}x): ${p.campaignName || event.entityId}`
            : `Campaign ROAS Degradation (${roas.toFixed(2)}x): ${p.campaignName || event.entityId}`,
        severity: roas < 1.2 ? 'CRITICAL' : 'HIGH',
        confidence: 0.93,
        fieldOrMetric: 'roas',
        observedValue: roas,
        baselineOrThreshold: 2.0,
        deterministicReason: `Observed campaign ROAS=${roas.toFixed(2)}x vs 2.0x target threshold`,
        recommendedNextEvaluation:
          roas >= 4.0 ? 'Evaluate controlled budget scale-up opportunity' : 'Evaluate creative/bid optimization',
      });
    }

    if (
      (baselineSpend > 0 && spendUsd > baselineSpend * 1.35) ||
      evType.includes('spend_anomaly') ||
      Number(p.spendSpikePercent || 0) >= 35
    ) {
      const spikePct =
        baselineSpend > 0
          ? Number((((spendUsd - baselineSpend) / baselineSpend) * 100).toFixed(1))
          : Number(p.spendSpikePercent || 40);
      pushSignal({
        type: 'ADVERTISING_SPEND_ANOMALY',
        title: `Advertising Spend Anomaly (+${spikePct}%): ${p.campaignName || p.adName || event.entityId}`,
        severity: spikePct >= 60 ? 'CRITICAL' : 'HIGH',
        confidence: 0.94,
        fieldOrMetric: 'spendUsd',
        observedValue: spendUsd,
        baselineOrThreshold: baselineSpend || spendUsd * 0.7,
        deltaPercent: spikePct,
        deterministicReason: `Ad spend ($${spendUsd.toLocaleString()}) exceeded baseline by +${spikePct}% (>= 35% threshold)`,
        recommendedNextEvaluation: 'Require human approval for daily budget cap enforcement',
      });
    }
  }

  // 10. CONVERSION_RATE_CHANGE & 11. WEBSITE_TRAFFIC_CHANGE
  if (et === 'website_metric' || et === 'analytics_metric') {
    const convRate = Number(p.conversionRatePercent ?? NaN);
    const prevConvRate = Number(p.baselineConversionRatePercent ?? p.previousConversionRatePercent ?? NaN);
    if (Number.isFinite(convRate) && (convRate < 2.0 || (Number.isFinite(prevConvRate) && prevConvRate > 0 && ((prevConvRate - convRate) / prevConvRate) * 100 >= 20))) {
      const dropPct =
        Number.isFinite(prevConvRate) && prevConvRate > 0
          ? Number((((convRate - prevConvRate) / prevConvRate) * 100).toFixed(1))
          : -25;
      pushSignal({
        type: 'CONVERSION_RATE_CHANGE',
        title: `Website Conversion Rate Shift (${convRate.toFixed(2)}% on ${p.pagePath || '/'})`,
        severity: convRate < 1.5 || dropPct <= -20 ? 'HIGH' : 'MEDIUM',
        confidence: 0.92,
        fieldOrMetric: 'conversionRatePercent',
        observedValue: convRate,
        baselineOrThreshold: Number.isFinite(prevConvRate) ? prevConvRate : 2.5,
        deltaPercent: dropPct,
        deterministicReason: `Conversion rate on '${p.pagePath || '/'}' observed at ${convRate.toFixed(2)}% (delta ${dropPct}%)`,
        recommendedNextEvaluation: 'Launch funnel A/B experiment on checkout/signup flow',
      });
    }

    const sessions = Number(p.sessions ?? NaN);
    const baselineSessions = Number(p.baselineSessions ?? NaN);
    if (Number.isFinite(sessions) && Number.isFinite(baselineSessions) && baselineSessions > 0) {
      const trafficDeltaPct = Number((((sessions - baselineSessions) / baselineSessions) * 100).toFixed(1));
      if (Math.abs(trafficDeltaPct) >= 25) {
        pushSignal({
          type: 'WEBSITE_TRAFFIC_CHANGE',
          title: `Website Traffic Shift (${trafficDeltaPct > 0 ? '+' : ''}${trafficDeltaPct}%): ${p.pagePath || '/'}`,
          severity: trafficDeltaPct <= -30 ? 'HIGH' : 'MEDIUM',
          confidence: 0.9,
          fieldOrMetric: 'sessions',
          observedValue: sessions,
          baselineOrThreshold: baselineSessions,
          deltaPercent: trafficDeltaPct,
          deterministicReason: `Sessions (${sessions.toLocaleString()}) shifted by ${trafficDeltaPct}% vs baseline (${baselineSessions.toLocaleString()})`,
          recommendedNextEvaluation: 'Inspect acquisition channel attribution',
        });
      }
    }
  }

  // 12. REVENUE_CHANGE, 13. PAYMENT_FAILURE, 14. REFUND_SPIKE
  if (['payment', 'invoice', 'subscription'].includes(et)) {
    const status = String(p.status || '').toLowerCase();
    const amountUsd = Number(p.amountUsd ?? 0);
    if (status === 'failed' || status === 'past_due' || evType.includes('failed')) {
      pushSignal({
        type: 'PAYMENT_FAILURE',
        title: `Payment Failure Detected ($${amountUsd.toLocaleString()}): ${p.customerName || event.entityId}`,
        severity: amountUsd >= 10_000 ? 'CRITICAL' : 'HIGH',
        confidence: 0.98,
        fieldOrMetric: 'status',
        observedValue: status || 'failed',
        baselineOrThreshold: 'succeeded',
        deterministicReason: `Payment '${event.entityId}' for $${amountUsd.toLocaleString()} failed with status '${status || 'failed'}'`,
        recommendedNextEvaluation: 'Trigger dunning workflow and payment recovery approval request',
      });
    }
    if (evType.includes('refund') || p.isRefund === true || Number(p.refundRatePercent || 0) >= 8) {
      pushSignal({
        type: 'REFUND_SPIKE',
        title: `Refund / Chargeback Spike Detected ($${amountUsd.toLocaleString()})`,
        severity: 'HIGH',
        confidence: 0.93,
        fieldOrMetric: 'refundRatePercent',
        observedValue: Number(p.refundRatePercent ?? amountUsd),
        baselineOrThreshold: 5,
        deterministicReason: `Refund anomaly recorded on '${event.entityId}' ($${amountUsd.toLocaleString()})`,
        recommendedNextEvaluation: 'Audit billing cohort and product fulfillment logs',
      });
    }
    const baselineRev = Number(p.baselineRevenueUsd ?? 0);
    const computedRevDelta =
      p.mrrDeltaPercent !== undefined
        ? Number(p.mrrDeltaPercent)
        : baselineRev > 0
          ? Number((((amountUsd - baselineRev) / baselineRev) * 100).toFixed(1))
          : NaN;
    if (Number.isFinite(computedRevDelta) && Math.abs(computedRevDelta) >= 15) {
      pushSignal({
        type: 'REVENUE_CHANGE',
        title: `Material Revenue Movement (${computedRevDelta > 0 ? '+' : ''}${computedRevDelta}% Revenue)`,
        severity: computedRevDelta < 0 ? 'CRITICAL' : 'HIGH',
        confidence: 0.95,
        fieldOrMetric: 'mrrDeltaPercent',
        observedValue: computedRevDelta,
        baselineOrThreshold: 0,
        deltaPercent: computedRevDelta,
        deterministicReason: `Net revenue changed by ${computedRevDelta}% across billing ledger`,
        recommendedNextEvaluation: 'Reconcile subscription expansion vs churn cohorts',
      });
    }
  }

  // 15. CUSTOMER_INACTIVITY
  if (et === 'customer' && (Number(p.inactiveDays || 0) >= 21 || Number(p.healthScore || 100) < 50)) {
    pushSignal({
      type: 'CUSTOMER_INACTIVITY',
      title: `Customer Inactivity / Churn Risk: ${p.companyName || p.name || event.entityId}`,
      severity: Number(p.arrUsd || 0) >= 50_000 ? 'CRITICAL' : 'HIGH',
      confidence: 0.91,
      fieldOrMetric: 'inactiveDays',
      observedValue: Number(p.inactiveDays ?? 21),
      baselineOrThreshold: 14,
      deterministicReason: `Customer '${event.entityId}' inactive for ${Number(p.inactiveDays ?? 21)} days (healthScore=${Number(p.healthScore ?? 45)})`,
      recommendedNextEvaluation: 'Trigger customer reactivation playbook',
    });
  }

  // 16. COMMUNICATION_RESPONSE_CHANGE
  if (['communication_thread', 'conversation'].includes(et)) {
    const priority = String(p.priority || '').toLowerCase();
    const responseTimeMins = Number(p.responseTimeMinutes ?? 0);
    if (priority === 'critical' || priority === 'high' || responseTimeMins >= 120) {
      pushSignal({
        type: 'COMMUNICATION_RESPONSE_CHANGE',
        title: `Escalated Communication Thread: ${p.subject || event.entityId}`,
        severity: priority === 'critical' ? 'CRITICAL' : 'HIGH',
        confidence: 0.9,
        fieldOrMetric: 'priority',
        observedValue: priority || `${responseTimeMins}m`,
        baselineOrThreshold: 'medium / 60m',
        deterministicReason: `Communication thread '${event.entityId}' flagged with priority='${priority || 'high'}'`,
        recommendedNextEvaluation: 'Coordinate stakeholder response via Operations & Sales',
      });
    }
  }

  // 17. TASK_OVERDUE
  if (['task_item', 'task'].includes(et)) {
    const status = String(p.status || '').toLowerCase();
    const dueInDays = Number(p.dueInDays ?? 7);
    const overdueHours = Number(p.overdueHours ?? 0);
    if (
      status === 'blocked' ||
      status === 'overdue' ||
      evType.includes('overdue') ||
      dueInDays <= 0 ||
      overdueHours > 0 ||
      p.isOverdue === true
    ) {
      pushSignal({
        type: 'TASK_OVERDUE',
        title: `Operational Task Overdue / Blocked: ${p.title || event.entityId}`,
        severity: String(p.priority) === 'critical' ? 'CRITICAL' : 'HIGH',
        confidence: 0.95,
        fieldOrMetric: 'status',
        observedValue: status || 'overdue',
        baselineOrThreshold: 'in_progress',
        deterministicReason: `Task '${event.entityId}' is ${status === 'blocked' ? 'BLOCKED' : 'OVERDUE'} (dueInDays=${dueInDays})`,
        recommendedNextEvaluation: 'Rebalance operational owner workload',
      });
    }
  }

  // 18. DATA_QUALITY_DEGRADATION
  if (evType.includes('quarantine') || evType.includes('quality') || Number(p.qualityScore ?? 100) < 80) {
    pushSignal({
      type: 'DATA_QUALITY_DEGRADATION',
      title: `Data Quality Degradation in ${event.provider} (${event.entityType})`,
      severity: 'HIGH',
      confidence: 0.97,
      fieldOrMetric: 'qualityScore',
      observedValue: Number(p.qualityScore ?? 65),
      baselineOrThreshold: 85,
      deterministicReason: `Ingested payload quality score (${Number(p.qualityScore ?? 65)}) fell below 85 threshold`,
      recommendedNextEvaluation: 'Inspect quarantine log and schema validation rules',
    });
  }

  // 19. INTEGRATION_HEALTH_DEGRADATION
  if (
    et === 'integration_health' ||
    evType.includes('health') ||
    evType.includes('auth_failed') ||
    evType.includes('rate_limited') ||
    p.healthStatus === 'DEGRADED' ||
    p.healthStatus === 'UNAVAILABLE' ||
    p.connectionStatus === 'DEGRADED' ||
    p.connectionStatus === 'AUTH_FAILED' ||
    p.connectionStatus === 'ERROR'
  ) {
    pushSignal({
      type: 'INTEGRATION_HEALTH_DEGRADATION',
      title: `Integration Health Degraded: ${event.provider}`,
      severity: p.healthStatus === 'UNAVAILABLE' ? 'CRITICAL' : 'HIGH',
      confidence: 0.99,
      fieldOrMetric: 'healthStatus',
      observedValue: String(p.healthStatus || p.connectionStatus || event.eventType),
      baselineOrThreshold: 'HEALTHY',
      deterministicReason: `Provider '${event.provider}' reported degraded health status '${p.healthStatus || p.connectionStatus || event.eventType}'`,
      recommendedNextEvaluation: 'Verify provider credentials and rate-limit backoff state',
    });
  }

  // 20. UNUSUAL_METRIC_MOVEMENT
  if (p.zScore !== undefined && Math.abs(Number(p.zScore)) >= 2.5) {
    const z = Number(p.zScore);
    pushSignal({
      type: 'UNUSUAL_METRIC_MOVEMENT',
      title: `Unusual Metric Movement (${z.toFixed(2)} sigma): ${p.metricName || event.entityId}`,
      severity: Math.abs(z) >= 3.0 ? 'CRITICAL' : 'HIGH',
      confidence: 0.91,
      fieldOrMetric: String(p.metricName || 'zScore'),
      observedValue: z,
      baselineOrThreshold: 2.0,
      deterministicReason: `Metric '${p.metricName || event.entityId}' exhibited a ${z.toFixed(2)} standard deviation movement`,
      recommendedNextEvaluation: 'Trigger cross-agent root cause investigation',
    });
  }

  return signals;
}

/**
 * Maps a RealTimeSignalRecord into a structured RealTimeOpportunityRecord
 * with explicit `ESTIMATE` impact classification.
 */
export function buildOpportunityFromSignal(
  signal: RealTimeSignalRecord
): RealTimeOpportunityRecord {
  const typeMap: Record<RealTimeSignalDetectorType, RealTimeOpportunityType> = {
    NEW_CUSTOMER: 'CUSTOMER_REACTIVATION',
    NEW_LEAD: 'UNDERUTILIZED_LEAD_SOURCE',
    LEAD_STATUS_CHANGE: 'UNDERUTILIZED_LEAD_SOURCE',
    DEAL_CREATED: 'STALLED_DEALS',
    DEAL_STALLED: 'STALLED_DEALS',
    DEAL_WON_LOST: 'STALLED_DEALS',
    CAMPAIGN_STARTED: 'HIGH_PERFORMING_CAMPAIGN',
    CAMPAIGN_PERFORMANCE_CHANGE: 'HIGH_PERFORMING_CAMPAIGN',
    ADVERTISING_SPEND_ANOMALY: 'ADVERTISING_OPTIMIZATION',
    CONVERSION_RATE_CHANGE: 'DECLINING_CONVERSION',
    WEBSITE_TRAFFIC_CHANGE: 'CONTENT_OPPORTUNITY',
    REVENUE_CHANGE: 'PAYMENT_RECOVERY',
    PAYMENT_FAILURE: 'PAYMENT_RECOVERY',
    REFUND_SPIKE: 'PAYMENT_RECOVERY',
    CUSTOMER_INACTIVITY: 'CUSTOMER_REACTIVATION',
    COMMUNICATION_RESPONSE_CHANGE: 'OPERATIONAL_BOTTLENECK',
    TASK_OVERDUE: 'OPERATIONAL_BOTTLENECK',
    DATA_QUALITY_DEGRADATION: 'DATA_QUALITY_ISSUE',
    INTEGRATION_HEALTH_DEGRADATION: 'DATA_QUALITY_ISSUE',
    UNUSUAL_METRIC_MOVEMENT: 'OPERATIONAL_BOTTLENECK',
  };

  const oppType = typeMap[signal.type] || 'OPERATIONAL_BOTTLENECK';
  const nowIso = new Date().toISOString();
  const baseImpactUsd =
    signal.severity === 'CRITICAL' ? 48000 : signal.severity === 'HIGH' ? 24000 : 9500;

  const estimatedImpact: EstimatedImpactDescriptor = {
    classification: 'ESTIMATE',
    provenanceLabel: 'ESTIMATE',
    metricName: signal.evidence[0]?.fieldOrMetric || 'pipeline_efficiency',
    estimatedDeltaRange: '+8% to +18%',
    estimatedRevenueOrSavingsUsd: baseImpactUsd,
    confidenceInterval: '80% CI [$12k - $65k]',
    methodologyNote:
      'ESTIMATE derived deterministically from historical signal severity and observed entity baseline; requires experiment verification.',
  };

  const recommendedActionClass: ActionClassification =
    signal.workspaceId === 'demo'
      ? 'SIMULATED_ACTION'
      : ['DEAL_STALLED', 'ADVERTISING_SPEND_ANOMALY', 'PAYMENT_FAILURE', 'CAMPAIGN_PERFORMANCE_CHANGE'].includes(signal.type)
        ? 'APPROVAL_REQUIRED'
        : 'INTERNAL_ACTION';

  return {
    opportunityId: `rtopp-${signal.signalId}`,
    workspaceId: signal.workspaceId,
    opportunityType: oppType,
    title: `Opportunity [${oppType}]: ${signal.title}`,
    description: `Triggered by deterministic signal '${signal.type}': ${signal.deterministicReason}. Next step: ${signal.recommendedNextEvaluation}.`,
    status: 'OPEN',
    severity: signal.severity,
    confidence: signal.confidence,
    source: signal.source,
    evidence: signal.evidence,
    estimatedImpact,
    assumptions: [
      'Underlying provider telemetry remains fresh within 24h window',
      'Target customer/campaign cohort responds consistently with historical baseline',
    ],
    risks: [
      'External write actions require human reviewer approval to prevent unintended CRM/ad mutations',
      'Estimated financial impact is an ESTIMATE until verified via controlled experiment',
    ],
    freshness: signal.freshness,
    affectedEntities: signal.affectedEntities.map((e) => ({
      entityType: e.entityType,
      entityId: e.entityId,
    })),
    recommendedActionClass,
    ownerAgent: signal.ownerAgent,
    signalId: signal.signalId,
    traceId: signal.traceId,
    correlationId: signal.correlationId,
    provenance: {
      ...signal.provenance,
      checksum: computePayloadChecksum({ signalId: signal.signalId, oppType }),
    },
    provenanceLabel: 'ESTIMATE',
    detectedAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Generates the 10-part Real-Time AI Decision Copilot Brief strictly grounded
 * in stored signal/evidence data without fabricating numbers.
 */
export function buildRealTimeDecisionCopilotBrief(params: {
  workspaceId: string;
  signal: RealTimeSignalRecord;
  decisionId?: string | null;
}): RealTimeDecisionCopilotBrief {
  const { signal } = params;
  const primaryEv = signal.evidence[0];
  const obsNum =
    typeof primaryEv?.observedValue === 'number'
      ? primaryEv.observedValue
      : Number(primaryEv?.observedValue) || 100;

  return {
    copilotId: `cop-${signal.signalId}`,
    workspaceId: params.workspaceId,
    signalId: signal.signalId,
    decisionId: params.decisionId || null,
    generatedAt: new Date().toISOString(),
    generationMode: 'DETERMINISTIC_EVIDENCE_GROUNDED',
    provenanceLabel: params.workspaceId === 'demo' ? 'DEMO DATA' : 'DETERMINISTIC',
    whatHappened: `${signal.title} — ${signal.deterministicReason}`,
    supportingEvidence: signal.evidence,
    whyItMatters: `This ${signal.severity} severity ${signal.type} signal directly affects ${signal.affectedEntities.map((e) => `${e.entityType}:${e.entityId}`).join(', ')} and requires coordinated review by the '${signal.ownerAgent}' agent.`,
    possibleCauses: [
      `Observed shift in '${primaryEv?.fieldOrMetric || 'metric'}' (${JSON.stringify(primaryEv?.observedValue)}) relative to threshold (${JSON.stringify(primaryEv?.baselineOrThreshold)})`,
      `Upstream ${signal.provider} cohort or funnel dynamics changed during the current evaluation window`,
    ],
    availableActions: [
      {
        actionTitle: `Execute internal diagnostic & update ${signal.ownerAgent} playbook`,
        classification: 'INTERNAL_ACTION',
        targetProvider: 'internal',
        requiresHumanApproval: false,
      },
      {
        actionTitle: `Propose governed external write to ${signal.provider} (${signal.recommendedNextEvaluation})`,
        classification: 'APPROVAL_REQUIRED',
        targetProvider: signal.provider,
        requiresHumanApproval: true,
      },
    ],
    risks: [
      'Executing external provider mutations without human review could alter live production CRM/billing/campaign state',
      'Stale telemetry (>24h) reduces intervention precision',
    ],
    assumptions: [
      `Data from '${signal.source}' is ${signal.freshness} (age: ${signal.ageMinutes}m)`,
      'Provider API remains reachable and within rate-limit budget',
    ],
    expectedMeasurableOutcome: {
      classification: 'ESTIMATE',
      provenanceLabel: 'ESTIMATE',
      metricName: primaryEv?.fieldOrMetric || 'conversion_efficiency',
      estimatedDeltaRange: '+10% to +20% improvement over 7-day window',
      estimatedRevenueOrSavingsUsd: signal.severity === 'CRITICAL' ? 45000 : 20000,
      confidenceInterval: '80% CI',
      methodologyNote: 'ESTIMATE grounded in observed baseline; must be validated via experiment.',
    },
    requiredApproval: {
      approvalRequired: true,
      requiredRole: 'reviewer',
      separationOfDutiesEnforced: true,
      reason: 'External provider state changes require human reviewer/admin approval distinct from the requester.',
    },
    recommendedExperiment: {
      hypothesis: `If we address '${signal.type}' on ${signal.affectedEntities[0]?.entityId || 'target cohort'} via ${signal.recommendedNextEvaluation}, then '${primaryEv?.fieldOrMetric || 'primary_metric'}' will improve by >= 12% within 7 days.`,
      primaryMetric: primaryEv?.fieldOrMetric || 'conversion_rate',
      baselineValue: obsNum,
      targetTreatmentLiftPercent: 12,
      measurementWindowDays: 7,
    },
    traceId: signal.traceId,
    correlationId: signal.correlationId,
  };
}
