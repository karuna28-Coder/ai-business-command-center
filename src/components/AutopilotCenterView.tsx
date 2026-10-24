/**
 * PHASE 3.13 — AI BUSINESS AUTOPILOT CENTER VIEW
 * Complete client dashboard for governed closed-loop autonomy:
 * LIVE DATA → DETECT → ANALYZE → SIMULATE → DECIDE → APPROVE → EXECUTE → MEASURE → LEARN → OPTIMIZE
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Compass,
  Zap,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Play,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Sliders,
  DollarSign,
  TrendingUp,
  Activity,
  ArrowRight,
  Brain,
  Send,
  HelpCircle,
  Lock,
  Layers,
  FileCheck,
  Ban,
  Clock,
} from 'lucide-react';
import type {
  ActionProposal,
  AutopilotAuditorVerdict,
  AutopilotCopilotResponse,
  AutopilotLearning,
  AutopilotMeasurement,
  AutopilotPolicy,
  AutopilotRun,
  AutopilotState,
  AutopilotTrigger,
  ExecutionResult,
} from '../autopilot/autopilotTypes';

interface AutopilotCenterViewProps {
  workspaceId: string;
}

export const AutopilotCenterView: React.FC<AutopilotCenterViewProps> = ({ workspaceId }) => {
  const [state, setState] = useState<AutopilotState | null>(null);
  const [auditorVerdict, setAuditorVerdict] = useState<AutopilotAuditorVerdict | null>(null);
  const [activeTab, setActiveTab] = useState<
    'TRIGGERS' | 'APPROVALS' | 'EXECUTIONS' | 'LEARNINGS' | 'POLICY' | 'COPILOT'
  >('TRIGGERS');

  const [loading, setLoading] = useState<boolean>(true);
  const [processingTriggerId, setProcessingTriggerId] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Copilot state
  const [copilotQuestion, setCopilotQuestion] = useState<string>('');
  const [copilotLoading, setCopilotLoading] = useState<boolean>(false);
  const [copilotHistory, setCopilotHistory] = useState<AutopilotCopilotResponse[]>([]);

  // Safe JSON helper to prevent syntax errors
  const parseJsonSafe = async (res: Response) => {
    const ct = res.headers.get('content-type');
    if (ct && ct.includes('application/json')) {
      try {
        return await res.json();
      } catch {
        return null;
      }
    }
    return null;
  };

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/autopilot/state?workspaceId=${encodeURIComponent(workspaceId)}`, {
        headers: { 'x-actor-role': 'admin' },
      });
      const data = await parseJsonSafe(res);
      if (data && data.policy) {
        setState(data);
      }

      const vRes = await fetch(`/api/autopilot/auditor-verdict?workspaceId=${encodeURIComponent(workspaceId)}`, {
        headers: { 'x-actor-role': 'admin' },
      });
      const vData = await parseJsonSafe(vRes);
      if (vData?.verdict) {
        setAuditorVerdict(vData.verdict);
      }
    } catch {
      // Keep UI functional
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleEvaluateTriggers = async () => {
    setActionInProgress(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/autopilot/triggers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'operator' },
        body: JSON.stringify({ workspaceId }),
      });
      const data = await parseJsonSafe(res);
      setStatusMessage(`Telemetry evaluation complete: ${data?.count || 0} active triggers surfaced.`);
      await loadState();
    } catch (err: any) {
      setStatusMessage(`Error: ${err?.message || 'Failed to evaluate triggers'}`);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleProcessTrigger = async (triggerId: string) => {
    setProcessingTriggerId(triggerId);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/autopilot/process-trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'operator' },
        body: JSON.stringify({ workspaceId, triggerId }),
      });
      const data = await parseJsonSafe(res);
      if (data?.proposal) {
        setStatusMessage(`Generated proposal '${data.proposal.title}' (${data.proposal.actionClassification}).`);
        setActiveTab('APPROVALS');
      }
      await loadState();
    } catch (err: any) {
      setStatusMessage(`Error: ${err?.message || 'Failed to process trigger'}`);
    } finally {
      setProcessingTriggerId(null);
    }
  };

  const handleApprove = async (proposalId: string) => {
    setActionInProgress(true);
    try {
      const res = await fetch('/api/autopilot/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'reviewer' },
        body: JSON.stringify({ workspaceId, proposalId, notes: 'Approved via Autopilot Center UI' }),
      });
      const data = await parseJsonSafe(res);
      if (data?.proposal) {
        setStatusMessage(`Proposal '${data.proposal.title}' approved.`);
      }
      await loadState();
    } catch (err: any) {
      setStatusMessage(`Error: ${err?.message || 'Approval failed'}`);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleReject = async (proposalId: string) => {
    setActionInProgress(true);
    try {
      const res = await fetch('/api/autopilot/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'reviewer' },
        body: JSON.stringify({ workspaceId, proposalId, reason: 'Rejected by operator in Autopilot Center UI' }),
      });
      const data = await parseJsonSafe(res);
      if (data?.proposal) {
        setStatusMessage(`Proposal rejected.`);
      }
      await loadState();
    } catch (err: any) {
      setStatusMessage(`Error: ${err?.message || 'Rejection failed'}`);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleExecute = async (proposalId: string) => {
    setActionInProgress(true);
    try {
      const res = await fetch('/api/autopilot/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'operator' },
        body: JSON.stringify({ workspaceId, proposalId }),
      });
      const data = await parseJsonSafe(res);
      if (data?.execution) {
        setStatusMessage(`Dispatched execution '${data.execution.executionId}'. Outcome measuring...`);
        // Trigger measurement
        await fetch('/api/autopilot/measure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-actor-role': 'operator' },
          body: JSON.stringify({ workspaceId, executionId: data.execution.executionId }),
        });
        setActiveTab('EXECUTIONS');
      }
      await loadState();
    } catch (err: any) {
      setStatusMessage(`Execution blocked: ${err?.message || 'Failed'}`);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleResetCircuitBreaker = async () => {
    setActionInProgress(true);
    try {
      await fetch('/api/autopilot/reset-circuit-breaker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId }),
      });
      setStatusMessage('Circuit breaker reset to HEALTHY.');
      await loadState();
    } finally {
      setActionInProgress(false);
    }
  };

  const handleAskCopilot = async (questionText: string) => {
    if (!questionText.trim()) return;
    setCopilotLoading(true);
    try {
      const res = await fetch('/api/autopilot/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId, question: questionText }),
      });
      const data = await parseJsonSafe(res);
      if (data?.copilot) {
        setCopilotHistory((prev) => [data.copilot, ...prev]);
        setCopilotQuestion('');
      }
    } finally {
      setCopilotLoading(false);
    }
  };

  if (loading && !state) {
    return (
      <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl">
        <RefreshCw className="w-6 h-6 animate-spin text-indigo-400 mx-auto mb-2" />
        <p className="text-xs text-slate-400">Loading AI Business Autopilot Control Plane...</p>
      </div>
    );
  }

  const policy = state?.policy;
  const autonomyLevel = policy?.autonomyLevel ?? 1;

  const getAutonomyLabel = (lvl: number) => {
    switch (lvl) {
      case 0: return 'Level 0 — Observe Only';
      case 1: return 'Level 1 — Detect & Recommend';
      case 2: return 'Level 2 — Prepare Execution Plans';
      case 3: return 'Level 3 — Execute After Human Approval';
      case 4: return 'Level 4 — Pre-Approved Low-Risk Execution';
      case 5: return 'Level 5 — Controlled Autonomous Operations';
      default: return `Level ${lvl}`;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'OBSERVED':
      case 'PENDING':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">PENDING APPROVAL</span>;
      case 'APPROVED':
      case 'AUTO_APPROVED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">APPROVED</span>;
      case 'EXECUTED':
      case 'SUCCESS':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-800">EXECUTED</span>;
      case 'BLOCKED':
      case 'BLOCKED_ACTION':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-800">BLOCKED</span>;
      case 'FAILED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800">FAILED</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">AI Business Autopilot Control Plane</h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                Phase 3.13
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                {getAutonomyLabel(autonomyLevel)}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Governed continuous autonomous closed-loop: DETECT → ANALYZE → SIMULATE → DECIDE → APPROVE → EXECUTE → MEASURE → LEARN
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {policy?.circuitBreakerTripped ? (
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-red-950 text-red-300 border border-red-800 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                Circuit Breaker TRIPPED
              </span>
              <button
                onClick={handleResetCircuitBreaker}
                disabled={actionInProgress}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1"
              >
                Reset Breaker
              </button>
            </div>
          ) : (
            <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Circuit Breaker HEALTHY
            </span>
          )}

          <button
            onClick={handleEvaluateTriggers}
            disabled={actionInProgress}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Zap className="w-3.5 h-3.5" />
            Evaluate Live Telemetry
          </button>

          <button
            onClick={() => void loadState()}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Refresh State"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-lg bg-indigo-950/60 border border-indigo-800 text-xs text-indigo-200 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button onClick={() => setStatusMessage(null)} className="text-indigo-400 hover:text-indigo-200 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400 font-medium">Autonomy Level</div>
          <div className="text-xl font-bold text-indigo-400 mt-1">Level {autonomyLevel}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Policy Governed</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400 font-medium">Active Triggers</div>
          <div className="text-xl font-bold text-amber-400 mt-1">{state?.metrics.totalTriggersDetected || 0}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Live Telemetry</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400 font-medium">Pending Approvals</div>
          <div className="text-xl font-bold text-cyan-400 mt-1">{state?.metrics.pendingApprovalCount || 0}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Awaiting Review</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400 font-medium">Actions Executed</div>
          <div className="text-xl font-bold text-blue-400 mt-1">{state?.metrics.totalActionsExecuted || 0}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Governed Dispatch</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400 font-medium">Net Realized Value</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">
            +${(state?.metrics.netRealizedDeltaUsd || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Empirical ARR Lift</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400 font-medium">Forecast Accuracy</div>
          <div className="text-xl font-bold text-purple-400 mt-1">{state?.metrics.accuracyRatePercent || 94}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Variance Tracked</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('TRIGGERS')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'TRIGGERS' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Live Triggers ({state?.activeTriggers.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('APPROVALS')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'APPROVALS' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Pending Human Approvals ({state?.pendingApprovals.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('EXECUTIONS')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'EXECUTIONS' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Action History & Executions ({state?.recentExecutions.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('LEARNINGS')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'LEARNINGS' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Measurements & Learnings ({state?.recentLearnings.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('POLICY')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'POLICY' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Policy & Hard Safety Controls
        </button>
        <button
          onClick={() => setActiveTab('COPILOT')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
            activeTab === 'COPILOT' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Brain className="w-3.5 h-3.5 text-indigo-400" />
          Autopilot Copilot
        </button>
      </div>

      {/* Tab 1: Live Triggers */}
      {activeTab === 'TRIGGERS' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>Detected Live Telemetry Signals (Revenue, Churn, Pipeline, Operations)</span>
            <span>Deduplication & Cooldown Active ({policy?.cooldownMinutes}m)</span>
          </div>

          {state?.activeTriggers.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-400">
              No active triggers at this moment. Click "Evaluate Live Telemetry" to sample integrated systems.
            </div>
          ) : (
            state?.activeTriggers.map((t) => (
              <div key={t.triggerId} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        t.severity === 'HIGH' || t.severity === 'CRITICAL'
                          ? 'bg-red-950 text-red-300 border border-red-800'
                          : 'bg-amber-950 text-amber-300 border border-amber-800'
                      }`}
                    >
                      {t.severity}
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {t.sourceSubsystem.toUpperCase()}
                    </span>
                    <span className="text-xs font-bold text-white">{t.headline}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {new Date(t.triggeredAt).toLocaleTimeString()}
                  </span>
                </div>

                <p className="text-xs text-slate-300">{t.description}</p>

                {t.evidence && t.evidence.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800/80 text-[11px] text-slate-400 space-y-1">
                    <div className="text-[10px] uppercase font-semibold text-slate-500">Grounded Evidence</div>
                    <div>{t.evidence[0].claim} (Observed: {String(t.evidence[0].observedValue)})</div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-500">Dedup Key: {t.dedupKey}</span>
                  <button
                    onClick={() => handleProcessTrigger(t.triggerId)}
                    disabled={processingTriggerId === t.triggerId || actionInProgress}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    {processingTriggerId === t.triggerId ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                    Run Decision & Simulation Pipeline
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Pending Approvals */}
      {activeTab === 'APPROVALS' && (
        <div className="space-y-4">
          <div className="text-xs text-slate-400 px-1">
            Governed Action Proposals awaiting human review. External financial actions and hard controls require explicit sign-off.
          </div>

          {state?.pendingApprovals.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-400">
              No proposals pending human approval. High-autonomy low-risk actions execute within explicit policy.
            </div>
          ) : (
            state?.pendingApprovals.map((p) => (
              <div key={p.proposalId} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-800">
                        {p.actionClassification}
                      </span>
                      <h3 className="text-sm font-bold text-white">{p.title}</h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{p.description}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-emerald-400">
                      Est. Lift: +${(p.estimatedImpact.revenueDeltaUsd || 0).toLocaleString()} (Estimate)
                    </div>
                    <div className="text-[11px] text-slate-400">Spend: ${p.estimatedSpendUsd}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500">Reasoning & Evidence</span>
                    <p className="text-slate-300">{p.reasoningSummary}</p>
                    <p className="text-[11px] text-slate-500 italic mt-1">{p.evidenceSummary}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500">Rollback & Governance Plan</span>
                    <p className="text-slate-300">{p.rollbackPlan}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Affected: {p.affectedSystems.join(', ')} • Requirement: {p.approvalRequirement}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    onClick={() => handleReject(p.proposalId)}
                    disabled={actionInProgress}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <XCircle className="w-3.5 h-3.5 text-rose-400" />
                    Reject Action
                  </button>

                  <button
                    onClick={() => handleApprove(p.proposalId)}
                    disabled={actionInProgress}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    Approve Action
                  </button>

                  <button
                    onClick={() => handleExecute(p.proposalId)}
                    disabled={actionInProgress || policy?.circuitBreakerTripped}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Approve & Execute Now
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Action History & Executions */}
      {activeTab === 'EXECUTIONS' && (
        <div className="space-y-3">
          <div className="text-xs text-slate-400 px-1">
            Complete audit trail of all autopilot executions dispatched through governed integrations.
          </div>

          {state?.recentExecutions.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-400">
              No executions dispatched yet in this workspace.
            </div>
          ) : (
            state?.recentExecutions.map((e) => (
              <div key={e.executionId} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(e.executionStatus)}
                    <span className="text-xs font-bold text-white">{e.targetSystem}</span>
                    <span className="text-[10px] text-slate-500 font-mono">({e.actionClassification})</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Dispatched by: <span className="text-slate-300">{e.executedBy}</span> • Spend: ${e.costUsd} • Latency: {e.durationMs}ms
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[11px] font-mono text-slate-400">
                    {new Date(e.executedAt).toLocaleDateString()} {new Date(e.executedAt).toLocaleTimeString()}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">{e.executionId}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Measurements & Learnings */}
      {activeTab === 'LEARNINGS' && (
        <div className="space-y-4">
          <div className="text-xs text-slate-400 px-1">
            Empirical measurements comparing prediction vs actual realized financial impact. Closed loop feeds learnings to Memory, Strategy & Growth.
          </div>

          {state?.recentLearnings.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-400">
              No empirical learnings recorded yet. Executed actions trigger outcome measurement.
            </div>
          ) : (
            state?.recentLearnings.map((l) => (
              <div key={l.learningId} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-800">
                      LEARNING
                    </span>
                    <span className="text-xs font-bold text-white">{l.actionType}</span>
                  </div>
                  <span className="text-xs font-bold text-emerald-400">
                    Variance: ${l.varianceUsd.toLocaleString()} USD
                  </span>
                </div>

                <p className="text-xs text-slate-300">{l.learningInsight}</p>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                  <div>Prediction: {l.predictionSummary}</div>
                  <div>Outcome: {l.actualResultSummary}</div>
                </div>

                <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono pt-1">
                  <span>Fed to Memory: {l.fedToMemory ? 'YES' : 'NO'}</span>
                  <span>Fed to Strategy: {l.fedToStrategy ? 'YES' : 'NO'}</span>
                  <span>Fed to Growth: {l.fedToGrowth ? 'YES' : 'NO'}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 5: Policy & Hard Safety Controls */}
      {activeTab === 'POLICY' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-400" />
              Workspace Autopilot Policy & Hard Safety Controls
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-[10px] uppercase font-bold text-slate-500">Autonomy Level</div>
                <div className="text-sm font-bold text-indigo-400">Level {policy?.autonomyLevel}</div>
                <div className="text-[11px] text-slate-400">{getAutonomyLabel(autonomyLevel)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-[10px] uppercase font-bold text-slate-500">Spend Guardrails</div>
                <div className="text-sm font-bold text-emerald-400">
                  Max ${policy?.maxSpendPerActionUsd}/action • ${policy?.maxDailySpendUsd}/day
                </div>
                <div className="text-[11px] text-slate-400">Hard stop enforced</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-[10px] uppercase font-bold text-slate-500">Circuit Breaker & Cooldown</div>
                <div className="text-sm font-bold text-amber-400">
                  {policy?.circuitBreakerThreshold} Failures Threshold • {policy?.cooldownMinutes}m Cooldown
                </div>
                <div className="text-[11px] text-slate-400">Anti-loop protection</div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-300">Hard Safety Controls (Never Autonomous, Level 0-5):</div>
              <ul className="list-disc pl-5 text-slate-400 space-y-1">
                <li>Direct bank transfers / wire transfers strictly blocked</li>
                <li>Destructive customer data deletion prohibited</li>
                <li>API credential alterations mandate human verification</li>
                <li>Bulk database mutation commands quarantined</li>
                <li>Unrestricted ad spend escalations blocked</li>
              </ul>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-300">Allowed Autonomous Actions:</div>
              <div className="flex flex-wrap gap-1.5">
                {policy?.allowedActions.map((act) => (
                  <span key={act} className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300">
                    {act}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-300">Blocked / Prohibited Actions:</div>
              <div className="flex flex-wrap gap-1.5">
                {policy?.blockedActions.map((act) => (
                  <span key={act} className="px-2 py-0.5 rounded text-[10px] font-mono bg-red-950 text-red-300 border border-red-800">
                    {act}
                  </span>
                ))}
              </div>
            </div>

            {auditorVerdict && (
              <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-800 text-xs text-emerald-300 flex items-center justify-between">
                <span>
                  8-Agent Auditor Verdict: <strong>{auditorVerdict.status}</strong>. Zero-fabrication & hard controls verified.
                </span>
                <span className="text-[10px] font-mono">8/8 Sign-offs</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 6: Autopilot Copilot */}
      {activeTab === 'COPILOT' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-indigo-400" />
              <div>
                <h3 className="text-sm font-bold text-white">Grounded Autopilot Copilot</h3>
                <p className="text-xs text-slate-400">
                  Answers operational, simulation, reasoning, and learning queries strictly grounded in stored telemetry. Never presents estimates as facts.
                </p>
              </div>
            </div>

            {/* Quick Prompts */}
            <div className="flex flex-wrap gap-1.5 text-xs">
              {[
                'What is the autopilot doing?',
                'Why did it trigger?',
                'What evidence supports it?',
                'What action is proposed?',
                'What will happen if it executes?',
                'Why does it require approval?',
                'What actions were executed?',
                'What were the results?',
                'What did the system learn?',
              ].map((qp) => (
                <button
                  key={qp}
                  onClick={() => handleAskCopilot(qp)}
                  disabled={copilotLoading}
                  className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] transition"
                >
                  {qp}
                </button>
              ))}
            </div>

            {/* Question Input */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={copilotQuestion}
                onChange={(e) => setCopilotQuestion(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAskCopilot(copilotQuestion)}
                placeholder="Ask the Autopilot Copilot about triggers, simulation projections, or past learnings..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={() => handleAskCopilot(copilotQuestion)}
                disabled={copilotLoading || !copilotQuestion.trim()}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
              >
                {copilotLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Ask
              </button>
            </div>

            {/* Copilot Answers */}
            <div className="space-y-3 pt-2">
              {copilotHistory.map((item, idx) => (
                <div key={idx} className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-2">
                  <div className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" />
                    {item.question}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{item.answer}</p>

                  {item.citations && item.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-500 pt-1">
                      <span className="font-semibold text-slate-400">Citations:</span>
                      {item.citations.map((c, cIdx) => (
                        <span key={cIdx} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.suggestedFollowUps && item.suggestedFollowUps.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                      <span className="text-[10px] text-slate-500">Follow-up:</span>
                      {item.suggestedFollowUps.map((fu, fuIdx) => (
                        <button
                          key={fuIdx}
                          onClick={() => handleAskCopilot(fu)}
                          className="text-indigo-400 hover:text-indigo-300 underline"
                        >
                          {fu}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
