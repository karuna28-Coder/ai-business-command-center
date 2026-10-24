/**
 * PHASE 3.3 — DECISION EVIDENCE & PROVENANCE VALIDATOR
 *
 * Strictly enforces:
 * - Every Signal, Insight, and Decision must carry verifiable evidence items
 * - Provenance classification (VERIFIED_EXTERNAL, STRUCTURED_IMPORT, APPROVED_STAGE_OUTPUT,
 *   EXECUTION_OUTCOME, EXPERIMENT_RESULT, AGENT_MEMORY, RAG_DOCUMENT, SRE_TELEMETRY, SIMULATED, DEMO)
 * - Unverified, simulated, or demo evidence is explicitly tagged and weighted appropriately
 * - Evaluates evidence sufficiency (SUFFICIENT, PARTIAL, INSUFFICIENT_NO_DATA)
 */

import { computePayloadChecksum } from '../integrations/integrationSecurity';
import type { DataProvenanceMetadata } from '../integrations/integrationTypes';
import type { DecisionEvidenceItem, EvidenceSourceClassification } from './decisionTypes';

const TRUST_WEIGHT_BY_SOURCE: Record<EvidenceSourceClassification, number> = {
  VERIFIED_EXTERNAL: 0.96,
  EXPERIMENT_RESULT: 0.95,
  EXECUTION_OUTCOME: 0.92,
  STRUCTURED_IMPORT: 0.90,
  SRE_TELEMETRY: 0.90,
  APPROVED_STAGE_OUTPUT: 0.85,
  AGENT_MEMORY: 0.84,
  RAG_DOCUMENT: 0.82,
  SIMULATED: 0.45,
  DEMO: 0.40,
};

export class DecisionEvidenceValidator {
  public createEvidenceItem(params: {
    evidenceId?: string;
    workspaceId: string;
    sourceType: EvidenceSourceClassification;
    sourceRef: string;
    entityType: string;
    metricOrField: string;
    observedValue: string | number | boolean | null;
    baselineOrThreshold?: string | number | null;
    summary: string;
    observedAt?: string;
    citationExcerpt?: string;
  }): DecisionEvidenceItem {
    const isSimulatedOrDemo =
      params.workspaceId === 'demo' ||
      params.sourceType === 'SIMULATED' ||
      params.sourceType === 'DEMO';

    const effectiveSourceType: EvidenceSourceClassification =
      params.workspaceId === 'demo' && params.sourceType !== 'SIMULATED'
        ? 'DEMO'
        : params.sourceType;

    const hasObservedValue =
      params.observedValue !== null &&
      params.observedValue !== undefined &&
      params.observedValue !== '';

    const verified =
      !isSimulatedOrDemo &&
      hasObservedValue &&
      (effectiveSourceType === 'VERIFIED_EXTERNAL' ||
        effectiveSourceType === 'STRUCTURED_IMPORT' ||
        effectiveSourceType === 'APPROVED_STAGE_OUTPUT' ||
        effectiveSourceType === 'EXECUTION_OUTCOME' ||
        effectiveSourceType === 'EXPERIMENT_RESULT' ||
        effectiveSourceType === 'AGENT_MEMORY' ||
        effectiveSourceType === 'RAG_DOCUMENT' ||
        effectiveSourceType === 'SRE_TELEMETRY');

    const baseTrust = TRUST_WEIGHT_BY_SOURCE[effectiveSourceType] ?? 0.5;
    const trustWeight = hasObservedValue ? baseTrust : 0.15;

    return {
      evidenceId:
        params.evidenceId ||
        `evd-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sourceType: effectiveSourceType,
      sourceRef: params.sourceRef,
      entityType: params.entityType,
      metricOrField: params.metricOrField,
      observedValue: params.observedValue,
      baselineOrThreshold: params.baselineOrThreshold ?? null,
      summary: params.summary,
      observedAt: params.observedAt || new Date().toISOString(),
      verified,
      trustWeight,
      isSimulatedOrDemo,
      citationExcerpt: params.citationExcerpt,
    };
  }

  public evaluateEvidenceSufficiency(
    evidence: ReadonlyArray<DecisionEvidenceItem>
  ): {
    sufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT_NO_DATA';
    evidenceStrengthScore: number;
    verifiedCount: number;
    hasObservedMetrics: boolean;
    notes: string[];
  } {
    const validEvidence = evidence.filter(
      (e) => e.observedValue !== null && e.observedValue !== undefined && e.observedValue !== ''
    );

    if (validEvidence.length === 0) {
      return {
        sufficiency: 'INSUFFICIENT_NO_DATA',
        evidenceStrengthScore: 0,
        verifiedCount: 0,
        hasObservedMetrics: false,
        notes: [
          'No observed evidence items available (NO_DATA). Decision cannot be auto-recommended as high confidence.',
        ],
      };
    }

    const verifiedCount = validEvidence.filter((e) => e.verified).length;
    const avgTrust =
      validEvidence.reduce((sum, e) => sum + e.trustWeight, 0) / validEvidence.length;
    const multiSourceBonus = Math.min(18, (validEvidence.length - 1) * 6);
    const rawScore = Math.round(Math.min(100, avgTrust * 82 + multiSourceBonus));

    const notes: string[] = [];
    if (verifiedCount === 0) {
      notes.push(
        'Evidence relies on simulated or demo records; real external or approved data is required for production certainty.'
      );
    } else {
      notes.push(
        `Backed by ${verifiedCount} verified evidence item(s) across ${new Set(validEvidence.map((e) => e.sourceType)).size} distinct source classification(s).`
      );
    }

    const sufficiency =
      validEvidence.length >= 1 && rawScore >= 65
        ? 'SUFFICIENT'
        : validEvidence.length >= 1
        ? 'PARTIAL'
        : 'INSUFFICIENT_NO_DATA';

    return {
      sufficiency,
      evidenceStrengthScore: rawScore,
      verifiedCount,
      hasObservedMetrics: true,
      notes,
    };
  }

  public buildDecisionProvenance(params: {
    workspaceId: string;
    actorUserId: string;
    primarySourceRef: string;
    evidence: ReadonlyArray<DecisionEvidenceItem>;
  }): DataProvenanceMetadata {
    const nowIso = new Date().toISOString();
    const isDemo =
      params.workspaceId === 'demo' ||
      (params.evidence.length > 0 && params.evidence.every((e) => e.isSimulatedOrDemo));

    const hasExternal = params.evidence.some((e) => e.sourceType === 'VERIFIED_EXTERNAL');
    const hasImport = params.evidence.some((e) => e.sourceType === 'STRUCTURED_IMPORT');

    return {
      sourceType: isDemo
        ? 'DEMO'
        : hasExternal
        ? 'EXTERNAL_INTEGRATION'
        : hasImport
        ? 'STRUCTURED_IMPORT'
        : 'AGENT_DERIVED',
      provider: 'decision_intelligence_engine',
      integrationId: 'phase_3_3_decision_engine',
      workspaceId: params.workspaceId,
      externalRecordId: params.primarySourceRef,
      fetchedAt: nowIso,
      ingestedAt: nowIso,
      schemaVersion: '1.0.0',
      checksum: computePayloadChecksum({
        workspaceId: params.workspaceId,
        primarySourceRef: params.primarySourceRef,
        evidenceIds: params.evidence.map((e) => e.evidenceId),
      }),
      actorUserId: params.actorUserId,
      isSimulatedOrDemo: isDemo,
    };
  }
}
