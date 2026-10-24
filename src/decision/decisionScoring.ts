/**
 * PHASE 3.3 — DETERMINISTIC DECISION SCORING & PRIORITIZATION ENGINE
 *
 * Computes transparent, reproducible multi-factor scores for decisions and options:
 * - evidenceStrengthScore (0..100)
 * - expectedImpactScore (0..100)
 * - confidenceScore (0..100)
 * - urgencyScore (0..100)
 * - reversibilityScore (0..100)
 * - riskPenalty (0..100)
 *
 * Formula:
 * compositeScore = clamp(0, 100, round(
 *   0.28 * evidenceStrengthScore +
 *   0.26 * expectedImpactScore +
 *   0.20 * confidenceScore +
 *   0.14 * urgencyScore +
 *   0.12 * reversibilityScore -
 *   0.25 * riskPenalty
 * ))
 *
 * If evidenceSufficiency === 'INSUFFICIENT_NO_DATA', priorityTier is strictly 'DEFER_INSUFFICIENT_DATA'.
 */

import type {
  DecisionPriorityTier,
  DecisionRiskItem,
  DecisionScoreBreakdown,
  SignalSeverity,
} from './decisionTypes';

const SEVERITY_URGENCY_MAP: Record<SignalSeverity, number> = {
  CRITICAL: 95,
  HIGH: 82,
  MEDIUM: 64,
  LOW: 42,
};

const REVERSIBILITY_MAP: Record<'HIGH' | 'MEDIUM' | 'LOW', number> = {
  HIGH: 92,
  MEDIUM: 68,
  LOW: 35,
};

export class DecisionScoringEngine {
  public scoreDecisionOption(params: {
    evidenceStrengthScore: number;
    evidenceSufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT_NO_DATA';
    expectedRelativeLiftPercent: number;
    confidence: number;
    signalSeverity: SignalSeverity;
    reversibility: 'HIGH' | 'MEDIUM' | 'LOW';
    risks: ReadonlyArray<DecisionRiskItem>;
  }): DecisionScoreBreakdown {
    const evidenceStrengthScore = Math.max(
      0,
      Math.min(100, Math.round(params.evidenceStrengthScore))
    );

    const expectedImpactScore = Math.max(
      0,
      Math.min(100, Math.round(35 + Math.abs(params.expectedRelativeLiftPercent) * 2.2))
    );

    const confidenceScore = Math.max(
      0,
      Math.min(100, Math.round(params.confidence * 100))
    );

    const urgencyScore = SEVERITY_URGENCY_MAP[params.signalSeverity] ?? 60;
    const reversibilityScore = REVERSIBILITY_MAP[params.reversibility] ?? 68;

    let maxRiskVal = 10;
    for (const r of params.risks) {
      const sevWeight =
        r.severity === 'CRITICAL'
          ? 90
          : r.severity === 'HIGH'
          ? 60
          : r.severity === 'MEDIUM'
          ? 32
          : 12;
      const itemPenalty = Math.round(sevWeight * r.probability);
      if (itemPenalty > maxRiskVal) {
        maxRiskVal = itemPenalty;
      }
    }
    const riskPenalty = Math.max(0, Math.min(100, maxRiskVal));

    const rawComposite =
      0.28 * evidenceStrengthScore +
      0.26 * expectedImpactScore +
      0.20 * confidenceScore +
      0.14 * urgencyScore +
      0.12 * reversibilityScore -
      0.25 * riskPenalty;

    const compositeScore =
      params.evidenceSufficiency === 'INSUFFICIENT_NO_DATA'
        ? Math.min(39, Math.max(0, Math.round(rawComposite)))
        : Math.max(0, Math.min(100, Math.round(rawComposite)));

    let priorityTier: DecisionPriorityTier = 'P3_LOW';
    if (params.evidenceSufficiency === 'INSUFFICIENT_NO_DATA') {
      priorityTier = 'DEFER_INSUFFICIENT_DATA';
    } else if (compositeScore >= 80) {
      priorityTier = 'P0_CRITICAL';
    } else if (compositeScore >= 68) {
      priorityTier = 'P1_HIGH';
    } else if (compositeScore >= 52) {
      priorityTier = 'P2_MEDIUM';
    }

    const scoringFormula =
      '0.28*Evidence + 0.26*Impact + 0.20*Confidence + 0.14*Urgency + 0.12*Reversibility - 0.25*RiskPenalty';

    return {
      evidenceStrengthScore,
      expectedImpactScore,
      confidenceScore,
      urgencyScore,
      reversibilityScore,
      riskPenalty,
      compositeScore,
      priorityTier,
      scoringFormula,
      explanation: `Composite ${compositeScore}/100 (${priorityTier}) [Evidence=${evidenceStrengthScore}, Impact=${expectedImpactScore}, Confidence=${confidenceScore}, Urgency=${urgencyScore}, Reversibility=${reversibilityScore}, RiskPenalty=-${riskPenalty}]`,
    };
  }
}
