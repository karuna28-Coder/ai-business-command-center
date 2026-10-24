/**
 * PHASE 3.3 — DETERMINISTIC INSIGHT ENGINE
 *
 * Correlates Signals, RAG knowledge (with prompt-injection protection preserved),
 * and verified Agent Memory into structured Insights answering:
 * - What is happening (`whatIsHappening`)
 * - Why it is happening (`whyItIsHappening`)
 * - What evidence supports or limits that conclusion (`evidence`, `counterEvidence`, `uncertaintyNotes`)
 */

import type { AgentMemoryRecord } from '../utils/memoryEngine';
import type { RagEngine } from '../utils/ragEngine';
import { DecisionEvidenceValidator } from './decisionEvidence';
import type {
  DecisionEvidenceItem,
  Insight,
  InsightCategory,
  InsightStatus,
  Signal,
  SignalDetectorCategory,
} from './decisionTypes';

function mapDetectorToInsightCategory(detector: SignalDetectorCategory): InsightCategory {
  switch (detector) {
    case 'LEAD_PIPELINE':
      return 'GROWTH';
    case 'CONVERSION':
      return 'CONVERSION';
    case 'CAMPAIGN_METRICS':
      return 'GROWTH';
    case 'EXPERIMENT_CHANGE':
      return 'RETENTION';
    case 'TASK_BACKLOG':
    case 'OPERATIONAL_BLOCKER':
    case 'UNAPPROVED_STAGE_BOTTLENECK':
      return 'OPERATIONS';
    case 'EXECUTION_FAILURE':
    case 'SRE_DEGRADATION':
      return 'RISK_MITIGATION';
    case 'DATA_QUALITY_DEGRADATION':
    case 'INTEGRATION_FAILURE':
    case 'MEMORY_CONTRADICTION':
      return 'DATA_INTEGRITY';
    default:
      return 'EFFICIENCY';
  }
}

export class InsightEngine {
  private readonly evidenceValidator = new DecisionEvidenceValidator();

  public generateInsightsFromSignals(params: {
    workspaceId: string;
    actorUserId: string;
    signals: ReadonlyArray<Signal>;
    rag?: RagEngine;
    memories?: ReadonlyArray<AgentMemoryRecord>;
  }): Insight[] {
    const ws = params.workspaceId;
    const nowIso = new Date().toISOString();
    const insights: Insight[] = [];
    const activeMemories = (params.memories || []).filter((m) => m.status === 'ACTIVE');

    for (const sig of params.signals) {
      if (sig.status === 'DISMISSED') continue;

      const isNoData = sig.status === 'NO_DATA' || sig.evidence.length === 0;
      const category = mapDetectorToInsightCategory(sig.detectorCategory);

      // Retrieve sanitized RAG context without prompt injection
      const ragChunks = params.rag
        ? params.rag.retrieveContext(`${sig.title} ${sig.detectorCategory}`, ws, 2)
        : [];
      const ragCitations = ragChunks.map(
        (c) => `[${c.docId}] ${c.title}: ${c.sanitizedContent.slice(0, 140)}`
      );

      const ragEvidenceItems: DecisionEvidenceItem[] = ragChunks.map((c) =>
        this.evidenceValidator.createEvidenceItem({
          evidenceId: `evd-rag-${sig.signalId}-${c.docId}`,
          workspaceId: ws,
          sourceType: 'RAG_DOCUMENT',
          sourceRef: c.docId,
          entityType: 'rag_document',
          metricOrField: 'relevanceScore',
          observedValue: c.relevanceScore,
          summary: `RAG Citation '${c.title}' (${c.source}): ${c.sanitizedContent.slice(0, 120)}`,
          citationExcerpt: c.sanitizedContent.slice(0, 180),
        })
      );

      // Match relevant active memories
      const matchingMemories = activeMemories.filter(
        (m) =>
          m.sourceAgent === sig.ownerAgent ||
          m.category === 'experiment_learning' ||
          m.category === 'strategic'
      );
      const memoryIds = matchingMemories.slice(0, 3).map((m) => m.memoryId);
      const memoryEvidenceItems: DecisionEvidenceItem[] = matchingMemories
        .slice(0, 2)
        .map((m) =>
          this.evidenceValidator.createEvidenceItem({
            evidenceId: `evd-mem-${sig.signalId}-${m.memoryId}`,
            workspaceId: ws,
            sourceType: 'AGENT_MEMORY',
            sourceRef: m.memoryId,
            entityType: 'agent_memory',
            metricOrField: m.key,
            observedValue: m.confidence,
            summary: `Verified Agent Memory (${m.category}/${m.key}): ${m.content.slice(0, 140)}`,
          })
        );

      const combinedEvidence: DecisionEvidenceItem[] = [
        ...sig.evidence,
        ...ragEvidenceItems,
        ...memoryEvidenceItems,
      ];

      const counterEvidence: DecisionEvidenceItem[] = [];
      const uncertaintyNotes: string[] = [];

      if (isNoData) {
        uncertaintyNotes.push(
          'NO_DATA: Detector found zero verified records for this domain. No metric delta or root cause is fabricated.'
        );
      } else {
        if (sig.provenance.isSimulatedOrDemo) {
          uncertaintyNotes.push(
            'Signal originates from DEMO or SIMULATED data; production confidence is capped until live external telemetry is ingested.'
          );
        }
        if (sig.zeroDenominatorGuard) {
          uncertaintyNotes.push(
            'Zero-denominator guard was applied because baselineValue was 0; relative percentage delta is bounded.'
          );
        }
        if (ragCitations.length === 0) {
          uncertaintyNotes.push(
            'No indexed RAG documents matched this signal query; diagnosis relies on direct telemetry evidence.'
          );
        }
      }

      const whatIsHappening = isNoData
        ? `Insufficient data (${sig.detectorCategory}): ${sig.description}`
        : `${sig.title} — ${sig.description}${
            sig.deltaPercent !== null
              ? ` (Observed delta: ${sig.delta !== null && sig.delta >= 0 ? '+' : ''}${sig.delta} / ${sig.deltaPercent >= 0 ? '+' : ''}${sig.deltaPercent}%).`
              : ''
          }`;

      const whyItIsHappening = isNoData
        ? 'No underlying external or internal records have been ingested for this signal category yet.'
        : this.buildRootCauseExplanation(sig, ragCitations, matchingMemories);

      const status: InsightStatus = isNoData ? 'INSUFFICIENT_EVIDENCE' : 'ACTIVE';

      const prov = this.evidenceValidator.buildDecisionProvenance({
        workspaceId: ws,
        actorUserId: params.actorUserId,
        primarySourceRef: sig.signalId,
        evidence: combinedEvidence,
      });

      insights.push({
        insightId: `ins-${sig.signalId}`,
        workspaceId: ws,
        title: isNoData ? `[NO_DATA] ${sig.title}` : `Insight: ${sig.title}`,
        whatIsHappening,
        whyItIsHappening,
        category,
        signalIds: [sig.signalId],
        evidence: combinedEvidence,
        counterEvidence,
        ragCitations,
        memoryIds,
        confidence: isNoData ? 0 : sig.confidence,
        uncertaintyNotes,
        impactSeverity: sig.severity,
        status,
        ownerAgent: sig.ownerAgent,
        provenance: prov,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    return insights;
  }

  private buildRootCauseExplanation(
    sig: Signal,
    ragCitations: ReadonlyArray<string>,
    memories: ReadonlyArray<AgentMemoryRecord>
  ): string {
    const ragNote =
      ragCitations.length > 0
        ? ` Corroborated by ${ragCitations.length} indexed knowledge base citation(s).`
        : '';
    const memNote =
      memories.length > 0
        ? ` Aligned with ${memories.length} active agent memory record(s).`
        : '';

    switch (sig.detectorCategory) {
      case 'LEAD_PIPELINE':
        return `Enterprise ICP intent score (${sig.observedValue}) exceeded qualification baseline (${sig.baselineValue}), driven by verified account fit and deal size indicators.${ragNote}${memNote}`;
      case 'CONVERSION':
        return sig.direction === 'DOWN'
          ? `Observed metric (${sig.observedValue}) fell below target benchmark (${sig.baselineValue}), indicating onboarding friction or mid-funnel drop-off.${ragNote}${memNote}`
          : `Observed conversion/retention metric (${sig.observedValue}) outperformed benchmark (${sig.baselineValue}), reflecting strong product-led activation.${ragNote}${memNote}`;
      case 'CAMPAIGN_METRICS':
        return sig.direction === 'UP'
          ? `Acquisition channel achieved ${sig.observedValue}x ROAS vs ${sig.baselineValue}x target threshold, demonstrating high ICP message resonance.${ragNote}${memNote}`
          : `Campaign ROAS (${sig.observedValue}x) trailed target (${sig.baselineValue}x), indicating audience saturation or creative fatigue.${ragNote}${memNote}`;
      case 'TASK_BACKLOG':
      case 'UNAPPROVED_STAGE_BOTTLENECK':
        return `Pending human review gates or uncompleted high-priority operational tasks (${sig.observedValue}) are queuing downstream dependencies.${ragNote}${memNote}`;
      case 'EXECUTION_FAILURE':
        return `Auditor compliance gate or step execution check halted the run to prevent unsafe or unverified side effects.${ragNote}${memNote}`;
      case 'EXPERIMENT_CHANGE':
        return `Controlled experiment evaluation recorded an observed delta of ${sig.observedValue}% against baseline.${ragNote}${memNote}`;
      case 'DATA_QUALITY_DEGRADATION':
      case 'INTEGRATION_FAILURE':
        return `External connector sync encountered schema validation rejections or transport errors, triggering quarantine safeguards.${ragNote}${memNote}`;
      case 'SRE_DEGRADATION':
        return `Production SRE monitor detected firing alert conditions requiring operator inspection or incident remediation.${ragNote}${memNote}`;
      case 'MEMORY_CONTRADICTION':
        return `New verified execution outcomes superseded earlier strategic assumptions in durable agent memory.${ragNote}${memNote}`;
      default:
        return `Deterministic threshold variance observed on ${sig.source} (${sig.observedValue} vs ${sig.baselineValue}).${ragNote}${memNote}`;
    }
  }
}
