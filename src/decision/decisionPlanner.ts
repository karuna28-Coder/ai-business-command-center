/**
 * PHASE 3.3 — DECISION PLANNER & EXECUTIVE BRIEFING GENERATOR
 *
 * Synthesizes Signals, Insights, Opportunities, Evidence, Risks, and Scores into structured
 * DecisionRecords with multiple evaluated DecisionOptions:
 * - Option 1: Controlled Internal Experiment / Action (INTERNAL)
 * - Option 2: External Integration Action (EXTERNAL — requires explicit approval)
 * - Option 3: Simulation / Hold & Monitor (SIMULATION / DO_NOTHING)
 *
 * Also builds the 11-Question ExecutiveBriefing directly from verified workspace records.
 */

import type { Opportunity } from '../execution/executionTypes';
import type { AgentId } from '../types';
import { DecisionEvidenceValidator } from './decisionEvidence';
import { DecisionRiskEngine } from './decisionRisk';
import { DecisionScoringEngine } from './decisionScoring';
import type {
  DecisionEvidenceItem,
  DecisionMeasurementPlan,
  DecisionOption,
  DecisionOutcomeLearning,
  DecisionRecord,
  ExecutiveBriefing,
  Insight,
  Signal,
} from './decisionTypes';

export class DecisionPlanner {
  private readonly evidenceValidator = new DecisionEvidenceValidator();
  private readonly riskEngine = new DecisionRiskEngine();
  private readonly scoringEngine = new DecisionScoringEngine();

  public buildDecisionFromInsight(params: {
    workspaceId: string;
    actorUserId: string;
    insight: Insight;
    signals: ReadonlyArray<Signal>;
    linkedOpportunity?: Opportunity | null;
    customTitle?: string;
    unsafeOverrideFlag?: boolean;
  }): DecisionRecord {
    const ws = params.workspaceId;
    const nowIso = new Date().toISOString();
    const { insight } = params;

    const evidenceEval = this.evidenceValidator.evaluateEvidenceSufficiency(insight.evidence);
    const primarySignal = params.signals[0];
    const baselineVal =
      primarySignal && typeof primarySignal.observedValue === 'number'
        ? primarySignal.observedValue
        : null;

    const metricName =
      insight.category === 'GROWTH'
        ? 'qualified_pipeline_conversion_rate'
        : insight.category === 'CONVERSION'
        ? 'stage_conversion_rate'
        : insight.category === 'RETENTION'
        ? 'net_dollar_retention_percent'
        : 'operational_throughput_score';

    // Build 3 structured DecisionOptions so leadership can compare trade-offs
    const internalRisks = this.riskEngine.evaluateOptionRisks({
      actionType: 'CONTROLLED_EXPERIMENT',
      executionMode: 'INTERNAL',
      evidenceSufficiency: evidenceEval.sufficiency,
      unsafeOverrideFlag: params.unsafeOverrideFlag,
    });
    const internalScore = this.scoringEngine.scoreDecisionOption({
      evidenceStrengthScore: evidenceEval.evidenceStrengthScore,
      evidenceSufficiency: evidenceEval.sufficiency,
      expectedRelativeLiftPercent: 15,
      confidence: insight.confidence,
      signalSeverity: insight.impactSeverity,
      reversibility: 'HIGH',
      risks: internalRisks,
    });

    const optControlledInternal: DecisionOption = {
      optionId: `opt-${insight.insightId}-internal`,
      title: 'Run Controlled Internal Experiment (14-Day Cohort)',
      description: `Execute a bounded 14-day internal experiment targeting '${metricName}' with automated rollback guardrails and Auditor verification.`,
      actionType: 'CONTROLLED_EXPERIMENT',
      executionMode: 'INTERNAL',
      expectedBenefitRange: {
        metricName,
        unit: 'percent',
        baselineValue: baselineVal,
        conservativeDelta: 5,
        expectedDelta: 15,
        optimisticDelta: 25,
        isEstimateOnly: true,
      },
      assumptions: [
        `Baseline telemetry (${baselineVal ?? 'NO_DATA'}) remains stationary over the 14-day evaluation window.`,
        'Minimum sample size N >= 50 can be observed before evaluation.',
      ],
      risks: internalRisks,
      requiredApprovals: ['reviewer'],
      estimatedEffortDays: 14,
      reversibility: 'HIGH',
      score: internalScore,
    };

    const externalRisks = this.riskEngine.evaluateOptionRisks({
      actionType: 'EXTERNAL_EXECUTION',
      executionMode: 'EXTERNAL',
      evidenceSufficiency: evidenceEval.sufficiency,
      unsafeOverrideFlag: params.unsafeOverrideFlag,
    });
    const externalScore = this.scoringEngine.scoreDecisionOption({
      evidenceStrengthScore: evidenceEval.evidenceStrengthScore,
      evidenceSufficiency: evidenceEval.sufficiency,
      expectedRelativeLiftPercent: 22,
      confidence: Math.max(0, insight.confidence - 0.08),
      signalSeverity: insight.impactSeverity,
      reversibility: 'MEDIUM',
      risks: externalRisks,
    });

    const optExternalExecution: DecisionOption = {
      optionId: `opt-${insight.insightId}-external`,
      title: 'Execute Live External CRM/Campaign Playbook',
      description: `Push approved playbook mutations to connected Phase 3.1 external provider after human Reviewer/Admin sign-off.`,
      actionType: 'EXTERNAL_EXECUTION',
      executionMode: 'EXTERNAL',
      expectedBenefitRange: {
        metricName,
        unit: 'percent',
        baselineValue: baselineVal,
        conservativeDelta: 8,
        expectedDelta: 22,
        optimisticDelta: 35,
        isEstimateOnly: true,
      },
      assumptions: [
        'External integration provider is CONNECTED and authenticated.',
        'Explicit human approval is granted for external write side effects.',
      ],
      risks: externalRisks,
      requiredApprovals: ['reviewer', 'admin'],
      estimatedEffortDays: 7,
      reversibility: 'MEDIUM',
      score: externalScore,
    };

    const holdRisks = this.riskEngine.evaluateOptionRisks({
      actionType: 'DO_NOTHING',
      executionMode: 'SIMULATION',
      evidenceSufficiency: evidenceEval.sufficiency,
    });
    const holdScore = this.scoringEngine.scoreDecisionOption({
      evidenceStrengthScore: evidenceEval.evidenceStrengthScore,
      evidenceSufficiency: evidenceEval.sufficiency,
      expectedRelativeLiftPercent: 0,
      confidence: Math.max(0.5, insight.confidence),
      signalSeverity: 'LOW',
      reversibility: 'HIGH',
      risks: holdRisks,
    });

    const optSimulationOrHold: DecisionOption = {
      optionId: `opt-${insight.insightId}-sim`,
      title: 'Simulate & Collect Additional Telemetry (Zero Side Effects)',
      description:
        'Run in SIMULATION mode only and gather additional baseline telemetry before committing operational resources.',
      actionType: 'DO_NOTHING',
      executionMode: 'SIMULATION',
      expectedBenefitRange: {
        metricName,
        unit: 'percent',
        baselineValue: baselineVal,
        conservativeDelta: 0,
        expectedDelta: 0,
        optimisticDelta: 2,
        isEstimateOnly: true,
      },
      assumptions: ['Current baseline trajectory can be monitored without immediate intervention.'],
      risks: holdRisks,
      requiredApprovals: ['reviewer'],
      estimatedEffortDays: 3,
      reversibility: 'HIGH',
      score: holdScore,
    };

    const options: DecisionOption[] = [
      optControlledInternal,
      optExternalExecution,
      optSimulationOrHold,
    ];

    const decisionTitle =
      params.customTitle ||
      `Decision: ${insight.title.replace(/^Insight:\s*/i, '')}`;

    const riskAssessment = this.riskEngine.evaluateDecisionRiskAssessment({
      title: decisionTitle,
      evidence: insight.evidence,
      evidenceSufficiency: evidenceEval.sufficiency,
      options,
      unsafeOverrideFlag: params.unsafeOverrideFlag,
    });

    // Determine recommended option based on evidence sufficiency and risk verdict
    let recommendedOption = optControlledInternal;
    if (
      evidenceEval.sufficiency === 'INSUFFICIENT_NO_DATA' ||
      riskAssessment.auditorVerdict === 'BLOCKED'
    ) {
      recommendedOption = optSimulationOrHold;
    } else {
      recommendedOption = [...options].sort(
        (a, b) => b.score.compositeScore - a.score.compositeScore
      )[0];
    }

    const measurementPlan: DecisionMeasurementPlan = {
      targetMetric: metricName,
      baselineValue: baselineVal,
      successThresholdPercent: 10,
      evaluationWindowDays: 14,
      minimumSampleSize: 50,
    };

    const contributingAgents = Array.from(
      new Set<AgentId>([insight.ownerAgent, 'research', 'operations', 'auditor'])
    );

    const prov = this.evidenceValidator.buildDecisionProvenance({
      workspaceId: ws,
      actorUserId: params.actorUserId,
      primarySourceRef: insight.insightId,
      evidence: insight.evidence,
    });

    return {
      decisionId: `dec-${insight.insightId.replace(/^ins-/, '')}`,
      workspaceId: ws,
      version: 1,
      title: decisionTitle,
      problemStatement: insight.whatIsHappening,
      rootCauseDiagnosis: insight.whyItIsHappening,
      signalIds: insight.signalIds,
      insightIds: [insight.insightId],
      opportunityId: params.linkedOpportunity?.opportunityId || null,
      recommendationId: null,
      planId: null,
      experimentId: null,
      evidence: insight.evidence,
      evidenceSufficiency: evidenceEval.sufficiency,
      options,
      recommendedOptionId: recommendedOption.optionId,
      selectedOptionId: null,
      assumptions: [
        ...recommendedOption.assumptions,
        ...insight.uncertaintyNotes,
      ],
      riskAssessment,
      score: recommendedOption.score,
      approvalRequired: true,
      requiredApprovalRole:
        recommendedOption.executionMode === 'EXTERNAL' ? 'admin' : 'reviewer',
      approvalStatus: 'PENDING_REVIEW',
      approvedVersion: null,
      decidedByUserId: null,
      decidedByRole: null,
      decisionNotes: null,
      idempotencyKey: null,
      measurementPlan,
      status: 'UNDER_REVIEW',
      ownerAgent: insight.ownerAgent,
      contributingAgents,
      provenance: prov,
      createdAt: nowIso,
      updatedAt: nowIso,
      decidedAt: null,
    };
  }

  public buildExecutiveBriefing(params: {
    workspaceId: string;
    signals: ReadonlyArray<Signal>;
    insights: ReadonlyArray<Insight>;
    decisions: ReadonlyArray<DecisionRecord>;
    learnings: ReadonlyArray<DecisionOutcomeLearning>;
  }): ExecutiveBriefing {
    const ws = params.workspaceId;
    const activeSignals = params.signals.filter(
      (s) => s.status !== 'DISMISSED' && s.status !== 'NO_DATA'
    );
    const noDataSignals = params.signals.filter((s) => s.status === 'NO_DATA');
    const activeInsights = params.insights.filter(
      (i) => i.status !== 'DISMISSED' && i.status !== 'INSUFFICIENT_EVIDENCE'
    );
    const openDecisions = params.decisions.filter(
      (d) => d.status === 'OPEN' || d.status === 'UNDER_REVIEW'
    );
    const approvedDecisions = params.decisions.filter((d) => d.approvalStatus === 'APPROVED');
    const convertedDecisions = params.decisions.filter(
      (d) =>
        d.status === 'CONVERTED_TO_EXECUTION' ||
        d.status === 'MEASURED' ||
        d.status === 'LEARNED'
    );
    const verifiedLearnings = params.learnings.filter((l) => l.isVerifiedOutcome);

    const topPriorityDecisions = [...params.decisions]
      .sort((a, b) => b.score.compositeScore - a.score.compositeScore)
      .slice(0, 5);

    const topDecision = topPriorityDecisions[0];
    const topInsight = activeInsights[0] || params.insights[0];
    const latestLearning = params.learnings[0];

    const allEvidence: DecisionEvidenceItem[] = params.decisions.flatMap((d) => d.evidence);
    const verifiedEvidenceCount = allEvidence.filter((e) => e.verified).length;

    const dataClassification: ExecutiveBriefing['dataClassification'] =
      activeSignals.length === 0
        ? 'NO_DATA'
        : ws === 'demo' || activeSignals.every((s) => s.provenance.isSimulatedOrDemo)
        ? 'SIMULATED_OR_DEMO'
        : 'VERIFIED';

    return {
      workspaceId: ws,
      generatedAt: new Date().toISOString(),
      dataClassification,
      questionsAnswered: {
        q1_whatIsHappening: topInsight
          ? topInsight.whatIsHappening
          : activeSignals.length > 0
          ? `${activeSignals.length} active business signal(s) detected across workspace '${ws}'.`
          : 'NO_DATA: No active verified signals detected yet.',
        q2_whyIsItHappening: topInsight
          ? topInsight.whyItIsHappening
          : 'Awaiting signal synthesis into root-cause insights.',
        q3_supportingEvidenceSummary:
          allEvidence.length > 0
            ? `${verifiedEvidenceCount} verified evidence item(s) out of ${allEvidence.length} total linked items across external records, structured imports, RAG citations, and agent memory.`
            : 'NO_DATA: Zero verified evidence items recorded.',
        q4_opportunitiesAndRisksSummary:
          activeSignals.length > 0
            ? `${activeSignals.filter((s) => s.signalType === 'OPPORTUNITY' || s.signalType === 'TREND').length} opportunity/trend signal(s) and ${activeSignals.filter((s) => s.signalType === 'RISK' || s.signalType === 'EXECUTION' || s.signalType === 'PERFORMANCE' || s.signalType === 'DATA_QUALITY').length} risk/degradation signal(s) active.`
            : 'NO_DATA: No opportunities or risks detected.',
        q5_candidateDecisionsSummary:
          params.decisions.length > 0
            ? `${params.decisions.length} structured decision record(s) evaluated with ${params.decisions.reduce((acc, d) => acc + d.options.length, 0)} total trade-off options.`
            : 'No candidate decisions proposed yet.',
        q6_assumptionsAndRisksSummary: topDecision
          ? `Auditor Verdict: ${topDecision.riskAssessment.auditorVerdict} (Overall Risk: ${topDecision.riskAssessment.overallRiskLevel}). ${topDecision.assumptions.length} explicit assumption(s) tracked.`
          : 'No active decision assumptions or risks under review.',
        q7_recommendedActionSummary: topDecision
          ? (() => {
              const recOpt = topDecision.options.find(
                (o) => o.optionId === topDecision.recommendedOptionId
              );
              return recOpt
                ? `${recOpt.title} [${recOpt.executionMode}] — Score ${recOpt.score.compositeScore}/100 (${recOpt.score.priorityTier}). Expected impact range: +${recOpt.expectedBenefitRange.conservativeDelta}% to +${recOpt.expectedBenefitRange.optimisticDelta}% (ESTIMATE ONLY).`
                : topDecision.title;
            })()
          : 'No action recommended until verified signals are analyzed.',
        q8_approvalRequirementsSummary: topDecision
          ? `Requires explicit human approval from role '${topDecision.requiredApprovalRole}' (Current status: ${topDecision.approvalStatus}, Version v${topDecision.version}).`
          : 'All decisions require human Reviewer or Admin approval prior to execution.',
        q9_successMeasurementSummary: topDecision
          ? `Target metric '${topDecision.measurementPlan.targetMetric}' (Baseline: ${topDecision.measurementPlan.baselineValue ?? 'NO_DATA'}, Threshold: +${topDecision.measurementPlan.successThresholdPercent}%, Window: ${topDecision.measurementPlan.evaluationWindowDays}d, Min Sample N>=${topDecision.measurementPlan.minimumSampleSize}).`
          : 'Success measured via controlled Phase 3.2 experiments with minimum sample size N>=50.',
        q10_postExecutionOutcomeSummary: latestLearning
          ? latestLearning.whatHappened
          : convertedDecisions.length > 0
          ? `${convertedDecisions.length} decision(s) converted to Phase 3.2 execution; awaiting real post-execution measurement.`
          : 'No post-execution measurements recorded yet.',
        q11_verifiedLearningSummary: latestLearning
          ? latestLearning.whatWasLearned
          : 'No verified post-experiment learnings promoted to durable memory yet.',
      },
      counts: {
        activeSignals: activeSignals.length,
        noDataSignals: noDataSignals.length,
        activeInsights: activeInsights.length,
        openDecisions: openDecisions.length,
        approvedDecisions: approvedDecisions.length,
        convertedDecisions: convertedDecisions.length,
        verifiedLearnings: verifiedLearnings.length,
      },
      topPriorityDecisions,
    };
  }
}
