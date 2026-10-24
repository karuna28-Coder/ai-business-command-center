/**
 * PHASE 3.2 — AI BUSINESS EXECUTION & EXPERIMENT LOOP PANEL
 *
 * Interactive command-center UI for the controlled execution loop:
 * Opportunity -> Recommendation -> Human Approval -> Execution Plan -> Experiment
 * -> Measurement -> Result -> Evaluation -> Business Memory
 *
 * Strictly enforces:
 * - Expected impact ranges are explicitly labeled "ESTIMATE RANGE ONLY — NOT ACTUAL RESULT"
 * - Unapproved recommendations cannot generate execution plans
 * - Unmeasured experiments display "AWAITING_MEASUREMENT" (zero fabricated revenue/ROI/conversions)
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  Lightbulb,
  Play,
  RefreshCw,
  ShieldCheck,
  Target,
  XCircle,
} from 'lucide-react';

interface Props {
  workspaceId: string;
  role: 'admin' | 'operator' | 'reviewer' | 'viewer';
}

export const ExecutionExperimentLoopPanel: React.FC<Props> = ({ workspaceId, role }) => {
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [measurementValue, setMeasurementValue] = useState<string>('24.5');
  const [measurementSampleSize, setMeasurementSampleSize] = useState<string>('120');

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/execution/summary?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          headers: { 'x-actor-role': role },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load execution loop summary');
      }
      setSummary(data);
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [workspaceId, role]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  const handleDetectOpportunities = async () => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await fetch('/api/execution/opportunities/detect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-role': role,
        },
        body: JSON.stringify({ workspaceId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to detect opportunities');
      setActionMessage(
        `Detected ${data.detectedCount} evidence-backed opportunity(ies) in '${workspaceId}'`
      );
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateManualOpportunity = async () => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await fetch('/api/execution/opportunities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-role': role,
        },
        body: JSON.stringify({
          workspaceId,
          title: 'Enterprise Onboarding Activation Funnel Optimization',
          description:
            'Verified cohort drop-off between technical workspace provisioning and first workflow execution.',
          category: 'CONVERSION',
          evidence: [
            {
              entityType: 'analytics_metric',
              metricOrField: 'onboarding_completion_rate_pct',
              observedValue: 18.0,
              thresholdOrBenchmark: 30.0,
              summary: 'Observed 18.0% activation completion vs 30.0% target benchmark',
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create opportunity');
      setActionMessage(`Created opportunity '${data.opportunity.title}'`);
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleGenerateRecommendation = async (opportunityId: string) => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await fetch('/api/execution/recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-role': role,
        },
        body: JSON.stringify({ workspaceId, opportunityId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate recommendation');
      setActionMessage(
        `Generated recommendation '${data.recommendation.recommendationId}' (Pending Human Approval)`
      );
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDecideRecommendation = async (
    recommendationId: string,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const endpoint =
        decision === 'APPROVED'
          ? `/api/execution/recommendations/${encodeURIComponent(recommendationId)}/approve`
          : `/api/execution/recommendations/${encodeURIComponent(recommendationId)}/reject`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-role': role,
        },
        body: JSON.stringify({
          workspaceId,
          notes: `${decision} via Execution Command Center by role '${role}'`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to ${decision} recommendation`);
      setActionMessage(`Recommendation '${recommendationId}' ${decision}`);
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreatePlan = async (recommendationId: string) => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await fetch('/api/execution/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-role': role,
        },
        body: JSON.stringify({ workspaceId, recommendationId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create execution plan');
      setActionMessage(`Created execution plan '${data.plan.planId}'`);
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleExecutePlan = async (planId: string) => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await fetch(
        `/api/execution/plans/${encodeURIComponent(planId)}/execute`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-actor-role': role,
          },
          body: JSON.stringify({ workspaceId }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to execute plan');
      setActionMessage(`Executed plan '${planId}' — status: ${data.plan.status}`);
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateExperiment = async (planId: string) => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await fetch('/api/execution/experiments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-role': role,
        },
        body: JSON.stringify({ workspaceId, planId, minimumSampleSize: 50 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create experiment');
      setActionMessage(
        `Launched experiment '${data.experiment.experimentId}' (Awaiting Real Measurement)`
      );
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleMeasureExperiment = async (experimentId: string) => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await fetch(
        `/api/execution/experiments/${encodeURIComponent(experimentId)}/measure`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-actor-role': role,
          },
          body: JSON.stringify({
            workspaceId,
            observedValue: Number(measurementValue),
            sampleSize: Number(measurementSampleSize),
            sourceType: workspaceId === 'demo' ? 'SIMULATED_DEMO' : 'MANUAL_OBSERVATION',
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record measurement');
      setActionMessage(`Recorded measurement for experiment '${experimentId}'`);
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleEvaluateExperiment = async (experimentId: string) => {
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await fetch(
        `/api/execution/experiments/${encodeURIComponent(experimentId)}/evaluate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-actor-role': role,
          },
          body: JSON.stringify({ workspaceId, promoteToMemory: true }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to evaluate experiment');
      setActionMessage(
        `Evaluated experiment '${experimentId}': ${data.outcome.result.verdict} (Score: ${data.outcome.evaluation.overallScore}/100)`
      );
      await fetchSummary();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const opportunities = summary?.opportunities || [];
  const recommendations = summary?.recommendations || [];
  const plans = summary?.plans || [];
  const experiments = summary?.experiments || [];
  const outcomes = summary?.outcomes || [];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-indigo-400">
            <FlaskConical className="w-4 h-4" />
            Phase 3.2 — Governed AI Business Execution & Experiment Loop
          </div>
          <h3 className="text-lg font-semibold text-white mt-1">
            Opportunity → Recommendation → Approval → Plan → Experiment → Measurement → Memory
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Zero fabricated results: expected impacts are labeled as estimates, and experiment
            verdicts require recorded post-intervention measurements.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDetectOpportunities}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition"
          >
            <Target className="w-3.5 h-3.5" />
            Detect From Verified Evidence
          </button>
          <button
            onClick={handleCreateManualOpportunity}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            Log Evidence Opportunity
          </button>
          <button
            onClick={() => void fetchSummary()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {[
          { label: 'Opportunities', value: summary?.counts?.opportunities ?? 0 },
          { label: 'Recommendations', value: summary?.counts?.recommendations ?? 0 },
          { label: 'Pending Approvals', value: summary?.counts?.pendingApprovals ?? 0 },
          { label: 'Approved Plans', value: summary?.counts?.approvedPlans ?? 0 },
          { label: 'Active Experiments', value: summary?.counts?.activeExperiments ?? 0 },
          { label: 'Evaluated Outcomes', value: summary?.counts?.completedOutcomes ?? 0 },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
          >
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              {item.label}
            </div>
            <div className="text-xl font-bold text-white mt-1 font-mono">{item.value}</div>
          </div>
        ))}
      </div>

      {/* 1. Opportunities & Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-400" />
              1. Verified Business Opportunities ({opportunities.length})
            </h4>
          </div>

          {opportunities.length === 0 ? (
            <p className="text-xs text-slate-400">
              No opportunities detected yet. Ingest external data, approve a workflow stage, or
              click &ldquo;Detect From Verified Evidence&rdquo;.
            </p>
          ) : (
            <div className="space-y-3">
              {opportunities.map((opp: any) => (
                <div
                  key={opp.opportunityId}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/60">
                        {opp.category} • {opp.source}
                      </span>
                      <h5 className="text-xs font-semibold text-white mt-1.5">{opp.title}</h5>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {opp.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{opp.description}</p>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Evidence items: {opp.evidence?.length || 0} • Confidence:{' '}
                    {Math.round((opp.confidence || 0) * 100)}%
                  </div>
                  <div className="pt-1">
                    <button
                      onClick={() => void handleGenerateRecommendation(opp.opportunityId)}
                      className="px-2.5 py-1 rounded bg-indigo-600/80 hover:bg-indigo-600 text-white text-[11px] font-medium transition"
                    >
                      Generate Recommendation
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Recommendations & Approval Gate */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            2. Recommendations & Human Approval Gate ({recommendations.length})
          </h4>

          {recommendations.length === 0 ? (
            <p className="text-xs text-slate-400">
              No recommendations generated yet. Select an opportunity to generate a structured
              recommendation.
            </p>
          ) : (
            <div className="space-y-3">
              {recommendations.map((rec: any) => (
                <div
                  key={rec.recommendationId}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">{rec.title}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        rec.status === 'APPROVED'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/50'
                          : rec.status === 'REJECTED'
                          ? 'bg-rose-950 text-rose-300 border border-rose-700/50'
                          : 'bg-amber-950 text-amber-300 border border-amber-700/50'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{rec.hypothesis}</p>
                  {rec.expectedImpactRange && (
                    <div className="rounded bg-slate-900 border border-slate-800 p-2 text-[11px] font-mono text-slate-300">
                      <span className="text-amber-400 font-semibold">
                        [ESTIMATE RANGE ONLY — NOT ACTUAL RESULT]
                      </span>{' '}
                      Metric: {rec.expectedImpactRange.metricName} | Expected Delta: +
                      {rec.expectedImpactRange.conservativeDelta} to +
                      {rec.expectedImpactRange.optimisticDelta} ({rec.expectedImpactRange.unit})
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {rec.status === 'PENDING_APPROVAL' && (
                      <>
                        <button
                          onClick={() =>
                            void handleDecideRecommendation(rec.recommendationId, 'APPROVED')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium transition"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Approve Recommendation
                        </button>
                        <button
                          onClick={() =>
                            void handleDecideRecommendation(rec.recommendationId, 'REJECTED')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-medium transition"
                        >
                          <XCircle className="w-3 h-3" />
                          Reject
                        </button>
                      </>
                    )}
                    {rec.status === 'APPROVED' && (
                      <button
                        onClick={() => void handleCreatePlan(rec.recommendationId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium transition"
                      >
                        <ClipboardList className="w-3 h-3" />
                        Build Execution Plan
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Execution Plans & 4. Controlled Experiments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-sky-400" />
            3. Governed Execution Plans ({plans.length})
          </h4>
          {plans.length === 0 ? (
            <p className="text-xs text-slate-400">
              Approve a recommendation to generate a multi-step execution plan.
            </p>
          ) : (
            <div className="space-y-3">
              {plans.map((plan: any) => (
                <div
                  key={plan.planId}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">{plan.title}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                      {plan.status}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {(plan.steps || []).map((st: any) => (
                      <div
                        key={st.stepId}
                        className="text-[11px] text-slate-400 flex items-center justify-between border-b border-slate-900 py-1"
                      >
                        <span>
                          Step {st.stepNumber}: {st.title}
                        </span>
                        <span className="font-mono text-[10px] text-slate-300">
                          {st.status}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {plan.status !== 'COMPLETED' && (
                      <button
                        onClick={() => void handleExecutePlan(plan.planId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-medium transition"
                      >
                        <Play className="w-3 h-3" />
                        Execute Plan Steps
                      </button>
                    )}
                    <button
                      onClick={() => void handleCreateExperiment(plan.planId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium transition"
                    >
                      <FlaskConical className="w-3 h-3" />
                      Launch Controlled Experiment
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Experiments, Measurements & Evaluation Outcomes */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-400" />
              4. Experiments, Measurements & Memory Loop ({experiments.length})
            </h4>
            <div className="flex items-center gap-2 text-xs">
              <label className="text-slate-400">Observed:</label>
              <input
                type="number"
                value={measurementValue}
                onChange={(e) => setMeasurementValue(e.target.value)}
                className="w-16 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-white text-xs font-mono"
              />
              <label className="text-slate-400">Sample N:</label>
              <input
                type="number"
                value={measurementSampleSize}
                onChange={(e) => setMeasurementSampleSize(e.target.value)}
                className="w-16 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-white text-xs font-mono"
              />
            </div>
          </div>

          {experiments.length === 0 ? (
            <p className="text-xs text-slate-400">
              No experiments launched yet. Launch a controlled experiment from an approved plan.
            </p>
          ) : (
            <div className="space-y-3">
              {experiments.map((exp: any) => {
                const metric = exp.metrics?.[0];
                return (
                  <div
                    key={exp.experimentId}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">{exp.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800/50">
                        {exp.status}
                      </span>
                    </div>
                    {metric && (
                      <div className="text-[11px] font-mono text-slate-300 bg-slate-900 rounded p-2">
                        Metric: {metric.metricName} | Baseline:{' '}
                        {metric.baselineValue ?? 'unmeasured'} | Target: {metric.targetValue} |{' '}
                        Observed:{' '}
                        {metric.observedValue === null
                          ? 'AWAITING_MEASUREMENT'
                          : `${metric.observedValue} (${
                              metric.deltaPercent >= 0 ? '+' : ''
                            }${metric.deltaPercent}%, N=${metric.sampleSize})`}
                      </div>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => void handleMeasureExperiment(exp.experimentId)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium transition"
                      >
                        Record Real Measurement
                      </button>
                      <button
                        onClick={() => void handleEvaluateExperiment(exp.experimentId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium transition"
                      >
                        <Award className="w-3 h-3" />
                        Evaluate & Promote to Memory
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {outcomes.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-emerald-400">
                Verified Experiment Evaluations & Promoted Learnings ({outcomes.length})
              </div>
              {outcomes.map((out: any) => (
                <div
                  key={out.outcomeId}
                  className="rounded border border-emerald-900/60 bg-emerald-950/20 p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-emerald-300 font-semibold">
                      Verdict: {out.result.verdict}
                    </span>
                    <span className="text-slate-300">
                      Eval Score: {out.evaluation.overallScore}/100 | Memory:{' '}
                      {out.memoryId || 'Not Promoted'}
                    </span>
                  </div>
                  <p className="text-slate-300 text-[11px]">{out.result.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
