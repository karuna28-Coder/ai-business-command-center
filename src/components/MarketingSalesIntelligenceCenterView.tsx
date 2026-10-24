/**
 * PHASE 3.10 — AI MARKETING & SALES INTELLIGENCE CENTER VIEW
 *
 * Comprehensive Marketing & Sales Command Center:
 * - Topline Acquisition & Velocity KPI Cards
 * - 25 Deterministic Marketing & Sales Metrics with Zero-Denominator Safety
 * - Campaign Intelligence (CTR, CPC, Conversion, CAC, ROAS, ROI, Bottleneck Detection)
 * - Channel Intelligence across 8 Canonical Channels (Multi-Dimensional Evidence)
 * - Transparent Multi-Model Attribution Engine (First Touch, Last Touch, Linear, Position-Based, Deterministic)
 * - Lead Intelligence & Qualification Movement Tracking
 * - Sales Pipeline Velocity & Opportunity Aging
 * - 8-Stage Acquisition Funnel with Automated Bottleneck Identification
 * - Categorized Marketing/Sales Opportunities (Strictly Marked ESTIMATE)
 * - Controlled Experiments with Statistical Sample Size Verification
 * - 8-Agent Contracts & Auditor Verification Sign-Off
 * - Grounded AI Marketing & Sales Copilot
 * - Governed Action Approval Workflow
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  Compass,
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
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import type {
  AttributionModelType,
  AttributionRecord,
  CampaignRecord,
  ChannelPerformanceRecord,
  FunnelStageAnalysis,
  LeadRecord,
  MarketingExperimentRecord,
  MarketingMetricName,
  MarketingMetricValue,
  MarketingOpportunityRecord,
  MarketingSalesState,
  SalesDealRecord,
} from '../marketing/marketingTypes';

interface MarketingCenterProps {
  readonly workspaceId?: string;
}

export const MarketingSalesIntelligenceCenterView: React.FC<MarketingCenterProps> = ({
  workspaceId = 'real',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    | 'overview'
    | 'campaigns'
    | 'channels'
    | 'attribution'
    | 'leads'
    | 'pipeline'
    | 'funnel'
    | 'opportunities'
    | 'experiments'
    | 'governance'
    | 'copilot'
  >('overview');

  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<MarketingSalesState | null>(null);
  const [selectedAttributionModel, setSelectedAttributionModel] =
    useState<AttributionModelType>('last_touch');
  const [attributionRecords, setAttributionRecords] = useState<AttributionRecord[]>([]);

  // Copilot State
  const [copilotQuestion, setCopilotQuestion] = useState('');
  const [copilotAnswer, setCopilotAnswer] = useState<string | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  // Approval Feedback State
  const [approvingOppId, setApprovingOppId] = useState<string | null>(null);
  const [approvalMessage, setApprovalMessage] = useState<string | null>(null);

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/marketing-intelligence/state?workspaceId=${workspaceId}`);
      if (res.ok) {
        const data = await res.json();
        setState(data.state);
      }
    } catch (err) {
      console.error('Failed to load marketing intelligence state:', err);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  const fetchAttribution = useCallback(async (model: AttributionModelType) => {
    try {
      const res = await fetch(
        `/api/marketing-intelligence/attribution?workspaceId=${workspaceId}&model=${model}`
      );
      if (res.ok) {
        const data = await res.json();
        setAttributionRecords(data.attributions || []);
      }
    } catch (err) {
      console.error('Failed to load attribution:', err);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  useEffect(() => {
    if (activeSubTab === 'attribution') {
      fetchAttribution(selectedAttributionModel);
    }
  }, [activeSubTab, selectedAttributionModel, fetchAttribution]);

  const handleAskCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!copilotQuestion.trim()) return;
    setCopilotLoading(true);
    try {
      const res = await fetch('/api/marketing-intelligence/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          question: copilotQuestion,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCopilotAnswer(data.response?.answer || 'No answer returned.');
      }
    } catch (err) {
      setCopilotAnswer('Error processing question via marketing copilot.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleApproveOpportunity = async (oppId: string) => {
    setApprovingOppId(oppId);
    try {
      const res = await fetch('/api/marketing-intelligence/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          opportunityId: oppId,
          notes: 'Approved via Marketing & Sales Command Center',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setApprovalMessage(`Opportunity approved! Action ID: ${data.action?.actionId}`);
        await fetchState();
      } else {
        const err = await res.json();
        setApprovalMessage(`Approval blocked: ${err.error || 'Permission denied'}`);
      }
    } catch (err) {
      setApprovalMessage('Network error approving opportunity.');
    } finally {
      setApprovingOppId(null);
      setTimeout(() => setApprovalMessage(null), 5000);
    }
  };

  const metrics = state?.summaryMetrics;

  return (
    <div className="space-y-6">
      {/* Top Banner / Workspace Provenance */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                Marketing & Sales Intelligence Engine
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                  Phase 3.10
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Customer acquisition, multi-channel attribution, sales pipeline velocity, and revenue attribution
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs">
            <span className="text-slate-400">Workspace:</span>
            <span
              className={`font-semibold ${
                workspaceId === 'demo' ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              {workspaceId.toUpperCase()}
            </span>
          </div>

          <button
            onClick={fetchState}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition border border-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {approvalMessage && (
        <div className="p-3 bg-indigo-950/50 border border-indigo-500/30 rounded-lg text-xs text-indigo-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-indigo-400" />
            {approvalMessage}
          </div>
          <button
            onClick={() => setApprovalMessage(null)}
            className="text-slate-400 hover:text-slate-200 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Topline KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Total Leads</span>
          <div className="text-lg font-bold text-slate-100 mt-1">
            {metrics?.lead_count?.value ?? 0}
          </div>
          <div className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
            <Users className="w-2.5 h-2.5" />
            {metrics?.qualified_lead_count?.value ?? 0} MQL/SQL
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Opportunities</span>
          <div className="text-lg font-bold text-slate-100 mt-1">
            {metrics?.opportunity_count?.value ?? 0}
          </div>
          <div className="text-[10px] text-indigo-400 flex items-center gap-1 mt-0.5">
            <Target className="w-2.5 h-2.5" />
            Active pipeline
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Pipeline Value</span>
          <div className="text-lg font-bold text-slate-100 mt-1">
            ${(metrics?.pipeline_value?.value ?? 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-cyan-400 flex items-center gap-1 mt-0.5">
            <DollarSign className="w-2.5 h-2.5" />
            Velocity: ${(metrics?.pipeline_velocity?.value ?? 0).toLocaleString()}/day
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Win Rate</span>
          <div className="text-lg font-bold text-slate-100 mt-1">
            {metrics?.win_rate?.value ?? 0}%
          </div>
          <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
            <Clock className="w-2.5 h-2.5" />
            Cycle: {metrics?.sales_cycle?.value ?? 0} days
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Blended CAC</span>
          <div className="text-lg font-bold text-slate-100 mt-1">
            ${(metrics?.customer_acquisition_cost?.value ?? 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
            CPL: ${(metrics?.cost_per_lead?.value ?? 0).toLocaleString()}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Blended ROAS</span>
          <div className="text-lg font-bold text-emerald-400 mt-1">
            {metrics?.return_on_ad_spend?.value ?? 0}x
          </div>
          <div className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
            ROI: {metrics?.marketing_roi?.value ?? 0}%
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Lead → Cust Rate</span>
          <div className="text-lg font-bold text-slate-100 mt-1">
            {metrics?.lead_to_customer_rate?.value ?? 0}%
          </div>
          <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
            MQL: {metrics?.lead_to_qualified_rate?.value ?? 0}%
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <span className="text-[10px] uppercase font-semibold text-slate-400">Attributed Rev</span>
          <div className="text-lg font-bold text-indigo-400 mt-1">
            ${(metrics?.attributed_revenue?.value ?? 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-indigo-400 flex items-center gap-1 mt-0.5">
            Per Lead: ${(metrics?.revenue_per_lead?.value ?? 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-800 pb-2">
        {[
          { id: 'overview', label: 'KPI Matrix (25 Metrics)', icon: BarChart3 },
          { id: 'campaigns', label: 'Campaigns', icon: LineChart },
          { id: 'channels', label: 'Channels (8)', icon: Compass },
          { id: 'attribution', label: 'Attribution Engine', icon: Scale },
          { id: 'leads', label: 'Lead Intelligence', icon: Users },
          { id: 'pipeline', label: 'Sales Pipeline', icon: DollarSign },
          { id: 'funnel', label: 'Acquisition Funnel', icon: Filter },
          { id: 'opportunities', label: 'Opportunities & Decisions', icon: Sparkles },
          { id: 'experiments', label: 'Experiments', icon: Play },
          { id: 'governance', label: '8-Agent & Auditor', icon: ShieldCheck },
          { id: 'copilot', label: 'AI Marketing Copilot', icon: Bot },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & 25 METRICS */}
      {activeSubTab === 'overview' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-400" />
              Deterministic Marketing & Sales Metric Ledger (25 Canonical Metrics)
            </h3>
            <span className="text-xs text-slate-400">
              Zero-Denominator Protected • Multi-Touch Provenance
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {metrics &&
              Object.entries(metrics).map(([key, item]) => {
                const metric = item as MarketingMetricValue;
                return (
                  <div
                    key={key}
                    className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-medium">{metric.label}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                          metric.trend === 'UP'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : metric.trend === 'DOWN'
                            ? 'bg-rose-500/10 text-rose-400'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {metric.trend}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between">
                      <span className="text-xl font-bold text-slate-100">
                        {metric.unit === 'USD'
                          ? `$${metric.value.toLocaleString()}`
                          : metric.unit === 'PERCENT'
                          ? `${metric.value}%`
                          : metric.unit === 'RATIO'
                          ? `${metric.value}x`
                          : metric.unit === 'DAYS'
                          ? `${metric.value} days`
                          : metric.value.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-500">{metric.timeWindow} window</span>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
                      <span>Conf: {(metric.confidence * 100).toFixed(0)}%</span>
                      <span className="truncate max-w-[140px] text-slate-500">
                        {metric.provenance.classification}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 2: CAMPAIGNS */}
      {activeSubTab === 'campaigns' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <LineChart className="w-4 h-4 text-indigo-400" />
              Active Campaigns & Unit Economics
            </h3>
            <span className="text-xs text-slate-400">
              {state?.campaigns?.length || 0} Campaigns Tracked
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3">Campaign</th>
                  <th className="p-3">Channel</th>
                  <th className="p-3">Spend</th>
                  <th className="p-3">Impressions / Clicks</th>
                  <th className="p-3">CTR / CPC</th>
                  <th className="p-3">Leads / Cust</th>
                  <th className="p-3">CAC</th>
                  <th className="p-3">Revenue / ROAS</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {state?.campaigns?.map((camp: CampaignRecord) => (
                  <tr key={camp.campaignId} className="hover:bg-slate-800/40">
                    <td className="p-3">
                      <div className="font-semibold text-slate-100">{camp.name}</div>
                      <div className="text-[10px] text-slate-500">{camp.campaignId}</div>
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] uppercase">
                        {camp.channel}
                      </span>
                    </td>
                    <td className="p-3 font-medium">${camp.spendUsd.toLocaleString()}</td>
                    <td className="p-3">
                      {camp.impressions.toLocaleString()} / {camp.clicks.toLocaleString()}
                    </td>
                    <td className="p-3">
                      {camp.ctrPercent}% / ${camp.cpcUsd}
                    </td>
                    <td className="p-3">
                      {camp.leadsCount} / {camp.customersCount}
                    </td>
                    <td className="p-3">${camp.cacUsd.toLocaleString()}</td>
                    <td className="p-3">
                      <div className="font-semibold text-indigo-400">
                        ${camp.revenueUsd.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-emerald-400">{camp.roas}x ROAS</div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          camp.performanceStatus === 'high_performing'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : camp.performanceStatus === 'underperforming'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {camp.performanceStatus.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CHANNELS */}
      {activeSubTab === 'channels' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Compass className="w-4 h-4 text-indigo-400" />
              Multi-Dimensional Channel Performance (8 Canonical Channels)
            </h3>
            <span className="text-xs text-slate-400">Evidence-Grounded Cross Comparison</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {state?.channels?.map((ch: ChannelPerformanceRecord) => (
              <div
                key={ch.channel}
                className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-100 uppercase tracking-wide">
                    {ch.channel.replace('_', ' ')}
                  </span>
                  <span className="text-xs font-bold text-emerald-400">{ch.roiPercent}% ROI</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-800">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Leads</span>
                    <span className="font-bold text-slate-200">{ch.leadVolume}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Customers</span>
                    <span className="font-bold text-slate-200">{ch.customers}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Spend</span>
                    <span className="font-bold text-slate-200">${ch.spendUsd.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Revenue</span>
                    <span className="font-bold text-indigo-400">
                      ${ch.revenueUsd.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">CAC</span>
                    <span className="font-bold text-slate-200">${ch.cacUsd.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Pipeline Value</span>
                    <span className="font-bold text-cyan-400">
                      ${ch.pipelineValueUsd.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80 text-[10px] text-slate-500 flex justify-between">
                  <span>Conv: {ch.conversionRatePercent}%</span>
                  <span>Provenance: {ch.provenance.classification}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ATTRIBUTION ENGINE */}
      {activeSubTab === 'attribution' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <Scale className="w-4 h-4 text-indigo-400" />
                Transparent Multi-Model Attribution Engine
              </h3>
              <p className="text-xs text-slate-400">
                Compare models without fabricated touchpoints or hidden assumptions
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Attribution Model:</span>
              <select
                value={selectedAttributionModel}
                onChange={(e) => setSelectedAttributionModel(e.target.value as any)}
                className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-indigo-500"
              >
                <option value="first_touch">First Touch</option>
                <option value="last_touch">Last Touch</option>
                <option value="linear">Linear</option>
                <option value="position_based">Position Based (40/40/20)</option>
                <option value="deterministic_source">Deterministic Source</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3">Attribution ID</th>
                  <th className="p-3">Channel</th>
                  <th className="p-3">Model</th>
                  <th className="p-3">Touchpoints</th>
                  <th className="p-3">Attributed Revenue</th>
                  <th className="p-3">Confidence</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Assumptions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {(attributionRecords.length > 0 ? attributionRecords : state?.attributions || []).map(
                  (att: AttributionRecord) => (
                    <tr key={att.attributionId} className="hover:bg-slate-800/40">
                      <td className="p-3 font-mono text-slate-400 text-[10px]">{att.attributionId}</td>
                      <td className="p-3 font-medium text-slate-100 uppercase">{att.channel}</td>
                      <td className="p-3 text-slate-300">{att.attributionModel}</td>
                      <td className="p-3">{att.totalTouchpoints}</td>
                      <td className="p-3 font-bold text-indigo-400">
                        ${att.attributedRevenueUsd.toLocaleString()}
                      </td>
                      <td className="p-3">{(att.confidence * 100).toFixed(0)}%</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            att.status === 'COMPLETE'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-amber-500/10 text-amber-400'
                          }`}
                        >
                          {att.status}
                        </span>
                      </td>
                      <td className="p-3 text-[10px] text-slate-500 max-w-xs truncate">
                        {att.assumptions.join('; ')}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: LEAD INTELLIGENCE */}
      {activeSubTab === 'leads' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-400" />
              Lead Intelligence & Qualification Pipeline
            </h3>
            <span className="text-xs text-slate-400">{state?.leads?.length || 0} Leads Tracked</span>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3">Lead Name</th>
                  <th className="p-3">Company</th>
                  <th className="p-3">Source Channel</th>
                  <th className="p-3">Lead Score</th>
                  <th className="p-3">Qualification</th>
                  <th className="p-3">Engagement</th>
                  <th className="p-3">Conversion Likelihood</th>
                  <th className="p-3">Aging (Days)</th>
                  <th className="p-3">Follow-up</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {state?.leads?.map((lead: LeadRecord) => (
                  <tr key={lead.leadId} className="hover:bg-slate-800/40">
                    <td className="p-3">
                      <div className="font-semibold text-slate-100">{lead.name}</div>
                      <div className="text-[10px] text-slate-500">{lead.email}</div>
                    </td>
                    <td className="p-3 font-medium text-slate-200">{lead.company}</td>
                    <td className="p-3 uppercase text-slate-400 text-[10px]">{lead.sourceChannel}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-100">{lead.leadScore}</span>
                        <div className="w-12 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-indigo-500 h-full rounded-full"
                            style={{ width: `${lead.leadScore}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          lead.qualificationStatus === 'SQL'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : lead.qualificationStatus === 'MQL'
                            ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {lead.qualificationStatus}
                      </span>
                    </td>
                    <td className="p-3">{lead.engagementScore}%</td>
                    <td className="p-3 font-semibold text-emerald-400">
                      {lead.conversionLikelihoodPercent}%
                    </td>
                    <td className="p-3">{lead.daysAging} days</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          lead.followUpStatus === 'STALLED'
                            ? 'bg-rose-500/10 text-rose-400'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {lead.followUpStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: SALES PIPELINE */}
      {activeSubTab === 'pipeline' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-indigo-400" />
              Sales Deals & Stage Bottlenecks
            </h3>
            <span className="text-xs text-slate-400">{state?.pipeline?.length || 0} Deals In Flight</span>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3">Deal Name</th>
                  <th className="p-3">Company</th>
                  <th className="p-3">Stage</th>
                  <th className="p-3">Deal Value</th>
                  <th className="p-3">Win Prob</th>
                  <th className="p-3">Expected Revenue</th>
                  <th className="p-3">Days in Stage</th>
                  <th className="p-3">Assigned Rep</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {state?.pipeline?.map((deal: SalesDealRecord) => (
                  <tr key={deal.dealId} className="hover:bg-slate-800/40">
                    <td className="p-3 font-semibold text-slate-100">{deal.dealName}</td>
                    <td className="p-3 text-slate-300">{deal.companyName}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] uppercase">
                        {deal.stage.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-3 font-bold text-slate-100">
                      ${deal.valueUsd.toLocaleString()}
                    </td>
                    <td className="p-3">{deal.winProbabilityPercent}%</td>
                    <td className="p-3 font-semibold text-emerald-400">
                      ${deal.expectedRevenueUsd.toLocaleString()}
                    </td>
                    <td className="p-3">{deal.daysInStage} days</td>
                    <td className="p-3 text-slate-400">{deal.assignedRep}</td>
                    <td className="p-3">
                      {deal.isStalled ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1">
                          <AlertTriangle className="w-2.5 h-2.5" /> STALLED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400">
                          ON TRACK
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: ACQUISITION FUNNEL */}
      {activeSubTab === 'funnel' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Filter className="w-4 h-4 text-indigo-400" />
              Complete 8-Stage Acquisition Funnel
            </h3>
            <span className="text-xs text-slate-400">
              Campaign → Impression → Click → Lead → MQL → Opp → Customer → Revenue
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-8 gap-2">
            {state?.funnel?.map((step: FunnelStageAnalysis, index: number) => (
              <div
                key={step.stage}
                className={`p-3 rounded-xl border flex flex-col justify-between ${
                  step.isBottleneck
                    ? 'bg-rose-950/20 border-rose-500/30'
                    : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>Stage {index + 1}</span>
                    {step.isBottleneck && (
                      <span className="text-rose-400 font-bold flex items-center gap-0.5">
                        <AlertTriangle className="w-2.5 h-2.5" /> BOTTLENECK
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-xs text-slate-100 mt-1">{step.stage}</h4>
                  <div className="text-base font-extrabold text-slate-100 mt-1">
                    {step.count.toLocaleString()}
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-800/80 text-[10px] space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Drop-off:</span>
                    <span className="text-rose-400 font-semibold">{step.dropOffRatePercent}%</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Conv Rate:</span>
                    <span className="text-emerald-400 font-semibold">
                      {step.stageConversionRatePercent}%
                    </span>
                  </div>
                  {step.primaryFrictionReason && (
                    <div className="text-[9px] text-slate-500 italic mt-1">
                      {step.primaryFrictionReason}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 8: OPPORTUNITIES & DECISION BRIDGE */}
      {activeSubTab === 'opportunities' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              Marketing & Sales Opportunities (Strictly Marked ESTIMATE)
            </h3>
            <span className="text-xs text-slate-400">
              Governed Bridge to DecisionEngine (Phase 3.3)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state?.opportunities?.map((opp: MarketingOpportunityRecord) => (
              <div
                key={opp.opportunityId}
                className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {opp.category.replace(/_/g, ' ')}
                    </span>
                    <h4 className="text-sm font-bold text-slate-100 mt-1.5">{opp.title}</h4>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                      opp.status === 'APPROVED'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {opp.status}
                  </span>
                </div>

                <p className="text-xs text-slate-400">{opp.description}</p>

                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800/80 text-xs flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Expected Impact</span>
                    <span className="font-bold text-emerald-400">
                      +${opp.expectedImpactEstimate.estimatedDeltaUsd.toLocaleString()} (
                      <span className="text-[10px] text-amber-400 font-normal">ESTIMATE ONLY</span>)
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 block">Cost / Effort</span>
                    <span className="text-slate-300">
                      ${opp.costUsd} • {opp.effortHours}h
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] uppercase text-slate-500 font-semibold">Evidence:</span>
                  <ul className="text-xs text-slate-400 list-disc list-inside space-y-0.5">
                    {opp.evidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500 text-[10px]">
                    Time to impact: {opp.timeToImpactDays} days • Risk: {opp.riskLevel}
                  </span>

                  {opp.status !== 'APPROVED' ? (
                    <button
                      onClick={() => handleApproveOpportunity(opp.opportunityId)}
                      disabled={approvingOppId === opp.opportunityId}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium transition text-xs shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {approvingOppId === opp.opportunityId ? 'Approving...' : 'Approve Action'}
                    </button>
                  ) : (
                    <span className="text-emerald-400 text-xs flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 9: EXPERIMENTS */}
      {activeSubTab === 'experiments' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Play className="w-4 h-4 text-indigo-400" />
              Controlled Marketing Experiments & Statistical Guardrails
            </h3>
            <span className="text-xs text-slate-400">
              Never declares winner below minimum sample size
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state?.experiments?.map((exp: MarketingExperimentRecord) => {
              const progress = Math.min(
                100,
                Math.round((exp.currentSampleSize / exp.minimumSampleSize) * 100)
              );
              return (
                <div
                  key={exp.experimentId}
                  className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {exp.type.replace(/_/g, ' ')}
                      </span>
                      <h4 className="text-sm font-bold text-slate-100 mt-1">{exp.hypothesis}</h4>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                        exp.status === 'CONCLUDED'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-indigo-500/10 text-indigo-400'
                      }`}
                    >
                      {exp.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Control</span>
                      <span className="text-slate-300 font-medium">{exp.control}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Treatment</span>
                      <span className="text-indigo-400 font-medium">{exp.treatment}</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                      <span>Statistical Sample Size Progress</span>
                      <span>
                        {exp.currentSampleSize} / {exp.minimumSampleSize} ({progress}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          progress >= 100 ? 'bg-emerald-500' : 'bg-indigo-500'
                        }`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                    <span>Success Metric: {exp.successMetric}</span>
                    <span>
                      Winner: {exp.winnerDeclared ? (exp.verifiedWinner ? 'Verified Winner' : 'Unverified') : 'None'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 10: GOVERNANCE & 8-AGENT CONTRACTS */}
      {activeSubTab === 'governance' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              8-Agent Governance Matrix & Quality/Feasibility Sign-Off
            </h3>
            <span className="text-xs text-slate-400">Strict Separation of Duties</span>
          </div>

          {state?.auditorVerdict && (
            <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <span className="font-bold text-sm text-emerald-300">
                    Quality & Feasibility Auditor Verification: VERIFIED
                  </span>
                </div>
                <span className="text-[10px] text-slate-400">
                  Signed: {new Date(state.auditorVerdict.signedAt).toLocaleDateString()}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Auditor verifies calculations are mathematically sound, zero-fabrication guarantees are enforced, all projected impacts remain strictly flagged as ESTIMATE, and autonomous financial actions are quarantined behind human approval.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {state?.agentContracts?.map((contract) => (
              <div
                key={contract.agentId}
                className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-100">{contract.roleName}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                    {contract.agentId}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{contract.responsibility}</p>
                <div className="pt-2 border-t border-slate-800/80 text-[10px] space-y-1">
                  <div className="text-indigo-400">
                    <span className="text-slate-500">Metric:</span> {contract.primaryMetric}
                  </div>
                  <div className="text-slate-500">
                    <span className="text-slate-400">Guardrail:</span> {contract.safetyGuardrail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 11: AI MARKETING COPILOT */}
      {activeSubTab === 'copilot' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Bot className="w-4 h-4 text-indigo-400" />
              Grounded AI Marketing & Sales Copilot
            </h3>
            <span className="text-xs text-slate-400">
              Answers strictly grounded in observed marketing state
            </span>
          </div>

          <form onSubmit={handleAskCopilot} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={copilotQuestion}
                onChange={(e) => setCopilotQuestion(e.target.value)}
                placeholder="Ask about CAC, ROAS, funnel drop-offs, lead quality, or pipeline velocity..."
                className="flex-1 bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-xl px-4 py-2.5 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={copilotLoading}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition"
              >
                <Send className="w-3.5 h-3.5" />
                {copilotLoading ? 'Analyzing...' : 'Ask'}
              </button>
            </div>
          </form>

          {copilotAnswer && (
            <div className="p-4 bg-slate-900 border border-indigo-500/30 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold">
                <Bot className="w-4 h-4" />
                Copilot Analysis
              </div>
              <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                {copilotAnswer}
              </p>
            </div>
          )}

          <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl text-xs text-slate-400 space-y-1">
            <span className="font-semibold text-slate-300 block">Suggested Questions:</span>
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                'Which acquisition channels produce the highest ROI?',
                'Where is the largest bottleneck in our acquisition funnel?',
                'How is our sales pipeline velocity trending this month?',
                'What is our current blended CAC vs LTV ratio?',
              ].map((q, i) => (
                <button
                  key={i}
                  onClick={() => setCopilotQuestion(q)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[10px] transition text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
