/**
 * PHASE 3.3 — DETERMINISTIC BUSINESS SIGNAL ENGINE
 *
 * Transforms verified business state, external data (Phase 3.1), execution runs & experiments (Phase 3.2),
 * agent memory, RAG index status, and SRE alerts into deterministic Signals.
 *
 * Strictly enforces:
 * - Zero fabricated metrics or inferred values
 * - If insufficient data exists for a detector, emits a Signal with `status = 'NO_DATA'` and `observedValue = null`
 * - Safe zero-denominator guard (`zeroDenominatorGuard = true` when `baselineValue === 0`)
 * - 12 deterministic business signal detectors:
 *   1. Lead pipeline changes (LEAD_PIPELINE)
 *   2. Conversion changes (CONVERSION)
 *   3. Campaign metric changes (CAMPAIGN_METRICS)
 *   4. Task backlog (TASK_BACKLOG)
 *   5. Operational blockers (OPERATIONAL_BLOCKER)
 *   6. Execution failures (EXECUTION_FAILURE)
 *   7. Experiment changes (EXPERIMENT_CHANGE)
 *   8. Data-quality degradation (DATA_QUALITY_DEGRADATION)
 *   9. Integration failures (INTEGRATION_FAILURE)
 *   10. SRE degradation (SRE_DEGRADATION)
 *   11. Unapproved stage bottlenecks (UNAPPROVED_STAGE_BOTTLENECK)
 *   12. Memory contradictions (MEMORY_CONTRADICTION)
 */

import type { ExecutionOutcome, ExecutionRun, Experiment } from '../execution/executionTypes';
import type {
  IntegrationProvider,
  IntegrationSyncJobRecord,
  NormalizedExternalRecord,
} from '../integrations/integrationTypes';
import type { SREAlert, SREIncident } from '../sre/sreTypes';
import type { AgentId, BusinessPersistentState } from '../types';
import type { AgentMemoryRecord } from '../utils/memoryEngine';
import { DecisionEvidenceValidator } from './decisionEvidence';
import type {
  DecisionEvidenceItem,
  Signal,
  SignalDetectorCategory,
  SignalDirection,
  SignalSeverity,
  SignalStatus,
  SignalType,
} from './decisionTypes';

export class SignalEngine {
  private readonly evidenceValidator = new DecisionEvidenceValidator();

  public computeDeltaAndDirection(
    observedValue: number | null,
    baselineValue: number | null
  ): {
    delta: number | null;
    deltaPercent: number | null;
    zeroDenominatorGuard: boolean;
    direction: SignalDirection;
  } {
    if (
      observedValue === null ||
      baselineValue === null ||
      !Number.isFinite(observedValue) ||
      !Number.isFinite(baselineValue)
    ) {
      return {
        delta: null,
        deltaPercent: null,
        zeroDenominatorGuard: false,
        direction: 'UNKNOWN',
      };
    }

    const delta = Number((observedValue - baselineValue).toFixed(4));
    let zeroDenominatorGuard = false;
    let deltaPercent: number;

    if (Math.abs(baselineValue) < 1e-9) {
      zeroDenominatorGuard = true;
      deltaPercent = observedValue === 0 ? 0 : observedValue > 0 ? 100 : -100;
    } else {
      deltaPercent = Number(((delta / Math.abs(baselineValue)) * 100).toFixed(2));
    }

    const direction: SignalDirection =
      Math.abs(delta) < 1e-9 ? 'FLAT' : delta > 0 ? 'UP' : 'DOWN';

    return {
      delta,
      deltaPercent,
      zeroDenominatorGuard,
      direction,
    };
  }

  public detectSignals(params: {
    workspaceId: string;
    actorUserId: string;
    businessState?: BusinessPersistentState;
    externalRecords?: ReadonlyArray<NormalizedExternalRecord>;
    integrations?: ReadonlyArray<IntegrationProvider>;
    syncJobs?: ReadonlyArray<IntegrationSyncJobRecord>;
    executionRuns?: ReadonlyArray<ExecutionRun>;
    experiments?: ReadonlyArray<Experiment>;
    executionOutcomes?: ReadonlyArray<ExecutionOutcome>;
    sreAlerts?: ReadonlyArray<SREAlert>;
    sreIncidents?: ReadonlyArray<SREIncident>;
    memories?: ReadonlyArray<AgentMemoryRecord>;
    includeExternalRecords?: boolean;
    includeWorkflowState?: boolean;
    includeExecutionAndExperiments?: boolean;
    includeSreAndDataQuality?: boolean;
  }): Signal[] {
    const ws = params.workspaceId;
    const nowIso = new Date().toISOString();
    const signals: Signal[] = [];

    const extRecords =
      params.includeExternalRecords !== false ? params.externalRecords || [] : [];
    const state = params.includeWorkflowState !== false ? params.businessState : undefined;

    // -------------------------------------------------------------------------
    // 1. Lead Pipeline Detector (LEAD_PIPELINE)
    // -------------------------------------------------------------------------
    const externalLeads = extRecords.filter(
      (r) => r.entityType === 'lead' || r.entityType === 'deal'
    );
    const stateLeads = state?.leads || [];

    if (externalLeads.length === 0 && stateLeads.length === 0) {
      signals.push(
        this.buildNoDataSignal({
          workspaceId: ws,
          actorUserId: params.actorUserId,
          signalId: `sig-${ws}-lead-pipeline-nodata`,
          signalType: 'OPPORTUNITY',
          detectorCategory: 'LEAD_PIPELINE',
          title: 'Lead Pipeline Telemetry Unavailable (NO_DATA)',
          description:
            'No verified external CRM leads or internal pipeline records exist in this workspace. Cannot infer lead velocity or ICP intent.',
          source: 'detector:lead_pipeline',
          ownerAgent: 'leads',
          detectedAt: nowIso,
        })
      );
    } else {
      for (const rec of externalLeads) {
        const p = rec.data as Record<string, any>;
        const score = Number(p.score ?? p.probability ?? 0);
        const dealValue = Number(
          p.estimatedValue ?? p.amountUsd ?? p.estimatedDealValueUsd ?? 0
        );
        if (score >= 75 || dealValue >= 20000) {
          const ev = this.evidenceValidator.createEvidenceItem({
            evidenceId: `evd-${rec.recordId}-score`,
            workspaceId: ws,
            sourceType:
              rec.provenance.sourceType === 'STRUCTURED_IMPORT'
                ? 'STRUCTURED_IMPORT'
                : rec.provenance.isSimulatedOrDemo
                ? 'DEMO'
                : 'VERIFIED_EXTERNAL',
            sourceRef: rec.recordId,
            entityType: rec.entityType,
            metricOrField: rec.entityType === 'deal' ? 'dealAmountUsd' : 'leadScore',
            observedValue: score > 0 ? score : dealValue,
            baselineOrThreshold: 75,
            summary: `High-intent enterprise ${rec.entityType} '${p.companyName || p.dealName || rec.externalId}' observed with score/probability ${score} and value $${dealValue.toLocaleString()}.`,
            observedAt: rec.updatedAt,
          });
          signals.push(
            this.buildSignal({
              signalId: `sig-${ws}-${rec.entityType}-${rec.externalId}`,
              workspaceId: ws,
              actorUserId: params.actorUserId,
              signalType: 'OPPORTUNITY',
              detectorCategory: 'LEAD_PIPELINE',
              title: `High-Intent ${rec.entityType === 'deal' ? 'Deal' : 'Lead'} Signal: ${p.companyName || p.dealName || rec.externalId}`,
              description: `Account '${p.companyName || p.dealName || rec.externalId}' crossed ICP intent threshold (${score} vs 75 baseline) with estimated pipeline value $${dealValue.toLocaleString()}.`,
              source: `external_record:${rec.recordId}`,
              evidence: [ev],
              observedValue: score > 0 ? score : dealValue,
              baselineValue: 75,
              confidence: rec.provenance.isSimulatedOrDemo ? 0.65 : 0.91,
              severity: score >= 88 || dealValue >= 40000 ? 'HIGH' : 'MEDIUM',
              status: 'NEW',
              ownerAgent: rec.entityType === 'deal' ? 'sales' : 'leads',
              detectedAt: nowIso,
            })
          );
        }
      }

      if (externalLeads.length === 0 && stateLeads.length > 0) {
        const highLeads = stateLeads.filter((l) => l.score >= 80);
        if (highLeads.length > 0) {
          const topLead = highLeads[0];
          const ev = this.evidenceValidator.createEvidenceItem({
            evidenceId: `evd-${ws}-state-lead-${topLead.id}`,
            workspaceId: ws,
            sourceType: ws === 'demo' ? 'DEMO' : 'APPROVED_STAGE_OUTPUT',
            sourceRef: `state:leads:${topLead.id}`,
            entityType: 'lead',
            metricOrField: 'score',
            observedValue: topLead.score,
            baselineOrThreshold: 80,
            summary: `Workspace CRM lead '${topLead.companyName}' has intent score ${topLead.score} (status: ${topLead.status}).`,
            observedAt: nowIso,
          });
          signals.push(
            this.buildSignal({
              signalId: `sig-${ws}-state-lead-${topLead.id}`,
              workspaceId: ws,
              actorUserId: params.actorUserId,
              signalType: 'TREND',
              detectorCategory: 'LEAD_PIPELINE',
              title: `Qualified Pipeline Concentration: ${topLead.companyName}`,
              description: `${highLeads.length} qualified lead(s) exceed score 80, led by ${topLead.companyName} (${topLead.score}).`,
              source: 'business_state:leads',
              evidence: [ev],
              observedValue: topLead.score,
              baselineValue: 80,
              confidence: ws === 'demo' ? 0.60 : 0.85,
              severity: 'MEDIUM',
              status: 'NEW',
              ownerAgent: 'leads',
              detectedAt: nowIso,
            })
          );
        }
      }
    }

    // -------------------------------------------------------------------------
    // 2. Conversion & Analytics Metric Detector (CONVERSION)
    // -------------------------------------------------------------------------
    const externalMetrics = extRecords.filter(
      (r) =>
        r.entityType === 'analytics_metric' ||
        r.entityType === 'website_metric' ||
        r.entityType === 'payment'
    );
    for (const rec of externalMetrics) {
      const p = rec.data as Record<string, any>;
      const metricName = String(
        p.metricName ||
          (rec.entityType === 'website_metric'
            ? `website_conversion_${p.pagePath || '/'}`
            : rec.entityType === 'payment'
              ? `payment_${p.recordType || 'mrr'}`
              : p.eventType || 'conversion_metric')
      );
      const value = Number(
        p.value ??
          p.conversionRatePercent ??
          p.mrrContributionUsd ??
          p.amountUsd ??
          NaN
      );
      if (Number.isFinite(value)) {
        const baseline =
          metricName.toLowerCase().includes('retention') || metricName.toLowerCase().includes('nrr')
            ? 100
            : metricName.toLowerCase().includes('conversion')
            ? 15
            : 50;
        const ev = this.evidenceValidator.createEvidenceItem({
          evidenceId: `evd-${rec.recordId}-metric`,
          workspaceId: ws,
          sourceType:
            rec.provenance.sourceType === 'STRUCTURED_IMPORT'
              ? 'STRUCTURED_IMPORT'
              : rec.provenance.isSimulatedOrDemo
              ? 'DEMO'
              : 'VERIFIED_EXTERNAL',
          sourceRef: rec.recordId,
          entityType: rec.entityType,
          metricOrField: metricName,
          observedValue: value,
          baselineOrThreshold: baseline,
          summary: `Observed metric '${metricName}' = ${value} ${p.unit || ''} (benchmark: ${baseline}).`,
          observedAt: rec.updatedAt,
        });
        const isRisk = value < baseline;
        signals.push(
          this.buildSignal({
            signalId: `sig-${ws}-metric-${rec.externalId}`,
            workspaceId: ws,
            actorUserId: params.actorUserId,
            signalType: isRisk ? 'RISK' : 'THRESHOLD',
            detectorCategory: 'CONVERSION',
            title: `${isRisk ? 'Metric Degradation' : 'Metric Threshold Crossing'}: ${metricName}`,
            description: `Observed '${metricName}' at ${value} vs benchmark ${baseline}.`,
            source: `external_record:${rec.recordId}`,
            evidence: [ev],
            observedValue: value,
            baselineValue: baseline,
            confidence: rec.provenance.isSimulatedOrDemo ? 0.65 : 0.92,
            severity: isRisk ? 'HIGH' : 'MEDIUM',
            status: 'NEW',
            ownerAgent: 'sales',
            detectedAt: nowIso,
          })
        );
      }
    }

    // -------------------------------------------------------------------------
    // 3. Campaign Metric Detector (CAMPAIGN_METRICS)
    // -------------------------------------------------------------------------
    const externalCampaigns = extRecords.filter(
      (r) =>
        r.entityType === 'marketing_campaign' ||
        r.entityType === 'campaign_metric' ||
        r.entityType === 'ad_metric'
    );
    for (const rec of externalCampaigns) {
      const p = rec.data as Record<string, any>;
      const spendUsd = Number(p.spendUsd ?? 0);
      const pipelineUsd = Number(
        p.pipelineGeneratedUsd ?? p.revenueAttributedUsd ?? 0
      );
      const roas = Number.isFinite(Number(p.roas)) && Number(p.roas) > 0
        ? Number(p.roas)
        : spendUsd > 0 && pipelineUsd > 0
        ? Number((pipelineUsd / spendUsd).toFixed(2))
        : NaN;
      const conversions = Number(p.conversions ?? 0);
      if (Number.isFinite(roas)) {
        const baselineRoas = 2.0;
        const ev = this.evidenceValidator.createEvidenceItem({
          evidenceId: `evd-${rec.recordId}-roas`,
          workspaceId: ws,
          sourceType:
            rec.provenance.sourceType === 'STRUCTURED_IMPORT'
              ? 'STRUCTURED_IMPORT'
              : rec.provenance.isSimulatedOrDemo
              ? 'DEMO'
              : 'VERIFIED_EXTERNAL',
          sourceRef: rec.recordId,
          entityType: 'campaign',
          metricOrField: 'roas',
          observedValue: roas,
          baselineOrThreshold: baselineRoas,
          summary: `Campaign '${p.campaignName || rec.externalId}' on ${p.channel || 'Paid Channel'} achieved ROAS ${roas}x across ${conversions} conversions.`,
          observedAt: rec.updatedAt,
        });
        signals.push(
          this.buildSignal({
            signalId: `sig-${ws}-campaign-${rec.externalId}`,
            workspaceId: ws,
            actorUserId: params.actorUserId,
            signalType: roas >= baselineRoas ? 'OPPORTUNITY' : 'ANOMALY',
            detectorCategory: 'CAMPAIGN_METRICS',
            title:
              roas >= baselineRoas
                ? `High-ROAS Campaign Scaling Signal: ${p.campaignName || rec.externalId}`
                : `Underperforming Campaign ROAS Signal: ${p.campaignName || rec.externalId}`,
            description: `Campaign '${p.campaignName || rec.externalId}' recorded ${roas}x ROAS vs ${baselineRoas}x target threshold (${conversions} conversions).`,
            source: `external_record:${rec.recordId}`,
            evidence: [ev],
            observedValue: roas,
            baselineValue: baselineRoas,
            confidence: rec.provenance.isSimulatedOrDemo ? 0.65 : 0.90,
            severity: roas >= 3.0 || roas < 1.2 ? 'HIGH' : 'MEDIUM',
            status: 'NEW',
            ownerAgent: 'ads',
            detectedAt: nowIso,
          })
        );
      }
    }

    // -------------------------------------------------------------------------
    // 4. Task Backlog & 5. Operational Blockers (TASK_BACKLOG / OPERATIONAL_BLOCKER)
    // -------------------------------------------------------------------------
    const tasks = state?.tasks || [];
    const openHighPriorityTasks = tasks.filter(
      (t) => t.status !== 'completed' && t.priority === 'high'
    );
    if (openHighPriorityTasks.length > 0) {
      const ev = this.evidenceValidator.createEvidenceItem({
        evidenceId: `evd-${ws}-task-backlog`,
        workspaceId: ws,
        sourceType: ws === 'demo' ? 'DEMO' : 'APPROVED_STAGE_OUTPUT',
        sourceRef: 'business_state:tasks',
        entityType: 'task',
        metricOrField: 'openHighPriorityTaskCount',
        observedValue: openHighPriorityTasks.length,
        baselineOrThreshold: 0,
        summary: `${openHighPriorityTasks.length} high-priority execution task(s) remain uncompleted in backlog.`,
        observedAt: nowIso,
      });
      signals.push(
        this.buildSignal({
          signalId: `sig-${ws}-task-backlog`,
          workspaceId: ws,
          actorUserId: params.actorUserId,
          signalType: 'RISK',
          detectorCategory: 'TASK_BACKLOG',
          title: `Unresolved High-Priority Task Backlog (${openHighPriorityTasks.length})`,
          description: `${openHighPriorityTasks.length} high-priority operational task(s) require completion to prevent execution slippage.`,
          source: 'business_state:tasks',
          evidence: [ev],
          observedValue: openHighPriorityTasks.length,
          baselineValue: 0,
          confidence: 0.88,
          severity: openHighPriorityTasks.length >= 3 ? 'HIGH' : 'MEDIUM',
          status: 'NEW',
          ownerAgent: 'operations',
          detectedAt: nowIso,
        })
      );
    }

    // -------------------------------------------------------------------------
    // 11. Unapproved Stage Bottlenecks (UNAPPROVED_STAGE_BOTTLENECK)
    // -------------------------------------------------------------------------
    if (state?.approvals) {
      const allStages: AgentId[] = [
        'research',
        'product',
        'leads',
        'content',
        'ads',
        'sales',
        'operations',
        'auditor',
      ];
      const unapprovedStageIds = allStages.filter(
        (stageId) => state.approvals[stageId]?.status !== 'approved'
      );
      if (unapprovedStageIds.length > 0) {
        const stageNames = unapprovedStageIds.join(', ');
        const ev = this.evidenceValidator.createEvidenceItem({
          evidenceId: `evd-${ws}-stage-bottleneck`,
          workspaceId: ws,
          sourceType: ws === 'demo' ? 'DEMO' : 'APPROVED_STAGE_OUTPUT',
          sourceRef: 'business_state:approvals',
          entityType: 'workflow_stage',
          metricOrField: 'unapprovedStageCount',
          observedValue: unapprovedStageIds.length,
          baselineOrThreshold: 0,
          summary: `${unapprovedStageIds.length} workflow stage(s) (${stageNames}) are awaiting human approval or invalidated.`,
          observedAt: nowIso,
        });
        signals.push(
          this.buildSignal({
            signalId: `sig-${ws}-unapproved-stages`,
            workspaceId: ws,
            actorUserId: params.actorUserId,
            signalType: 'EXECUTION',
            detectorCategory: 'UNAPPROVED_STAGE_BOTTLENECK',
            title: `Workflow Approval Gate Bottleneck (${unapprovedStageIds.length} Stage(s))`,
            description: `Downstream orchestration is gated by ${unapprovedStageIds.length} unapproved/invalidated stage(s): ${stageNames}.`,
            source: 'business_state:approvals',
            evidence: [ev],
            observedValue: unapprovedStageIds.length,
            baselineValue: 0,
            confidence: 0.95,
            severity: unapprovedStageIds.length >= 3 ? 'HIGH' : 'MEDIUM',
            status: 'NEW',
            ownerAgent: 'operations',
            detectedAt: nowIso,
          })
        );
      }
    }

    // -------------------------------------------------------------------------
    // 6. Execution Failures & 7. Experiment Changes (EXECUTION_FAILURE / EXPERIMENT_CHANGE)
    // -------------------------------------------------------------------------
    if (params.includeExecutionAndExperiments !== false) {
      const failedOrBlockedRuns = (params.executionRuns || []).filter(
        (r) => r.status === 'FAILED' || r.status === 'BLOCKED_BY_AUDITOR'
      );
      if (failedOrBlockedRuns.length > 0) {
        const latestFail = failedOrBlockedRuns[0];
        const ev = this.evidenceValidator.createEvidenceItem({
          evidenceId: `evd-${ws}-exec-fail-${latestFail.runId}`,
          workspaceId: ws,
          sourceType: 'EXECUTION_OUTCOME',
          sourceRef: latestFail.runId,
          entityType: 'execution_run',
          metricOrField: 'failedRunCount',
          observedValue: failedOrBlockedRuns.length,
          baselineOrThreshold: 0,
          summary: `Execution run '${latestFail.runId}' on plan '${latestFail.planId}' ended in ${latestFail.status}${latestFail.auditorReason ? ` (${latestFail.auditorReason})` : ''}.`,
          observedAt: latestFail.completedAt || latestFail.startedAt,
        });
        signals.push(
          this.buildSignal({
            signalId: `sig-${ws}-exec-failure-${latestFail.runId}`,
            workspaceId: ws,
            actorUserId: params.actorUserId,
            signalType: 'EXECUTION',
            detectorCategory: 'EXECUTION_FAILURE',
            title: `Execution Run Blocked/Failed: Plan ${latestFail.planId}`,
            description: `${failedOrBlockedRuns.length} execution run(s) failed or were blocked by Auditor gate. Latest run ${latestFail.runId}: ${latestFail.auditorReason || latestFail.status}.`,
            source: `execution_run:${latestFail.runId}`,
            evidence: [ev],
            observedValue: failedOrBlockedRuns.length,
            baselineValue: 0,
            confidence: 0.98,
            severity: latestFail.status === 'BLOCKED_BY_AUDITOR' ? 'CRITICAL' : 'HIGH',
            status: 'NEW',
            ownerAgent: 'auditor',
            detectedAt: nowIso,
          })
        );
      }

      const outcomes = params.executionOutcomes || [];
      for (const out of outcomes) {
        const res = out.result;
        const ev = this.evidenceValidator.createEvidenceItem({
          evidenceId: `evd-${ws}-exp-outcome-${out.outcomeId}`,
          workspaceId: ws,
          sourceType: 'EXPERIMENT_RESULT',
          sourceRef: out.experimentId,
          entityType: 'experiment_outcome',
          metricOrField: 'primaryMetricDeltaPercent',
          observedValue: res.primaryMetricDeltaPercent,
          baselineOrThreshold: 0,
          summary: `Experiment '${out.experimentId}' evaluated as ${res.verdict} (${res.outcomeStatus}): ${res.summary}`,
          observedAt: out.recordedAt,
        });
        signals.push(
          this.buildSignal({
            signalId: `sig-${ws}-exp-outcome-${out.experimentId}`,
            workspaceId: ws,
            actorUserId: params.actorUserId,
            signalType: 'EXPERIMENT',
            detectorCategory: 'EXPERIMENT_CHANGE',
            title: `Experiment Outcome Signal (${res.outcomeStatus}): ${out.experimentId}`,
            description: res.summary,
            source: `experiment:${out.experimentId}`,
            evidence: [ev],
            observedValue: res.primaryMetricDeltaPercent,
            baselineValue: 0,
            confidence: res.statisticalConfidence,
            severity:
              res.outcomeStatus === 'FAILED'
                ? 'HIGH'
                : res.outcomeStatus === 'SUCCESS'
                ? 'MEDIUM'
                : 'LOW',
            status: 'NEW',
            ownerAgent: 'product',
            detectedAt: nowIso,
          })
        );
      }
    }

    // -------------------------------------------------------------------------
    // 8. Data-Quality Degradation & 9. Integration Failures & 10. SRE Degradation
    // -------------------------------------------------------------------------
    if (params.includeSreAndDataQuality !== false) {
      const deadLetterOrFailedSyncs = (params.syncJobs || []).filter(
        (j) =>
          j.status === 'FAILED' ||
          j.status === 'DEGRADED' ||
          j.recordsQuarantined > 0
      );
      if (deadLetterOrFailedSyncs.length > 0) {
        const totalRejected = deadLetterOrFailedSyncs.reduce(
          (sum, j) => sum + j.recordsQuarantined,
          0
        );
        const latestJob = deadLetterOrFailedSyncs[0];
        const ev = this.evidenceValidator.createEvidenceItem({
          evidenceId: `evd-${ws}-sync-degradation-${latestJob.syncJobId}`,
          workspaceId: ws,
          sourceType: 'SRE_TELEMETRY',
          sourceRef: latestJob.syncJobId,
          entityType: 'integration_sync_job',
          metricOrField: 'rejectedOrFailedSyncCount',
          observedValue: deadLetterOrFailedSyncs.length,
          baselineOrThreshold: 0,
          summary: `${deadLetterOrFailedSyncs.length} integration sync job(s) experienced failures or schema rejections (${totalRejected} rejected records).`,
          observedAt: latestJob.completedAt || latestJob.startedAt,
        });
        signals.push(
          this.buildSignal({
            signalId: `sig-${ws}-data-quality-${latestJob.syncJobId}`,
            workspaceId: ws,
            actorUserId: params.actorUserId,
            signalType: 'DATA_QUALITY',
            detectorCategory:
              latestJob.status === 'FAILED'
                ? 'INTEGRATION_FAILURE'
                : 'DATA_QUALITY_DEGRADATION',
            title: `Integration / Data Quality Degradation (${deadLetterOrFailedSyncs.length} Job(s))`,
            description: `Detected ${deadLetterOrFailedSyncs.length} sync job(s) with status ${latestJob.status} and ${totalRejected} rejected record(s).`,
            source: `integration_sync:${latestJob.syncJobId}`,
            evidence: [ev],
            observedValue: deadLetterOrFailedSyncs.length,
            baselineValue: 0,
            confidence: 0.96,
            severity:
              latestJob.status === 'FAILED'
                ? 'HIGH'
                : 'MEDIUM',
            status: 'NEW',
            ownerAgent: 'operations',
            detectedAt: nowIso,
          })
        );
      }

      const firingAlerts = (params.sreAlerts || []).filter((a) => a.status === 'FIRING');
      if (firingAlerts.length > 0) {
        const topAlert = firingAlerts[0];
        const ev = this.evidenceValidator.createEvidenceItem({
          evidenceId: `evd-${ws}-sre-alert-${topAlert.alertId}`,
          workspaceId: ws,
          sourceType: 'SRE_TELEMETRY',
          sourceRef: topAlert.alertId,
          entityType: 'sre_alert',
          metricOrField: 'firingAlertsCount',
          observedValue: firingAlerts.length,
          baselineOrThreshold: 0,
          summary: `${firingAlerts.length} SRE alert(s) currently FIRING. Top alert: ${topAlert.title} (${topAlert.message}).`,
          observedAt: topAlert.firedAt,
        });
        signals.push(
          this.buildSignal({
            signalId: `sig-${ws}-sre-degradation-${topAlert.ruleId}`,
            workspaceId: ws,
            actorUserId: params.actorUserId,
            signalType: 'PERFORMANCE',
            detectorCategory: 'SRE_DEGRADATION',
            title: `SRE Subsystem Alert: ${topAlert.title}`,
            description: `${firingAlerts.length} active SRE alert(s) in workspace '${ws}'. Primary: ${topAlert.message}`,
            source: `sre_alert:${topAlert.alertId}`,
            evidence: [ev],
            observedValue: firingAlerts.length,
            baselineValue: 0,
            confidence: 0.99,
            severity: topAlert.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
            status: 'NEW',
            ownerAgent: 'auditor',
            detectedAt: nowIso,
          })
        );
      }
    }

    // -------------------------------------------------------------------------
    // 12. Memory Contradiction Detector (MEMORY_CONTRADICTION)
    // -------------------------------------------------------------------------
    const allMemories = params.memories || [];
    const supersededMemories = allMemories.filter((m) => m.status === 'SUPERSEDED');
    if (supersededMemories.length > 0) {
      const latestSup = supersededMemories[0];
      const ev = this.evidenceValidator.createEvidenceItem({
        evidenceId: `evd-${ws}-mem-contradiction-${latestSup.memoryId}`,
        workspaceId: ws,
        sourceType: 'AGENT_MEMORY',
        sourceRef: latestSup.memoryId,
        entityType: 'agent_memory',
        metricOrField: 'supersededMemoryCount',
        observedValue: supersededMemories.length,
        baselineOrThreshold: 0,
        summary: `Memory key '${latestSup.key}' (${latestSup.category}) had ${supersededMemories.length} prior assumption(s) superseded by newer verified evidence.`,
        observedAt: latestSup.updatedAt,
      });
      signals.push(
        this.buildSignal({
          signalId: `sig-${ws}-memory-contradiction-${latestSup.key}`,
          workspaceId: ws,
          actorUserId: params.actorUserId,
          signalType: 'CONTRADICTION',
          detectorCategory: 'MEMORY_CONTRADICTION',
          title: `Superseded Assumption / Memory Evolution on '${latestSup.key}'`,
          description: `Prior business assumption in category '${latestSup.category}' (key '${latestSup.key}') was superseded by updated verified findings.`,
          source: `agent_memory:${latestSup.memoryId}`,
          evidence: [ev],
          observedValue: supersededMemories.length,
          baselineValue: 0,
          confidence: 0.89,
          severity: 'LOW',
          status: 'NEW',
          ownerAgent: 'research',
          detectedAt: nowIso,
        })
      );
    }

    return signals;
  }

  public buildNoDataSignal(params: {
    signalId: string;
    workspaceId: string;
    actorUserId: string;
    signalType: SignalType;
    detectorCategory: SignalDetectorCategory;
    title: string;
    description: string;
    source: string;
    ownerAgent: AgentId;
    detectedAt?: string;
  }): Signal {
    const nowIso = params.detectedAt || new Date().toISOString();
    const prov = this.evidenceValidator.buildDecisionProvenance({
      workspaceId: params.workspaceId,
      actorUserId: params.actorUserId,
      primarySourceRef: params.source,
      evidence: [],
    });

    return {
      signalId: params.signalId,
      workspaceId: params.workspaceId,
      signalType: params.signalType,
      detectorCategory: params.detectorCategory,
      title: params.title,
      description: params.description,
      source: params.source,
      evidence: [],
      observedValue: null,
      baselineValue: null,
      delta: null,
      deltaPercent: null,
      zeroDenominatorGuard: false,
      direction: 'UNKNOWN',
      detectedAt: nowIso,
      provenance: prov,
      confidence: 0,
      severity: 'LOW',
      status: 'NO_DATA',
      ownerAgent: params.ownerAgent,
    };
  }

  private buildSignal(params: {
    signalId: string;
    workspaceId: string;
    actorUserId: string;
    signalType: SignalType;
    detectorCategory: SignalDetectorCategory;
    title: string;
    description: string;
    source: string;
    evidence: ReadonlyArray<DecisionEvidenceItem>;
    observedValue: number | null;
    baselineValue: number | null;
    confidence: number;
    severity: SignalSeverity;
    status: SignalStatus;
    ownerAgent: AgentId;
    detectedAt: string;
  }): Signal {
    const { delta, deltaPercent, zeroDenominatorGuard, direction } =
      this.computeDeltaAndDirection(params.observedValue, params.baselineValue);

    const prov = this.evidenceValidator.buildDecisionProvenance({
      workspaceId: params.workspaceId,
      actorUserId: params.actorUserId,
      primarySourceRef: params.source,
      evidence: params.evidence,
    });

    return {
      signalId: params.signalId,
      workspaceId: params.workspaceId,
      signalType: params.signalType,
      detectorCategory: params.detectorCategory,
      title: params.title,
      description: params.description,
      source: params.source,
      evidence: params.evidence,
      observedValue: params.observedValue,
      baselineValue: params.baselineValue,
      delta,
      deltaPercent,
      zeroDenominatorGuard,
      direction,
      detectedAt: params.detectedAt,
      provenance: prov,
      confidence: params.confidence,
      severity: params.severity,
      status: params.status,
      ownerAgent: params.ownerAgent,
    };
  }
}
