import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  TrendingUp,
  XCircle,
} from 'lucide-react';

interface OperationsControlCenterViewProps {
  workspaceId: string;
  userRole?: string;
  userId?: string;
}

export const OperationsControlCenterView: React.FC<OperationsControlCenterViewProps> = ({
  workspaceId,
  userRole = 'admin',
  userId = 'usr_admin_default',
}) => {
  const [cpState, setCpState] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters required by Section 14
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [providerFilter, setProviderFilter] = useState<string>('');
  const [entityFilter, setEntityFilter] = useState<string>('');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('');
  const [agentFilter, setAgentFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [timeRangeFilter, setTimeRangeFilter] = useState<string>('24h');
  const [activeSubView, setActiveSubView] = useState<
    'overview' | 'events_signals' | 'rules' | 'approvals_executions' | 'copilot_experiments'
  >('overview');

  // New Rule form state
  const [ruleName, setRuleName] = useState<string>('High-Value Deal Stalled >= 14d');
  const [ruleEntity, setRuleEntity] = useState<string>('deal');
  const [ruleField, setRuleField] = useState<string>('daysInStage');
  const [ruleOperator, setRuleOperator] = useState<string>('GTE');
  const [ruleThreshold, setRuleThreshold] = useState<number>(14);
  const [ruleSeverity, setRuleSeverity] = useState<string>('HIGH');
  const [ruleCreateApproval, setRuleCreateApproval] = useState<boolean>(true);

  const buildHeaders = () => ({
    'Content-Type': 'application/json',
    'x-actor-role': userRole,
    'x-actor-user-id': userId,
  });

  const loadControlPlaneState = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const qs = new URLSearchParams({ workspaceId });
      if (severityFilter) qs.set('severity', severityFilter);
      if (providerFilter) qs.set('provider', providerFilter);
      if (entityFilter) qs.set('entity', entityFilter);
      if (eventTypeFilter) qs.set('eventType', eventTypeFilter);
      if (agentFilter) qs.set('agent', agentFilter);
      if (statusFilter) qs.set('status', statusFilter);

      const res = await fetch(`/api/control-plane/state?${qs.toString()}`, {
        headers: buildHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load Control Plane state');
      }
      setCpState(data);
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadControlPlaneState();
  }, [
    workspaceId,
    severityFilter,
    providerFilter,
    entityFilter,
    eventTypeFilter,
    agentFilter,
    statusFilter,
  ]);

  const handleRunMonitoringEvaluation = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/control-plane/evaluate', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          workspaceId,
          triggerType: 'MANUAL',
          respectCooldown: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Monitoring cycle failed');
      setStatusMessage(
        `Monitoring run ${data.monitoringRun.runId} completed (${data.monitoringRun.eventsProcessed} events, ${data.monitoringRun.signalsDetected} signals).`
      );
      await loadControlPlaneState();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    }
  };

  const handleIngestSampleLiveEvent = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/control-plane/events', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          workspaceId,
          integrationId: 'hubspot_crm',
          provider: 'hubspot',
          domainCategory: 'CRM',
          entityType: 'deal',
          entityId: `hs-deal-${Date.now().toString().slice(-4)}`,
          eventType: 'deal.stalled',
          payload: {
            dealName: 'Apex FinTech Enterprise Expansion',
            companyName: 'Apex FinTech Corp',
            stage: 'proposal',
            amountUsd: 125000,
            daysInStage: 18,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to ingest event');
      setStatusMessage(
        `Event ${data.event.eventId} processed -> ${data.signalsCreated.length} signal(s), ${data.opportunitiesCreated.length} opportunity estimate(s).`
      );
      await loadControlPlaneState();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    }
  };

  const handleReplayEvents = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/control-plane/replay', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          workspaceId,
          includeDeadLetteredOnly: false,
          limit: 10,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Replay failed');
      setStatusMessage(`Replayed ${data.replayedCount} business event(s).`);
      await loadControlPlaneState();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/control-plane/rules', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          workspaceId,
          name: ruleName,
          description: `IF ${ruleField} ${ruleOperator} ${ruleThreshold} THEN ${ruleSeverity} signal`,
          entityType: ruleEntity,
          conditions: [{ field: ruleField, operator: ruleOperator, value: Number(ruleThreshold) }],
          severity: ruleSeverity,
          createRecommendation: true,
          createApprovalRequest: ruleCreateApproval,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create rule');
      setStatusMessage(`Rule '${data.rule.name}' saved.`);
      await loadControlPlaneState();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    }
  };

  const handleApproveRequest = async (approvalId: string, autoExecute = true) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/control-plane/approvals/${approvalId}/approve`, {
        method: 'POST',
        headers: {
          ...buildHeaders(),
          'x-actor-role': 'reviewer',
          'x-actor-user-id': 'usr_reviewer_default',
        },
        body: JSON.stringify({
          workspaceId,
          notes: 'Approved in Real-Time Control Plane UI',
          autoExecuteOnApprove: autoExecute,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to approve request');
      setStatusMessage(
        `Approval ${approvalId} -> ${data.approval.status}${data.execution ? ` (Execution: ${data.execution.status})` : ''}`
      );
      await loadControlPlaneState();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    }
  };

  const handleRejectRequest = async (approvalId: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/control-plane/approvals/${approvalId}/reject`, {
        method: 'POST',
        headers: {
          ...buildHeaders(),
          'x-actor-role': 'reviewer',
          'x-actor-user-id': 'usr_reviewer_default',
        },
        body: JSON.stringify({
          workspaceId,
          notes: 'Rejected in Real-Time Control Plane UI',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reject request');
      setStatusMessage(`Approval ${approvalId} REJECTED.`);
      await loadControlPlaneState();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    }
  };

  const handleRollbackExecution = async (executionId: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/control-plane/executions/${executionId}/rollback`, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          workspaceId,
          reason: 'Compensating rollback triggered from Control Plane UI',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rollback execution');
      setStatusMessage(`Execution ${executionId} rolled back (${data.execution.status}).`);
      await loadControlPlaneState();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    }
  };

  const execSummary = cpState?.executiveSummary;
  const freshness = cpState?.freshness;
  const health = cpState?.health;
  const signals = cpState?.signals || [];
  const events = cpState?.events || [];
  const opportunities = cpState?.opportunities || [];
  const approvals = cpState?.approvals || [];
  const executions = cpState?.executions || [];
  const rules = cpState?.rules || [];
  const copilotBriefs = cpState?.copilotBriefs || [];
  const measurements = cpState?.measurements || [];
  const learnings = cpState?.learnings || [];
  const agentActivity = cpState?.agentActivity || [];
  const currentBlockers = cpState?.currentBlockers || [];
  const sreAlerts = cpState?.sreAlerts || [];

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header & Primary Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Phase 3.5</span>
            <span aria-hidden="true">·</span>
            <span>Workspace: {workspaceId.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span className="text-indigo-400 font-medium">
              {workspaceId === 'demo' ? 'DEMO DATA' : 'REAL DATA / DETERMINISTIC'}
            </span>
          </div>
          <h2 className="text-xl font-semibold text-white mt-1">
            Real-Time AI Business Operations Control Plane
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Continuous transformation: Live Business Data → Events → Signals → Insights → Decisions → Approvals → Governed Execution → Learning
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleRunMonitoringEvaluation}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white transition"
          >
            <Play className="w-3.5 h-3.5" />
            Evaluate All 12 Domains
          </button>
          <button
            onClick={handleIngestSampleLiveEvent}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            Ingest Event
          </button>
          <button
            onClick={handleReplayEvents}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            Replay Events
          </button>
          <button
            onClick={loadControlPlaneState}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-slate-900 border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Provenance Classification Legend (Section 14) */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-lg px-4 py-2.5">
        <span className="font-medium text-slate-300">Provenance Classifications:</span>
        <span>REAL DATA</span>
        <span aria-hidden="true">·</span>
        <span>DEMO DATA</span>
        <span aria-hidden="true">·</span>
        <span>AI GENERATED</span>
        <span aria-hidden="true">·</span>
        <span className="text-amber-300">ESTIMATE (All Opportunity Impacts)</span>
        <span aria-hidden="true">·</span>
        <span className="text-emerald-300">VERIFIED</span>
        <span aria-hidden="true">·</span>
        <span>NEEDS VERIFICATION</span>
        <span aria-hidden="true">·</span>
        <span className="text-indigo-300">DETERMINISTIC</span>
        <span aria-hidden="true">·</span>
        <span>SIMULATED</span>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-800/60 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/60 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Multi-Dimension Filter Bar (Section 14) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 bg-slate-900/60 border border-slate-800 rounded-lg p-3">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Severity</label>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-200"
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Provider</label>
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-200"
          >
            <option value="">All Providers</option>
            <option value="hubspot">HubSpot</option>
            <option value="salesforce">Salesforce</option>
            <option value="google_analytics_4">GA4</option>
            <option value="meta_ads">Meta Ads</option>
            <option value="google_ads">Google Ads</option>
            <option value="stripe">Stripe</option>
            <option value="slack">Slack</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Entity Type</label>
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-200"
          >
            <option value="">All Entities</option>
            <option value="customer">customer</option>
            <option value="lead">lead</option>
            <option value="deal">deal</option>
            <option value="campaign_metric">campaign_metric</option>
            <option value="website_metric">website_metric</option>
            <option value="payment">payment</option>
            <option value="task_item">task_item</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Event Type</label>
          <input
            type="text"
            placeholder="e.g. deal.stalled"
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value)}
            className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-200"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Owner Agent</label>
          <select
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-200"
          >
            <option value="">All 8 Agents</option>
            <option value="research">1. Research</option>
            <option value="product">2. Product</option>
            <option value="leads">3. Leads</option>
            <option value="content">4. Content</option>
            <option value="ads">5. Ads</option>
            <option value="sales">6. Sales</option>
            <option value="operations">7. Operations</option>
            <option value="auditor">8. Auditor</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-200"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="FAILED">FAILED</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Time Range</label>
          <select
            value={timeRangeFilter}
            onChange={(e) => setTimeRangeFilter(e.target.value)}
            className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-200"
          >
            <option value="1h">Last 1 Hour</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>
      </div>

      {/* Executive Real-Time Summary Strip (Section 15) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3.5">
          <div className="text-xs text-slate-400">Live Business Health</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-white mt-1">
            {execSummary?.currentBusinessHealth?.status || 'NO_DATA'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Score: {execSummary?.currentBusinessHealth?.score ?? 0}/100 · DETERMINISTIC
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3.5">
          <div className="text-xs text-slate-400">Active Signals & Alerts</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-white mt-1">
            {signals.length} Signals · {sreAlerts.length} Alerts
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {signals.filter((s: any) => s.severity === 'CRITICAL').length} Critical P0/P1
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3.5">
          <div className="text-xs text-slate-400">Opportunities (ESTIMATE)</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-amber-300 mt-1">
            {opportunities.length} Open
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Explicitly labelled ESTIMATE
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3.5">
          <div className="text-xs text-slate-400">Human Approvals Queue</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-indigo-300 mt-1">
            {approvals.filter((a: any) => a.status === 'PENDING').length} Pending
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Total: {approvals.length} · SoD Enforced
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3.5">
          <div className="text-xs text-slate-400">Governed Executions</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-emerald-300 mt-1">
            {executions.filter((e: any) => e.status === 'COMPLETED').length} Completed
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {executions.filter((e: any) => e.status === 'FAILED' || e.status === 'BLOCKED').length} Failed/Blocked
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3.5">
          <div className="text-xs text-slate-400">Data & Decision Freshness</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-white mt-1">
            {freshness?.overallFreshness || 'NO_DATA'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Integrations: {health?.integrationsSummary?.connected ?? 0} Connected
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/90 border border-slate-800 rounded-lg">
        {[
          { id: 'overview', label: '01. Executive Control & 8-Agent Matrix' },
          { id: 'events_signals', label: `02. Events (${events.length}) & Signals (${signals.length})` },
          { id: 'rules', label: `03. Business Rules Engine (${rules.length})` },
          { id: 'approvals_executions', label: `04. Approvals (${approvals.length}) & Executions (${executions.length})` },
          { id: 'copilot_experiments', label: `05. Real-Time Copilot & Learning (${learnings.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubView(tab.id as any)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium transition ${
              activeSubView === tab.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUBVIEW 1: OVERVIEW & 8-AGENT MATRIX */}
      {activeSubView === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Opportunities List */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  Detected Real-Time Opportunities (Impact = ESTIMATE)
                </h3>
                <span className="text-xs text-amber-300">ESTIMATE</span>
              </div>
              {opportunities.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No opportunities detected yet. Ingest a business event or run continuous monitoring.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto">
                  {opportunities.map((opp: any) => (
                    <div
                      key={opp.opportunityId}
                      className="border-b border-slate-800/80 pb-2.5 last:border-b-0"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>
                          {opp.opportunityType} · {opp.severity} · Agent: {opp.ownerAgent}
                        </span>
                        <span className="text-amber-300 font-mono tabular-nums">
                          ESTIMATE: ${Number(opp.estimatedImpact?.estimatedRevenueOrSavingsUsd || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-100 mt-0.5">{opp.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{opp.description}</div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Action Class: {opp.recommendedActionClass} · Freshness: {opp.freshness} · Confidence:{' '}
                        {Math.round(opp.confidence * 100)}%
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Current Blockers & Critical Alerts */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Current Operational Blockers & P0–P3 Alerts
              </h3>
              {currentBlockers.length === 0 && sreAlerts.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Zero active blockers or firing alerts in workspace '{workspaceId}'.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto">
                  {currentBlockers.map((b: any) => (
                    <div key={b.blockerId} className="border-b border-slate-800/80 pb-2">
                      <div className="text-xs text-amber-300 font-medium">{b.type}</div>
                      <div className="text-xs text-slate-200 mt-0.5">{b.title}</div>
                      <div className="text-[11px] text-slate-400">
                        Entity: {b.entity} · Provider: {b.provider}
                      </div>
                    </div>
                  ))}
                  {sreAlerts.slice(0, 6).map((a: any) => (
                    <div key={a.alertId} className="border-b border-slate-800/80 pb-2">
                      <div className="text-xs text-rose-300 font-medium">
                        {a.severity} · {a.subsystem}
                      </div>
                      <div className="text-xs text-slate-200 mt-0.5">{a.title}</div>
                      <div className="text-[11px] text-slate-400">{a.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 8-Agent Real-Time Integration Matrix (Section 13) */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-white mb-3">
              8-Agent Real-Time Operations Matrix (Autonomous External Writes = Strictly Blocked)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {agentActivity.map((ag: any) => (
                <div
                  key={ag.agentId}
                  className="bg-slate-950/70 border border-slate-800 rounded-md p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white capitalize">{ag.agentId} Agent</span>
                    <span className="text-slate-400">Gate: {ag.approvalGateStatus}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1.5 font-mono tabular-nums">
                    Signals: {ag.activeSignalsCount} · Opps: {ag.openOpportunitiesCount} · Rules: {ag.activeRulesCount}
                  </div>
                  <div className="text-[11px] text-emerald-400 mt-1">
                    Direct External Write: BLOCKED (Requires Human Approval)
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: EVENTS & SIGNALS */}
      {activeSubView === 'events_signals' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Real-Time Business Events ({events.length})
            </h3>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {events.map((ev: any) => (
                <div key={ev.eventId} className="border-b border-slate-800 pb-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>
                      {ev.domainCategory} · {ev.provider} · {ev.eventType}
                    </span>
                    <span className="font-mono tabular-nums">
                      {ev.status} · {ev.provenanceLabel}
                    </span>
                  </div>
                  <div className="text-slate-200 font-medium mt-0.5">
                    {ev.entityType}:{ev.entityId} (seq #{ev.sequenceNumber})
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                    trace={ev.traceId} · idemp={ev.idempotencyKey}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              20-Type Deterministic Real-Time Signals ({signals.length})
            </h3>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {signals.map((sig: any) => (
                <div key={sig.signalId} className="border-b border-slate-800 pb-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>
                      {sig.type} · {sig.severity} · Agent: {sig.ownerAgent}
                    </span>
                    <span className="font-mono tabular-nums">
                      {sig.freshness} · {sig.provenanceLabel}
                    </span>
                  </div>
                  <div className="text-slate-100 font-medium mt-0.5">{sig.title}</div>
                  <div className="text-slate-400 mt-0.5">{sig.deterministicReason}</div>
                  <div className="text-[11px] text-indigo-300 mt-0.5">
                    Next: {sig.recommendedNextEvaluation}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: BUSINESS RULES ENGINE */}
      {activeSubView === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateRule}
            className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3"
          >
            <h3 className="text-sm font-semibold text-white">Create Deterministic Business Rule</h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Rule Name</label>
              <input
                type="text"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Entity Type</label>
                <input
                  type="text"
                  value={ruleEntity}
                  onChange={(e) => setRuleEntity(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Metric Field</label>
                <input
                  type="text"
                  value={ruleField}
                  onChange={(e) => setRuleField(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Operator</label>
                <select
                  value={ruleOperator}
                  onChange={(e) => setRuleOperator(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="GTE">GTE (&gt;=)</option>
                  <option value="GT">GT (&gt;)</option>
                  <option value="LTE">LTE (&lt;=)</option>
                  <option value="LT">LT (&lt;)</option>
                  <option value="PCT_DECREASE_GTE">PCT_DECREASE_GTE</option>
                  <option value="PCT_INCREASE_GTE">PCT_INCREASE_GTE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Threshold</label>
                <input
                  type="number"
                  value={ruleThreshold}
                  onChange={(e) => setRuleThreshold(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Severity</label>
                <select
                  value={ruleSeverity}
                  onChange={(e) => setRuleSeverity(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={ruleCreateApproval}
                onChange={(e) => setRuleCreateApproval(e.target.checked)}
              />
              Automatically enqueue Human Approval Request when triggered
            </label>
            <button
              type="submit"
              className="w-full py-2 px-4 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white transition"
            >
              Save Business Rule
            </button>
          </form>

          <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Configured Deterministic Business Rules ({rules.length})
            </h3>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {rules.map((r: any) => (
                <div key={r.ruleId} className="border-b border-slate-800 pb-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>
                      {r.domainCategory} · Entity: {r.entityType} · Severity: {r.severity}
                    </span>
                    <span className="font-mono tabular-nums">
                      Triggers: {r.triggerCount} · Cooldown: {r.cooldownMinutes}m
                    </span>
                  </div>
                  <div className="text-slate-100 font-medium mt-0.5">{r.name}</div>
                  <div className="text-slate-400 mt-0.5">{r.description}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 4: APPROVALS & GOVERNED EXECUTIONS */}
      {activeSubView === 'approvals_executions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Human Approval Control Plane ({approvals.length})
            </h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {approvals.map((appr: any) => (
                <div key={appr.approvalId} className="border-b border-slate-800 pb-3 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>
                      {appr.provider} · {appr.actionClassification} · Status: {appr.status}
                    </span>
                    <span className="font-mono tabular-nums">Role: {appr.requiredRole}</span>
                  </div>
                  <div className="text-slate-100 font-medium mt-0.5">{appr.title}</div>
                  <div className="text-slate-400 mt-0.5">
                    Target: {appr.affectedEntityType}:{appr.affectedEntityId} · Rollback: {appr.rollbackStrategy}
                  </div>
                  {appr.status === 'PENDING' && (
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={() => handleApproveRequest(appr.approvalId, true)}
                        className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                      >
                        Approve & Execute
                      </button>
                      <button
                        onClick={() => handleRejectRequest(appr.approvalId)}
                        className="px-3 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-xs font-medium"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Governed Action Executions ({executions.length})
            </h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {executions.map((ex: any) => (
                <div key={ex.executionId} className="border-b border-slate-800 pb-3 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>
                      {ex.provider} · {ex.operation}
                    </span>
                    <span className="font-mono tabular-nums">
                      {ex.status} · Attempts: {ex.attempts}/{ex.maxAttempts}
                    </span>
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    Target: {ex.targetEntityType}:{ex.targetEntityId} ({ex.actionClassification})
                  </div>
                  {ex.errorMessage && (
                    <div className="text-rose-300 mt-0.5">Reason: {ex.errorMessage}</div>
                  )}
                  {ex.status === 'COMPLETED' && (
                    <button
                      onClick={() => handleRollbackExecution(ex.executionId)}
                      className="mt-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px]"
                    >
                      Trigger Compensating Rollback
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 5: REAL-TIME DECISION COPILOT & EXPERIMENT LEARNING */}
      {activeSubView === 'copilot_experiments' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Real-Time AI Decision Copilot (10-Point Evidence-Grounded Briefs)
            </h3>
            {copilotBriefs.length === 0 ? (
              <p className="text-xs text-slate-400">
                Ingest a signal-generating event to view the 10-point Decision Copilot brief.
              </p>
            ) : (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {copilotBriefs.map((cb: any) => (
                  <div key={cb.copilotId} className="border-b border-slate-800 pb-3 text-xs space-y-1">
                    <div className="text-indigo-300 font-medium">
                      1. What happened: {cb.whatHappened}
                    </div>
                    <div className="text-slate-300">
                      2. Evidence: {cb.supportingEvidence?.length || 0} verified item(s) · {cb.provenanceLabel}
                    </div>
                    <div className="text-slate-300">3. Why it matters: {cb.whyItMatters}</div>
                    <div className="text-slate-400">
                      4. Possible causes: {cb.possibleCauses?.join(' | ')}
                    </div>
                    <div className="text-slate-400">
                      5. Available actions:{' '}
                      {cb.availableActions?.map((a: any) => `${a.actionTitle} [${a.classification}]`).join('; ')}
                    </div>
                    <div className="text-slate-400">6. Risks: {cb.risks?.join('; ')}</div>
                    <div className="text-slate-400">7. Assumptions: {cb.assumptions?.join('; ')}</div>
                    <div className="text-amber-300">
                      8. Expected Outcome ({cb.expectedMeasurableOutcome?.classification}):{' '}
                      {cb.expectedMeasurableOutcome?.estimatedDeltaRange}
                    </div>
                    <div className="text-emerald-300">
                      9. Required Approval: Role={cb.requiredApproval?.requiredRole} (SoD={String(cb.requiredApproval?.separationOfDutiesEnforced)})
                    </div>
                    <div className="text-slate-300">
                      10. Recommended Experiment: {cb.recommendedExperiment?.hypothesis}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Experiment Measurements ({measurements.length}) & Business Learning ({learnings.length})
            </h3>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {learnings.map((l: any) => (
                <div key={l.learningId} className="border-b border-slate-800 pb-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>
                      {l.patternType} · {l.verificationStatus}
                    </span>
                    <span className="font-mono tabular-nums">{l.provenanceLabel}</span>
                  </div>
                  <div className="text-slate-100 font-medium mt-0.5">{l.title}</div>
                  <div className="text-slate-400 mt-0.5">{l.summary}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
