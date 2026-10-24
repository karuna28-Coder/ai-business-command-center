/**
 * PHASE 3.3 — AI BUSINESS INTELLIGENCE & DECISION INTELLIGENCE PANEL
 *
 * Interactive command surface for the closed-loop Decision Intelligence pipeline:
 * DATA -> SIGNAL -> INSIGHT -> OPPORTUNITY -> DECISION -> RECOMMENDATION
 * -> HUMAN APPROVAL -> EXECUTION -> MEASUREMENT -> LEARNING
 */

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  FileCheck2,
  Layers,
  Play,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type {
  DecisionOutcomeLearning,
  DecisionRecord,
  ExecutiveBriefing,
  Insight,
  Signal,
} from '../decision/decisionTypes';
import type { UserRole } from '../security/securityTypes';

interface Props {
  workspaceId: string;
  role?: UserRole;
}

export const DecisionIntelligencePanel: React.FC<Props> = ({
  workspaceId,
  role = 'admin',
}) => {
  const [activeRole, setActiveRole] = useState<UserRole>(role);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [learnings, setLearnings] = useState<DecisionOutcomeLearning[]>([]);
  const [briefing, setBriefing] = useState<ExecutiveBriefing | null>(null);
  const [activeSubView, setActiveSubView] = useState<
    'briefing' | 'signals' | 'insights' | 'decisions' | 'learnings'
  >('briefing');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const headers = {
    'Content-Type': 'application/json',
    'x-actor-role': activeRole,
    'x-actor-workspaces': 'real,demo',
  };

  const loadDecisionState = async () => {
    try {
      const res = await fetch(
        `/api/decision/state?workspaceId=${encodeURIComponent(workspaceId)}`,
        { headers }
      );
      const data = await res.json();
      if (res.ok) {
        setSignals(data.signals || []);
        setInsights(data.insights || []);
        setDecisions(data.decisions || []);
        setLearnings(data.learnings || []);
        setBriefing(data.briefing || null);
      }
    } catch {
      // Keep current state if offline
    }
  };

  useEffect(() => {
    void loadDecisionState();
  }, [workspaceId, activeRole]);

  const handleRunFullCycle = async () => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch('/api/decision/cycle', {
        method: 'POST',
        headers,
        body: JSON.stringify({ workspaceId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run decision cycle');
      setSignals(data.signals || []);
      setInsights(data.insights || []);
      setDecisions(data.decisions || []);
      setLearnings(data.learnings || []);
      setBriefing(data.briefing || null);
      setBanner(
        `Completed deterministic Decision Intelligence cycle: ${data.signals?.length || 0} signal(s), ${data.insights?.length || 0} insight(s), ${data.decisions?.length || 0} decision(s).`
      );
    } catch (err: any) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignalStatus = async (
    signalId: string,
    status: 'ACKNOWLEDGED' | 'DISMISSED' | 'RESOLVED'
  ) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/decision/signals/${encodeURIComponent(signalId)}/status`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ workspaceId, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update signal');
      await loadDecisionState();
      setBanner(`Signal '${signalId}' updated to ${status}.`);
    } catch (err: any) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReviewDecision = async (
    decisionRecord: DecisionRecord,
    decisionVerdict: 'APPROVED' | 'REJECTED' | 'DEFERRED',
    selectedOptionId?: string
  ) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/decision/${encodeURIComponent(decisionRecord.decisionId)}/review`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            workspaceId,
            decision: decisionVerdict,
            selectedOptionId: selectedOptionId || decisionRecord.recommendedOptionId,
            expectedVersion: decisionRecord.version,
            notes: `Reviewed by ${activeRole} via Decision Intelligence Center`,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to review decision');
      await loadDecisionState();
      setBanner(`Decision '${decisionRecord.title}' marked ${decisionVerdict} by ${activeRole}.`);
    } catch (err: any) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConvertDecision = async (decisionRecord: DecisionRecord) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/decision/${encodeURIComponent(decisionRecord.decisionId)}/convert`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ workspaceId }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to convert decision to execution');
      await loadDecisionState();
      setBanner(
        `Converted Decision '${decisionRecord.title}' into Phase 3.2 Execution Plan '${data.plan?.planId}' & Experiment '${data.experiment?.experimentId || 'PENDING_APPROVAL'}'.`
      );
    } catch (err: any) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRecordLearning = async (decisionRecord: DecisionRecord) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/decision/${encodeURIComponent(decisionRecord.decisionId)}/learning`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ workspaceId, promoteToMemory: true }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record decision learning');
      await loadDecisionState();
      setBanner(
        `Recorded post-execution learning (${data.learning?.outcomeStatus}) — Memory Promoted: ${Boolean(data.learning?.memoryPromoted)}.`
      );
    } catch (err: any) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            01. AI Business Intelligence & Decision Intelligence (Phase 3.3)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Data · Signal · Insight · Opportunity · Decision · Recommendation · Approval · Execution · Measurement · Learning
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs">
            {(['admin', 'operator', 'reviewer', 'viewer'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => setActiveRole(r)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  activeRole === r
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Role: {r}
              </button>
            ))}
          </div>

          <button
            onClick={handleRunFullCycle}
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            {busy ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            Run Deterministic Intelligence Cycle
          </button>
        </div>
      </div>

      {banner && (
        <div className="p-3.5 rounded-xl bg-slate-900 border border-indigo-500/40 text-xs text-slate-200 flex items-center justify-between">
          <span>{banner}</span>
          <button
            onClick={() => setBanner(null)}
            className="text-slate-400 hover:text-white font-medium ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Segmented Filter Controls */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg w-fit">
        <button
          onClick={() => setActiveSubView('briefing')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
            activeSubView === 'briefing'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          11-Question Executive Briefing
        </button>
        <button
          onClick={() => setActiveSubView('signals')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums ${
            activeSubView === 'signals'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Signals ({signals.length})
        </button>
        <button
          onClick={() => setActiveSubView('insights')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums ${
            activeSubView === 'insights'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Insights ({insights.length})
        </button>
        <button
          onClick={() => setActiveSubView('decisions')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums ${
            activeSubView === 'decisions'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Decisions & Options ({decisions.length})
        </button>
        <button
          onClick={() => setActiveSubView('learnings')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums ${
            activeSubView === 'learnings'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Verified Learnings ({learnings.length})
        </button>
      </div>

      {/* 1. Executive Briefing View */}
      {activeSubView === 'briefing' && briefing && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-400">Active Signals</div>
              <div className="text-xl font-semibold text-white mt-1 font-mono tabular-nums">
                {briefing.counts.activeSignals}
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                {briefing.counts.noDataSignals} NO_DATA
              </div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-400">Synthesized Insights</div>
              <div className="text-xl font-semibold text-white mt-1 font-mono tabular-nums">
                {briefing.counts.activeInsights}
              </div>
              <div className="text-xs text-slate-500 mt-1">Root-cause linked</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-400">Open Decisions</div>
              <div className="text-xl font-semibold text-white mt-1 font-mono tabular-nums">
                {briefing.counts.openDecisions}
              </div>
              <div className="text-xs text-slate-500 mt-1">Awaiting review</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-400">Approved Decisions</div>
              <div className="text-xl font-semibold text-emerald-400 mt-1 font-mono tabular-nums">
                {briefing.counts.approvedDecisions}
              </div>
              <div className="text-xs text-slate-500 mt-1">Human-verified</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-400">Converted to Execution</div>
              <div className="text-xl font-semibold text-indigo-400 mt-1 font-mono tabular-nums">
                {briefing.counts.convertedDecisions}
              </div>
              <div className="text-xs text-slate-500 mt-1">Phase 3.2 linked</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-400">Verified Learnings</div>
              <div className="text-xl font-semibold text-amber-400 mt-1 font-mono tabular-nums">
                {briefing.counts.verifiedLearnings}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Data: {briefing.dataClassification}
              </div>
            </div>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">
              02. 11-Point Decision Intelligence Diagnostic
            </h3>
            <div className="divide-y divide-slate-800/80 text-xs">
              {[
                ['01. What is happening?', briefing.questionsAnswered.q1_whatIsHappening],
                ['02. Why is it happening?', briefing.questionsAnswered.q2_whyIsItHappening],
                [
                  '03. What evidence supports that conclusion?',
                  briefing.questionsAnswered.q3_supportingEvidenceSummary,
                ],
                [
                  '04. What opportunities or risks exist?',
                  briefing.questionsAnswered.q4_opportunitiesAndRisksSummary,
                ],
                [
                  '05. What decisions could be made?',
                  briefing.questionsAnswered.q5_candidateDecisionsSummary,
                ],
                [
                  '06. What are the assumptions and risks?',
                  briefing.questionsAnswered.q6_assumptionsAndRisksSummary,
                ],
                [
                  '07. What action is recommended?',
                  briefing.questionsAnswered.q7_recommendedActionSummary,
                ],
                [
                  '08. What approval is required?',
                  briefing.questionsAnswered.q8_approvalRequirementsSummary,
                ],
                [
                  '09. How will success be measured?',
                  briefing.questionsAnswered.q9_successMeasurementSummary,
                ],
                [
                  '10. What happened after execution?',
                  briefing.questionsAnswered.q10_postExecutionOutcomeSummary,
                ],
                [
                  '11. What was learned?',
                  briefing.questionsAnswered.q11_verifiedLearningSummary,
                ],
              ].map(([question, answer]) => (
                <div
                  key={question}
                  className="py-3 grid grid-cols-1 md:grid-cols-12 gap-2 items-baseline"
                >
                  <div className="md:col-span-4 font-semibold text-slate-200">{question}</div>
                  <div className="md:col-span-8 text-slate-300 leading-relaxed">{answer}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. Signals View */}
      {activeSubView === 'signals' && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {signals.length === 0 ? (
            <div className="p-6 text-xs text-slate-400">
              No signals detected yet. Click &ldquo;Run Deterministic Intelligence Cycle&rdquo; to scan verified data.
            </div>
          ) : (
            signals.map((sig) => (
              <div key={sig.signalId} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">{sig.title}</h4>
                  <div className="flex items-center gap-2">
                    {sig.status === 'NEW' && (
                      <>
                        <button
                          onClick={() => handleSignalStatus(sig.signalId, 'ACKNOWLEDGED')}
                          disabled={busy}
                          className="px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                        >
                          Acknowledge
                        </button>
                        <button
                          onClick={() => handleSignalStatus(sig.signalId, 'DISMISSED')}
                          disabled={busy}
                          className="px-3 py-1 rounded-md bg-slate-800 hover:bg-rose-950 text-xs text-slate-300"
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-300">{sig.description}</p>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <span>Type: {sig.signalType}</span>
                  <span aria-hidden="true">·</span>
                  <span>Detector: {sig.detectorCategory}</span>
                  <span aria-hidden="true">·</span>
                  <span>Status: {sig.status}</span>
                  <span aria-hidden="true">·</span>
                  <span>Severity: {sig.severity}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Observed: {sig.observedValue !== null ? sig.observedValue : 'NO_DATA'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Baseline: {sig.baselineValue !== null ? sig.baselineValue : 'NO_DATA'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Delta: {sig.deltaPercent !== null ? `${sig.deltaPercent}%` : 'N/A'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Confidence: {Math.round(sig.confidence * 100)}%</span>
                  <span aria-hidden="true">·</span>
                  <span>Owner: {sig.ownerAgent}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. Insights View */}
      {activeSubView === 'insights' && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {insights.length === 0 ? (
            <div className="p-6 text-xs text-slate-400">
              No insights synthesized yet. Run the Decision Intelligence Cycle to correlate signals with RAG and memory.
            </div>
          ) : (
            insights.map((ins) => (
              <div key={ins.insightId} className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-white">{ins.title}</h4>
                  <span className="text-xs text-slate-400 font-mono tabular-nums">
                    {ins.category} · {ins.status} · Confidence {Math.round(ins.confidence * 100)}%
                  </span>
                </div>
                <div className="text-xs text-slate-200">
                  <span className="font-semibold text-slate-400">What is happening: </span>
                  {ins.whatIsHappening}
                </div>
                <div className="text-xs text-slate-300">
                  <span className="font-semibold text-slate-400">Why it is happening: </span>
                  {ins.whyItIsHappening}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Evidence Items: {ins.evidence.length}</span>
                  <span aria-hidden="true">·</span>
                  <span>RAG Citations: {ins.ragCitations.length}</span>
                  <span aria-hidden="true">·</span>
                  <span>Linked Memories: {ins.memoryIds.length}</span>
                  <span aria-hidden="true">·</span>
                  <span>Owner Agent: {ins.ownerAgent}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 4. Decisions & Trade-off Options View */}
      {activeSubView === 'decisions' && (
        <div className="space-y-6">
          {decisions.length === 0 ? (
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-6 text-xs text-slate-400">
              No candidate decisions proposed yet. Run the Decision Intelligence Cycle to generate scored decisions.
            </div>
          ) : (
            decisions.map((dec) => (
              <div
                key={dec.decisionId}
                className="bg-slate-900/70 border border-slate-800 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{dec.title}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1 font-mono tabular-nums">
                      <span>Version v{dec.version}</span>
                      <span aria-hidden="true">·</span>
                      <span>Priority: {dec.score.priorityTier}</span>
                      <span aria-hidden="true">·</span>
                      <span>Score: {dec.score.compositeScore}/100</span>
                      <span aria-hidden="true">·</span>
                      <span>Approval: {dec.approvalStatus}</span>
                      <span aria-hidden="true">·</span>
                      <span>Auditor: {dec.riskAssessment.auditorVerdict}</span>
                      <span aria-hidden="true">·</span>
                      <span>Evidence: {dec.evidenceSufficiency}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {dec.approvalStatus === 'PENDING_REVIEW' && (
                      <>
                        <button
                          onClick={() => handleReviewDecision(dec, 'APPROVED')}
                          disabled={busy}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
                        >
                          Approve Recommended Option
                        </button>
                        <button
                          onClick={() => handleReviewDecision(dec, 'DEFERRED')}
                          disabled={busy}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-medium text-slate-200"
                        >
                          Defer
                        </button>
                        <button
                          onClick={() => handleReviewDecision(dec, 'REJECTED')}
                          disabled={busy}
                          className="px-3 py-1.5 rounded-lg bg-rose-900/80 hover:bg-rose-800 disabled:opacity-50 text-xs font-medium text-rose-100"
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {dec.approvalStatus === 'APPROVED' &&
                      dec.status !== 'CONVERTED_TO_EXECUTION' &&
                      dec.status !== 'MEASURED' &&
                      dec.status !== 'LEARNED' && (
                        <button
                          onClick={() => handleConvertDecision(dec)}
                          disabled={busy}
                          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          Convert to Phase 3.2 Execution Plan
                        </button>
                      )}

                    {dec.experimentId && (
                      <button
                        onClick={() => handleRecordLearning(dec)}
                        disabled={busy}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white"
                      >
                        Evaluate Outcome & Record Learning
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80 text-xs">
                  <div>
                    <div className="font-semibold text-slate-300">What is happening:</div>
                    <p className="text-slate-400 mt-0.5">{dec.problemStatement}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-300">Why it is happening:</div>
                    <p className="text-slate-400 mt-0.5">{dec.rootCauseDiagnosis}</p>
                  </div>
                </div>

                {/* Evaluated Decision Options */}
                <div className="pt-3 border-t border-slate-800/80 space-y-2">
                  <div className="text-xs font-semibold text-slate-300">
                    Evaluated Decision Options & Expected Benefit Ranges (ESTIMATE ONLY):
                  </div>
                  <div className="divide-y divide-slate-800/60">
                    {dec.options.map((opt) => {
                      const isRec = opt.optionId === dec.recommendedOptionId;
                      return (
                        <div key={opt.optionId} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-semibold text-white">
                              {opt.title}
                              {isRec ? ' (Recommended)' : ''}
                            </span>
                            <p className="text-slate-400 mt-0.5">{opt.description}</p>
                          </div>
                          <div className="text-slate-400 font-mono tabular-nums">
                            Mode: {opt.executionMode} · Lift: +{opt.expectedBenefitRange.conservativeDelta}% to +
                            {opt.expectedBenefitRange.optimisticDelta}% · Score: {opt.score.compositeScore}/100
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Auditor & Measurement Plan Footer */}
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>Auditor Gate: {dec.riskAssessment.auditorNotes}</span>
                  <span className="font-mono tabular-nums">
                    Measurement: {dec.measurementPlan.targetMetric} (Window {dec.measurementPlan.evaluationWindowDays}d · Min N&gt;={dec.measurementPlan.minimumSampleSize})
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. Learnings View */}
      {activeSubView === 'learnings' && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {learnings.length === 0 ? (
            <div className="p-6 text-xs text-slate-400">
              No post-execution decision learnings recorded yet. Convert an approved decision to execution, record real experiment measurements in Phase 3.2, and evaluate outcome learning.
            </div>
          ) : (
            learnings.map((lrn) => (
              <div key={lrn.learningId} className="p-5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">
                    Decision Learning: {lrn.decisionId}
                  </span>
                  <span className="text-slate-400 font-mono tabular-nums">
                    Outcome: {lrn.outcomeStatus} · Verified: {String(lrn.isVerifiedOutcome)} · Memory Promoted: {String(lrn.memoryPromoted)}
                  </span>
                </div>
                <div className="text-slate-200">
                  <span className="font-semibold text-slate-400">10. What happened: </span>
                  {lrn.whatHappened}
                </div>
                <div className="text-slate-300">
                  <span className="font-semibold text-slate-400">11. What was learned: </span>
                  {lrn.whatWasLearned}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
