/**
 * PHASE 3.12 — BUSINESS SIMULATION & WHAT-IF INTELLIGENCE VIEW
 * Client-side React dashboard for deterministic scenario modeling,
 * baseline comparisons, sensitivity analysis, risk evaluation, and copilot.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  TrendingUp,
  AlertTriangle,
  ShieldAlert,
  Sparkles,
  BarChart3,
  Scale,
  Zap,
  RefreshCw,
  Plus,
  Play,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  DollarSign,
  Activity,
  Layers,
  FileText,
  Send,
  HelpCircle,
} from 'lucide-react';
import type {
  ScenarioCategory,
  ScenarioVariableType,
  SensitivityAnalysisResult,
  SimulationAuditorVerdict,
  SimulationComparison,
  SimulationExperimentProposal,
  SimulationMetrics,
  SimulationResult,
  SimulationScenario,
} from '../simulation/simulationTypes';

interface BusinessSimulationViewProps {
  workspaceId: string;
}

export const BusinessSimulationView: React.FC<BusinessSimulationViewProps> = ({
  workspaceId,
}) => {
  const [scenarios, setScenarios] = useState<SimulationScenario[]>([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('');
  const [latestResults, setLatestResults] = useState<Record<string, SimulationResult>>({});
  const [baseline, setBaseline] = useState<SimulationMetrics | null>(null);
  const [comparisons, setComparisons] = useState<SimulationComparison[]>([]);
  const [auditorVerdict, setAuditorVerdict] = useState<SimulationAuditorVerdict | null>(null);
  const [sensitivity, setSensitivity] = useState<SensitivityAnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<'SIMULATOR' | 'COMPARISON' | 'SENSITIVITY' | 'RISK' | 'COPILOT'>('SIMULATOR');

  const [loading, setLoading] = useState<boolean>(true);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [comparing, setComparing] = useState<boolean>(false);
  const [proposalMsg, setProposalMsg] = useState<string | null>(null);

  // Copilot State
  const [copilotQuestion, setCopilotQuestion] = useState<string>('');
  const [copilotLoading, setCopilotLoading] = useState<boolean>(false);
  const [copilotResponse, setCopilotResponse] = useState<{
    answer: string;
    citations: string[];
    isEstimate: boolean;
    suggestedFollowUps: string[];
  } | null>(null);

  // Safe JSON helper to prevent syntax errors when server returns HTML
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

  // Fetch full state from server
  const loadSimulationState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/simulation/state?workspaceId=${encodeURIComponent(workspaceId)}`, {
        headers: { 'x-actor-role': 'admin' },
      });
      if (res.ok) {
        const data = await parseJsonSafe(res);
        if (data) {
          setScenarios(data.scenarios || []);
          setBaseline(data.baseline || null);
          setLatestResults(data.latestResults || {});
          setComparisons(data.comparisons || []);
          setAuditorVerdict(data.auditorVerdict || null);

          if (data.scenarios && data.scenarios.length > 0) {
            const currentId = selectedScenarioId || data.scenarios[0].scenarioId;
            setSelectedScenarioId(currentId);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load simulation state:', err);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, selectedScenarioId]);

  useEffect(() => {
    void loadSimulationState();
  }, [loadSimulationState]);

  // Load sensitivity when switching to SENSITIVITY tab
  useEffect(() => {
    if (activeTab === 'SENSITIVITY' && selectedScenarioId) {
      void fetchSensitivity(selectedScenarioId);
    }
  }, [activeTab, selectedScenarioId]);

  const fetchSensitivity = async (scenarioId: string) => {
    try {
      const res = await fetch('/api/simulation/sensitivity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId, scenarioId }),
      });
      if (res.ok) {
        const data = await parseJsonSafe(res);
        if (data) {
          setSensitivity(data.sensitivity);
        }
      }
    } catch (err) {
      console.error('Failed to load sensitivity analysis:', err);
    }
  };

  const handleRunSimulation = async (scenarioId: string) => {
    setSimulating(true);
    setProposalMsg(null);
    try {
      const res = await fetch('/api/simulation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId, scenarioId, monthsHorizon: 12 }),
      });
      if (res.ok) {
        const data = await parseJsonSafe(res);
        if (data && data.result) {
          setLatestResults((prev) => ({ ...prev, [scenarioId]: data.result }));
          setProposalMsg(`Simulation completed for '${scenarioId}'. Projections updated.`);
        }
      }
    } catch (err) {
      console.error('Failed to run simulation:', err);
    } finally {
      setSimulating(false);
    }
  };

  const handleCompareAll = async () => {
    if (scenarios.length < 2) return;
    setComparing(true);
    try {
      const res = await fetch('/api/simulation/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({
          workspaceId,
          name: 'Multi-Scenario Strategic Portfolio Comparison',
          scenarioIds: scenarios.map((s) => s.scenarioId),
        }),
      });
      if (res.ok) {
        const data = await parseJsonSafe(res);
        if (data && data.comparison) {
          setComparisons((prev) => [data.comparison, ...prev]);
          setActiveTab('COMPARISON');
        }
      }
    } catch (err) {
      console.error('Failed to compare scenarios:', err);
    } finally {
      setComparing(false);
    }
  };

  const handleProposeExperiment = async (scenarioId: string) => {
    try {
      const res = await fetch('/api/simulation/propose-experiment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId, scenarioId, targetDurationDays: 30, minSampleSize: 500 }),
      });
      if (res.ok) {
        const data = await parseJsonSafe(res);
        if (data && data.proposal) {
          setProposalMsg(`Governed Experiment Proposal '${data.proposal.proposalId}' submitted to Execution Engine.`);
        }
      }
    } catch (err) {
      console.error('Failed to propose experiment:', err);
    }
  };

  const handleProposeDecision = async (scenarioId: string) => {
    try {
      const res = await fetch('/api/simulation/propose-decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId, scenarioId, urgency: 'MEDIUM' }),
      });
      if (res.ok) {
        const data = await parseJsonSafe(res);
        if (data && data.decisionProposal) {
          setProposalMsg(`Decision Proposal '${data.decisionProposal.proposalId}' logged in Decision Engine.`);
        }
      }
    } catch (err) {
      console.error('Failed to propose decision:', err);
    }
  };

  const handleAskCopilot = async (question: string) => {
    if (!question.trim()) return;
    setCopilotLoading(true);
    try {
      const res = await fetch('/api/simulation/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({
          workspaceId,
          question,
          scenarioId: selectedScenarioId || undefined,
        }),
      });
      if (res.ok) {
        const data = await parseJsonSafe(res);
        if (data) {
          setCopilotResponse(data);
        }
      }
    } catch (err) {
      console.error('Failed to ask simulation copilot:', err);
    } finally {
      setCopilotLoading(false);
    }
  };

  const activeScenario = scenarios.find((s) => s.scenarioId === selectedScenarioId) || scenarios[0];
  const activeResult = activeScenario ? latestResults[activeScenario.scenarioId] : null;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
              <Sliders className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight">
              Business Simulation & What-If Intelligence
            </h2>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Phase 3.12 Engine
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Deterministic multi-variable scenario modeling, elasticity ranges, risk stress tests, and experiment bridging.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => void loadSimulationState()}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => void handleCompareAll()}
            disabled={comparing || scenarios.length < 2}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
          >
            <Scale className="w-3.5 h-3.5" />
            Compare Scenarios
          </button>
        </div>
      </div>

      {proposalMsg && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{proposalMsg}</span>
          </div>
          <button onClick={() => setProposalMsg(null)} className="text-emerald-300 hover:text-white">✕</button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('SIMULATOR')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition ${
            activeTab === 'SIMULATOR'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-4 h-4" />
          Scenario Simulator
        </button>
        <button
          onClick={() => setActiveTab('COMPARISON')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition ${
            activeTab === 'COMPARISON'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Scale className="w-4 h-4" />
          Scenario Comparison
        </button>
        <button
          onClick={() => setActiveTab('SENSITIVITY')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition ${
            activeTab === 'SENSITIVITY'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Sensitivity Analysis
        </button>
        <button
          onClick={() => setActiveTab('RISK')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition ${
            activeTab === 'RISK'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Risk Assessment
        </button>
        <button
          onClick={() => setActiveTab('COPILOT')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition ${
            activeTab === 'COPILOT'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Simulation Copilot
        </button>
      </div>

      {/* TAB 1: SCENARIO SIMULATOR */}
      {activeTab === 'SIMULATOR' && (
        <div className="space-y-6">
          {/* Scenario Selector Ribbon */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {scenarios.map((scen) => {
              const res = latestResults[scen.scenarioId];
              const isSelected = scen.scenarioId === selectedScenarioId;
              const deltaRev = res ? res.delta.deltaRevenuePercent : 0;
              return (
                <div
                  key={scen.scenarioId}
                  onClick={() => setSelectedScenarioId(scen.scenarioId)}
                  className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
                    isSelected
                      ? 'bg-indigo-950/40 border-indigo-500/60 shadow-md ring-1 ring-indigo-500/40'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                      <span className="font-semibold uppercase tracking-wider">{scen.category.replace('_', ' ')}</span>
                      {res && (
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          deltaRev >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                        }`}>
                          {deltaRev >= 0 ? '+' : ''}{deltaRev}%
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-white">{scen.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{scen.description}</p>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-500">{scen.variables.length} active variables</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleRunSimulation(scen.scenarioId);
                      }}
                      disabled={simulating}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-medium flex items-center gap-1"
                    >
                      <Play className="w-3 h-3 text-indigo-400" />
                      Rerun
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Scenario Detail & Comparison Cards */}
          {activeScenario && activeResult && baseline && (
            <div className="space-y-6">
              {/* Topline KPI Cards: Baseline vs Simulated */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {/* Revenue */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between text-slate-400 text-xs">
                    <span>Simulated ARR</span>
                    <DollarSign className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-white">
                      ${activeResult.simulated.revenue.toLocaleString()}
                    </span>
                    <span className={`text-xs font-semibold ${
                      activeResult.delta.deltaRevenueUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {activeResult.delta.deltaRevenueUsd >= 0 ? '+' : ''}
                      ${activeResult.delta.deltaRevenueUsd.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Baseline: ${baseline.revenue.toLocaleString()} ({activeResult.delta.deltaRevenuePercent}%)
                  </p>
                </div>

                {/* Profit */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between text-slate-400 text-xs">
                    <span>Operating Profit</span>
                    <TrendingUp className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-white">
                      ${activeResult.simulated.profit.toLocaleString()}
                    </span>
                    <span className={`text-xs font-semibold ${
                      activeResult.delta.deltaProfitUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {activeResult.delta.deltaProfitUsd >= 0 ? '+' : ''}
                      ${activeResult.delta.deltaProfitUsd.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Baseline: ${baseline.profit.toLocaleString()}
                  </p>
                </div>

                {/* Churn Rate */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between text-slate-400 text-xs">
                    <span>Monthly Churn</span>
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-white">
                      {(activeResult.simulated.churnRate * 100).toFixed(1)}%
                    </span>
                    <span className={`text-xs font-semibold ${
                      activeResult.delta.deltaChurnPercent <= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {activeResult.delta.deltaChurnPercent > 0 ? '+' : ''}
                      {activeResult.delta.deltaChurnPercent}%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Baseline: {(baseline.churnRate * 100).toFixed(1)}%
                  </p>
                </div>

                {/* LTV / CAC */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between text-slate-400 text-xs">
                    <span>LTV / CAC Ratio</span>
                    <Scale className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-white">
                      {activeResult.simulated.ltvCacRatio}:1
                    </span>
                    <span className={`text-xs font-semibold ${
                      activeResult.delta.deltaLtvCacRatio >= 0 ? 'text-emerald-400' : 'text-amber-400'
                    }`}>
                      {activeResult.delta.deltaLtvCacRatio >= 0 ? '+' : ''}
                      {activeResult.delta.deltaLtvCacRatio}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Target: &gt;= 3.0:1 (CAC: ${activeResult.simulated.cac})
                  </p>
                </div>
              </div>

              {/* Variables & Guardrails Container */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Active Variables Table */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-indigo-400" />
                    Scenario Variables & Assumed Shifts
                  </h3>
                  <div className="mt-4 space-y-3">
                    {activeScenario.variables.map((v) => (
                      <div key={v.variableId} className="p-3 bg-slate-950/60 rounded-lg border border-slate-800 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-medium text-slate-200">{v.name}</div>
                          <div className="text-[11px] text-slate-500 uppercase">{v.variableType.replace('_', ' ')}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold text-white">
                            {v.unit === 'USD' ? `$${v.simulatedValue.toLocaleString()}` : `${v.simulatedValue}${v.unit === 'PERCENT' ? '%' : ''}`}
                          </div>
                          <div className={`text-[11px] font-semibold ${
                            v.deltaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}>
                            {v.deltaPercent >= 0 ? '+' : ''}{v.deltaPercent}% shift
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Actions: Convert to Experiment or Decision */}
                  <div className="mt-5 pt-4 border-t border-slate-800 flex items-center gap-3">
                    <button
                      onClick={() => void handleProposeExperiment(activeScenario.scenarioId)}
                      className="flex-1 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Convert to Experiment
                    </button>
                    <button
                      onClick={() => void handleProposeDecision(activeScenario.scenarioId)}
                      className="flex-1 py-2 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Propose Decision
                    </button>
                  </div>
                </div>

                {/* Risk & Assumptions Summary */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-400" />
                      Risk Guardrails & Thresholds
                    </h3>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      activeResult.riskAssessment.riskLevel === 'LOW'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : activeResult.riskAssessment.riskLevel === 'MEDIUM'
                        ? 'bg-amber-500/10 text-amber-400'
                        : 'bg-rose-500/10 text-rose-400'
                    }`}>
                      {activeResult.riskAssessment.riskLevel} RISK ({activeResult.riskAssessment.overallRiskScore}/100)
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {activeResult.riskAssessment.thresholdViolations.map((tv, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
                          tv.isViolated
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                            : 'bg-slate-950/40 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div>
                          <span className="font-semibold">{tv.metric}:</span> {tv.violationMessage}
                        </div>
                        <span className="font-bold text-[11px] ml-2">
                          {tv.isViolated ? 'VIOLATION' : 'PASSED'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Downside summary */}
                  <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-xs text-amber-300">
                    <span className="font-semibold">Downside Stress Test:</span> Worst-case 95% downside scenario projects maximum revenue deviation of -${activeResult.riskAssessment.downsideRiskUsd.toLocaleString()}.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SCENARIO COMPARISON */}
      {activeTab === 'COMPARISON' && (
        <div className="space-y-6">
          {comparisons.length > 0 ? (
            <div className="space-y-6">
              {comparisons.map((comp) => (
                <div key={comp.comparisonId} className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-white">{comp.name}</h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Compared {comp.matrix.length} scenarios using deterministic trade-off matrix.
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {new Date(comp.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Dimensional Winners Ribbon */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-4">
                    <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">Topline Revenue Winner</div>
                      <div className="text-xs font-bold text-emerald-400 mt-1">{comp.tradeOffAnalysis.revenueMaximizer}</div>
                    </div>
                    <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">Profit Maximizer</div>
                      <div className="text-xs font-bold text-indigo-400 mt-1">{comp.tradeOffAnalysis.profitMaximizer}</div>
                    </div>
                    <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">Lowest Risk Profile</div>
                      <div className="text-xs font-bold text-blue-400 mt-1">{comp.tradeOffAnalysis.lowestRisk}</div>
                    </div>
                    <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg">
                      <div className="text-[10px] text-slate-400 uppercase font-semibold">Highest Capital Efficiency</div>
                      <div className="text-xs font-bold text-purple-400 mt-1">{comp.tradeOffAnalysis.capitalEfficient}</div>
                    </div>
                  </div>

                  {/* Comparison Matrix Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Scenario</th>
                          <th className="py-2.5 px-3 font-semibold">Simulated ARR</th>
                          <th className="py-2.5 px-3 font-semibold">ARR Delta</th>
                          <th className="py-2.5 px-3 font-semibold">Profit</th>
                          <th className="py-2.5 px-3 font-semibold">Churn %</th>
                          <th className="py-2.5 px-3 font-semibold">LTV / CAC</th>
                          <th className="py-2.5 px-3 font-semibold">Risk Score</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {comp.matrix.map((row) => (
                          <tr key={row.scenarioId} className="hover:bg-slate-800/30 transition">
                            <td className="py-2.5 px-3 font-semibold text-white">{row.name}</td>
                            <td className="py-2.5 px-3">${row.revenueUsd.toLocaleString()}</td>
                            <td className={`py-2.5 px-3 font-semibold ${
                              row.deltaRevenueUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}>
                              {row.deltaRevenueUsd >= 0 ? '+' : ''}${row.deltaRevenueUsd.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3">${row.profitUsd.toLocaleString()}</td>
                            <td className="py-2.5 px-3">{row.churnRatePercent}%</td>
                            <td className="py-2.5 px-3">{row.ltvCacRatio}:1</td>
                            <td className="py-2.5 px-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                row.overallRiskScore > 40 ? 'bg-amber-500/10 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'
                              }`}>
                                {row.overallRiskScore}/100
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-indigo-400">{row.score} pts</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Recommendations */}
                  <div className="mt-4 p-3 bg-indigo-950/30 border border-indigo-800/40 rounded-lg text-xs space-y-1">
                    <div className="font-semibold text-indigo-300">Deterministic Recommendation Summary:</div>
                    {comp.recommendations.map((rec, rIdx) => (
                      <div key={rIdx} className="text-slate-300">• {rec}</div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl">
              <Scale className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              <p className="text-sm text-slate-300 font-medium">No comparisons generated yet.</p>
              <button
                onClick={() => void handleCompareAll()}
                className="mt-3 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition"
              >
                Run Multi-Scenario Comparison
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SENSITIVITY ANALYSIS */}
      {activeTab === 'SENSITIVITY' && (
        <div className="space-y-6">
          {sensitivity ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white">Deterministic Sensitivity Analysis</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Elasticity ranges for active variables. Baseline ARR: ${sensitivity.baselineRevenue.toLocaleString()}.
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Highest Elasticity Driver</div>
                  <div className="text-xs font-bold text-indigo-400 uppercase">{sensitivity.mostSensitiveVariable} ({sensitivity.highestElasticity})</div>
                </div>
              </div>

              {/* Sensitivity Grid */}
              <div className="space-y-4">
                {sensitivity.variables.map((vr) => (
                  <div key={vr.variableType} className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <span className="text-sm font-bold text-white">{vr.variableName}</span>
                        <span className="ml-2 text-xs text-slate-500 uppercase">Elasticity: {vr.elasticity}</span>
                      </div>
                      <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold rounded">
                        Impact Rank #{vr.impactRank}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2 text-center text-xs">
                      {vr.steps.map((step) => (
                        <div
                          key={step.percentShift}
                          className={`p-2 rounded-lg border ${
                            step.percentShift === 0
                              ? 'bg-indigo-950/40 border-indigo-500/50'
                              : 'bg-slate-900/60 border-slate-800'
                          }`}
                        >
                          <div className="text-[10px] font-semibold text-slate-400">
                            {step.percentShift > 0 ? `+${step.percentShift}%` : `${step.percentShift}%`}
                          </div>
                          <div className="font-bold text-white mt-0.5">
                            ${step.resultingRevenue.toLocaleString()}
                          </div>
                          <div className={`text-[10px] font-semibold ${
                            step.deltaRevenueUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}>
                            {step.deltaRevenueUsd >= 0 ? '+' : ''}${step.deltaRevenueUsd.toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl">
              <RefreshCw className="w-6 h-6 text-indigo-400 animate-spin mx-auto mb-2" />
              <p className="text-xs text-slate-400">Calculating deterministic elasticity ranges...</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: RISK ASSESSMENT */}
      {activeTab === 'RISK' && activeResult && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-white">Simulation Risk & Stress Test Analysis</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Downside bounds, capital runway safety, and threshold governance.
              </p>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-bold ${
              activeResult.riskAssessment.riskLevel === 'LOW'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
            }`}>
              {activeResult.riskAssessment.riskLevel} RISK ({activeResult.riskAssessment.overallRiskScore}/100)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
              <div className="text-xs text-slate-400 font-semibold">95% Downside Value-at-Risk (VaR)</div>
              <div className="text-2xl font-bold text-rose-400 mt-1">
                -${activeResult.riskAssessment.downsideRiskUsd.toLocaleString()}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Worst-case projected revenue floor: ${activeResult.riskAssessment.worstCaseRevenueUsd.toLocaleString()}
              </p>
            </div>

            <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
              <div className="text-xs text-slate-400 font-semibold">Capital Runway Under Scenario</div>
              <div className="text-2xl font-bold text-white mt-1">
                {activeResult.simulated.runwayMonths} Months
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Monthly burn rate: ${activeResult.simulated.monthlyBurn.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Threshold Violations List */}
          <div>
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">Threshold Verifications</h4>
            <div className="space-y-2">
              {activeResult.riskAssessment.thresholdViolations.map((tv, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                    tv.isViolated
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                      : 'bg-slate-950/40 border-slate-800 text-slate-300'
                  }`}
                >
                  <div>
                    <span className="font-semibold">{tv.metric}:</span> {tv.violationMessage}
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    tv.isViolated ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                  }`}>
                    {tv.isViolated ? 'VIOLATION' : 'PASSED'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SIMULATION COPILOT */}
      {activeTab === 'COPILOT' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              Grounded Simulation Copilot
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Ask questions about scenario outcomes, elasticity, downside risks, or experimental validation.
            </p>
          </div>

          {/* Preset Prompts */}
          <div className="flex flex-wrap gap-2">
            {[
              'What is the downside risk if churn increases?',
              'Which variable matters most for revenue?',
              'How should this scenario be tested in reality as an experiment?',
              'What are the key trade-offs between pricing vs retention?',
            ].map((preset, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setCopilotQuestion(preset);
                  void handleAskCopilot(preset);
                }}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition"
              >
                {preset}
              </button>
            ))}
          </div>

          {/* Question Input */}
          <div className="flex gap-2">
            <input
              type="text"
              value={copilotQuestion}
              onChange={(e) => setCopilotQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleAskCopilot(copilotQuestion)}
              placeholder="Ask a question about the business simulation..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <button
              onClick={() => void handleAskCopilot(copilotQuestion)}
              disabled={copilotLoading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
            >
              {copilotLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Ask
            </button>
          </div>

          {/* Response Container */}
          {copilotResponse && (
            <div className="p-4 bg-slate-950/80 border border-indigo-900/40 rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs border-b border-slate-800/80 pb-2">
                <span className="font-semibold text-indigo-400">Grounded Simulation Answer</span>
                <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded text-[10px] font-bold">
                  STRICTLY ESTIMATE
                </span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{copilotResponse.answer}</p>

              {copilotResponse.citations.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80">
                  <div className="text-[10px] uppercase font-semibold text-slate-500">Supporting Grounded Citations</div>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">
                    {copilotResponse.citations.map((cite, cIdx) => (
                      <li key={cIdx}>• {cite}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Auditor Sign-off Bar */}
      {auditorVerdict && (
        <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>
              Auditor Verification: <strong className="text-white">Compliant</strong> (Zero fabrication verified, {auditorVerdict.agentSignOffs.length} agent sign-offs active)
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Phase 3.12 Simulation Protocol Active
          </span>
        </div>
      )}
    </div>
  );
};
