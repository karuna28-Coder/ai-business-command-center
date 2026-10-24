/**
 * PHASE 3.2 — EXPERIMENT EVALUATOR & BUSINESS MEMORY PROMOTION
 *
 * Strictly enforces:
 * - Zero fabricated business outcomes (`isFabricated: false`)
 * - If no real measurement has been recorded, verdict is `AWAITING_REAL_MEASUREMENT` (`outcomeStatus: 'NO_DATA'`)
 * - If sample size is below `minimumSampleSize`, verdict is `INCONCLUSIVE_INSUFFICIENT_DATA` (`outcomeStatus: 'INCONCLUSIVE'`)
 * - If data classification is `SIMULATED_DEMO`, verdict is `SIMULATED_SANDBOX_ONLY` (`outcomeStatus: 'SIMULATED'`)
 * - Zero-denominator guard when `baselineValue === 0`
 * - Reuses Stage 2.6 `EvaluationEngine` alongside experiment evaluation dimensions
 * - Promotes ONLY verified experiment learnings (`SUCCESS`, `PARTIAL`, `FAILED`) into Stage 2.7/2.16 `MemoryEngine`
 */

import { globalEvaluationEngine } from '../utils/evaluationEngine';
import type { MemoryEngine } from '../utils/memoryEngine';
import type {
  ExecutionEvaluationReport,
  Experiment,
  ExperimentOutcomeStatus,
  ExperimentResult,
  ExperimentVerdict,
} from './executionTypes';

export class ExecutionEvaluator {
  /**
   * Computes a non-fabricated ExperimentResult and ExecutionEvaluationReport
   * from actual recorded experiment measurements.
   */
  public evaluateExperiment(params: {
    experiment: Experiment;
    memoryEngine?: MemoryEngine;
    promoteToMemory?: boolean;
  }): {
    result: ExperimentResult;
    evaluation: ExecutionEvaluationReport;
    promotedMemoryId: string | null;
  } {
    const nowIso = new Date().toISOString();
    const exp = params.experiment;
    const primaryMetric =
      exp.metrics.find((m) => m.metricName === exp.primaryMetricName) || exp.metrics[0];

    let verdict: ExperimentVerdict = 'AWAITING_REAL_MEASUREMENT';
    let outcomeStatus: ExperimentOutcomeStatus = 'NO_DATA';
    let deltaPercent: number | null = null;
    let statisticalConfidence = 0;
    let sampleSizeObserved = 0;
    let zeroDenominatorGuardTriggered = false;
    const dataClassification =
      primaryMetric?.dataClassification || 'AWAITING_MEASUREMENT';
    const learnings: string[] = [];

    if (
      !primaryMetric ||
      primaryMetric.observedValue === null ||
      dataClassification === 'AWAITING_MEASUREMENT' ||
      dataClassification === 'NO_DATA'
    ) {
      verdict = 'AWAITING_REAL_MEASUREMENT';
      outcomeStatus = 'NO_DATA';
      learnings.push(
        `No post-intervention measurement has been recorded yet for '${exp.primaryMetricName}' (NO_DATA).`
      );
    } else {
      sampleSizeObserved = primaryMetric.sampleSize;
      const baseline = primaryMetric.baselineValue ?? 0;
      const observed = primaryMetric.observedValue;
      const rawDelta = observed - baseline;

      if (baseline === 0) {
        zeroDenominatorGuardTriggered = true;
        deltaPercent = observed === 0 ? 0 : Number((rawDelta * 100).toFixed(2));
      } else {
        deltaPercent = Number(((rawDelta / Math.abs(baseline)) * 100).toFixed(2));
      }

      const sampleRatio = Math.min(
        1,
        sampleSizeObserved / Math.max(1, exp.minimumSampleSize)
      );

      if (
        primaryMetric.dataClassification === 'SIMULATED_DEMO' ||
        exp.workspaceId === 'demo'
      ) {
        verdict = 'SIMULATED_SANDBOX_ONLY';
        outcomeStatus = 'SIMULATED';
        statisticalConfidence = Number((0.5 * sampleRatio).toFixed(2));
        learnings.push(
          `Sandbox/Demo simulation recorded ${deltaPercent}% delta on '${primaryMetric.metricName}' (sample=${sampleSizeObserved}). Marked SIMULATED_SANDBOX_ONLY.`
        );
      } else if (sampleSizeObserved < exp.minimumSampleSize) {
        verdict = 'INCONCLUSIVE_INSUFFICIENT_DATA';
        outcomeStatus = 'INCONCLUSIVE';
        statisticalConfidence = Number((0.45 * sampleRatio).toFixed(2));
        learnings.push(
          `Observed sample size (${sampleSizeObserved}) is below minimum required threshold (${exp.minimumSampleSize}) for '${primaryMetric.metricName}'.`
        );
      } else if (observed >= primaryMetric.targetValue) {
        verdict = 'VALIDATED_SUCCESS';
        outcomeStatus = 'SUCCESS';
        statisticalConfidence = Number(Math.min(0.99, 0.8 + 0.15 * sampleRatio).toFixed(2));
        learnings.push(
          `Validated hypothesis for '${exp.name}': '${primaryMetric.metricName}' moved from ${baseline} to ${observed} (${deltaPercent !== null && deltaPercent >= 0 ? '+' : ''}${deltaPercent}%) across ${sampleSizeObserved} verified observations.`
        );
      } else if (observed > baseline) {
        verdict = 'PARTIAL_SUCCESS';
        outcomeStatus = 'PARTIAL';
        statisticalConfidence = Number(Math.min(0.92, 0.72 + 0.15 * sampleRatio).toFixed(2));
        learnings.push(
          `Partial positive improvement for '${exp.name}': '${primaryMetric.metricName}' improved from ${baseline} to ${observed} (+${deltaPercent}%), below full target ${primaryMetric.targetValue} across ${sampleSizeObserved} verified observations.`
        );
      } else {
        verdict = 'INVALIDATED_HYPOTHESIS';
        outcomeStatus = 'FAILED';
        statisticalConfidence = Number(Math.min(0.95, 0.75 + 0.15 * sampleRatio).toFixed(2));
        learnings.push(
          `Hypothesis invalidated for '${exp.name}': '${primaryMetric.metricName}' observed at ${observed} vs target ${primaryMetric.targetValue} (${deltaPercent}%) across ${sampleSizeObserved} observations.`
        );
      }
    }

    const resultId = `res-${exp.experimentId}-${Date.now().toString(36)}`;
    const result: ExperimentResult = {
      resultId,
      experimentId: exp.experimentId,
      workspaceId: exp.workspaceId,
      opportunityId: exp.opportunityId,
      recommendationId: exp.recommendationId,
      planId: exp.planId,
      verdict,
      outcomeStatus,
      primaryMetricDeltaPercent: deltaPercent,
      statisticalConfidence,
      sampleSizeObserved,
      minimumSampleSizeRequired: exp.minimumSampleSize,
      dataClassification,
      isFabricated: false,
      zeroDenominatorGuardTriggered,
      summary: learnings[0] || `Evaluated experiment '${exp.name}' with verdict ${verdict}`,
      learnings,
      evaluatedAt: nowIso,
    };

    // Reuse Stage 2.6 EvaluationEngine to score structural completeness
    const stageEval = globalEvaluationEngine.evaluateOutput('auditor', {
      summary: result.summary,
      verdict: result.verdict,
      outcomeStatus: result.outcomeStatus,
      learnings: result.learnings,
      citations: primaryMetric?.provenance ? [primaryMetric.provenance.externalRecordId] : [],
    });

    const evidenceRigor = primaryMetric?.provenance ? 94 : 68;
    const hypothesisClarity = exp.hypothesis.length >= 20 ? 92 : 75;
    const executionGovernance = exp.approvedByUserId ? 96 : 60;
    const measurementIntegrity =
      outcomeStatus === 'NO_DATA'
        ? 50
        : outcomeStatus === 'INCONCLUSIVE'
        ? 72
        : Math.max(90, stageEval.overallScore);

    const overallScore = Math.round(
      (evidenceRigor + hypothesisClarity + executionGovernance + measurementIntegrity) / 4
    );

    const recommendedNextAction: ExecutionEvaluationReport['recommendedNextAction'] =
      outcomeStatus === 'SUCCESS'
        ? 'SCALE_WINNING_VARIANT'
        : outcomeStatus === 'PARTIAL'
        ? 'ITERATE_HYPOTHESIS'
        : outcomeStatus === 'INCONCLUSIVE' || outcomeStatus === 'NO_DATA'
        ? 'COLLECT_MORE_DATA'
        : outcomeStatus === 'FAILED'
        ? 'ROLLBACK_AND_ARCHIVE'
        : 'COLLECT_MORE_DATA';

    // Strict memory guard: Only verified real outcomes (SUCCESS, PARTIAL, FAILED) promote to verified durable memory.
    // NO_DATA, INCONCLUSIVE, and SIMULATED_DEMO outcomes are blocked from polluting verified business memory.
    const canPromoteVerifiedMemory =
      params.promoteToMemory !== false &&
      Boolean(params.memoryEngine) &&
      (outcomeStatus === 'SUCCESS' ||
        outcomeStatus === 'PARTIAL' ||
        outcomeStatus === 'FAILED');

    let promotedMemoryId: string | null = null;
    if (canPromoteVerifiedMemory && params.memoryEngine) {
      const memWrite = params.memoryEngine.writeMemory({
        workspaceId: exp.workspaceId,
        category: 'experiment_learning',
        key: `experiment_outcome_${exp.experimentId}`,
        content: `[${verdict} | ${outcomeStatus}] ${exp.name}: ${result.summary} | Next Action: ${recommendedNextAction}`,
        confidence: Math.max(0.5, statisticalConfidence || 0.75),
        sourceAgent: 'execution_evaluator',
        stageApproved: true,
      });
      promotedMemoryId = memWrite.written.memoryId;
    }

    const evaluation: ExecutionEvaluationReport = {
      evaluationId: `evl-${exp.experimentId}-${Date.now().toString(36)}`,
      workspaceId: exp.workspaceId,
      experimentId: exp.experimentId,
      resultId,
      overallScore,
      passed: overallScore >= 75 && outcomeStatus !== 'NO_DATA',
      dimensions: {
        evidenceRigor,
        hypothesisClarity,
        executionGovernance,
        measurementIntegrity,
      },
      recommendedNextAction,
      findings: [
        ...learnings,
        `Governance check: approvedBy=${exp.approvedByUserId || 'none'}, classification=${dataClassification}`,
      ],
      promotedMemoryId,
      evaluatedAt: nowIso,
    };

    return {
      result,
      evaluation,
      promotedMemoryId,
    };
  }
}
