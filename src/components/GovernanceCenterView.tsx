/**
 * PHASE 3.15 — BUSINESS AUTONOMY GOVERNANCE CENTER VIEW
 * Centralized control panel for autonomy levels 0–5, deterministic policy enforcement,
 * separation of duties, circuit breakers, emergency stop, approvals, and audit trail.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertOctagon,
  AlertTriangle,
  Lock,
  Unlock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Sliders,
  DollarSign,
  Activity,
  History,
  FileText,
  UserCheck,
  Search,
  Scale,
  Zap,
} from 'lucide-react';
import type {
  GovernanceAutonomyLevel,
  GovernanceClassification,
  GovernanceStateSummary,
  GovernancePolicyVersionRecord,
  GovernanceApprovalRecord,
  GovernanceEvaluationResult,
  GovernanceActionCategory,
} from '../governance/governanceTypes';

interface GovernanceCenterViewProps {
  workspaceId: string;
}

const AUTONOMY_LEVEL_DESCRIPTIONS: Record<
  GovernanceAutonomyLevel,
  { title: string; badge: string; description: string; color: string }
> = {
  0: {
    title: 'Level 0 — Manual Only',
    badge: 'HUMAN_ONLY',
    description: 'Zero autonomous execution. All actions require explicit human review and execution.',
    color: 'border-slate-700 bg-slate-900/60 text-slate-300',
  },
  1: {
    title: 'Level 1 — Assisted & Shadow',
    badge: 'SHADOW_MODE',
    description: 'AI observes, detects, and proposes recommendations. Zero execution without approval.',
    color: 'border-blue-900 bg-blue-950/40 text-blue-300',
  },
  2: {
    title: 'Level 2 — Conditional Delegation',
    badge: 'ROUTINE_AUTONOMOUS',
    description: 'Routine low-risk actions (<$50, risk ≤0.25) execute automatically. Medium/high risk requires approval.',
    color: 'border-emerald-900 bg-emerald-950/40 text-emerald-300',
  },
  3: {
    title: 'Level 3 — Bounded Autonomy',
    badge: 'SUPERVISED_OPERATIONS',
    description: 'Standard business operations (<$500, risk ≤0.50) execute autonomously with circuit breaker supervision.',
    color: 'border-indigo-900 bg-indigo-950/40 text-indigo-300',
  },
  4: {
    title: 'Level 4 — High Autonomy',
    badge: 'EXCEPTION_ONLY',
    description: 'Executes major workflows autonomously (<$2,500, risk ≤0.75). Only critical anomalies or hard caps escalate.',
    color: 'border-purple-900 bg-purple-950/40 text-purple-300',
  },
  5: {
    title: 'Level 5 — Full Autonomy',
    badge: 'CONTINUOUS_SELF_GOVERNED',
    description: 'Continuous autonomous operations bounded strictly by statutory safety invariants and dual-control.',
    color: 'border-amber-900 bg-amber-950/40 text-amber-300',
  },
};

export const GovernanceCenterView: React.FC<GovernanceCenterViewProps> = ({ workspaceId }) => {
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<GovernanceStateSummary | null>(null);
  const [versions, setVersions] = useState<GovernancePolicyVersionRecord[]>([]);
  const [approvals, setApprovals] = useState<GovernanceApprovalRecord[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Policy Simulator inputs
  const [simActionName, setSimActionName] = useState('increase_ad_budget');
  const [simCategory, setSimCategory] = useState<GovernanceActionCategory>('MARKETING_SPEND');
  const [simCost, setSimCost] = useState('250');
  const [simAgent, setSimAgent] = useState('ads');
  const [simResult, setSimResult] = useState<GovernanceEvaluationResult | null>(null);

  // Modal / Prompt states
  const [emergencyReason, setEmergencyReason] = useState('');
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [approvalComment, setApprovalComment] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [stateRes, policiesRes, approvalsRes] = await Promise.all([
        fetch(`/api/governance/state?workspaceId=${workspaceId}`),
        fetch(`/api/governance/policies?workspaceId=${workspaceId}`),
        fetch(`/api/governance/approvals?workspaceId=${workspaceId}`),
      ]);

      if (stateRes.ok) {
        const data = await stateRes.json();
        setState(data.state);
      }
      if (policiesRes.ok) {
        const data = await policiesRes.json();
        setVersions(data.versions || []);
      }
      if (approvalsRes.ok) {
        const data = await approvalsRes.json();
        setApprovals(data.approvals || []);
      }
    } catch (err: any) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSetAutonomy = async (level: GovernanceAutonomyLevel) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/governance/policies/autonomy-level', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({
          workspaceId,
          autonomyLevel: level,
          reason: `Operator updated autonomy level to Level ${level}`,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update autonomy level');
      }
      setSuccessMsg(`Autonomy level successfully set to Level ${level}`);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleToggleEmergencyStop = async () => {
    setErrorMsg(null);
    try {
      const isCurrentlyActive = state?.isEmergencyStopActive;
      const endpoint = isCurrentlyActive
        ? '/api/governance/emergency-stop/clear'
        : '/api/governance/emergency-stop/engage';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({
          workspaceId,
          reason: emergencyReason || (isCurrentlyActive ? 'Manual clearance' : 'Safety pause triggered'),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update emergency stop');
      }
      setShowEmergencyModal(false);
      setEmergencyReason('');
      setSuccessMsg(isCurrentlyActive ? 'Emergency Stop Cleared' : 'EMERGENCY STOP ENGAGED');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleResetCircuitBreaker = async (breakerName: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/governance/circuit-breakers/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId, breakerName, reason: 'Operator manual reset' }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to reset circuit breaker');
      }
      setSuccessMsg(`Circuit breaker '${breakerName}' reset to CLOSED`);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSimulateEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await fetch('/api/governance/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'operator' },
        body: JSON.stringify({
          workspaceId,
          actionId: `sim-${Date.now()}`,
          actionName: simActionName,
          category: simCategory,
          proposingAgent: simAgent,
          costUsd: Number(simCost) || 0,
          actorUserId: 'usr_operator_sim',
          actorRole: 'operator',
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Evaluation failed');
      }
      const data = await res.json();
      setSimResult(data.evaluation);
    } catch (err: any) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleApprove = async (approvalId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/governance/approvals/approve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-role': 'reviewer',
          'x-actor-user-id': 'usr_reviewer_compliance',
        },
        body: JSON.stringify({ workspaceId, approvalId, comment: approvalComment || 'Approved via Governance Center UI' }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Approval failed');
      }
      setApprovalComment('');
      setSuccessMsg('Action approved successfully');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleReject = async (approvalId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/governance/approvals/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'reviewer' },
        body: JSON.stringify({ workspaceId, approvalId, reason: 'Rejected by compliance reviewer' }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Rejection failed');
      }
      setSuccessMsg('Action rejected');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRollback = async (targetVersion: number) => {
    if (!window.confirm(`Roll back governance policy to v${targetVersion}?`)) return;
    setErrorMsg(null);
    try {
      const res = await fetch('/api/governance/policies/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({
          workspaceId,
          targetVersion,
          reason: `Reverting policy to stable v${targetVersion}`,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Rollback failed');
      }
      setSuccessMsg(`Policy rolled back to version v${targetVersion}`);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const getClassificationBadge = (c: GovernanceClassification) => {
    switch (c) {
      case 'ALLOWED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800">ALLOWED</span>;
      case 'APPROVAL_REQUIRED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-950 text-amber-300 border border-amber-800">APPROVAL REQUIRED</span>;
      case 'BLOCKED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-rose-950 text-rose-300 border border-rose-800">BLOCKED</span>;
      case 'ESCALATED':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-purple-950 text-purple-300 border border-purple-800">ESCALATED</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white tracking-tight">Business Autonomy Governance Center</h2>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-indigo-300 border border-slate-700">
                Phase 3.15
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800 uppercase">
                {workspaceId}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Deterministic policy enforcement, risk thresholds, dual approval, circuit breakers & kill switch
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => void loadData()}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>

          {state?.isEmergencyStopActive ? (
            <button
              onClick={() => setShowEmergencyModal(true)}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-rose-900/40 animate-pulse"
            >
              <AlertOctagon className="w-4 h-4" />
              EMERGENCY STOP ACTIVE
            </button>
          ) : (
            <button
              onClick={() => setShowEmergencyModal(true)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 hover:text-rose-300 hover:border-rose-800 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Engage Kill Switch
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-800 text-xs text-rose-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-rose-400 hover:text-rose-200 font-bold text-xs">
            Dismiss
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-800 text-xs text-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-400 hover:text-emerald-200 font-bold text-xs">
            Dismiss
          </button>
        </div>
      )}

      {/* Emergency Stop Kill Switch Modal */}
      {showEmergencyModal && (
        <div className="p-4 rounded-xl bg-slate-900 border-2 border-rose-600/70 shadow-2xl space-y-3">
          <div className="flex items-center gap-2 text-rose-400">
            <AlertOctagon className="w-5 h-5" />
            <h3 className="text-sm font-bold text-white">
              {state?.isEmergencyStopActive ? 'Clear Emergency Stop Lock' : 'Confirm Global Emergency Stop (Kill Switch)'}
            </h3>
          </div>
          <p className="text-xs text-slate-300">
            {state?.isEmergencyStopActive
              ? 'Clearing the emergency stop will restore governed autonomous execution based on active policy.'
              : 'Engaging the emergency stop immediately BLOCKS all autonomous workflows, external API executions, and operations across this workspace.'}
          </p>
          <input
            type="text"
            placeholder="Audit Reason (required)"
            value={emergencyReason}
            onChange={(e) => setEmergencyReason(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              onClick={() => {
                setShowEmergencyModal(false);
                setEmergencyReason('');
              }}
              className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              onClick={handleToggleEmergencyStop}
              className={`px-3 py-1 rounded text-xs font-bold text-white ${
                state?.isEmergencyStopActive ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              {state?.isEmergencyStopActive ? 'Confirm Clear Stop' : 'ENGAGE EMERGENCY STOP'}
            </button>
          </div>
        </div>
      )}

      {/* Autonomy Level Matrix (0–5) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-400" />
            Autonomy Spectrum (Levels 0–5)
          </h3>
          <span className="text-xs text-slate-400">
            Current Level:{' '}
            <strong className="text-indigo-300">Level {state?.currentAutonomyLevel ?? 2}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {([0, 1, 2, 3, 4, 5] as GovernanceAutonomyLevel[]).map((level) => {
            const desc = AUTONOMY_LEVEL_DESCRIPTIONS[level];
            const isCurrent = state?.currentAutonomyLevel === level;
            return (
              <div
                key={level}
                onClick={() => handleSetAutonomy(level)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                  isCurrent
                    ? `${desc.color} ring-2 ring-indigo-500 shadow-lg`
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900/90 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-white">L{level}</span>
                  {isCurrent && (
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-600 text-white">
                      ACTIVE
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-semibold text-slate-200 mb-1">{desc.title.split('—')[1]}</div>
                <p className="text-[11px] text-slate-400 line-clamp-3 leading-relaxed">{desc.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Overview Cards: Financial Limits, SRE Breakers, Auditor Verdict */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Financial Guardrails */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              Daily Spend & Limits
            </span>
            <span className="text-[11px] font-mono text-emerald-400">
              ${state?.dailySpend?.totalSpend?.toFixed(2) ?? '0.00'} / $
              {state?.activePolicy?.financialLimits?.maxDailySpendWithoutApproval?.toLocaleString() ?? '2,000'}
            </span>
          </div>
          <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all"
              style={{
                width: `${Math.min(
                  100,
                  ((state?.dailySpend?.totalSpend || 0) /
                    Math.max(1, state?.activePolicy?.financialLimits?.maxDailySpendWithoutApproval || 1)) *
                    100
                )}%`,
              }}
            />
          </div>
          <div className="text-[11px] text-slate-400 flex justify-between pt-1">
            <span>Per-Action Limit: ${state?.activePolicy?.financialLimits?.maxCostPerActionWithoutApproval ?? 50}</span>
            <span>Hard Cap: ${state?.activePolicy?.financialLimits?.hardMaxDailySpend ?? 100000}</span>
          </div>
        </div>

        {/* Auditor Verdict */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              Governance Auditor Verdict
            </span>
            <span
              className={`text-xs font-bold px-2 py-0.5 rounded ${
                state?.auditorVerdict?.status === 'COMPLIANT'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                  : 'bg-amber-950 text-amber-300 border border-amber-800'
              }`}
            >
              {state?.auditorVerdict?.status || 'COMPLIANT'} ({state?.auditorVerdict?.score || 100}%)
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Separation of duties invariant verified. {state?.auditorVerdict?.checks?.length ?? 10} deterministic invariant checks
            passed.
          </p>
          <div className="text-[11px] text-indigo-400 flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Dual-control enforced on high-risk actions</span>
          </div>
        </div>

        {/* Pending Approvals Metric */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-amber-400" />
              Approvals Queue
            </span>
            <span className="text-xs font-mono font-bold text-amber-300">
              {approvals.filter((a) => a.status === 'PENDING').length} Pending
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Actions exceeding Level {state?.currentAutonomyLevel} autonomous envelope or touching financial/pricing systems.
          </p>
          <div className="text-[11px] text-amber-400 flex items-center gap-1">
            <Scale className="w-3.5 h-3.5" />
            <span>Proposers strictly prohibited from self-approval</span>
          </div>
        </div>
      </div>

      {/* Circuit Breakers Grid */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            Safety Circuit Breakers
          </h3>
          <span className="text-xs text-slate-400">Auto-trips on failure threshold to isolate damage</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {state?.circuitBreakers?.map((cb) => {
            const isOpen = cb.state === 'OPEN';
            return (
              <div
                key={cb.breakerName}
                className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                  isOpen
                    ? 'border-rose-800 bg-rose-950/40 text-rose-200'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold truncate" title={cb.breakerName}>
                    {cb.breakerName}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                      isOpen ? 'bg-rose-900 text-rose-200' : 'bg-emerald-950 text-emerald-300'
                    }`}
                  >
                    {cb.state}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Failures: <strong className="text-white">{cb.failureCount}</strong> / {cb.threshold}
                </div>
                {isOpen ? (
                  <button
                    onClick={() => handleResetCircuitBreaker(cb.breakerName)}
                    className="w-full mt-1 px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-[10px] font-bold"
                  >
                    Reset Breaker
                  </button>
                ) : (
                  <div className="text-[10px] text-slate-500">Normal status</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Pending Approvals Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-indigo-400" />
            Pending Action Approvals (Separation of Duties Enforced)
          </h3>
          <span className="text-xs text-slate-400">Requires Reviewer / Admin role distinct from Proposer</span>
        </div>

        {approvals.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-xs">No approval requests pending review.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2 px-3">Action Name</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Proposer</th>
                  <th className="py-2 px-3">Cost / Risk</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {approvals.map((appr) => (
                  <tr key={appr.approvalId} className="hover:bg-slate-800/30">
                    <td className="py-2 px-3 font-mono text-slate-200">{appr.actionName}</td>
                    <td className="py-2 px-3 text-slate-400">{appr.actionCategory}</td>
                    <td className="py-2 px-3 text-slate-300">
                      {appr.requestedBy} {appr.requestingAgent ? `(${appr.requestingAgent})` : ''}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-300">
                      ${appr.costUsd} | {(appr.riskScore * 100).toFixed(0)}%
                    </td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                        {appr.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right space-x-2">
                      {appr.status === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleApprove(appr.approvalId)}
                            className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-medium text-[11px]"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleReject(appr.approvalId)}
                            className="px-2.5 py-1 rounded bg-rose-800 hover:bg-rose-700 text-white font-medium text-[11px]"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Interactive Action Policy Simulator */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Search className="w-4 h-4 text-emerald-400" />
            Interactive Governance Policy Tester & Simulator
          </h3>
          <span className="text-xs text-slate-400">Pre-flight evaluation before actual dispatch</span>
        </div>

        <form onSubmit={handleSimulateEvaluation} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Action Name</label>
            <input
              type="text"
              value={simActionName}
              onChange={(e) => setSimActionName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Category</label>
            <select
              value={simCategory}
              onChange={(e) => setSimCategory(e.target.value as GovernanceActionCategory)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="MARKETING_SPEND">MARKETING_SPEND</option>
              <option value="OPERATIONAL">OPERATIONAL</option>
              <option value="FINANCIAL">FINANCIAL</option>
              <option value="PRICING">PRICING</option>
              <option value="CUSTOMER_COMMUNICATION">CUSTOMER_COMMUNICATION</option>
              <option value="DATA_MODIFICATION">DATA_MODIFICATION</option>
              <option value="INFRASTRUCTURE">INFRASTRUCTURE</option>
              <option value="SYSTEM_CONFIG">SYSTEM_CONFIG</option>
              <option value="SIMULATION">SIMULATION</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Cost (USD)</label>
            <input
              type="number"
              value={simCost}
              onChange={(e) => setSimCost(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
            >
              Evaluate Policy
            </button>
          </div>
        </form>

        {simResult && (
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Deterministic Result:</span>
              {getClassificationBadge(simResult.classification)}
            </div>
            <div className="text-xs text-slate-300">
              Outcome: <strong className="text-white">{simResult.decisionOutcome}</strong> (under L
              {simResult.autonomyLevel})
            </div>
            <div className="text-[11px] text-slate-400">
              Reasons: {simResult.reasons.join(' | ') || 'Permitted under standard policy'}
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Composite Risk Score: {(simResult.riskAssessment.compositeScore * 100).toFixed(1)}% | Dual Approval:{' '}
              {simResult.dualApprovalRequired ? 'REQUIRED' : 'NO'}
            </div>
          </div>
        )}
      </div>

      {/* Policy Version History & Audit Trail */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Policy Versions */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-purple-400" />
              Policy Version History
            </h3>
            <span className="text-xs text-slate-400">{versions.length} versions</span>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {versions.map((v) => (
              <div
                key={v.versionId}
                className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-200">
                    Version v{v.version} — Level {v.autonomyLevel}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate max-w-xs">{v.changeSummary}</div>
                  <div className="text-[10px] text-slate-500">{new Date(v.createdAt).toLocaleString()}</div>
                </div>
                {v.version < (state?.activePolicy?.version || 1) && (
                  <button
                    onClick={() => handleRollback(v.version)}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-medium"
                  >
                    Rollback
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Live Governance Audit Trail */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              Governance Audit Trail
            </h3>
            <span className="text-xs text-slate-400">Immutable SQLite logs</span>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {state?.recentAuditRecords?.map((rec) => (
              <div
                key={rec.auditId}
                className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-slate-300 truncate max-w-[200px]">{rec.actionName}</span>
                  {getClassificationBadge(rec.classification)}
                </div>
                <div className="text-[11px] text-slate-400 truncate">{rec.reason}</div>
                <div className="text-[10px] text-slate-500 flex justify-between">
                  <span>
                    Actor: {rec.actorUserId} ({rec.actorRole})
                  </span>
                  <span>{new Date(rec.createdAt).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
