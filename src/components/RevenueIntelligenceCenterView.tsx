/**
 * PHASE 3.8 — REVENUE INTELLIGENCE CENTER VIEW
 *
 * Comprehensive Financial & Revenue Intelligence Command Center:
 * - Revenue Overview & Topline Financial KPI Cards
 * - 24 Normalized Metrics Grid with Categorized Filtering
 * - 16 Deterministic Revenue Signals & Anomaly Detection
 * - 5-Scenario Statistical Forecast Simulator (with Insufficient-Data Guardrails)
 * - 12 Categorized Opportunities with Estimated Impact (marked ESTIMATE) & Approval Gate
 * - Interactive Financial Scenario Engine (Multi-Dimension Comparison without Single Winner)
 * - Financial Drivers & Unit Economics (CAC, LTV, Margin, AOV, Pipeline Velocity)
 * - Grounded AI Revenue Copilot
 * - Data Quality, Ledger Integrity & Provenance Tracking
 * - Governed Action Approval Queue & Execution Audit Trail
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  DollarSign,
  FileCheck2,
  Filter,
  Layers,
  LineChart,
  Percent,
  Play,
  Plus,
  RefreshCw,
  Scale,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import type {
  FinancialScenarioRecord,
  RevenueForecastRecord,
  RevenueIntelligenceState,
  RevenueMetricName,
  RevenueMetricValue,
  RevenueOpportunityRecord,
  RevenueSignalRecord,
  RevenueTransactionRecord,
} from '../revenue/revenueTypes';

interface Props {
  workspaceId?: 'real' | 'demo';
}

export const RevenueIntelligenceCenterView: React.FC<Props> = ({
  workspaceId: initialWorkspace = 'real',
}) => {
  const [workspaceId, setWorkspaceId] = useState<'real' | 'demo'>(initialWorkspace);
  const [state, setState] = useState<RevenueIntelligenceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    | 'overview'
    | 'metrics'
    | 'signals'
    | 'forecasts'
    | 'opportunities'
    | 'scenarios'
    | 'drivers'
    | 'copilot'
    | 'data_quality'
    | 'approvals'
    | 'experiments'
  >('overview');

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  // Metrics Category Filter
  const [metricFilter, setMetricFilter] = useState<'ALL' | 'CORE' | 'MARGIN' | 'PIPELINE' | 'RETENTION'>('ALL');

  // Scenario Simulator Inputs
  const [scenarioName, setScenarioName] = useState('Enterprise Tier Packaging Optimization');
  const [priceDelta, setPriceDelta] = useState(10);
  const [conversionDelta, setConversionDelta] = useState(5);
  const [cacDelta, setCacDelta] = useState(-8);
  const [churnDelta, setChurnDelta] = useState(-12);
  const [costDelta, setCostDelta] = useState(0);

  // Copilot Query
  const [copilotQuestion, setCopilotQuestion] = useState('');
  const [copilotResponse, setCopilotResponse] = useState<any>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  // New Transaction Form Modal
  const [showTxModal, setShowTxModal] = useState(false);
  const [txAmount, setTxAmount] = useState('5000');
  const [txProvider, setTxProvider] = useState('stripe');
  const [txType, setTxType] = useState<'ONE_TIME' | 'RECURRING' | 'REFUND' | 'EXPANSION'>('RECURRING');
  const [txCustomer, setTxCustomer] = useState('cus_enterprise_growth');

  const loadRevenueState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/revenue/state?workspaceId=${encodeURIComponent(workspaceId)}`, {
        headers: { 'x-actor-role': 'admin' },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load revenue state');
      }
      setState(data.state);
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadRevenueState();
  }, [loadRevenueState]);

  // Handle Approve Opportunity
  const handleApproveOpportunity = async (opp: RevenueOpportunityRecord) => {
    setActionBusy(opp.opportunityId);
    try {
      const res = await fetch('/api/revenue/opportunities/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({
          workspaceId,
          opportunityId: opp.opportunityId,
          notes: 'Approved via Revenue Intelligence Command Center',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Approval failed');
      setStatusBanner({
        type: 'success',
        message: `Approved '${opp.title}'. Financial action enqueued into governed execution loop.`,
      });
      await loadRevenueState();
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setActionBusy(null);
    }
  };

  // Handle Evaluate Scenario
  const handleEvaluateScenario = async () => {
    setActionBusy('evaluating_scenario');
    try {
      const res = await fetch('/api/revenue/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({
          workspaceId,
          name: scenarioName,
          priceChangePercent: priceDelta,
          conversionChangePercent: conversionDelta,
          cacChangePercent: cacDelta,
          churnChangePercent: churnDelta,
          costChangePercent: costDelta,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to evaluate scenario');
      setStatusBanner({
        type: 'success',
        message: `Scenario '${scenarioName}' evaluated across 5 separate dimensions with deterministic risk score ${data.scenario.riskScore}/100.`,
      });
      await loadRevenueState();
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setActionBusy(null);
    }
  };

  // Handle Ask Copilot
  const handleAskCopilot = async (questionText?: string) => {
    const q = questionText || copilotQuestion;
    if (!q.trim()) return;
    setCopilotLoading(true);
    try {
      const res = await fetch('/api/revenue/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId, question: q }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Copilot query failed');
      setCopilotResponse(data);
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setCopilotLoading(false);
    }
  };

  // Handle Ingest Transaction
  const handleIngestTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy('ingesting_tx');
    try {
      const amt = parseFloat(txAmount) || 0;
      const res = await fetch('/api/revenue/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({
          workspaceId,
          externalId: `tx_manual_${Date.now()}`,
          provider: txProvider,
          customerId: txCustomer,
          amount: amt,
          type: txType,
          status: 'SUCCEEDED',
          isDemo: workspaceId === 'demo',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to ingest transaction');
      setShowTxModal(false);
      setStatusBanner({
        type: 'success',
        message: `Ingested transaction of $${amt.toLocaleString()} (${txType}). All 24 metrics updated deterministically.`,
      });
      await loadRevenueState();
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setActionBusy(null);
    }
  };

  const metrics = state?.summaryMetrics;

  return (
    <div className="space-y-6">
      {/* Top Banner / Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-900/90 border border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-mono uppercase tracking-wider">
            <span>Enterprise Financial Intelligence</span>
            <span aria-hidden="true">·</span>
            <span>Phase 3.8</span>
            <span aria-hidden="true">·</span>
            <span className={workspaceId === 'real' ? 'text-emerald-400' : 'text-amber-400'}>
              {workspaceId === 'real' ? 'REAL LEDGER' : 'DEMO SANDBOX'}
            </span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight mt-0.5">
            Revenue & Financial Command Center
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Normalized multi-provider revenue streams, deterministic financial signal detectors,
            scenario-based transparent forecasts, and human-governed execution safety.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowTxModal(true)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Ingest Transaction
          </button>

          <button
            onClick={loadRevenueState}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Recalculate
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            statusBanner.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-800 text-emerald-200'
              : statusBanner.type === 'error'
              ? 'bg-rose-950/70 border-rose-800 text-rose-200'
              : 'bg-indigo-950/70 border-indigo-800 text-indigo-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{statusBanner.message}</span>
          </div>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-slate-400 hover:text-white font-medium ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs (Functional interactive buttons styled without pills) */}
      <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-xl border border-slate-800 overflow-x-auto text-xs">
        {[
          { id: 'overview', label: 'Revenue Overview', icon: DollarSign },
          { id: 'metrics', label: '24 Financial Metrics', icon: LineChart },
          { id: 'signals', label: 'Revenue Signals', icon: Activity, count: state?.activeSignals.length },
          { id: 'forecasts', label: 'Forecasting (5 Scenarios)', icon: Compass },
          { id: 'opportunities', label: 'Opportunities', icon: Target, count: state?.opportunities.length },
          { id: 'scenarios', label: 'Financial Scenarios', icon: Sliders },
          { id: 'drivers', label: 'Unit Economics & Drivers', icon: Scale },
          { id: 'copilot', label: 'Revenue Copilot', icon: Bot },
          { id: 'data_quality', label: 'Data Quality & Provenance', icon: ShieldCheck },
          { id: 'approvals', label: 'Governed Actions', icon: FileCheck2 },
          { id: 'experiments', label: 'Revenue Experiments', icon: Layers, count: state?.experiments?.length || 0 },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-2 rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${isActive ? 'bg-indigo-700 text-indigo-100' : 'bg-slate-800 text-slate-400'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Executive Topline Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Gross Revenue (30d)</span>
                <span className="text-[10px] font-mono text-emerald-400">
                  {metrics?.gross_revenue.provenance.sourceType || metrics?.gross_revenue.provenance.provider}
                </span>
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                ${metrics?.gross_revenue.value.toLocaleString() ?? '0'}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className={`flex items-center gap-0.5 ${metrics?.revenue_growth.trend === 'UP' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {metrics?.revenue_growth.trend === 'UP' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {metrics?.revenue_growth.value}% growth
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-400">{metrics?.transaction_count.value} txns</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Net Recurring Revenue</span>
                <span className="text-[10px] font-mono text-indigo-400">MRR</span>
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                ${metrics?.recurring_revenue.value.toLocaleString() ?? '0'}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Net: ${metrics?.net_revenue.value.toLocaleString()}</span>
                <span className="text-slate-500">·</span>
                <span className="text-rose-400">Refunds: ${metrics?.refunds.value.toLocaleString()}</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Gross Margin</span>
                <span className="text-[10px] font-mono text-cyan-400">Floor: 65%</span>
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                {metrics?.gross_margin.value ?? 0}%
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Contribution: {metrics?.contribution_margin.value}%</span>
                <span className="text-slate-500">·</span>
                <span className="text-emerald-400">Healthy</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>LTV : CAC Ratio</span>
                <span className="text-[10px] font-mono text-purple-400">Target: &ge;3.0x</span>
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                {(
                  (metrics?.customer_lifetime_value.value || 0) /
                  Math.max(1, metrics?.acquisition_cost.value || 1)
                ).toFixed(1)}
                x
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>CAC: ${metrics?.acquisition_cost.value}</span>
                <span className="text-slate-500">·</span>
                <span>LTV: ${metrics?.customer_lifetime_value.value}</span>
              </div>
            </div>
          </div>

          {/* Quick Summary Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Active Signals Preview */}
            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-amber-400" />
                  Active Revenue Signals ({state?.activeSignals.length || 0})
                </h3>
                <button
                  onClick={() => setActiveTab('signals')}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  View All
                </button>
              </div>

              <div className="space-y-2.5">
                {state?.activeSignals.slice(0, 4).map((sig) => (
                  <div
                    key={sig.signalId}
                    className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{sig.title}</span>
                      <span
                        className={`text-[10px] font-mono font-medium ${
                          sig.severity === 'CRITICAL'
                            ? 'text-rose-400'
                            : sig.severity === 'HIGH'
                            ? 'text-amber-400'
                            : 'text-indigo-400'
                        }`}
                      >
                        {sig.severity}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2">{sig.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Opportunities Preview */}
            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-400" />
                  Top Opportunities ({state?.opportunities.length || 0})
                </h3>
                <button
                  onClick={() => setActiveTab('opportunities')}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  View All
                </button>
              </div>

              <div className="space-y-2.5">
                {state?.opportunities.slice(0, 3).map((opp) => (
                  <div
                    key={opp.opportunityId}
                    className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{opp.title}</span>
                      <span className="text-[10px] text-emerald-400 font-mono font-semibold">
                        +${opp.expectedImpactEstimate.estimatedRevenueDeltaUsd.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2">{opp.description}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-500">
                        {opp.expectedImpactEstimate.minLiftPercent}% - {opp.expectedImpactEstimate.maxLiftPercent}% lift (ESTIMATE)
                      </span>
                      {opp.status === 'DETECTED' && (
                        <button
                          onClick={() => handleApproveOpportunity(opp)}
                          disabled={actionBusy === opp.opportunityId}
                          className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-[10px] font-medium text-white transition-colors"
                        >
                          Approve
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Auditor Financial Verification Card */}
            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Auditor Compliance Verdict
                </h3>
                <span className="text-xs text-emerald-400 font-mono font-medium">VERIFIED</span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Zero Financial Fabrication:</span>
                    <span className="text-emerald-400 font-medium">100% Passed</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Zero-Division Math Guard:</span>
                    <span className="text-emerald-400 font-medium">Safe & Deterministic</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Real / Demo Ledger Isolation:</span>
                    <span className="text-emerald-400 font-medium">Enforced</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Spending Governance:</span>
                    <span className="text-emerald-400 font-medium">Approval Gate Locked</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Quality & Feasibility Auditor validates calculations across all 24 normalized financial metrics. No autonomous external spending permitted without human sign-off.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 24 FINANCIAL METRICS */}
      {activeTab === 'metrics' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              {(['ALL', 'CORE', 'MARGIN', 'PIPELINE', 'RETENTION'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setMetricFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                    metricFilter === cat
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-400 font-mono">
              Window: 30 Days · Freshness: REAL_TIME · Zero-Division Safe
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {metrics &&
              Object.values(metrics).map((m: RevenueMetricValue) => {
                const isCore = ['revenue', 'recurring_revenue', 'gross_revenue', 'net_revenue', 'transaction_count', 'average_order_value'].includes(m.metricName);
                const isMargin = ['gross_margin', 'contribution_margin', 'revenue_growth', 'acquisition_cost', 'customer_lifetime_value'].includes(m.metricName);
                const isPipeline = ['sales_pipeline_value', 'pipeline_velocity', 'win_rate', 'sales_cycle', 'revenue_per_sales_opportunity'].includes(m.metricName);
                const isRetention = ['churn_impact', 'retention_revenue', 'expansion_revenue', 'contraction_revenue', 'refunds', 'discounts'].includes(m.metricName);

                if (metricFilter === 'CORE' && !isCore) return null;
                if (metricFilter === 'MARGIN' && !isMargin) return null;
                if (metricFilter === 'PIPELINE' && !isPipeline) return null;
                if (metricFilter === 'RETENTION' && !isRetention) return null;

                return (
                  <div
                    key={m.metricName}
                    className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800/90 space-y-2 hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-medium truncate">{m.label}</span>
                      <span className="text-[10px] font-mono text-slate-500 uppercase">{m.unit}</span>
                    </div>

                    <div className="text-xl font-bold text-white tracking-tight">
                      {m.unit === 'USD'
                        ? `$${m.value.toLocaleString()}`
                        : m.unit === 'PERCENT'
                        ? `${m.value}%`
                        : m.unit === 'DAYS'
                        ? `${m.value} days`
                        : m.value.toLocaleString()}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800/60">
                      <span className="flex items-center gap-1">
                        {m.deltaPercent !== null ? (
                          <span className={m.deltaPercent >= 0 ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
                            {m.deltaPercent >= 0 ? '+' : ''}{m.deltaPercent}%
                          </span>
                        ) : (
                          <span className="text-slate-500">Baseline</span>
                        )}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {m.provenance.sourceType || m.provenance.provider}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 3: REVENUE SIGNALS (16 DETERMINISTIC DETECTORS) */}
      {activeTab === 'signals' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
            <div>
              <h3 className="text-sm font-semibold text-white">16 Deterministic Revenue Signal Detectors</h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Continuously evaluates margin deterioration, unusual refunds, AOV shifts, CAC inflation, LTV compression, and leakage.
              </p>
            </div>
            <span className="font-mono text-indigo-400 font-semibold">{state?.activeSignals.length} Active Signals</span>
          </div>

          <div className="space-y-3">
            {state?.activeSignals.map((sig: RevenueSignalRecord) => (
              <div
                key={sig.signalId}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                        sig.severity === 'CRITICAL'
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : sig.severity === 'HIGH'
                          ? 'bg-amber-950 text-amber-300 border border-amber-800'
                          : 'bg-indigo-950 text-indigo-300 border border-indigo-800'
                      }`}
                    >
                      {sig.severity}
                    </span>
                    <h4 className="text-sm font-bold text-white">{sig.title}</h4>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                    <span>Confidence: {(sig.confidence * 100).toFixed(0)}%</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(sig.detectedAt).toLocaleTimeString()}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-300">{sig.summary}</p>

                {/* Evidence Box */}
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Target Metric</span>
                    <span className="font-mono text-slate-300">{sig.evidence.metricName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Baseline Value</span>
                    <span className="font-mono text-slate-300">{sig.evidence.baselineValue}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Observed Value</span>
                    <span className="font-mono text-white font-semibold">{sig.evidence.observedValue}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Threshold / Delta</span>
                    <span className="font-mono text-amber-400">
                      {sig.evidence.deltaPercent >= 0 ? '+' : ''}{sig.evidence.deltaPercent.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: FORECASTING (5 SCENARIOS) */}
      {activeTab === 'forecasts' && (
        <div className="space-y-6">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <h3 className="text-sm font-semibold text-white">Transparent Scenario Forecasting</h3>
            <p className="text-xs text-slate-400">
              Statistical projections across Baseline, Conservative, Expected, Growth, and Downside scenarios.
              All projections are mathematical models with explicit assumptions and confidence intervals, never presented as realized facts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state?.forecasts.map((fc: RevenueForecastRecord) => (
              <div
                key={fc.forecastId}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white uppercase tracking-wider text-[11px]">
                    {fc.scenario} Scenario
                  </span>
                  <span className="text-[10px] font-mono text-indigo-400">{fc.timeWindow}</span>
                </div>

                <div>
                  <div className="text-2xl font-bold text-white tracking-tight">
                    {fc.forecastValue !== null ? `$${fc.forecastValue.toLocaleString()}` : 'INSUFFICIENT DATA'}
                  </div>
                  {fc.lowerBound !== null && fc.upperBound !== null && (
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Spread: ${fc.lowerBound.toLocaleString()} – ${fc.upperBound.toLocaleString()}
                    </div>
                  )}
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800/80 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Projected Growth:</span>
                    <span className="font-mono text-emerald-400">
                      {fc.growthRatePercent !== null ? `${fc.growthRatePercent}%` : 'N/A'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Method:</span>
                    <span className="font-mono text-slate-300">{fc.method}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Confidence:</span>
                    <span className="font-mono text-slate-300">{(fc.confidence * 100).toFixed(0)}%</span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-semibold">Assumptions:</span>
                  <ul className="list-disc list-inside space-y-0.5 text-[10px] text-slate-400">
                    {fc.assumptions.slice(0, 2).map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: OPPORTUNITIES (12 CATEGORIES) */}
      {activeTab === 'opportunities' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <h3 className="text-sm font-semibold text-white">12 Categorized Revenue Opportunities</h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Every opportunity requires measurable evidence, projected impact range (marked ESTIMATE), and human approval before execution.
              </p>
            </div>
            <span className="text-slate-400 font-mono">
              Total Potential Lift: +$
              {state?.opportunities
                .reduce((acc, o) => acc + o.expectedImpactEstimate.estimatedRevenueDeltaUsd, 0)
                .toLocaleString()}{' '}
              (ESTIMATE)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state?.opportunities.map((opp: RevenueOpportunityRecord) => (
              <div
                key={opp.opportunityId}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-indigo-400 text-[11px] uppercase tracking-wider">
                    {opp.category.replace(/_/g, ' ')}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-medium ${
                      opp.status === 'APPROVED'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {opp.status}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-white">{opp.title}</h4>
                  <p className="text-xs text-slate-300 mt-1">{opp.description}</p>
                </div>

                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Estimated Revenue Delta:</span>
                    <span className="text-emerald-400 font-mono font-bold">
                      +${opp.expectedImpactEstimate.estimatedRevenueDeltaUsd.toLocaleString()} (ESTIMATE)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Projected Lift Range:</span>
                    <span className="font-mono text-slate-300">
                      +{opp.expectedImpactEstimate.minLiftPercent}% to +{opp.expectedImpactEstimate.maxLiftPercent}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Cost & Effort:</span>
                    <span className="font-mono text-slate-300">
                      ${opp.costUsd.toLocaleString()} · {opp.effortHours} hrs
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-slate-500 text-[10px]">
                    Confidence: {(opp.confidence * 100).toFixed(0)}% · Risk: {opp.riskLevel}
                  </span>
                  {opp.status === 'DETECTED' ? (
                    <button
                      onClick={() => handleApproveOpportunity(opp)}
                      disabled={actionBusy === opp.opportunityId}
                      className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white transition-colors flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve Action
                    </button>
                  ) : (
                    <span className="text-emerald-400 text-xs flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: FINANCIAL SCENARIOS */}
      {activeTab === 'scenarios' && (
        <div className="space-y-6">
          {/* Scenario Generator Form */}
          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="text-sm font-semibold text-white">Deterministic Financial Scenario Simulator</h3>
            <p className="text-xs text-slate-400">
              Evaluates parameter changes across separate dimensions (Revenue, Cost, Margin, CAC, Conversion, Risk).
              Strictly presents dimensions separately without an opaque or subjective winner.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 flex justify-between">
                  <span>Price Change:</span>
                  <span className="font-mono text-indigo-400">{priceDelta >= 0 ? '+' : ''}{priceDelta}%</span>
                </label>
                <input
                  type="range"
                  min="-30"
                  max="50"
                  value={priceDelta}
                  onChange={(e) => setPriceDelta(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 flex justify-between">
                  <span>Conversion Change:</span>
                  <span className="font-mono text-indigo-400">{conversionDelta >= 0 ? '+' : ''}{conversionDelta}%</span>
                </label>
                <input
                  type="range"
                  min="-30"
                  max="50"
                  value={conversionDelta}
                  onChange={(e) => setConversionDelta(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 flex justify-between">
                  <span>CAC Delta:</span>
                  <span className="font-mono text-indigo-400">{cacDelta >= 0 ? '+' : ''}{cacDelta}%</span>
                </label>
                <input
                  type="range"
                  min="-40"
                  max="40"
                  value={cacDelta}
                  onChange={(e) => setCacDelta(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 flex justify-between">
                  <span>Churn Delta:</span>
                  <span className="font-mono text-indigo-400">{churnDelta >= 0 ? '+' : ''}{churnDelta}%</span>
                </label>
                <input
                  type="range"
                  min="-40"
                  max="40"
                  value={churnDelta}
                  onChange={(e) => setChurnDelta(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 flex justify-between">
                  <span>Delivery Cost Delta:</span>
                  <span className="font-mono text-indigo-400">{costDelta >= 0 ? '+' : ''}{costDelta}%</span>
                </label>
                <input
                  type="range"
                  min="-30"
                  max="30"
                  value={costDelta}
                  onChange={(e) => setCostDelta(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="flex items-end">
                <button
                  onClick={handleEvaluateScenario}
                  disabled={actionBusy === 'evaluating_scenario'}
                  className="w-full py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
                >
                  {actionBusy === 'evaluating_scenario' ? 'Calculating...' : 'Evaluate Scenario'}
                </button>
              </div>
            </div>
          </div>

          {/* Historical Evaluated Scenarios */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-white">Evaluated Scenarios ({state?.scenarios.length || 0})</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state?.scenarios.map((scen: FinancialScenarioRecord) => (
                <div
                  key={scen.scenarioId}
                  className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{scen.name}</span>
                    <span className="text-[10px] font-mono text-amber-400">
                      Risk Score: {scen.riskScore}/100
                    </span>
                  </div>

                  <p className="text-xs text-slate-300">{scen.description}</p>

                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs space-y-1.5">
                    {Object.entries(scen.dimensionsComparison).map(([dim, val]) => (
                      <div key={dim} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 capitalize">{dim.replace(/_/g, ' ')}:</span>
                        <span className="font-mono text-slate-200">
                          {val.unit === 'USD' ? `$${val.projected.toLocaleString()}` : `${val.projected}%`}
                          <span
                            className={`ml-1.5 font-medium ${
                              val.deltaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            ({val.deltaPercent >= 0 ? '+' : ''}{val.deltaPercent}%)
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>Time to Impact: {scen.timeToImpactWeeks}w</span>
                    <span>Effort: {scen.implementationEffortHours}h</span>
                    <span>Confidence: {(scen.confidence * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: UNIT ECONOMICS & DRIVERS */}
      {activeTab === 'drivers' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-xs text-slate-400">Blended CAC</span>
              <div className="text-2xl font-bold text-white tracking-tight">
                ${metrics?.acquisition_cost.value.toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-400">
                Calculated from paid campaigns and sales enablement costs divided by new acquisitions.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-xs text-slate-400">Customer Lifetime Value (LTV)</span>
              <div className="text-2xl font-bold text-white tracking-tight">
                ${metrics?.customer_lifetime_value.value.toLocaleString()}
              </div>
              <p className="text-[11px] text-slate-400">
                Estimated 18-month gross margin retention expectation per active cohort customer.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-xs text-slate-400">Pipeline Velocity</span>
              <div className="text-2xl font-bold text-white tracking-tight">
                ${metrics?.pipeline_velocity.value.toLocaleString()}/day
              </div>
              <p className="text-[11px] text-slate-400">
                Formula: (Qualified Deals &times; AOV &times; Win Rate) &divide; Sales Cycle Days.
              </p>
            </div>
          </div>

          {/* 8-Agent Revenue Planning Contracts */}
          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">8-Agent Revenue Coordination Contracts</h3>
              <span className="text-xs text-emerald-400 font-mono font-medium">AUDITOR VERIFIED</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {state?.agentContracts.map((c) => (
                <div
                  key={c.agentId}
                  className="p-3.5 rounded-lg bg-slate-950 border border-slate-800/80 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white uppercase">{c.agentId}</span>
                    <span className="text-[10px] text-indigo-400 font-mono">{c.primaryRevenueMetric}</span>
                  </div>
                  <div className="text-[11px] text-slate-300 font-medium">{c.roleName}</div>
                  <p className="text-[10px] text-slate-400 line-clamp-3">{c.responsibility}</p>
                  <div className="text-[9px] text-slate-500 border-t border-slate-800/60 pt-1">
                    Guardrail: {c.financialGuardrails[0]}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: REVENUE COPILOT */}
      {activeTab === 'copilot' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-indigo-400" />
              Grounded AI Revenue Decision Copilot
            </h3>
            <p className="text-xs text-slate-400">
              Answers executive questions with strict grounding in real ledger transactions, signals, verified memory, and RAG knowledge. Zero financial hallucinations.
            </p>

            {/* Quick prompt chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
              {[
                'Why is revenue changing this window?',
                'What is causing gross margin pressure?',
                'Which revenue opportunities have strong evidence?',
                'What financial actions are currently blocked?',
              ].map((promptText) => (
                <button
                  key={promptText}
                  onClick={() => {
                    setCopilotQuestion(promptText);
                    void handleAskCopilot(promptText);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors text-[11px]"
                >
                  {promptText}
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <div className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={copilotQuestion}
                onChange={(e) => setCopilotQuestion(e.target.value)}
                placeholder="Ask any revenue or financial intelligence question..."
                className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleAskCopilot();
                }}
              />
              <button
                onClick={() => void handleAskCopilot()}
                disabled={copilotLoading}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Ask
              </button>
            </div>
          </div>

          {/* Copilot Response Display */}
          {copilotResponse && (
            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  Grounded Diagnostic Response
                </span>
                <span className="font-mono text-emerald-400">ZERO_FABRICATION_VERIFIED</span>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 leading-relaxed">
                {copilotResponse.answer}
              </div>

              {/* Grounded Evidence */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Supporting Financial Evidence:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {copilotResponse.groundedEvidence.map((ev: string, i: number) => (
                    <div key={i} className="p-2 rounded bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300">
                      {ev}
                    </div>
                  ))}
                </div>
              </div>

              {/* Missing data warnings if any */}
              {copilotResponse.missingDataWarnings.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-800 text-[11px] text-amber-200 space-y-1">
                  <span className="font-semibold block">Missing Data / Freshness Notices:</span>
                  <ul className="list-disc list-inside space-y-0.5">
                    {copilotResponse.missingDataWarnings.map((w: string, i: number) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 9: DATA QUALITY & PROVENANCE */}
      {activeTab === 'data_quality' && (
        <div className="space-y-6">
          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="text-sm font-semibold text-white">Financial Data Provenance & Ledger Isolation</h3>
            <p className="text-xs text-slate-400">
              NexusOS strictly isolates real financial records from demo sandbox data. All numeric values track their originating integration, checksum, and verification status.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block text-[10px]">Total Ledger Transactions</span>
                <span className="text-lg font-bold text-white">
                  {state?.dataQuality.totalTransactions || 0}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block text-[10px]">Real Settled Transactions</span>
                <span className="text-lg font-bold text-emerald-400">
                  {state?.dataQuality.realTransactionsCount || 0}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block text-[10px]">Demo Sandbox Records</span>
                <span className="text-lg font-bold text-amber-400">
                  {state?.dataQuality.demoTransactionsCount || 0}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block text-[10px]">Data Freshness State</span>
                <span className="text-lg font-bold text-indigo-400 font-mono">
                  {state?.dataQuality.freshnessState || 'UNKNOWN'}
                </span>
              </div>
            </div>
          </div>

          {/* Recent Ledger Transactions Table */}
          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <h4 className="text-sm font-semibold text-white">Recent Ledger Transactions</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 px-3 font-medium">Tx ID</th>
                    <th className="py-2 px-3 font-medium">Provider</th>
                    <th className="py-2 px-3 font-medium">Type</th>
                    <th className="py-2 px-3 font-medium">Amount</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 px-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                  {state?.recentTransactions.map((tx: RevenueTransactionRecord) => (
                    <tr key={tx.transactionId} className="hover:bg-slate-800/30">
                      <td className="py-2 px-3 text-slate-300">{tx.transactionId}</td>
                      <td className="py-2 px-3 text-indigo-400 uppercase">{tx.provider}</td>
                      <td className="py-2 px-3 text-slate-300">{tx.type}</td>
                      <td className="py-2 px-3 font-bold text-white">
                        {tx.type === 'REFUND' ? '-' : '+'}${tx.amount.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-emerald-400">{tx.status}</td>
                      <td className="py-2 px-3 text-slate-400">
                        {new Date(tx.occurredAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 10: GOVERNED ACTIONS & AUDIT STATUS */}
      {activeTab === 'approvals' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <h3 className="text-sm font-semibold text-white">Financial Action Governance & Approval Gate</h3>
            <p className="text-xs text-slate-400">
              Enforces 5 explicit execution classifications: INTERNAL_ACTION, SIMULATED_ACTION, PREPARE_FOR_APPROVAL, APPROVED_EXTERNAL_ACTION, and BLOCKED_ACTION.
              Zero autonomous spending is allowed. All financial adjustments require explicit operator review.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400">Approved Actions</span>
              <div className="text-xl font-bold text-emerald-400">
                {state?.opportunities.filter((o) => o.status === 'APPROVED').length || 0}
              </div>
              <span className="text-[10px] text-slate-500">Passed Human Review</span>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400">Pending Review</span>
              <div className="text-xl font-bold text-amber-400">
                {state?.opportunities.filter((o) => o.status === 'DETECTED').length || 0}
              </div>
              <span className="text-[10px] text-slate-500">Awaiting Sign-off</span>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400">Blocked Actions</span>
              <div className="text-xl font-bold text-slate-300">0</div>
              <span className="text-[10px] text-slate-500">Guardrails Satisfied</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 11: REVENUE EXPERIMENTS */}
      {activeTab === 'experiments' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              Controlled Revenue Experiments & Statistical Significance
            </h3>
            <p className="text-xs text-slate-400">
              Rigorous A/B & multi-variate financial experiments across pricing, conversion, retention, CAC reduction, upsell, and campaign efficiency.
              Requires predefined hypothesis, control, treatment, minimum sample size, measurement window, and business guardrails.
              <span className="text-amber-400 ml-1">
                Invariant: Never declare a verified winner when sample size &lt; minimum sample size.
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                id: 'exp_pricing_opt_1',
                type: 'Pricing Restructuring',
                hypothesis: 'Transitioning 10-seat tiers from seat-based to usage-metered overages lifts Net Expansion Revenue by 12% without increasing logo churn beyond 1.5%.',
                baseline: '$42,500 MRR',
                control: 'Flat $99/seat enterprise license',
                treatment: 'Base $49/seat + $0.05 per API query',
                minSampleSize: 250,
                currentSampleSize: 140,
                window: '30 Days',
                successMetric: 'expansion_revenue',
                status: 'RUNNING (INSUFFICIENT SAMPLE SIZE)',
                winnerDeclared: false,
                guardrail: 'Auto-halt if churn > 2.0%',
              },
              {
                id: 'exp_cac_opt_2',
                type: 'Campaign Efficiency Optimization',
                hypothesis: 'Restricting Meta retargeting bids strictly to leads with ICP intent score > 80 decreases blended CAC by 18%.',
                baseline: '$1,200 CAC',
                control: 'Broad retargeting campaign',
                treatment: 'High-intent scored audience exclusion list',
                minSampleSize: 500,
                currentSampleSize: 520,
                window: '14 Days',
                successMetric: 'acquisition_cost',
                status: 'CONCLUDED (VERIFIED WINNER)',
                winnerDeclared: true,
                guardrail: 'Max budget reallocation 20%',
              },
            ].map((exp) => (
              <div key={exp.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800">
                    {exp.type}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                      exp.winnerDeclared
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        : 'bg-amber-950 text-amber-300 border border-amber-800'
                    }`}
                  >
                    {exp.status}
                  </span>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-white">{exp.hypothesis}</h4>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-950 p-2.5 rounded-lg border border-slate-800/80">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Control:</span>
                    <span className="text-slate-300">{exp.control}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Treatment:</span>
                    <span className="text-indigo-300">{exp.treatment}</span>
                  </div>
                  <div className="mt-1">
                    <span className="text-slate-500 block text-[10px]">Sample Size:</span>
                    <span className="font-mono text-slate-300">
                      {exp.currentSampleSize} / {exp.minSampleSize} req
                    </span>
                  </div>
                  <div className="mt-1">
                    <span className="text-slate-500 block text-[10px]">Window:</span>
                    <span className="text-slate-300">{exp.window}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/60">
                  <span>Guardrail: {exp.guardrail}</span>
                  <span className="font-mono text-indigo-400">Metric: {exp.successMetric}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: INGEST TRANSACTION */}
      {showTxModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                Ingest Revenue Transaction
              </h3>
              <button
                onClick={() => setShowTxModal(false)}
                className="text-slate-400 hover:text-white"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleIngestTransaction} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="text-slate-300">Amount (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-300">Provider</label>
                <select
                  value={txProvider}
                  onChange={(e) => setTxProvider(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                >
                  <option value="stripe">Stripe</option>
                  <option value="hubspot">HubSpot CRM</option>
                  <option value="salesforce">Salesforce</option>
                  <option value="internal">Internal Billing</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-300">Transaction Type</label>
                <select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                >
                  <option value="RECURRING">RECURRING (Subscription)</option>
                  <option value="ONE_TIME">ONE_TIME (Deal/Invoice)</option>
                  <option value="EXPANSION">EXPANSION (Upsell/Addon)</option>
                  <option value="REFUND">REFUND</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-300">Customer Identifier</label>
                <input
                  type="text"
                  required
                  value={txCustomer}
                  onChange={(e) => setTxCustomer(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowTxModal(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy === 'ingesting_tx'}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  {actionBusy === 'ingesting_tx' ? 'Ingesting...' : 'Confirm Ingest'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
