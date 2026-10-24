import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  DollarSign,
  FileCheck2,
  Filter,
  GitBranch,
  History,
  Layers,
  Lock,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';

interface AutonomousStrategyCenterViewProps {
  workspaceId?: 'real' | 'demo';
}

export const AutonomousStrategyCenterView: React.FC<AutonomousStrategyCenterViewProps> = ({
  workspaceId: initialWorkspace = 'real',
}) => {
  const [workspaceId, setWorkspaceId] = useState<'real' | 'demo'>(initialWorkspace);
  const [activeSubTab, setActiveSubTab] = useState<
    | 'overview'
    | 'objectives'
    | 'options_sim'
    | 'agent_matrix'
    | 'dag_tasks'
    | 'approvals_versions'
    | 'resources_outcomes'
    | 'copilot'
  >('overview');

  const [stateData, setStateData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  // Filters
  const [filterAgent, setFilterAgent] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterPriority, setFilterPriority] = useState<string>('');
  const [filterRisk, setFilterRisk] = useState<string>('');
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>('');

  // Objective Builder Form
  const [objTitle, setObjTitle] = useState('Increase Qualified Enterprise SQL Pipeline by 35%');
  const [objDescription, setObjDescription] = useState(
    'Convert high-intent mid-market and enterprise accounts via synchronized content, paid search, and outbound sales sequences.'
  );
  const [objCategory, setObjCategory] = useState('INCREASE_QUALIFIED_LEADS');
  const [objMetric, setObjMetric] = useState('qualified_leads');
  const [objBaseline, setObjBaseline] = useState<number>(120);
  const [objTarget, setObjTarget] = useState<number>(162);
  const [objProvenance, setObjProvenance] = useState<'USER PROVIDED' | 'ESTIMATE / AI GENERATED'>(
    'USER PROVIDED'
  );
  const [objPriority, setObjPriority] = useState<'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'>('HIGH');
  const [objBudget, setObjBudget] = useState<number>(12000);
  const [objHours, setObjHours] = useState<number>(80);

  // Simulation Form
  const [simTrafficDelta, setSimTrafficDelta] = useState<number>(20);
  const [simConvDelta, setSimConvDelta] = useState<number>(15);
  const [simBudgetDelta, setSimBudgetDelta] = useState<number>(10);
  const [simSalesCapDelta, setSimSalesCapDelta] = useState<number>(15);
  const [simulationOutput, setSimulationOutput] = useState<any>(null);

  // Replan Form
  const [replanReason, setReplanReason] = useState(
    'Paid search CPC spiked +22%; reallocating effort toward organic content + outbound SDR cadences'
  );
  const [replanTarget, setReplanTarget] = useState<string>('');

  // Measurement Form
  const [measValue, setMeasValue] = useState<number>(154);
  const [measSampleSize, setMeasSampleSize] = useState<number>(65);
  const [measSimulated, setMeasSimulated] = useState<boolean>(false);

  // Copilot Form
  const [copilotQuestion, setCopilotQuestion] = useState(
    'Why was this strategy proposed and which tasks require approval?'
  );
  const [copilotResponse, setCopilotResponse] = useState<any>(null);

  const fetchStrategyState = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ workspaceId });
      if (selectedStrategyId) params.set('strategyId', selectedStrategyId);
      if (filterAgent) params.set('agent', filterAgent);
      if (filterStatus) params.set('status', filterStatus);
      if (filterPriority) params.set('priority', filterPriority);
      if (filterRisk) params.set('risk', filterRisk);

      const res = await fetch(`/api/strategy/state?${params.toString()}`, {
        headers: {
          'x-user-id': 'usr_admin_strategy',
          'x-user-role': 'admin',
          'x-workspace-ids': 'real,demo',
        },
      });
      const data = await res.json();
      setStateData(data);
      if (data.copilotPreview && !copilotResponse) {
        setCopilotResponse(data.copilotPreview);
      }
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Failed to load Autonomous Strategy Engine state',
      });
    } finally {
      setLoading(false);
    }
  }, [workspaceId, selectedStrategyId, filterAgent, filterStatus, filterPriority, filterRisk]);

  useEffect(() => {
    fetchStrategyState();
  }, [fetchStrategyState]);

  const handleCreateObjectiveAndStrategy = async () => {
    setActionBusy('create_objective');
    setStatusBanner(null);
    try {
      const objRes = await fetch('/api/strategy/objectives', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_admin_strategy',
          'x-user-role': 'admin',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          title: objTitle,
          description: objDescription,
          category: objCategory,
          targetMetric: objMetric,
          baseline: Number(objBaseline),
          target: Number(objTarget),
          valueProvenance: objProvenance,
          priority: objPriority,
          constraints: [
            `Max monthly budget $${objBudget.toLocaleString()}`,
            `Max team hours ${objHours}h`,
            'All external CRM/Ads mutations require human reviewer approval',
          ],
          assumptions: [
            'ICP conversion rate holds within historical confidence band',
            'CRM and Analytics telemetry remain fresh (<24h)',
          ],
          owner: 'operations',
        }),
      });
      const objJson = await objRes.json();
      if (!objRes.ok) throw new Error(objJson.error || 'Failed to create objective');

      const genRes = await fetch('/api/strategy/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_admin_strategy',
          'x-user-role': 'admin',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          objectiveId: objJson.objective.objectiveId,
          availableTimeHours: Number(objHours),
          availableBudgetUsd: Number(objBudget),
          preferredOptionCode: 'C',
        }),
      });
      const genJson = await genRes.json();
      if (!genRes.ok) throw new Error(genJson.error || 'Failed to generate multi-agent strategy');

      setSelectedStrategyId(genJson.strategy.strategyId);
      setStatusBanner({
        type: 'success',
        message: `Created Objective & Generated Multi-Agent Strategy '${genJson.strategy.title}' (v${genJson.strategy.currentVersion}) with 8-Agent DAG & Auditor Verification.`,
      });
      await fetchStrategyState();
    } catch (err: any) {
      setStatusBanner({ type: 'error', message: err?.message || 'Error creating strategy' });
    } finally {
      setActionBusy(null);
    }
  };

  const handleApproveStrategy = async (strategyId: string) => {
    setActionBusy(`approve_${strategyId}`);
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/strategy/${strategyId}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_reviewer_strategy',
          'x-user-role': 'reviewer',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          decisionNotes:
            'Approved by human Reviewer after verifying 8-agent contracts, DAG dependencies, and rollback safeguards.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Approval failed');
      setStatusBanner({
        type: 'success',
        message: `Strategy '${strategyId}' APPROVED and transitioned to ACTIVE. Prerequisite-free tasks unlocked to READY.`,
      });
      await fetchStrategyState();
    } catch (err: any) {
      setStatusBanner({ type: 'error', message: err?.message || 'Approval error' });
    } finally {
      setActionBusy(null);
    }
  };

  const handleRejectStrategy = async (strategyId: string) => {
    setActionBusy(`reject_${strategyId}`);
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/strategy/${strategyId}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_reviewer_strategy',
          'x-user-role': 'reviewer',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          decisionNotes: 'Rejected for scope adjustment.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rejection failed');
      setStatusBanner({
        type: 'info',
        message: `Strategy '${strategyId}' marked REJECTED. All pending tasks cancelled.`,
      });
      await fetchStrategyState();
    } catch (err: any) {
      setStatusBanner({ type: 'error', message: err?.message || 'Rejection error' });
    } finally {
      setActionBusy(null);
    }
  };

  const handleExecuteTask = async (taskId: string) => {
    setActionBusy(`exec_${taskId}`);
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/strategy/tasks/${taskId}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_operator_strategy',
          'x-user-role': 'operator',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          simulateFailure: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Task execution blocked');
      setStatusBanner({
        type: 'success',
        message: `Task '${data.task.title}' (${data.task.agent}) COMPLETED. Unlocked ${data.unlockedTaskIds.length} downstream dependent task(s).`,
      });
      await fetchStrategyState();
    } catch (err: any) {
      setStatusBanner({ type: 'error', message: err?.message || 'Task execution failed' });
    } finally {
      setActionBusy(null);
    }
  };

  const handleSimulateStrategy = async (strategyId: string, optionId?: string) => {
    setActionBusy('simulate');
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/strategy/${strategyId}/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_operator_strategy',
          'x-user-role': 'operator',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          optionId,
          trafficChangePercent: Number(simTrafficDelta),
          conversionDeltaPercent: Number(simConvDelta),
          adBudgetDeltaPercent: Number(simBudgetDelta),
          salesCapacityDeltaPercent: Number(simSalesCapDelta),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Simulation failed');
      setSimulationOutput(data.simulation);
      setStatusBanner({
        type: 'info',
        message: `Scenario simulation completed (${data.simulation.provenanceLabel}). Projected metric: ${data.simulation.projectedMetricValue}.`,
      });
    } catch (err: any) {
      setStatusBanner({ type: 'error', message: err?.message || 'Simulation error' });
    } finally {
      setActionBusy(null);
    }
  };

  const handleReplanStrategy = async (strategyId: string) => {
    setActionBusy('replan');
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/strategy/${strategyId}/replan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_operator_strategy',
          'x-user-role': 'operator',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          reason: replanReason,
          updatedTarget: replanTarget ? Number(replanTarget) : undefined,
          failedAssumptions: ['ICP conversion rate holds'],
          additionalTasks: [
            {
              agent: 'content',
              title: 'Replanned Conversion Recovery Landing Asset',
              description: 'Deploy updated value-prop comparison table to counter CPC spike',
              priority: 'HIGH',
              executionMode: 'INTERNAL',
              approvalRequired: false,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Replanning failed');
      setStatusBanner({
        type: 'success',
        message: `Strategy replanned to ${data.newVersion.versionLabel} and placed in PENDING_REVIEW for human approval.`,
      });
      await fetchStrategyState();
    } catch (err: any) {
      setStatusBanner({ type: 'error', message: err?.message || 'Replan error' });
    } finally {
      setActionBusy(null);
    }
  };

  const handleRecordMeasurement = async (strategyId: string, metricName: string) => {
    setActionBusy('measure');
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/strategy/${strategyId}/measure`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_operator_strategy',
          'x-user-role': 'operator',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          metricName,
          measuredValue: Number(measValue),
          sampleSize: Number(measSampleSize),
          isSimulated: measSimulated,
          isVerifiedSource: !measSimulated,
          validatedAssumptions: ['CRM and Analytics telemetry remain fresh (<24h)'],
          promoteToMemory: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Measurement failed');
      setStatusBanner({
        type: 'success',
        message: `Recorded outcome (${data.measurement.provenanceLabel}). Memory promotion: ${
          data.promotedToMemory ? `PROMOTED (${data.memoryId})` : 'BLOCKED (Unverified/Simulated/Demo)'
        }`,
      });
      await fetchStrategyState();
    } catch (err: any) {
      setStatusBanner({ type: 'error', message: err?.message || 'Measurement error' });
    } finally {
      setActionBusy(null);
    }
  };

  const handleAskCopilot = async () => {
    setActionBusy('copilot');
    try {
      const res = await fetch('/api/strategy/copilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'usr_admin_strategy',
          'x-user-role': 'admin',
          'x-workspace-ids': 'real,demo',
        },
        body: JSON.stringify({
          workspaceId,
          strategyId: stateData?.activeStrategy?.strategyId,
          question: copilotQuestion,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCopilotResponse(data.answer);
      }
    } finally {
      setActionBusy(null);
    }
  };

  const activeStrategy = stateData?.activeStrategy || null;
  const execSummary = stateData?.executiveStrategySummary || {};
  const objectives = stateData?.objectives || [];
  const strategies = stateData?.strategies || [];
  const options = stateData?.options || [];
  const tasks = stateData?.tasks || [];
  const dependencies = stateData?.dependencies || [];
  const approvals = stateData?.approvals || [];
  const versions = stateData?.versions || [];
  const risks = stateData?.risks || [];
  const assumptions = stateData?.assumptions || [];
  const measurements = stateData?.measurements || [];
  const learnings = stateData?.learnings || [];

  return (
    <div className="space-y-6 text-slate-100">
      {/* Top Bar & Provenance Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-white tracking-tight">
              Phase 3.6 — Autonomous Business Planning & Multi-Agent Strategy Engine
            </h2>
            <span
              className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded border ${
                workspaceId === 'demo'
                  ? 'bg-amber-950/70 text-amber-300 border-amber-700/60'
                  : 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60'
              }`}
            >
              {workspaceId === 'demo' ? 'DEMO DATA WORKSPACE' : 'REAL DATA WORKSPACE'}
            </span>
            <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800">
              HUMAN-GOVERNED DAG
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Transforms Business State → Signals → Strategic Objectives → 8-Agent Contracts → Plan DAG → Resource Validation → Human Approval → Execution → Verified Learning
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs">
            <button
              onClick={() => setWorkspaceId('real')}
              className={`px-2.5 py-1 rounded font-medium transition ${
                workspaceId === 'real'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Real Workspace
            </button>
            <button
              onClick={() => setWorkspaceId('demo')}
              className={`px-2.5 py-1 rounded font-medium transition ${
                workspaceId === 'demo'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Demo Workspace
            </button>
          </div>

          <button
            onClick={handleCreateObjectiveAndStrategy}
            disabled={actionBusy !== null}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {actionBusy === 'create_objective'
              ? 'Generating 8-Agent Strategy...'
              : 'Generate Multi-Agent Strategy'}
          </button>

          <button
            onClick={fetchStrategyState}
            disabled={loading}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`rounded-lg p-3.5 border text-xs flex items-center justify-between ${
            statusBanner.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
              : statusBanner.type === 'error'
                ? 'bg-rose-950/60 border-rose-800 text-rose-200'
                : 'bg-indigo-950/60 border-indigo-800 text-indigo-200'
          }`}
        >
          <span>{statusBanner.message}</span>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-slate-400 hover:text-white ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Executive Strategy Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400">Active Objectives</div>
          <div className="text-xl font-bold text-white mt-0.5">
            {execSummary.activeObjectivesCount ?? 0}
          </div>
          <div className="text-[10px] text-indigo-400 mt-0.5">Grounded Baselines</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400">Strategy Status</div>
          <div className="text-sm font-bold text-indigo-300 mt-1 truncate">
            {execSummary.currentStrategyStatus || 'NONE'}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Version: {execSummary.currentStrategyVersion || 'v1'}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400">Major Blockers</div>
          <div className="text-xl font-bold text-amber-400 mt-0.5">
            {execSummary.majorBlockers?.length ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">DAG / Approval Gates</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400">High/Critical Risks</div>
          <div className="text-xl font-bold text-rose-400 mt-0.5">
            {execSummary.majorRisks?.length ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Auditor Tracked</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400">Pending Approvals</div>
          <div className="text-xl font-bold text-amber-300 mt-0.5">
            {execSummary.pendingApprovalsCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Human Gate Required</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400">Strategy Revisions</div>
          <div className="text-xl font-bold text-cyan-300 mt-0.5">
            {execSummary.strategyChangesCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Versioned Snapshots</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
          <div className="text-[11px] text-slate-400">Verified Learnings</div>
          <div className="text-xl font-bold text-emerald-400 mt-0.5">
            {execSummary.verifiedLearningsCount ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Memory Promoted</div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 text-slate-400 font-medium">
          <Filter className="w-3.5 h-3.5 text-indigo-400" />
          <span>Filters:</span>
        </div>

        <select
          value={selectedStrategyId}
          onChange={(e) => setSelectedStrategyId(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-slate-200"
        >
          <option value="">Latest Strategy</option>
          {strategies.map((s: any) => (
            <option key={s.strategyId} value={s.strategyId}>
              {s.title} (v{s.currentVersion} - {s.status})
            </option>
          ))}
        </select>

        <select
          value={filterAgent}
          onChange={(e) => setFilterAgent(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-slate-200"
        >
          <option value="">All 8 Agents</option>
          {['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'].map(
            (ag) => (
              <option key={ag} value={ag}>
                Agent: {ag.toUpperCase()}
              </option>
            )
          )}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-slate-200"
        >
          <option value="">All Task/Strategy Statuses</option>
          {[
            'PLANNED',
            'READY',
            'BLOCKED',
            'WAITING_APPROVAL',
            'RUNNING',
            'COMPLETED',
            'FAILED',
            'CANCELLED',
          ].map((st) => (
            <option key={st} value={st}>
              Status: {st}
            </option>
          ))}
        </select>

        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-slate-200"
        >
          <option value="">All Priorities</option>
          {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((p) => (
            <option key={p} value={p}>
              Priority: {p}
            </option>
          ))}
        </select>

        <select
          value={filterRisk}
          onChange={(e) => setFilterRisk(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-slate-200"
        >
          <option value="">All Risk Levels</option>
          {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((r) => (
            <option key={r} value={r}>
              Risk: {r}
            </option>
          ))}
        </select>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2">
        {[
          { id: 'overview', label: '1. Strategy Overview', icon: Compass },
          { id: 'objectives', label: '2. Objective Builder', icon: Target },
          { id: 'options_sim', label: '3. Options & Simulation', icon: Sliders },
          { id: 'agent_matrix', label: '4. 8-Agent Plan Matrix', icon: Cpu },
          { id: 'dag_tasks', label: '5. Task Dependency DAG', icon: GitBranch },
          { id: 'approvals_versions', label: '6. Approvals & Versioning', icon: History },
          { id: 'resources_outcomes', label: '7. Resources & Measurement', icon: TrendingUp },
          { id: 'copilot', label: '8. AI Strategy Copilot', icon: Bot },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: STRATEGY OVERVIEW */}
      {activeSubTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            {activeStrategy ? (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                        v{activeStrategy.currentVersion}
                      </span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                        {activeStrategy.status}
                      </span>
                      <h3 className="text-base font-semibold text-white">{activeStrategy.title}</h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {activeStrategy.currentSituation}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeStrategy.status === 'PENDING_REVIEW' && (
                      <>
                        <button
                          onClick={() => handleApproveStrategy(activeStrategy.strategyId)}
                          disabled={actionBusy !== null}
                          className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve Strategy
                        </button>
                        <button
                          onClick={() => handleRejectStrategy(activeStrategy.strategyId)}
                          disabled={actionBusy !== null}
                          className="flex items-center gap-1 px-3 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white text-xs font-medium"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                    <div className="text-slate-400 font-medium mb-1">Execution Plan Summary</div>
                    <p className="text-slate-200">{activeStrategy.executionPlanSummary}</p>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                    <div className="text-slate-400 font-medium mb-1">Measurement Plan Summary</div>
                    <p className="text-slate-200">{activeStrategy.measurementPlanSummary}</p>
                  </div>
                </div>

                {/* Monitoring Status */}
                {activeStrategy.monitoringStatus && (
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-300">
                        Continuous Strategy Execution & Health Monitor
                      </span>
                      <span className="font-mono text-indigo-300">
                        {activeStrategy.monitoringStatus.completedTasksCount}/
                        {activeStrategy.monitoringStatus.totalTasksCount} Tasks Completed (
                        {activeStrategy.monitoringStatus.taskCompletionRatePercent}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            activeStrategy.monitoringStatus.taskCompletionRatePercent || 0
                          )}%`,
                        }}
                      />
                    </div>
                    {activeStrategy.monitoringStatus.replanTriggers?.length > 0 && (
                      <div className="text-[11px] text-amber-300 flex items-center gap-1.5 pt-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Replan Triggers Detected:{' '}
                          {activeStrategy.monitoringStatus.replanTriggers.join(' | ')}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center space-y-3">
                <Compass className="w-8 h-8 text-indigo-400 mx-auto" />
                <div className="text-sm font-medium text-white">
                  No Multi-Agent Strategy Generated Yet in Workspace '{workspaceId}'
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Click &ldquo;Generate Multi-Agent Strategy&rdquo; above or use the Objective Builder tab to create a grounded Strategic Objective and 8-Agent Execution Plan.
                </p>
              </div>
            )}

            {/* Assumptions & Risks */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Tracked Assumptions ({assumptions.length})
                </h4>
                {assumptions.map((a: any) => (
                  <div
                    key={a.assumptionId}
                    className="bg-slate-950 border border-slate-800 rounded p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-200">{a.statement}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          a.status === 'FAILED'
                            ? 'bg-rose-950 text-rose-300 border border-rose-800'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Validation: {a.validationMethod}
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Strategy Risks & Mitigations ({risks.length})
                </h4>
                {risks.map((r: any) => (
                  <div
                    key={r.riskId}
                    className="bg-slate-950 border border-slate-800 rounded p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-rose-300">[{r.severity}] {r.category}</span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Owner: {r.ownerAgent}
                      </span>
                    </div>
                    <div className="text-slate-200">{r.description}</div>
                    <div className="text-[11px] text-emerald-300">Mitigation: {r.mitigation}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Blockers & Quick Replan */}
          <div className="space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                Active Governance Gates & Blockers
              </h4>
              {execSummary.majorBlockers?.length ? (
                <ul className="space-y-1.5 text-xs">
                  {execSummary.majorBlockers.slice(0, 6).map((b: string, idx: number) => (
                    <li
                      key={idx}
                      className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-amber-200"
                    >
                      {b}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-slate-400">No active task blockers.</div>
              )}
            </div>

            {activeStrategy && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                  Trigger Controlled Strategy Replanning
                </h4>
                <textarea
                  value={replanReason}
                  onChange={(e) => setReplanReason(e.target.value)}
                  rows={2}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-200"
                  placeholder="Reason for strategy revision..."
                />
                <input
                  type="number"
                  value={replanTarget}
                  onChange={(e) => setReplanTarget(e.target.value)}
                  placeholder="Optional revised target value"
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-200"
                />
                <button
                  onClick={() => handleReplanStrategy(activeStrategy.strategyId)}
                  disabled={actionBusy !== null}
                  className="w-full py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium transition"
                >
                  Create New Strategy Version (v{(activeStrategy.currentVersion || 1) + 1})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: OBJECTIVE BUILDER */}
      {activeSubTab === 'objectives' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3.5">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-indigo-400" />
              Create Grounded Strategic Objective
            </h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Objective Title</label>
                <input
                  type="text"
                  value={objTitle}
                  onChange={(e) => setObjTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={objDescription}
                  onChange={(e) => setObjDescription(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <select
                    value={objCategory}
                    onChange={(e) => setObjCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                  >
                    <option value="INCREASE_QUALIFIED_LEADS">Increase Qualified Leads</option>
                    <option value="IMPROVE_CONVERSION_RATE">Improve Conversion Rate</option>
                    <option value="INCREASE_REVENUE">Increase Revenue</option>
                    <option value="REDUCE_ACQUISITION_COST">Reduce Acquisition Cost</option>
                    <option value="IMPROVE_RETENTION">Improve Retention</option>
                    <option value="IMPROVE_CAMPAIGN_PERFORMANCE">Improve Campaign Performance</option>
                    <option value="LAUNCH_PRODUCT">Launch a Product</option>
                    <option value="VALIDATE_BUSINESS_OPPORTUNITY">Validate Opportunity</option>
                    <option value="IMPROVE_OPERATIONAL_EFFICIENCY">Operational Efficiency</option>
                    <option value="IMPROVE_CUSTOMER_ENGAGEMENT">Customer Engagement</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Target Metric</label>
                  <input
                    type="text"
                    value={objMetric}
                    onChange={(e) => setObjMetric(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Baseline Value</label>
                  <input
                    type="number"
                    value={objBaseline}
                    onChange={(e) => setObjBaseline(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Target Value</label>
                  <input
                    type="number"
                    value={objTarget}
                    onChange={(e) => setObjTarget(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Target Provenance</label>
                  <select
                    value={objProvenance}
                    onChange={(e) => setObjProvenance(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-white"
                  >
                    <option value="USER PROVIDED">USER PROVIDED</option>
                    <option value="ESTIMATE / AI GENERATED">ESTIMATE / AI GENERATED</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Priority</label>
                  <select
                    value={objPriority}
                    onChange={(e) => setObjPriority(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Budget Cap ($ USD)</label>
                  <input
                    type="number"
                    value={objBudget}
                    onChange={(e) => setObjBudget(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Available Hours</label>
                  <input
                    type="number"
                    value={objHours}
                    onChange={(e) => setObjHours(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white"
                  />
                </div>
              </div>

              <button
                onClick={handleCreateObjectiveAndStrategy}
                disabled={actionBusy !== null}
                className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition"
              >
                Create Strategic Objective & Build 8-Agent Strategy
              </button>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Persisted Strategic Objectives ({objectives.length})
            </h3>
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {objectives.map((o: any) => (
                <div
                  key={o.objectiveId}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{o.title}</span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                      {o.valueProvenance}
                    </span>
                  </div>
                  <p className="text-slate-400">{o.description}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300 pt-1">
                    <span>Metric: {o.targetMetric}</span>
                    <span>Baseline: {o.baseline}</span>
                    <span>Target: {o.target}</span>
                    <span>Priority: {o.priority}</span>
                    <span>Owner: {o.owner}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STRATEGY OPTIONS COMPARISON & SIMULATION */}
      {activeSubTab === 'options_sim' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {options.map((opt: any) => (
              <div
                key={opt.optionId}
                className={`rounded-xl p-4 border space-y-3 text-xs ${
                  opt.isRecommended
                    ? 'bg-indigo-950/30 border-indigo-600'
                    : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white text-sm">{opt.title}</span>
                  {opt.isRecommended && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700">
                      RECOMMENDED
                    </span>
                  )}
                </div>
                <p className="text-slate-300">{opt.summary}</p>
                <div className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1">
                  <div className="text-[10px] font-mono text-amber-300">
                    [{opt.estimatedImpactLabel}] Expected Measurable Impact:
                  </div>
                  <div className="text-white font-medium">{opt.expectedMeasurableImpact}</div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div>Cost: ${opt.costUsd?.toLocaleString()}</div>
                  <div>Effort: {opt.effortHours}h</div>
                  <div>Risk: {opt.riskLevel}</div>
                  <div>Confidence: {Math.round((opt.dataConfidence || 0) * 100)}%</div>
                  <div>Complexity: {opt.executionComplexity}</div>
                  <div>Time to Measure: {opt.timeToMeasurementDays}d</div>
                </div>
                {activeStrategy && (
                  <button
                    onClick={() => handleSimulateStrategy(activeStrategy.strategyId, opt.optionId)}
                    className="w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-indigo-300 font-medium transition"
                  >
                    Simulate This Option
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Scenario Simulator */}
          {activeStrategy && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-400" />
                  Interactive Strategy Scenario Simulator (Labeled SIMULATION / ESTIMATE)
                </h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                  SIMULATION / ESTIMATE — NEVER STORED AS ACTUAL OUTCOME
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Traffic Change (%)</label>
                  <input
                    type="number"
                    value={simTrafficDelta}
                    onChange={(e) => setSimTrafficDelta(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Conversion Delta (%)</label>
                  <input
                    type="number"
                    value={simConvDelta}
                    onChange={(e) => setSimConvDelta(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Ad Budget Delta (%)</label>
                  <input
                    type="number"
                    value={simBudgetDelta}
                    onChange={(e) => setSimBudgetDelta(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Sales Capacity Delta (%)</label>
                  <input
                    type="number"
                    value={simSalesCapDelta}
                    onChange={(e) => setSimSalesCapDelta(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>

              <button
                onClick={() => handleSimulateStrategy(activeStrategy.strategyId)}
                className="px-4 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
              >
                Run Scenario Simulation
              </button>

              {simulationOutput && (
                <div className="bg-slate-950 border border-indigo-900/60 rounded-lg p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-indigo-300">
                      Projected Metric Value: {simulationOutput.projectedMetricValue} (Delta:{' '}
                      {simulationOutput.projectedDeltaPercent > 0 ? '+' : ''}
                      {simulationOutput.projectedDeltaPercent}%)
                    </span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700">
                      {simulationOutput.provenanceLabel}
                    </span>
                  </div>
                  <div className="text-slate-300">
                    Confidence Range: [{simulationOutput.confidenceIntervalLow} —{' '}
                    {simulationOutput.confidenceIntervalHigh}]
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: 8-AGENT PLAN MATRIX */}
      {activeSubTab === 'agent_matrix' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(activeStrategy?.agentContracts || []).map((contract: any) => (
            <div
              key={contract.agent}
              className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase text-indigo-300 tracking-wider">
                  Agent: {contract.agent}
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  Effort: {contract.estimatedEffortHours}h
                </span>
              </div>
              <div className="text-white font-medium">{contract.assignedObjective}</div>
              <div className="text-slate-400">
                <strong className="text-slate-300">Expected Outputs:</strong>{' '}
                {contract.expectedOutputs?.join(', ')}
              </div>
              <div className="text-slate-400">
                <strong className="text-slate-300">Tools Required:</strong>{' '}
                {contract.toolsRequired?.join(', ')}
              </div>
              <div className="text-slate-400">
                <strong className="text-slate-300">Completion Criteria:</strong>{' '}
                {contract.completionCriteria?.join('; ')}
              </div>
              {contract.auditorReviewStatus && (
                <div className="pt-1">
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                    Auditor Verdict: {contract.auditorReviewStatus}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: TASK DEPENDENCY GRAPH (DAG) */}
      {activeSubTab === 'dag_tasks' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-white mb-2">
              8-Agent Strategy DAG Topology (Research → Product → Leads/Content → Ads → Sales → Operations → Auditor)
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              {dependencies.map((dep: any) => (
                <div
                  key={dep.dependencyId}
                  className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 flex items-center gap-1.5"
                >
                  <span className="font-mono text-indigo-300">{dep.fromAgent}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500" />
                  <span className="font-mono text-emerald-300">{dep.toAgent}</span>
                  <span className="text-[10px] text-slate-500">({dep.status})</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {tasks.map((task: any) => (
              <div
                key={task.taskId}
                className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-indigo-300">
                      {task.agent}
                    </span>
                    <span className="font-semibold text-white">{task.title}</span>
                  </div>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                      task.status === 'COMPLETED'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                        : task.status === 'READY'
                          ? 'bg-indigo-950 text-indigo-300 border-indigo-800'
                          : task.status === 'WAITING_APPROVAL' || task.status === 'BLOCKED'
                            ? 'bg-amber-950 text-amber-300 border-amber-800'
                            : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {task.status}
                  </span>
                </div>
                <p className="text-slate-400">{task.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-[11px] text-slate-400">
                    Mode: <span className="text-slate-200">{task.executionMode}</span> | Prereqs:{' '}
                    {task.dependencies?.length || 0}
                  </div>
                  {task.status === 'READY' && (
                    <button
                      onClick={() => handleExecuteTask(task.taskId)}
                      disabled={actionBusy !== null}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition"
                    >
                      <Play className="w-3 h-3" />
                      Execute Task
                    </button>
                  )}
                </div>
                {task.blockerReason && (
                  <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-900/50 rounded px-2 py-1">
                    Gate: {task.blockerReason}
                  </div>
                )}
                {task.outputSummary && (
                  <div className="text-[11px] text-emerald-300 bg-emerald-950/30 border border-emerald-900/50 rounded px-2 py-1">
                    {task.outputSummary}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: APPROVALS & VERSIONING */}
      {activeSubTab === 'approvals_versions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Human Strategy Approval Queue ({approvals.length})
            </h3>
            {approvals.map((app: any) => (
              <div
                key={app.approvalId}
                className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 text-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">
                    Strategy v{app.versionNumber} — {app.executionScope}
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                    {app.status}
                  </span>
                </div>
                <div className="text-slate-400">Rollback Plan: {app.rollbackStrategy}</div>
                {app.status === 'PENDING_REVIEW' && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleApproveStrategy(app.strategyId)}
                      className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                    >
                      Approve v{app.versionNumber}
                    </button>
                    <button
                      onClick={() => handleRejectStrategy(app.strategyId)}
                      className="px-3 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white font-medium"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Strategy Version History ({versions.length})
            </h3>
            {versions.map((ver: any) => (
              <div
                key={ver.versionId}
                className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-indigo-300">{ver.versionLabel}</span>
                  <span className="text-slate-400">{ver.createdAt}</span>
                </div>
                <div className="text-white font-medium">{ver.changesSummary}</div>
                <div className="text-slate-400">Reason: {ver.reason}</div>
                <div className="text-[11px] text-slate-500">
                  Actor: {ver.actorUserId} | Approval Status: {ver.approvalStatus}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: RESOURCES & OUTCOME MEASUREMENT */}
      {activeSubTab === 'resources_outcomes' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {activeStrategy?.resourceEvaluation && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-white">
                Deterministic Resource & Constraint Validation
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded p-3">
                  <div className="text-slate-400">Budget Allocation</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    ${activeStrategy.resourceEvaluation.requiredBudgetUsd?.toLocaleString()} / $
                    {activeStrategy.resourceEvaluation.availableBudgetUsd?.toLocaleString()}
                  </div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded p-3">
                  <div className="text-slate-400">Time Allocation</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {activeStrategy.resourceEvaluation.requiredTimeHours}h /{' '}
                    {activeStrategy.resourceEvaluation.availableTimeHours}h
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-slate-400 font-medium">Detected Constraints:</div>
                {activeStrategy.resourceEvaluation.constraintsDetected?.map(
                  (c: any, idx: number) => (
                    <div
                      key={idx}
                      className="bg-slate-950 border border-slate-800 rounded p-2 text-amber-200"
                    >
                      [{c.severity}] {c.type}: {c.message} — {c.remediation}
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {activeStrategy && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-white">
                Record Post-Execution Outcome & Governed Memory Promotion
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Measured Value</label>
                  <input
                    type="number"
                    value={measValue}
                    onChange={(e) => setMeasValue(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Sample Size (n ≥ 30 required)</label>
                  <input
                    type="number"
                    value={measSampleSize}
                    onChange={(e) => setMeasSampleSize(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={measSimulated}
                  onChange={(e) => setMeasSimulated(e.target.checked)}
                />
                Mark as Simulated / Unverified (Will be blocked from VERIFIED memory promotion)
              </label>
              <button
                onClick={() =>
                  handleRecordMeasurement(
                    activeStrategy.strategyId,
                    objectives[0]?.targetMetric || 'qualified_leads'
                  )
                }
                className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
              >
                Record Measurement & Evaluate Memory Promotion
              </button>

              <div className="space-y-2 pt-2">
                {learnings.map((l: any) => (
                  <div
                    key={l.learningId}
                    className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{l.title}</span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300">
                        {l.verificationStatus}
                      </span>
                    </div>
                    <div className="text-slate-400">{l.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 8: AI STRATEGY COPILOT */}
      {activeSubTab === 'copilot' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-indigo-400" />
              AI Strategy Copilot (Grounded in Persisted Strategy State & Evidence)
            </h3>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
              ZERO METRIC FABRICATION
            </span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={copilotQuestion}
              onChange={(e) => setCopilotQuestion(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-800 rounded px-3 py-2 text-white"
              placeholder="Ask why this strategy was proposed, what assumptions it relies on, or which tasks require approval..."
            />
            <button
              onClick={handleAskCopilot}
              className="px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
            >
              Ask Copilot
            </button>
          </div>

          {copilotResponse && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
                <div className="text-indigo-300 font-semibold">Why Proposed</div>
                <p className="text-slate-300">{copilotResponse.whyProposed}</p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
                <div className="text-indigo-300 font-semibold">What happens if a task fails</div>
                <p className="text-slate-300">{copilotResponse.whatHappensIfTaskFails}</p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
                <div className="text-indigo-300 font-semibold">Tasks Requiring Human Approval</div>
                <ul className="list-disc list-inside text-slate-300">
                  {copilotResponse.tasksRequiringApproval?.map((t: string, i: number) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
                <div className="text-indigo-300 font-semibold">Why Replanning Occurred & Impact</div>
                <p className="text-slate-300">{copilotResponse.whyReplanningOccurred}</p>
                <p className="text-emerald-300 pt-1">
                  Impact: {copilotResponse.measurableImpactAchieved}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
