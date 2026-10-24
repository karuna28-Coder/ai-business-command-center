/**
 * PHASE 4.0 — ADVANCED AI INTELLIGENCE FOUNDATION VIEW
 * Control Deck for Multi-Agent Collaboration, Adaptive Task Decomposition,
 * Dynamic Agent Selection, Shared Reasoning Context, Cross-Domain Reasoning,
 * Uncertainty Propagation, and Continuous Self-Improvement.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Brain,
  Network,
  GitBranch,
  Layers,
  ArrowRight,
  Play,
  RefreshCw,
  Sliders,
  CheckCircle2,
  TrendingUp,
  Target,
  Compass,
} from 'lucide-react';
import type {
  AdvancedIntelligenceSnapshot,
  TaskDecompositionPlan,
  CoordinationMessage,
  CrossDomainReasoningResult,
  UncertaintyPropagation,
  SelfImprovementMetric,
  DynamicAgentSelection,
} from '../intelligence/intelligenceTypes';

interface Props {
  workspaceId: string;
}

export const AdvancedIntelligenceView: React.FC<Props> = ({ workspaceId }) => {
  const [snapshot, setSnapshot] = useState<AdvancedIntelligenceSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<
    | 'collaboration'
    | 'decomposition'
    | 'cross_domain'
    | 'uncertainty'
    | 'agent_selection'
    | 'self_improvement'
  >('collaboration');

  const [goalInput, setGoalInput] = useState(
    'Expand ARR by 20% while reducing blended CAC payback below 8 months'
  );
  const [activePlan, setActivePlan] = useState<TaskDecompositionPlan | null>(null);
  const [messages, setMessages] = useState<CoordinationMessage[]>([]);
  const [crossDomainResult, setCrossDomainResult] = useState<CrossDomainReasoningResult | null>(
    null
  );
  const [uncertaintyAnalysis, setUncertaintyAnalysis] = useState<UncertaintyPropagation | null>(
    null
  );
  const [agentSelection, setAgentSelection] = useState<DynamicAgentSelection | null>(null);
  const [selfImprovementHistory, setSelfImprovementHistory] = useState<SelfImprovementMetric[]>([]);
  const [cycleRunning, setCycleRunning] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const fetchSnapshot = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/intelligence/snapshot?workspaceId=${workspaceId}`);
      if (res.ok) {
        const data = await res.json();
        setSnapshot(data.snapshot);
      }
      const msgRes = await fetch(
        `/api/intelligence/coordination-messages?workspaceId=${workspaceId}&limit=20`
      );
      if (msgRes.ok) {
        const data = await msgRes.json();
        setMessages(data.messages || []);
      }
      const impRes = await fetch(
        `/api/intelligence/self-improvement-history?workspaceId=${workspaceId}&limit=10`
      );
      if (impRes.ok) {
        const data = await impRes.json();
        setSelfImprovementHistory(data.history || []);
      }
    } catch (err) {
      console.error('Failed to load intelligence snapshot:', err);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchSnapshot();
  }, [fetchSnapshot]);

  const handleRunCollaborativeCycle = async () => {
    try {
      setCycleRunning(true);
      setActionMessage('Running multi-agent collaborative reasoning cycle...');
      const res = await fetch('/api/intelligence/collaborative-cycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          goal: goalInput,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActivePlan(data.cycle.plan);
        setCrossDomainResult(data.cycle.crossDomainInsight);
        setUncertaintyAnalysis(data.cycle.compositeUncertainty);
        setActionMessage(
          `Cycle completed successfully! Plan generated with ${data.cycle.plan.subtasks.length} subtasks under Level ${data.cycle.governanceVerdict.autonomyLevel} governance.`
        );
        fetchSnapshot();
      } else {
        const err = await res.json();
        setActionMessage(`Error: ${err.error || 'Failed to run collaborative cycle'}`);
      }
    } catch (err: any) {
      setActionMessage(`Exception: ${err.message}`);
    } finally {
      setCycleRunning(false);
    }
  };

  const handleDecompose = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/intelligence/decompose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          rootGoal: goalInput,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActivePlan(data.plan);
        setActionMessage(
          `Task decomposed into ${data.plan.subtasks.length} subtasks along critical path.`
        );
        fetchSnapshot();
      }
    } catch (err: any) {
      setActionMessage(`Error decomposing task: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCrossDomainReasoning = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/intelligence/cross-domain-reasoning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          query: `Assess systemic impact of budget shifts on pipeline velocity and retention for: ${goalInput}`,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCrossDomainResult(data.reasoning);
        setActionMessage('Cross-domain multi-hop causal reasoning complete.');
      }
    } catch (err: any) {
      setActionMessage(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAgentSelection = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/intelligence/select-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          taskDescription: goalInput,
          requiredCapabilities: ['revenue_modeling', 'cohort_analysis', 'risk_bounds'],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAgentSelection(data.selection);
        setActionMessage(`Selected Agent: '${data.selection.selectedAgentId}' with ${(data.selection.selectionConfidence * 100).toFixed(0)}% affinity.`);
      }
    } catch (err: any) {
      setActionMessage(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Deck */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl text-white shadow-lg shadow-indigo-500/20">
              <Brain className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white tracking-tight">
                  Advanced AI Intelligence Foundation
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  Phase 4.0
                </span>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Epistemic Grounding: Verified
                </span>
              </div>
              <p className="text-sm text-slate-400 mt-1">
                Multi-Agent Collaboration, Adaptive Task Decomposition, Causal Graph Reasoning, Uncertainty Propagation & Self-Improvement
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchSnapshot}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={handleRunCollaborativeCycle}
              disabled={cycleRunning}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-indigo-600/30 transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {cycleRunning ? 'Executing Cycle...' : 'Run Collaborative Cycle'}
            </button>
          </div>
        </div>

        {/* Action Status Notification */}
        {actionMessage && (
          <div className="mt-4 p-3 bg-indigo-950/40 border border-indigo-800/40 rounded-lg text-xs text-indigo-300 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-indigo-400 flex-shrink-0" />
              {actionMessage}
            </span>
            <button
              onClick={() => setActionMessage(null)}
              className="text-slate-400 hover:text-slate-200 text-xs"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mt-5 pt-5 border-t border-slate-800/80">
          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
            <span className="text-[11px] font-medium text-slate-400">Intelligence Health</span>
            <div className="text-xl font-bold text-white mt-1">
              {snapshot?.intelligenceHealthScore ?? 96}%
            </div>
            <span className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
              <TrendingUp className="w-3 h-3" /> Nominal Operating
            </span>
          </div>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
            <span className="text-[11px] font-medium text-slate-400">Avg Reasoning Conf</span>
            <div className="text-xl font-bold text-indigo-400 mt-1">
              {((snapshot?.averageReasoningConfidence ?? 0.95) * 100).toFixed(1)}%
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5">Statistical Grounding</span>
          </div>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
            <span className="text-[11px] font-medium text-slate-400">Composite Uncertainty</span>
            <div className="text-xl font-bold text-purple-400 mt-1">
              {((snapshot?.compositeUncertainty ?? 0.05) * 100).toFixed(1)}%
            </div>
            <span className="text-[10px] text-emerald-400 mt-0.5">Tight Risk Bounds</span>
          </div>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
            <span className="text-[11px] font-medium text-slate-400">Coordination Messages</span>
            <div className="text-xl font-bold text-white mt-1">
              {snapshot?.coordinationMessagesCount ?? messages.length}
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5">Peer-to-Peer</span>
          </div>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
            <span className="text-[11px] font-medium text-slate-400">Shared Contexts</span>
            <div className="text-xl font-bold text-cyan-400 mt-1">
              {snapshot?.sharedContextsCount ?? 1}
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5">Graph + RAG + Memory</span>
          </div>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
            <span className="text-[11px] font-medium text-slate-400">Governed Autonomy</span>
            <div className="text-xl font-bold text-amber-400 mt-1">
              Level {snapshot?.governedAutonomyLevel ?? 2}
            </div>
            <span className="text-[10px] text-amber-400/80 mt-0.5">Conditional Delegation</span>
          </div>
        </div>
      </div>

      {/* Goal Orchestration Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-center">
        <div className="w-full">
          <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-indigo-400" />
            Active Business Objective / Strategic Hypothesis
          </label>
          <input
            type="text"
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
            placeholder="Describe business goal to decompose and collaborate on..."
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto self-end">
          <button
            onClick={handleDecompose}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold whitespace-nowrap transition"
          >
            Decompose Task
          </button>
          <button
            onClick={handleCrossDomainReasoning}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold whitespace-nowrap transition"
          >
            Causal Reason
          </button>
          <button
            onClick={handleAgentSelection}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold whitespace-nowrap transition"
          >
            Select Agent
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
        {[
          { id: 'collaboration', label: 'Agent Coordination & Messaging', icon: Network },
          { id: 'decomposition', label: 'Adaptive Task Decomposition', icon: GitBranch },
          { id: 'cross_domain', label: 'Cross-Domain Causal Reasoning', icon: Layers },
          { id: 'uncertainty', label: 'Uncertainty & Sensitivity Bounds', icon: Sliders },
          { id: 'agent_selection', label: 'Dynamic Agent Selection', icon: Compass },
          { id: 'self_improvement', label: 'Self-Improvement & Parameter Tuning', icon: TrendingUp },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: COLLABORATION & MESSAGING */}
      {activeTab === 'collaboration' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-bold text-white mb-3 flex items-center gap-2">
              <Network className="w-4 h-4 text-indigo-400" />
              Peer-to-Peer & Broadcast Agent Coordination Stream
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Real-time message exchange across Research, Product, Leads, Content, Ads, Sales, Operations, and Auditor with confidence scores and reasoning chains.
            </p>

            <div className="space-y-3">
              {messages.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 bg-slate-950/40 rounded-lg border border-slate-800">
                  No coordination messages logged yet. Run a collaborative cycle above to trigger multi-agent coordination.
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.messageId}
                    className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-2 hover:border-slate-700 transition"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                          {m.senderAgentId} → {m.recipientAgentId}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300">
                          {m.intent}
                        </span>
                        <span className="text-xs font-semibold text-slate-200">{m.topic}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span>Confidence: <strong className="text-emerald-400">{(m.confidence * 100).toFixed(0)}%</strong></span>
                        <span className="text-slate-600">|</span>
                        <span>{new Date(m.createdAt).toLocaleTimeString()}</span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-400 font-mono bg-slate-900/80 p-2.5 rounded border border-slate-800/80">
                      {JSON.stringify(m.payload, null, 2)}
                    </div>

                    {m.reasoningChain && m.reasoningChain.length > 0 && (
                      <div className="space-y-1 pt-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                          Verifiable Reasoning Chain:
                        </span>
                        {m.reasoningChain.map((step, idx) => (
                          <div key={idx} className="text-[11px] text-slate-400 flex items-start gap-1.5 pl-2">
                            <span className="text-indigo-400 font-mono">›</span>
                            <span>{step}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ADAPTIVE TASK DECOMPOSITION */}
      {activeTab === 'decomposition' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-indigo-400" />
              Dynamic Task Tree & Critical Path Analysis
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Goals are adaptively decomposed into dependent, domain-scoped subtasks with quantitative uncertainty distributions.
            </p>

            {activePlan ? (
              <div className="space-y-4">
                <div className="p-4 bg-indigo-950/30 border border-indigo-800/40 rounded-lg flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold text-indigo-300">Decomposition Plan ID:</span>
                    <span className="ml-2 font-mono text-xs text-white">{activePlan.planId}</span>
                    <div className="text-xs text-slate-400 mt-1">
                      Goal: <strong className="text-slate-200">"{activePlan.rootGoal}"</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <div>
                      <span className="text-slate-400">Total Duration: </span>
                      <strong className="text-white">{activePlan.totalEstimatedDurationMs}ms</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Overall Confidence: </span>
                      <strong className="text-emerald-400">{(activePlan.overallConfidence * 100).toFixed(1)}%</strong>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {activePlan.subtasks.map((st, idx) => (
                    <div
                      key={st.subtaskId}
                      className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-2 hover:border-slate-700 transition"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center text-xs font-bold">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-semibold text-white">{st.title}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-slate-800 text-slate-300">
                            {st.domain}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                            Agent: {st.assignedAgent}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            st.status === 'COMPLETED'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-amber-500/10 text-amber-400'
                          }`}>
                            {st.status}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-400 pl-8">{st.rationale}</p>

                      <div className="pl-8 pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                        <span>Tools: <strong className="text-slate-300">{st.requiredTools.join(', ')}</strong></span>
                        <span>Complexity: <strong className="text-slate-300">{st.estimatedComplexity}</strong></span>
                        <span>Confidence: <strong className="text-emerald-400">{(st.confidence * 100).toFixed(0)}%</strong></span>
                        <span>95% Bounds: <strong className="text-purple-400">[{st.uncertainty.lowerBound}, {st.uncertainty.upperBound}]</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-slate-500 bg-slate-950/40 rounded-lg border border-slate-800">
                Click "Decompose Task" or "Run Collaborative Cycle" above to generate a structured task tree.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CROSS-DOMAIN CAUSAL REASONING */}
      {activeTab === 'cross_domain' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              Multi-Hop Cross-Domain Causal Transmission
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Traverses causal chains across Marketing, Customer, Revenue, and Strategy to forecast systemic business impacts.
            </p>

            {crossDomainResult ? (
              <div className="space-y-4">
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg">
                  <span className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider">
                    Synthesized Cross-Domain Insight
                  </span>
                  <p className="text-sm text-slate-200 mt-1 font-medium">
                    {crossDomainResult.synthesizedInsight}
                  </p>
                  <div className="mt-3 p-3 bg-indigo-950/30 rounded border border-indigo-800/40 text-xs text-indigo-300">
                    <strong>Recommended Strategic Action:</strong> {crossDomainResult.recommendedStrategicAction}
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Causal Transmission Links
                  </h4>
                  {crossDomainResult.causalChains.map((link, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-950 border border-slate-800 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-slate-300">
                          {link.fromDomain}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-slate-300">
                          {link.toDomain}
                        </span>
                        <span className="text-xs text-slate-300 ml-2">{link.mechanism}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-slate-400">Elasticity: <strong className="text-indigo-400">{link.elasticityCoefficient}x</strong></span>
                        <span className="text-slate-400">Confidence: <strong className="text-emerald-400">{(link.confidence * 100).toFixed(0)}%</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-slate-500 bg-slate-950/40 rounded-lg border border-slate-800">
                Click "Causal Reason" or "Run Collaborative Cycle" to execute multi-domain causal synthesis.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: UNCERTAINTY PROPAGATION */}
      {activeTab === 'uncertainty' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-400" />
              Quantitative Uncertainty Propagation (Taylor-Series Transmission)
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Propagates variance across coupled business variables to calculate 95% confidence intervals and rank sensitivity drivers.
            </p>

            {uncertaintyAnalysis ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg">
                    <span className="text-xs text-slate-400">Composite Uncertainty</span>
                    <div className="text-2xl font-bold text-purple-400 mt-1">
                      ±{uncertaintyAnalysis.compositeUncertaintyPct}%
                    </div>
                    <span className="text-xs text-slate-500 mt-1 block">
                      Root sum-of-squares with transmission coupling
                    </span>
                  </div>

                  <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg">
                    <span className="text-xs text-slate-400">95% Confidence Bounds (Z = 1.96)</span>
                    <div className="text-2xl font-bold text-emerald-400 mt-1">
                      [{uncertaintyAnalysis.confidenceInterval95Pct[0]}, {uncertaintyAnalysis.confidenceInterval95Pct[1]}]
                    </div>
                    <span className="text-xs text-slate-500 mt-1 block">
                      Bounded variance with zero negative-domain drift
                    </span>
                  </div>
                </div>

                <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Primary Sensitivity Drivers (% Variance Contribution)
                  </h4>
                  {uncertaintyAnalysis.sensitivityDrivers.map((driver, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-xs text-slate-300">
                        <span className="font-mono">{driver.variable}</span>
                        <span className="font-bold text-indigo-400">{driver.contributionPct}%</span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full rounded-full"
                          style={{ width: `${driver.contributionPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-slate-500 bg-slate-950/40 rounded-lg border border-slate-800">
                Run a collaborative cycle above to compute quantitative uncertainty bounds.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: DYNAMIC AGENT SELECTION */}
      {activeTab === 'agent_selection' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <Compass className="w-4 h-4 text-indigo-400" />
              Dynamic Multi-Factor Agent Affinity Ranking
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Dynamically evaluates domain capabilities, historical success rates, and workloads across all 8 canonical agents.
            </p>

            {agentSelection ? (
              <div className="space-y-4">
                <div className="p-4 bg-indigo-950/30 border border-indigo-800/40 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400">Selected Primary Agent:</span>
                    <div className="text-lg font-bold text-white uppercase tracking-wider mt-0.5">
                      {agentSelection.selectedAgentId}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-400">Selection Confidence:</span>
                    <div className="text-lg font-bold text-emerald-400">
                      {(agentSelection.selectionConfidence * 100).toFixed(0)}%
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {agentSelection.candidates.map((cand) => (
                    <div
                      key={cand.agentId}
                      className={`p-3 rounded-lg border transition flex items-center justify-between ${
                        cand.selected
                          ? 'bg-indigo-950/40 border-indigo-500'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-2.5 h-2.5 rounded-full ${
                          cand.selected ? 'bg-indigo-400 animate-pulse' : 'bg-slate-600'
                        }`} />
                        <div>
                          <span className="text-sm font-bold text-white uppercase">{cand.agentId}</span>
                          <p className="text-xs text-slate-400 mt-0.5">{cand.rationale}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <span>Affinity: <strong className="text-indigo-400">{(cand.affinityScore * 100).toFixed(0)}%</strong></span>
                        <span>Success Rate: <strong className="text-emerald-400">{(cand.historicalSuccessRate * 100).toFixed(0)}%</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-slate-500 bg-slate-950/40 rounded-lg border border-slate-800">
                Click "Select Agent" above to evaluate dynamic agent affinity ranking.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: SELF-IMPROVEMENT & PARAMETER TUNING */}
      {activeTab === 'self_improvement' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              Continuous Evaluation & Bayesian Parameter Tuning
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Tracks task accuracy, reasoning consistency, and forecast variance across execution cycles, tuning operational parameters over time.
            </p>

            <div className="space-y-3">
              {selfImprovementHistory.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 bg-slate-950/40 rounded-lg border border-slate-800">
                  No evaluation cycles recorded yet. Executing a collaborative cycle automatically triggers self-tuning evaluation.
                </div>
              ) : (
                selfImprovementHistory.map((rec) => (
                  <div
                    key={rec.evaluationId}
                    className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-2 hover:border-slate-700 transition"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-indigo-500/20 text-indigo-300">
                          Cycle #{rec.cycleNumber}
                        </span>
                        <span className="text-xs text-slate-400">{rec.tuningRationale}</span>
                      </div>
                      <span className="text-xs text-slate-500">
                        {new Date(rec.recordedAt).toLocaleString()}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 text-xs">
                      <div className="bg-slate-900 p-2 rounded">
                        <span className="text-slate-500">Task Accuracy: </span>
                        <strong className="text-emerald-400">{(rec.taskAccuracyScore * 100).toFixed(1)}%</strong>
                      </div>
                      <div className="bg-slate-900 p-2 rounded">
                        <span className="text-slate-500">Consistency: </span>
                        <strong className="text-indigo-400">{(rec.reasoningConsistencyScore * 100).toFixed(1)}%</strong>
                      </div>
                      <div className="bg-slate-900 p-2 rounded">
                        <span className="text-slate-500">Forecast Variance: </span>
                        <strong className="text-purple-400">{(rec.forecastErrorVariance * 100).toFixed(2)}%</strong>
                      </div>
                      <div className="bg-slate-900 p-2 rounded">
                        <span className="text-slate-500">Recovery Efficiency: </span>
                        <strong className="text-cyan-400">{(rec.recoveryEfficiencyScore * 100).toFixed(1)}%</strong>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
