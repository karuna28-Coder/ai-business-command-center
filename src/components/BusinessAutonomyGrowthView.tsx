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
  FlaskConical,
  GitBranch,
  History,
  Layers,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  AutonomyPolicyRecord,
  BusinessGrowthScorecard,
  BusinessGuardrailRecord,
  GrowthCopilotAnswer,
  GrowthExperimentMeasurement,
  GrowthExperimentRecord,
  GrowthExperimentType,
  GrowthLearningRecord,
  GrowthObjectiveCategory,
  GrowthObjectiveRecord,
  GrowthOpportunityRecord,
  GrowthTraceRecord,
  GuardrailEvaluationResult,
  OptimizationProposalRecord,
  OptimizationRunRecord,
  StrategyRevisionRecord,
} from '../growth/growthTypes';
import { AUTONOMY_LEVEL_LABELS, AutonomyLevel } from '../growth/growthTypes';
import type { AgentId } from '../types';

interface Props {
  workspaceId: string;
}

type SubTabId =
  | 'executive_scorecard'
  | 'objectives_opportunities'
  | 'optimization_comparison'
  | 'experiment_lab'
  | 'guardrails_autonomy'
  | 'learning_revisions_copilot';

const GROWTH_OBJECTIVE_CATEGORIES: Array<{
  value: GrowthObjectiveCategory;
  label: string;
  defaultMetric: string;
  defaultBaseline: number;
  defaultTarget: number;
  defaultAgent: AgentId;
}> = [
  {
    value: 'REVENUE_GROWTH',
    label: 'Revenue Growth',
    defaultMetric: 'monthly_recurring_revenue_usd',
    defaultBaseline: 125000,
    defaultTarget: 160000,
    defaultAgent: 'sales',
  },
  {
    value: 'QUALIFIED_LEAD_GROWTH',
    label: 'Qualified Lead Growth',
    defaultMetric: 'qualified_sql_leads',
    defaultBaseline: 110,
    defaultTarget: 160,
    defaultAgent: 'leads',
  },
  {
    value: 'CONVERSION_IMPROVEMENT',
    label: 'Conversion Improvement',
    defaultMetric: 'funnel_conversion_rate_percent',
    defaultBaseline: 3.4,
    defaultTarget: 4.8,
    defaultAgent: 'product',
  },
  {
    value: 'CAC_REDUCTION',
    label: 'CAC Reduction',
    defaultMetric: 'customer_acquisition_cost_usd',
    defaultBaseline: 1450,
    defaultTarget: 1100,
    defaultAgent: 'ads',
  },
  {
    value: 'RETENTION_IMPROVEMENT',
    label: 'Retention Improvement',
    defaultMetric: 'net_dollar_retention_percent',
    defaultBaseline: 108,
    defaultTarget: 118,
    defaultAgent: 'operations',
  },
  {
    value: 'CUSTOMER_REACTIVATION',
    label: 'Customer Reactivation',
    defaultMetric: 'reactivated_dormant_accounts',
    defaultBaseline: 14,
    defaultTarget: 28,
    defaultAgent: 'sales',
  },
  {
    value: 'CAMPAIGN_OPTIMIZATION',
    label: 'Campaign Optimization',
    defaultMetric: 'campaign_pipeline_roas',
    defaultBaseline: 3.2,
    defaultTarget: 4.5,
    defaultAgent: 'content',
  },
  {
    value: 'ADVERTISING_OPTIMIZATION',
    label: 'Advertising Optimization',
    defaultMetric: 'paid_search_cpl_usd',
    defaultBaseline: 185,
    defaultTarget: 135,
    defaultAgent: 'ads',
  },
  {
    value: 'SALES_PIPELINE_IMPROVEMENT',
    label: 'Sales Pipeline Improvement',
    defaultMetric: 'qualified_pipeline_usd',
    defaultBaseline: 480000,
    defaultTarget: 650000,
    defaultAgent: 'sales',
  },
  {
    value: 'OPERATIONAL_EFFICIENCY',
    label: 'Operational Efficiency',
    defaultMetric: 'lead_response_sla_percent',
    defaultBaseline: 82,
    defaultTarget: 98,
    defaultAgent: 'operations',
  },
  {
    value: 'PRODUCT_VALIDATION',
    label: 'Product Validation',
    defaultMetric: 'day7_activation_rate_percent',
    defaultBaseline: 42,
    defaultTarget: 58,
    defaultAgent: 'product',
  },
  {
    value: 'CUSTOMER_ENGAGEMENT',
    label: 'Customer Engagement',
    defaultMetric: 'weekly_active_enterprise_accounts',
    defaultBaseline: 85,
    defaultTarget: 115,
    defaultAgent: 'research',
  },
];

const EXPERIMENT_TYPES: Array<{ value: GrowthExperimentType; label: string }> = [
  { value: 'AB_EXPERIMENT', label: 'A/B Funnel Experiment' },
  { value: 'CAMPAIGN_EXPERIMENT', label: 'Campaign Sequence Experiment' },
  { value: 'PRICING_EXPERIMENT', label: 'Pricing & Packaging Experiment' },
  { value: 'CONTENT_EXPERIMENT', label: 'Content Comparison Experiment' },
  { value: 'LEAD_SOURCE_EXPERIMENT', label: 'Lead Source & ICP Experiment' },
  { value: 'SALES_PROCESS_EXPERIMENT', label: 'Sales Cadence Experiment' },
  { value: 'OPERATIONAL_EXPERIMENT', label: 'Operational SLA Experiment' },
];

export const BusinessAutonomyGrowthView: React.FC<Props> = ({ workspaceId }) => {
  const [activeSubTab, setActiveSubTab] = useState<SubTabId>('executive_scorecard');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Filters (Section 18: Filter by agent, objective, provider, autonomy level, status, risk)
  const [filterAgent, setFilterAgent] = useState<string>('ALL');
  const [filterObjectiveId, setFilterObjectiveId] = useState<string>('ALL');
  const [filterProvider, setFilterProvider] = useState<string>('ALL');
  const [filterAutonomyLevel, setFilterAutonomyLevel] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterRisk, setFilterRisk] = useState<string>('ALL');

  // State from /api/growth/state
  const [provenanceLabel, setProvenanceLabel] = useState<string>('REAL DATA');
  const [objectives, setObjectives] = useState<GrowthObjectiveRecord[]>([]);
  const [opportunities, setOpportunities] = useState<GrowthOpportunityRecord[]>([]);
  const [proposals, setProposals] = useState<OptimizationProposalRecord[]>([]);
  const [experiments, setExperiments] = useState<GrowthExperimentRecord[]>([]);
  const [measurements, setMeasurements] = useState<GrowthExperimentMeasurement[]>([]);
  const [guardrails, setGuardrails] = useState<BusinessGuardrailRecord[]>([]);
  const [autonomyPolicies, setAutonomyPolicies] = useState<AutonomyPolicyRecord[]>([]);
  const [learnings, setLearnings] = useState<GrowthLearningRecord[]>([]);
  const [strategyRevisions, setStrategyRevisions] = useState<StrategyRevisionRecord[]>([]);
  const [optimizationRuns, setOptimizationRuns] = useState<OptimizationRunRecord[]>([]);
  const [blockedActions, setBlockedActions] = useState<
    Array<{ id: string; type: string; status: string; reason: string; timestamp: string }>
  >([]);
  const [scorecard, setScorecard] = useState<BusinessGrowthScorecard | null>(null);
  const [copilot, setCopilot] = useState<GrowthCopilotAnswer | null>(null);
  const [trace, setTrace] = useState<GrowthTraceRecord | null>(null);

  // Create Growth Objective Form
  const [objTitle, setObjTitle] = useState('Increase Enterprise SQL Pipeline & MRR');
  const [objDescription, setObjDescription] = useState(
    'Grow monthly recurring revenue and qualified enterprise pipeline through deterministic self-optimization while maintaining CAC guardrails.'
  );
  const [objCategory, setObjCategory] = useState<GrowthObjectiveCategory>('REVENUE_GROWTH');
  const [objMetric, setObjMetric] = useState('monthly_recurring_revenue_usd');
  const [objBaseline, setObjBaseline] = useState<number>(125000);
  const [objCurrent, setObjCurrent] = useState<number>(138500);
  const [objTarget, setObjTarget] = useState<number>(160000);
  const [objWindowDays, setObjWindowDays] = useState<number>(30);

  // Create Experiment Form
  const [expTitle, setExpTitle] = useState('Interactive ROI Calculator vs Static Demo Form');
  const [expType, setExpType] = useState<GrowthExperimentType>('AB_EXPERIMENT');
  const [expHypothesis, setExpHypothesis] = useState(
    'Adding a deterministic ROI calculator prior to demo booking will increase demo conversion rate by >=15% without reducing lead qualification score.'
  );
  const [expMetric, setExpMetric] = useState('funnel_conversion_rate_percent');
  const [expBaseline, setExpBaseline] = useState<number>(3.4);
  const [expTarget, setExpTarget] = useState<number>(4.2);
  const [expMinSample, setExpMinSample] = useState<number>(100);
  const [expBudget, setExpBudget] = useState<number>(1200);

  // Measure Experiment Form
  const [measureTreatmentVal, setMeasureTreatmentVal] = useState<number>(4.35);
  const [measureSampleSize, setMeasureSampleSize] = useState<number>(145);
  const [measureActualCost, setMeasureActualCost] = useState<number>(1150);

  // Guardrail Simulator Form
  const [evalBudgetUsd, setEvalBudgetUsd] = useState<number>(4500);
  const [evalSpendUsd, setEvalSpendUsd] = useState<number>(1800);
  const [evalConfidence, setEvalConfidence] = useState<number>(0.86);
  const [evalSampleSize, setEvalSampleSize] = useState<number>(120);
  const [evalHasApproval, setEvalHasApproval] = useState<boolean>(true);
  const [evalResult, setEvalResult] = useState<GuardrailEvaluationResult | null>(null);

  // Copilot Question
  const [copilotQuestion, setCopilotQuestion] = useState(
    'What should we improve next, what evidence supports it, and what requires approval?'
  );

  const fetchGrowthState = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const qs = new URLSearchParams({ workspaceId });
      if (filterAgent !== 'ALL') qs.set('agent', filterAgent);
      if (filterObjectiveId !== 'ALL') qs.set('objectiveId', filterObjectiveId);
      if (filterProvider !== 'ALL') qs.set('provider', filterProvider);
      if (filterAutonomyLevel !== 'ALL') qs.set('autonomyLevel', filterAutonomyLevel);
      if (filterStatus !== 'ALL') qs.set('status', filterStatus);
      if (filterRisk !== 'ALL') qs.set('risk', filterRisk);

      const [stateRes, traceRes] = await Promise.all([
        fetch(`/api/growth/state?${qs.toString()}`, {
          headers: { 'x-user-role': 'admin' },
        }),
        fetch(`/api/growth/trace?workspaceId=${encodeURIComponent(workspaceId)}`, {
          headers: { 'x-user-role': 'admin' },
        }),
      ]);

      if (!stateRes.ok) {
        const errData = await stateRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to load Phase 3.7 Growth state');
      }

      const data = await stateRes.json();
      setProvenanceLabel(data.provenanceLabel || 'REAL DATA');
      setObjectives(data.objectives || []);
      setOpportunities(data.opportunities || []);
      setProposals(data.optimizationProposals || []);
      setExperiments(data.experiments || []);
      setMeasurements(data.measurements || []);
      setGuardrails(data.guardrails || []);
      setAutonomyPolicies(data.autonomyPolicies || []);
      setLearnings(data.learnings || []);
      setStrategyRevisions(data.strategyRevisions || []);
      setOptimizationRuns(data.optimizationRuns || []);
      setBlockedActions(data.blockedActions || []);
      setScorecard(data.scorecard || null);
      setCopilot(data.copilot || null);

      if (traceRes.ok) {
        const traceData = await traceRes.json();
        setTrace(traceData.trace || null);
      }
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [
    workspaceId,
    filterAgent,
    filterObjectiveId,
    filterProvider,
    filterAutonomyLevel,
    filterStatus,
    filterRisk,
  ]);

  useEffect(() => {
    fetchGrowthState();
  }, [fetchGrowthState]);

  const handleCategoryPresetChange = (cat: GrowthObjectiveCategory) => {
    setObjCategory(cat);
    const preset = GROWTH_OBJECTIVE_CATEGORIES.find((c) => c.value === cat);
    if (preset) {
      setObjMetric(preset.defaultMetric);
      setObjBaseline(preset.defaultBaseline);
      setObjCurrent(preset.defaultBaseline);
      setObjTarget(preset.defaultTarget);
    }
  };

  const handleCreateObjective = async () => {
    setErrorMessage(null);
    try {
      const preset = GROWTH_OBJECTIVE_CATEGORIES.find((c) => c.value === objCategory);
      const res = await fetch('/api/growth/objectives', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'operator',
        },
        body: JSON.stringify({
          workspaceId,
          title: objTitle,
          description: objDescription,
          category: objCategory,
          metricName: objMetric,
          baseline: Number(objBaseline),
          currentValue: Number(objCurrent),
          target: Number(objTarget),
          measurementWindowDays: Number(objWindowDays),
          ownerAgent: preset?.defaultAgent || 'operations',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create growth objective');
      setStatusBanner(`Created Growth Objective "${data.objective.title}" (${data.objective.objectiveId})`);
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDiscoverOpportunities = async (objectiveId?: string) => {
    setErrorMessage(null);
    try {
      const res = await fetch('/api/growth/opportunities/discover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'operator',
        },
        body: JSON.stringify({
          workspaceId,
          objectiveId: objectiveId || objectives[0]?.objectiveId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to discover continuous opportunities');
      setStatusBanner(
        `Discovered ${data.count} Continuous Opportunities across all 8 categories (labeled ESTIMATE until measured)`
      );
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRunSelfOptimization = async (objectiveId?: string, opportunityId?: string) => {
    setErrorMessage(null);
    try {
      let targetObjId = objectiveId || objectives[0]?.objectiveId;
      if (!targetObjId) {
        const createRes = await fetch('/api/growth/objectives', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-role': 'operator',
          },
          body: JSON.stringify({
            workspaceId,
            title: objTitle,
            description: objDescription,
            category: objCategory,
            metricName: objMetric,
            baseline: Number(objBaseline),
            currentValue: Number(objCurrent),
            target: Number(objTarget),
            measurementWindowDays: Number(objWindowDays),
          }),
        });
        const createdData = await createRes.json();
        if (!createRes.ok) throw new Error(createdData.error || 'Failed to create objective');
        targetObjId = createdData.objective.objectiveId;
      }

      const res = await fetch('/api/growth/optimize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'operator',
        },
        body: JSON.stringify({
          workspaceId,
          objectiveId: targetObjId,
          opportunityId,
          triggerType: 'MANUAL',
          respectCooldown: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run self-optimization');
      setStatusBanner(
        `Self-Optimization Run ${data.run.runId} [${data.run.status}]: generated ${data.proposals?.length || 0} candidate strategies with separate deterministic dimensions`
      );
      setActiveSubTab('optimization_comparison');
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleApproveProposal = async (proposalId: string) => {
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/growth/proposals/${encodeURIComponent(proposalId)}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'reviewer',
        },
        body: JSON.stringify({ workspaceId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to approve optimization proposal');
      setStatusBanner(`Approved Optimization Proposal "${data.proposal.title}" by reviewer`);
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateExperiment = async (proposalId?: string) => {
    setErrorMessage(null);
    try {
      let targetObjId = objectives[0]?.objectiveId;
      if (!targetObjId) {
        const createRes = await fetch('/api/growth/objectives', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-role': 'operator',
          },
          body: JSON.stringify({
            workspaceId,
            title: objTitle,
            description: objDescription,
            category: objCategory,
            metricName: objMetric,
            baseline: Number(objBaseline),
            currentValue: Number(objCurrent),
            target: Number(objTarget),
          }),
        });
        const createdData = await createRes.json();
        targetObjId = createdData.objective.objectiveId;
      }

      const res = await fetch('/api/growth/experiments/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'operator',
        },
        body: JSON.stringify({
          workspaceId,
          objectiveId: targetObjId,
          proposalId,
          experimentType: expType,
          title: expTitle,
          hypothesis: expHypothesis,
          successMetric: expMetric,
          baselineValue: Number(expBaseline),
          expectedTargetValue: Number(expTarget),
          minimumSampleSize: Number(expMinSample),
          budgetAllocatedUsd: Number(expBudget),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create growth experiment');
      setStatusBanner(
        `Created Growth Experiment "${data.experiment.title}" (minSample n>=${data.experiment.minimumSampleSize})`
      );
      setActiveSubTab('experiment_lab');
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleStartExperiment = async (experimentId: string) => {
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/growth/experiments/${encodeURIComponent(experimentId)}/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'operator',
        },
        body: JSON.stringify({
          workspaceId,
          approvedByReviewer: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start experiment');
      setStatusBanner(`Experiment "${data.experiment.title}" transitioned to EXECUTION`);
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleMeasureExperiment = async (experimentId: string) => {
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/growth/experiments/${encodeURIComponent(experimentId)}/measure`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-role': 'operator',
          },
          body: JSON.stringify({
            workspaceId,
            treatmentValue: Number(measureTreatmentVal),
            sampleSize: Number(measureSampleSize),
            actualCostUsd: Number(measureActualCost),
            isVerifiedSource: true,
            isSimulated: false,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to measure experiment');
      setStatusBanner(
        `Measured Experiment: conclusion=${data.measurement.conclusion}, lift=${data.measurement.liftPercent}%, learning=${data.learning.verificationStatus}${
          data.strategyRevision
            ? `, Strategy Revision Proposed (${data.strategyRevision.revisionId})`
            : ''
        }`
      );
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleEvaluateGuardrails = async () => {
    setErrorMessage(null);
    try {
      const res = await fetch('/api/growth/guardrails/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'operator',
        },
        body: JSON.stringify({
          workspaceId,
          proposedBudgetUsd: Number(evalBudgetUsd),
          proposedSpendUsd: Number(evalSpendUsd),
          dataConfidence: Number(evalConfidence),
          sampleSize: Number(evalSampleSize),
          isExternalExecution: true,
          hasHumanApproval: evalHasApproval,
          providerHealthy: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to evaluate guardrails');
      setEvalResult(data.evaluation);
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUpdateAutonomyLevel = async (policyId: string, newLevel: AutonomyLevel) => {
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/growth/autonomy-policies/${encodeURIComponent(policyId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'admin',
        },
        body: JSON.stringify({
          workspaceId,
          maxAutonomyLevel: newLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update autonomy policy');
      setStatusBanner(
        `Updated Autonomy Policy for agent "${data.policy.agent}" to ${data.policy.maxAutonomyLabel}`
      );
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleApproveRevision = async (revisionId: string) => {
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/growth/revisions/${encodeURIComponent(revisionId)}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'reviewer',
        },
        body: JSON.stringify({ workspaceId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to approve strategy revision');
      setStatusBanner(
        `Approved Strategy Revision ${revisionId} -> created Strategy ${data.newStrategyVersionLabel}`
      );
      await fetchGrowthState();
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleAskCopilot = async () => {
    setErrorMessage(null);
    try {
      const res = await fetch('/api/growth/copilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'operator',
        },
        body: JSON.stringify({
          workspaceId,
          question: copilotQuestion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to query AI Growth Copilot');
      setCopilot(data.answer);
    } catch (err: any) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const pendingProposals = proposals.filter((p) => p.approvalStatus === 'PENDING_REVIEW');
  const pendingRevisions = strategyRevisions.filter(
    (r) => r.approvalStatus === 'PENDING_APPROVAL'
  );

  return (
    <div className="space-y-6 text-slate-100">
      {/* TOP EXECUTIVE HEADER */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium tracking-wide uppercase">
            <TrendingUp className="w-4 h-4" />
            <span>Phase 3.7 — Business Autonomy, Self-Optimization & Continuous Growth Engine</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">Workspace: {workspaceId.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">{provenanceLabel}</span>
          </div>
          <h2 className="text-xl font-bold text-white mt-1">
            Governed Self-Optimizing Business Growth Command Center
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            LIVE BUSINESS DATA → SIGNAL → OPPORTUNITY → STRATEGY → EXPERIMENT → EXECUTION →
            MEASUREMENT → LEARNING → OPTIMIZATION → NEW STRATEGY (Level 5 strictly requires human
            approval)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleDiscoverOpportunities()}
            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" />
            Discover 8-Category Opportunities
          </button>
          <button
            onClick={() => handleRunSelfOptimization()}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            Run Self-Optimization Loop
          </button>
          <button
            onClick={fetchGrowthState}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="bg-rose-950/80 border border-rose-800 rounded-lg p-3.5 flex items-center justify-between text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-300 hover:text-white font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {statusBanner && (
        <div className="bg-emerald-950/70 border border-emerald-800 rounded-lg p-3.5 flex items-center justify-between text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-emerald-300 hover:text-white font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. GROWTH EXECUTIVE SUMMARY METRICS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">Growth Objectives</div>
          <div className="text-xl font-bold text-white mt-1">{objectives.length}</div>
          <div className="text-[11px] text-emerald-400 mt-0.5">12 Categories Supported</div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">Opportunities Detected</div>
          <div className="text-xl font-bold text-indigo-300 mt-1">{opportunities.length}</div>
          <div className="text-[11px] text-amber-300 mt-0.5">Impact Labeled ESTIMATE</div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">Optimization Candidates</div>
          <div className="text-xl font-bold text-cyan-300 mt-1">{proposals.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {pendingProposals.length} Pending Review
          </div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">Growth Experiments</div>
          <div className="text-xl font-bold text-purple-300 mt-1">{experiments.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {measurements.length} Measurements Recorded
          </div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">Autonomy & Guardrails</div>
          <div className="text-xl font-bold text-emerald-300 mt-1">
            {autonomyPolicies.length} Policies
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {blockedActions.length} Actions Blocked
          </div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">Learning & Revisions</div>
          <div className="text-xl font-bold text-amber-300 mt-1">{learnings.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {strategyRevisions.length} Strategy Revisions
          </div>
        </div>
      </div>

      {/* INTERACTIVE FILTER BAR (Section 18: agent, objective, provider, autonomy level, status, risk) */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3.5 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 text-slate-400 font-medium">
          <Filter className="w-3.5 h-3.5 text-indigo-400" />
          <span>Filters:</span>
        </div>

        <label className="flex items-center gap-1.5 text-slate-300">
          <span className="text-slate-400">Agent:</span>
          <select
            value={filterAgent}
            onChange={(e) => setFilterAgent(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
          >
            <option value="ALL">All 8 Agents</option>
            <option value="research">Research</option>
            <option value="product">Product</option>
            <option value="leads">Leads</option>
            <option value="content">Content</option>
            <option value="ads">Ads</option>
            <option value="sales">Sales</option>
            <option value="operations">Operations</option>
            <option value="auditor">Auditor</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-slate-300">
          <span className="text-slate-400">Objective:</span>
          <select
            value={filterObjectiveId}
            onChange={(e) => setFilterObjectiveId(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 max-w-[180px]"
          >
            <option value="ALL">All Objectives</option>
            {objectives.map((o) => (
              <option key={o.objectiveId} value={o.objectiveId}>
                {o.title}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-slate-300">
          <span className="text-slate-400">Provider:</span>
          <select
            value={filterProvider}
            onChange={(e) => setFilterProvider(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
          >
            <option value="ALL">All Providers</option>
            <option value="hubspot_crm">HubSpot CRM</option>
            <option value="google_analytics_4">Google Analytics 4</option>
            <option value="stripe_payments">Stripe Payments</option>
            <option value="meta_ads">Meta Ads</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-slate-300">
          <span className="text-slate-400">Autonomy:</span>
          <select
            value={filterAutonomyLevel}
            onChange={(e) => setFilterAutonomyLevel(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
          >
            <option value="ALL">All Levels (0–5)</option>
            <option value="0">Level 0 — Observe</option>
            <option value="1">Level 1 — Analyze</option>
            <option value="2">Level 2 — Recommend</option>
            <option value="3">Level 3 — Simulate</option>
            <option value="4">Level 4 — Prepare Approval</option>
            <option value="5">Level 5 — Execute Approved</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-slate-300">
          <span className="text-slate-400">Status:</span>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="DETECTED">DETECTED</option>
            <option value="PENDING_REVIEW">PENDING_REVIEW</option>
            <option value="APPROVED">APPROVED</option>
            <option value="EXECUTION">EXECUTION</option>
            <option value="LEARNING">LEARNING</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-slate-300">
          <span className="text-slate-400">Risk:</span>
          <select
            value={filterRisk}
            onChange={(e) => setFilterRisk(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
        </label>
      </div>

      {/* SUB-NAVIGATION TABS */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-900 border border-slate-800 rounded-lg">
        {[
          {
            id: 'executive_scorecard' as SubTabId,
            label: '1. Growth Scorecard & Trace (10 Dimensions)',
            icon: Activity,
          },
          {
            id: 'objectives_opportunities' as SubTabId,
            label: '2. Objectives & Opportunity Feed',
            icon: Target,
          },
          {
            id: 'optimization_comparison' as SubTabId,
            label: `3. Candidate Comparison & Approval Queue (${pendingProposals.length + pendingRevisions.length})`,
            icon: Scale,
          },
          {
            id: 'experiment_lab' as SubTabId,
            label: `4. Experiment Lab (${experiments.length})`,
            icon: FlaskConical,
          },
          {
            id: 'guardrails_autonomy' as SubTabId,
            label: '5. Guardrails, Autonomy Levels & Blocked Actions',
            icon: ShieldCheck,
          },
          {
            id: 'learning_revisions_copilot' as SubTabId,
            label: '6. Continuous Learning, Revisions & AI Growth Copilot',
            icon: Sparkles,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-3 py-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BUSINESS GROWTH SCORECARD (10 SEPARATE DIMENSIONS) & END-TO-END TRACE */}
      {activeSubTab === 'executive_scorecard' && (
        <div className="space-y-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Deterministic Business Growth Scorecard (10 Separate Dimensions)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Each business dimension is tracked independently with baseline, current, target,
                  change, trend, freshness, and confidence — never collapsed into an opaque single
                  combined score.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-mono">
                Classification: {scorecard?.classification || 'DETERMINISTIC'} · Opaque Score: FALSE
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-3">Dimension</th>
                    <th className="py-2.5 px-3">Baseline</th>
                    <th className="py-2.5 px-3">Current</th>
                    <th className="py-2.5 px-3">Target</th>
                    <th className="py-2.5 px-3">Delta / Change</th>
                    <th className="py-2.5 px-3">Trend</th>
                    <th className="py-2.5 px-3">Freshness</th>
                    <th className="py-2.5 px-3">Confidence</th>
                    <th className="py-2.5 px-3">Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {(scorecard?.dimensions || []).map((dim) => (
                    <tr key={dim.dimension} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-medium text-white">{dim.label}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-300">
                        {dim.baseline.toLocaleString()} {dim.unit}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-emerald-300">
                        {dim.current.toLocaleString()} {dim.unit}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-indigo-300">
                        {dim.target.toLocaleString()} {dim.unit}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        <span
                          className={
                            dim.change >= 0 ? 'text-emerald-400' : 'text-amber-400'
                          }
                        >
                          {dim.change >= 0 ? '+' : ''}
                          {dim.change.toLocaleString()} ({dim.changePercent >= 0 ? '+' : ''}
                          {dim.changePercent}%)
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 text-slate-200">
                          {dim.trend === 'UP' ? (
                            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                          ) : dim.trend === 'DOWN' ? (
                            <TrendingDown className="w-3.5 h-3.5 text-amber-400" />
                          ) : (
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          {dim.trend}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{dim.freshness}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-300">
                        {(dim.confidence * 100).toFixed(0)}%
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">{dim.classification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* END-TO-END GROWTH TRACE (Section 20) */}
          {trace && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5">
              <h3 className="text-base font-semibold text-white mb-2">
                End-to-End Autonomous Growth Traceability Chain
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Complete audit chain from live business events through strategy auto-revision.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 text-xs">
                {[
                  { label: '1. Events', count: trace.traceStages.events.length },
                  { label: '2. Signals', count: trace.traceStages.signals.length },
                  { label: '3. Opportunities', count: trace.traceStages.opportunities.length },
                  { label: '4. Optimizations', count: trace.traceStages.optimizations.length },
                  { label: '5. Strategies', count: trace.traceStages.strategies.length },
                  { label: '6. Approvals', count: trace.traceStages.approvals.length },
                  { label: '7. Executions', count: trace.traceStages.executions.length },
                  { label: '8. Experiments', count: trace.traceStages.experiments.length },
                  { label: '9. Measurements', count: trace.traceStages.measurements.length },
                  { label: '10. Revisions', count: trace.traceStages.strategyRevisions.length },
                ].map((stage) => (
                  <div
                    key={stage.label}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-center"
                  >
                    <div className="text-[11px] text-slate-400">{stage.label}</div>
                    <div className="text-base font-bold text-indigo-300 mt-1">{stage.count}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACTIVE GROWTH OBJECTIVES & OPPORTUNITY DISCOVERY FEED */}
      {activeSubTab === 'objectives_opportunities' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT: CREATE & LIST GROWTH OBJECTIVES */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-400" />
                Create Business Growth Objective (12 Categories)
              </h3>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Objective Category</label>
                  <select
                    value={objCategory}
                    onChange={(e) =>
                      handleCategoryPresetChange(e.target.value as GrowthObjectiveCategory)
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200"
                  >
                    {GROWTH_OBJECTIVE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label} ({c.value})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Title</label>
                  <input
                    type="text"
                    value={objTitle}
                    onChange={(e) => setObjTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={objDescription}
                    onChange={(e) => setObjDescription(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-400 mb-1">Metric Name</label>
                    <input
                      type="text"
                      value={objMetric}
                      onChange={(e) => setObjMetric(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Window (Days)</label>
                    <input
                      type="number"
                      value={objWindowDays}
                      onChange={(e) => setObjWindowDays(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-slate-400 mb-1">Baseline</label>
                    <input
                      type="number"
                      value={objBaseline}
                      onChange={(e) => setObjBaseline(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Current Value</label>
                    <input
                      type="number"
                      value={objCurrent}
                      onChange={(e) => setObjCurrent(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Target Value</label>
                    <input
                      type="number"
                      value={objTarget}
                      onChange={(e) => setObjTarget(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                </div>

                <button
                  onClick={handleCreateObjective}
                  className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Save Growth Objective
                </button>
              </div>
            </div>

            {/* ACTIVE GROWTH OBJECTIVES LIST */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Active Growth Objectives ({objectives.length})
              </h3>
              {objectives.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No growth objectives created yet. Create one above to track baseline, current,
                  target, delta, and trend.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {objectives.map((obj) => (
                    <div
                      key={obj.objectiveId}
                      className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>
                          {obj.category} · Agent: {obj.ownerAgent} · {obj.freshness}
                        </span>
                        <span className="text-emerald-400 font-mono">{obj.provenanceLabel}</span>
                      </div>
                      <div className="text-sm font-semibold text-white">{obj.title}</div>
                      <div className="grid grid-cols-4 gap-2 text-xs font-mono bg-slate-900/80 p-2 rounded">
                        <div>
                          <div className="text-[10px] text-slate-400">Baseline</div>
                          <div>{obj.baseline}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Current</div>
                          <div className="text-emerald-300">{obj.currentValue}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Target</div>
                          <div className="text-indigo-300">{obj.target}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Delta ({obj.trend})</div>
                          <div className={obj.delta >= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                            {obj.delta >= 0 ? '+' : ''}
                            {obj.delta}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-400">
                          Window: {obj.measurementWindowDays}d · Confidence:{' '}
                          {(obj.confidence * 100).toFixed(0)}%
                        </span>
                        <button
                          onClick={() => handleRunSelfOptimization(obj.objectiveId)}
                          className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                        >
                          Optimize Objective
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: CONTINUOUS OPPORTUNITY DISCOVERY FEED (8 CATEGORIES) */}
          <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Continuous Opportunity Discovery Feed ({opportunities.length})
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Consumes Phase 3.5 signals, Phase 3.6 strategies, experiments, verified memory,
                  RAG, and external integrations. Expected impact remains ESTIMATE until measured.
                </p>
              </div>
              <button
                onClick={() => handleDiscoverOpportunities()}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
              >
                Run Discovery Scan
              </button>
            </div>

            {opportunities.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-800 rounded-lg text-xs text-slate-400">
                Click "Discover 8-Category Opportunities" to scan signals, strategies, experiments,
                and verified memory.
              </div>
            ) : (
              <div className="space-y-3">
                {opportunities.map((opp) => (
                  <div
                    key={opp.opportunityId}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <div>
                        <span className="text-indigo-300 font-semibold">{opp.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span>Owner: {opp.ownerAgent.toUpperCase()}</span>
                        <span aria-hidden="true"> · </span>
                        <span>Source: {opp.source}</span>
                        <span aria-hidden="true"> · </span>
                        <span>Freshness: {opp.freshness}</span>
                      </div>
                      <div className="font-mono text-amber-300">
                        Impact Label: {opp.impactLabel} · Conf: {(opp.confidence * 100).toFixed(0)}%
                      </div>
                    </div>

                    <div className="text-sm font-semibold text-white">{opp.title}</div>
                    <p className="text-xs text-slate-300">{opp.description}</p>

                    <div className="bg-slate-900/90 border border-slate-800 rounded p-2.5 text-xs space-y-1">
                      <div className="text-emerald-300 font-medium">
                        {opp.expectedMeasurableImpact}
                      </div>
                      <div className="text-slate-400">
                        Assumptions: {opp.assumptions.join('; ')} · Risks: {opp.risks.join('; ')}
                      </div>
                      <div className="text-slate-400">
                        Affected Entities: {opp.affectedEntities.join(', ')}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="text-[11px] text-slate-400">
                        Evidence items: {opp.evidence.length} corroborated source(s)
                      </div>
                      <button
                        onClick={() =>
                          handleRunSelfOptimization(
                            opp.objectiveId || objectives[0]?.objectiveId,
                            opp.opportunityId
                          )
                        }
                        className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
                      >
                        Generate Optimization Candidates
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: OPTIMIZATION CANDIDATE COMPARISON & APPROVAL QUEUE */}
      {activeSubTab === 'optimization_comparison' && (
        <div className="space-y-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Self-Optimization Candidate Comparison (No Subjective Winner Ranking)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Calculates expected impact [ESTIMATE], estimated cost, effort, risk, confidence,
                  execution complexity, measurement time, and dependencies separately so humans
                  compare dimensions directly.
                </p>
              </div>
              <button
                onClick={() => handleRunSelfOptimization()}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                Generate Candidate Set (A / B / C)
              </button>
            </div>

            {proposals.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-800 rounded-lg text-xs text-slate-400">
                No optimization candidates generated yet. Click "Generate Candidate Set (A / B / C)"
                to run the deterministic Self-Optimization Engine.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {proposals.slice(0, 6).map((prop) => (
                  <div
                    key={prop.proposalId}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-mono font-semibold text-indigo-300">
                          {prop.candidateCode}
                        </span>
                        <span
                          className={
                            prop.approvalStatus === 'APPROVED'
                              ? 'text-emerald-400 font-semibold'
                              : 'text-amber-300'
                          }
                        >
                          {prop.approvalStatus}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-white">{prop.title}</h4>
                      <p className="text-xs text-slate-300">{prop.summary}</p>

                      {/* 8 SEPARATE DETERMINISTIC DIMENSIONS */}
                      <div className="grid grid-cols-2 gap-2 bg-slate-900 p-3 rounded-lg text-xs">
                        <div>
                          <div className="text-[10px] text-slate-400">
                            Expected Impact [{prop.expectedImpactLabel}]
                          </div>
                          <div className="font-mono font-semibold text-emerald-300">
                            +{prop.expectedImpactValue} {prop.expectedImpactUnit}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Estimated Cost</div>
                          <div className="font-mono text-white">
                            ${prop.estimatedCostUsd.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Effort</div>
                          <div className="font-mono text-slate-200">{prop.effortHours} hrs</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Risk Level</div>
                          <div
                            className={`font-mono font-semibold ${
                              prop.riskLevel === 'HIGH' || prop.riskLevel === 'CRITICAL'
                                ? 'text-rose-400'
                                : prop.riskLevel === 'MEDIUM'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {prop.riskLevel}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Confidence</div>
                          <div className="font-mono text-indigo-300">
                            {(prop.confidence * 100).toFixed(0)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Execution Complexity</div>
                          <div className="font-mono text-slate-200">{prop.executionComplexity}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Measurement Time</div>
                          <div className="font-mono text-slate-200">
                            {prop.measurementTimeDays} days
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Dependencies</div>
                          <div className="font-mono text-slate-300">
                            {prop.dependencies.length} agents
                          </div>
                        </div>
                      </div>

                      {/* AUDITOR VERIFICATION */}
                      <div className="bg-slate-900/60 border border-slate-800 rounded p-2.5 text-[11px] text-slate-300">
                        <div className="font-semibold text-emerald-400">
                          Auditor Gate: {prop.auditorVerification.executionReadiness}
                        </div>
                        <div className="text-slate-400 mt-0.5">
                          {prop.auditorVerification.notes}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                      {prop.approvalStatus !== 'APPROVED' && (
                        <button
                          onClick={() => handleApproveProposal(prop.proposalId)}
                          className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          Approve Candidate (Level 4→5)
                        </button>
                      )}
                      <button
                        onClick={() => handleCreateExperiment(prop.proposalId)}
                        className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Propose Experiment
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 8-AGENT OPTIMIZATION WORKFLOW GRAPH (Section 9) */}
          {proposals[0] && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                8-Agent Optimization Workflow DAG (Research → Product → Leads + Content [Parallel] →
                Ads → Sales → Operations → Auditor)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {proposals[0].agentWorkflow.map((node) => (
                  <div
                    key={node.agent}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-mono text-indigo-300 uppercase">
                        Step {node.stepOrder} · {node.agent}
                      </span>
                      <span>Group {node.parallelGroup}</span>
                    </div>
                    <div className="font-semibold text-white">{node.actionTitle}</div>
                    <div className="text-[11px] text-slate-400">
                      Depends on:{' '}
                      {node.dependencies.length > 0 ? node.dependencies.join(', ') : 'None (Root)'}
                    </div>
                    <div className="text-[11px] text-emerald-400">
                      {AUTONOMY_LEVEL_LABELS[node.requiredAutonomyLevel]}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: EXPERIMENT LAB (Section 4) */}
      {activeSubTab === 'experiment_lab' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-purple-400" />
              Propose Structured Growth Experiment (7 Types)
            </h3>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Experiment Type</label>
                <select
                  value={expType}
                  onChange={(e) => setExpType(e.target.value as GrowthExperimentType)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200"
                >
                  {EXPERIMENT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label} ({t.value})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Experiment Title</label>
                <input
                  type="text"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Hypothesis</label>
                <textarea
                  rows={2}
                  value={expHypothesis}
                  onChange={(e) => setExpHypothesis(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Success Metric</label>
                  <input
                    type="text"
                    value={expMetric}
                    onChange={(e) => setExpMetric(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Min Sample Size (n)</label>
                  <input
                    type="number"
                    value={expMinSample}
                    onChange={(e) => setExpMinSample(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Baseline</label>
                  <input
                    type="number"
                    step="0.1"
                    value={expBaseline}
                    onChange={(e) => setExpBaseline(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Target</label>
                  <input
                    type="number"
                    step="0.1"
                    value={expTarget}
                    onChange={(e) => setExpTarget(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Budget ($)</label>
                  <input
                    type="number"
                    value={expBudget}
                    onChange={(e) => setExpBudget(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 font-mono"
                  />
                </div>
              </div>

              <button
                onClick={() => handleCreateExperiment()}
                className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold cursor-pointer"
              >
                Create Experiment (Lifecycle: HYPOTHESIS)
              </button>
            </div>

            {/* MEASUREMENT INPUTS */}
            <div className="pt-4 border-t border-slate-800 space-y-2.5 text-xs">
              <div className="font-semibold text-slate-200">
                Measurement Parameters (Enforces Min Sample Size Gate)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Treatment Val</label>
                  <input
                    type="number"
                    step="0.1"
                    value={measureTreatmentVal}
                    onChange={(e) => setMeasureTreatmentVal(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Sample Size (n)</label>
                  <input
                    type="number"
                    value={measureSampleSize}
                    onChange={(e) => setMeasureSampleSize(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Actual Cost ($)</label>
                  <input
                    type="number"
                    value={measureActualCost}
                    onChange={(e) => setMeasureActualCost(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Active & Completed Growth Experiments ({experiments.length})
            </h3>
            <p className="text-xs text-slate-400">
              Lifecycle: HYPOTHESIS → BASELINE → CONTROL → TREATMENT → EXECUTION → MEASUREMENT →
              ANALYSIS → CONCLUSION → LEARNING. Never declares a winner if sampleSize &lt;
              minimumSampleSize.
            </p>

            {experiments.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-800 rounded-lg text-xs text-slate-400">
                No experiments created yet. Create one on the left or from an Optimization
                Candidate.
              </div>
            ) : (
              <div className="space-y-3">
                {experiments.map((exp) => (
                  <div
                    key={exp.experimentId}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>
                        {exp.experimentType} · Stage:{' '}
                        <strong className="text-indigo-300">{exp.status}</strong>
                      </span>
                      <span className="font-mono text-emerald-300">
                        Conclusion: {exp.conclusion}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white">{exp.title}</div>
                    <p className="text-xs text-slate-300">{exp.hypothesis}</p>

                    <div className="grid grid-cols-4 gap-2 bg-slate-900 p-2.5 rounded text-xs font-mono">
                      <div>
                        <div className="text-[10px] text-slate-400">Baseline</div>
                        <div>{exp.baselineValue}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">Expected Target</div>
                        <div className="text-indigo-300">{exp.expectedTargetValue}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">Min Sample</div>
                        <div>n &gt;= {exp.minimumSampleSize}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">Window / Budget</div>
                        <div>
                          {exp.measurementWindowDays}d / ${exp.budgetAllocatedUsd}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-400">
                      Stopping Condition: {exp.stoppingCondition} · Risk Guardrail:{' '}
                      {exp.riskGuardrail}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {exp.status === 'HYPOTHESIS' && (
                        <button
                          onClick={() => handleStartExperiment(exp.experimentId)}
                          className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                        >
                          Start Experiment (EXECUTION)
                        </button>
                      )}
                      <button
                        onClick={() => handleMeasureExperiment(exp.experimentId)}
                        className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
                      >
                        Record Measurement & Compute Learning
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: GUARDRAIL MONITOR, AUTONOMY POLICY CENTER & BLOCKED ACTIONS */}
      {activeSubTab === 'guardrails_autonomy' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* GUARDRAIL MONITOR (10 DETERMINISTIC GUARDRAILS) */}
            <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Deterministic Business Guardrails Monitor (10 Enforced Thresholds)
              </h3>

              {guardrails[0] && (
                <div className="grid grid-cols-2 gap-2.5 text-xs bg-slate-950 border border-slate-800 rounded-lg p-3.5 font-mono">
                  <div>Max Budget: ${guardrails[0].maxBudgetUsd.toLocaleString()}</div>
                  <div>Max Spend: ${guardrails[0].maxSpendUsd.toLocaleString()}</div>
                  <div>Max Frequency: {guardrails[0].maxExecutionFrequencyPerDay}/day</div>
                  <div>Max Retries: {guardrails[0].maxRetryCount}</div>
                  <div>Min Confidence: {guardrails[0].minDataConfidence}</div>
                  <div>Min Sample Size: n &gt;= {guardrails[0].minSampleSize}</div>
                  <div>Max Loss: {guardrails[0].maxAcceptableLossPercent}%</div>
                  <div>Max Campaign Dev: {guardrails[0].maxCampaignDeviationPercent}%</div>
                  <div className="text-emerald-400">
                    Approval Required: {String(guardrails[0].approvalRequired)}
                  </div>
                  <div className="text-emerald-400">
                    Provider Health Req: {String(guardrails[0].providerHealthRequired)}
                  </div>
                </div>
              )}

              <div className="space-y-2.5 text-xs pt-2 border-t border-slate-800">
                <div className="font-semibold text-slate-200">
                  Interactive Guardrail Pre-Execution Evaluator
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-400 mb-1">Proposed Budget ($)</label>
                    <input
                      type="number"
                      value={evalBudgetUsd}
                      onChange={(e) => setEvalBudgetUsd(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Proposed Spend ($)</label>
                    <input
                      type="number"
                      value={evalSpendUsd}
                      onChange={(e) => setEvalSpendUsd(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Data Confidence (0–1)</label>
                    <input
                      type="number"
                      step="0.05"
                      value={evalConfidence}
                      onChange={(e) => setEvalConfidence(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Sample Size (n)</label>
                    <input
                      type="number"
                      value={evalSampleSize}
                      onChange={(e) => setEvalSampleSize(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-slate-300 pt-1">
                  <input
                    type="checkbox"
                    checked={evalHasApproval}
                    onChange={(e) => setEvalHasApproval(e.target.checked)}
                  />
                  <span>Has Human Approval for External Action</span>
                </label>

                <button
                  onClick={handleEvaluateGuardrails}
                  className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  Evaluate 10 Deterministic Guardrails
                </button>

                {evalResult && (
                  <div
                    className={`p-3 rounded-lg border text-xs ${
                      evalResult.allowed
                        ? 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
                        : 'bg-rose-950/60 border-rose-800 text-rose-200'
                    }`}
                  >
                    <div className="font-bold">{evalResult.structuredSummary}</div>
                    {evalResult.violations.map((v, idx) => (
                      <div key={idx} className="mt-1 font-mono text-[11px]">
                        • [{v.ruleField}] observed={String(v.observedValue)} vs threshold=
                        {String(v.thresholdValue)}: {v.structuredReason}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* AUTONOMY POLICY CENTER (LEVELS 0–5 PER AGENT) */}
            <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-indigo-400" />
                Autonomy Policy Center (Levels 0–5 · Agents Cannot Self-Escalate)
              </h3>
              <p className="text-xs text-slate-400">
                Level 5 (EXECUTE APPROVED ACTION) strictly requires prior human approval. Agents are
                cryptographically and deterministically blocked from increasing their own autonomy
                level.
              </p>

              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {autonomyPolicies.map((pol) => (
                  <div
                    key={pol.policyId}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white uppercase">
                        Agent: {pol.agent} · {pol.maxAutonomyLabel}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Budget Limit: ${pol.budgetLimitUsd} · Freq: {pol.frequencyLimitPerDay}/day ·
                        Risk Limit: {pol.riskLimit} · Approval Required:{' '}
                        {String(pol.approvalRequired)}
                      </div>
                    </div>
                    <select
                      value={pol.maxAutonomyLevel}
                      onChange={(e) =>
                        handleUpdateAutonomyLevel(
                          pol.policyId,
                          Number(e.target.value) as AutonomyLevel
                        )
                      }
                      className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <option value={0}>Level 0 — Observe</option>
                      <option value={1}>Level 1 — Analyze</option>
                      <option value={2}>Level 2 — Recommend</option>
                      <option value={3}>Level 3 — Simulate</option>
                      <option value={4}>Level 4 — Prepare for Approval</option>
                      <option value={5}>Level 5 — Execute Approved Action</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* BLOCKED ACTIONS PANEL (Section 18.10) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Blocked Actions & Loop Safety Panel ({blockedActions.length})
            </h3>
            {blockedActions.length === 0 ? (
              <p className="text-xs text-slate-400">
                No blocked actions or loop safety trips recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {blockedActions.map((b) => (
                  <div
                    key={b.id}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono text-amber-300 font-semibold">
                        [{b.type} · {b.status}]
                      </span>{' '}
                      <span className="text-slate-200">{b.reason}</span>
                    </div>
                    <span className="text-slate-500 font-mono text-[11px]">{b.timestamp}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: CONTINUOUS LEARNING, STRATEGY REVISIONS & AI GROWTH COPILOT */}
      {activeSubTab === 'learning_revisions_copilot' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEARNING & MEMORY FEED (Section 10 & 12) */}
            <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Continuous Learning & Verified Business Memory Feed ({learnings.length})
              </h3>
              <p className="text-xs text-slate-400">
                Compares EXPECTED vs ACTUAL deterministically (absolute error, percentage error,
                target achievement, cost variance, time variance). Unverified or low-sample outcomes
                never enter VERIFIED memory.
              </p>

              {learnings.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No experiment learnings recorded yet. Record an experiment measurement in the
                  Experiment Lab to compute deterministic learning.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {learnings.map((l) => (
                    <div
                      key={l.learningId}
                      className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-indigo-300">
                          {l.memoryCategory} · {l.learningType}
                        </span>
                        <span
                          className={`font-mono font-semibold ${
                            l.verificationStatus === 'VERIFIED'
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }`}
                        >
                          {l.verificationStatus}
                        </span>
                      </div>
                      <div className="font-semibold text-white">{l.title}</div>
                      <p className="text-slate-300">{l.summary}</p>
                      <div className="grid grid-cols-4 gap-2 bg-slate-900 p-2 rounded font-mono text-[11px]">
                        <div>Exp: {l.expectedValue}</div>
                        <div>Act: {l.actualValue}</div>
                        <div>Err: {l.percentageError}%</div>
                        <div>Achieved: {l.targetAchievementPercent}%</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* STRATEGY AUTO-REVISION HISTORY (Section 11) */}
            <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Strategy Auto-Revision Proposals & Version Chain ({strategyRevisions.length})
              </h3>
              <p className="text-xs text-slate-400">
                When measured outcomes diverge from expectations, the engine diagnoses root cause
                and proposes Strategy v1 → v2 → v3 revisions for human approval.
              </p>

              {strategyRevisions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No strategy revisions triggered yet. Divergent experiment outcomes (&gt;=15%
                  variance) automatically propose a Strategy Revision.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {strategyRevisions.map((rev) => (
                    <div
                      key={rev.revisionId}
                      className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-indigo-300 font-semibold">
                          Strategy {rev.strategyId}: v{rev.fromVersion} → v{rev.proposedVersion}
                        </span>
                        <span
                          className={`font-mono font-semibold ${
                            rev.approvalStatus === 'APPROVED'
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {rev.approvalStatus}
                        </span>
                      </div>
                      <div className="text-slate-200 font-medium">{rev.rootCauseAnalysis}</div>
                      <div className="text-slate-300">{rev.revisionProposal}</div>
                      {rev.approvalStatus === 'PENDING_APPROVAL' && (
                        <button
                          onClick={() => handleApproveRevision(rev.revisionId)}
                          className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          Approve Strategy Revision (Create v{rev.proposedVersion})
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* AI GROWTH COPILOT (Section 8) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Bot className="w-4 h-4 text-indigo-400" />
                  Grounded AI Growth Copilot (Strictly Grounded in Stored Evidence)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Answers what to improve next, why opportunities were detected, supporting
                  evidence, available experiments, previous outcomes, failed assumptions, risks,
                  approvals, recent changes, and blocked items.
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={copilotQuestion}
                onChange={(e) => setCopilotQuestion(e.target.value)}
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200"
              />
              <button
                onClick={handleAskCopilot}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                Ask Growth Copilot
              </button>
            </div>

            {copilot && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-indigo-300 font-semibold mb-1">1. What to Improve Next</div>
                  <div className="text-slate-200">{copilot.whatToImproveNext}</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-indigo-300 font-semibold mb-1">
                    2. Why Opportunity Was Detected
                  </div>
                  <div className="text-slate-200">{copilot.whyOpportunityDetected}</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-indigo-300 font-semibold mb-1">3. Supporting Evidence</div>
                  <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                    {copilot.supportingEvidence.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-indigo-300 font-semibold mb-1">
                    4. Available & Active Experiments
                  </div>
                  <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                    {copilot.availableExperiments.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-indigo-300 font-semibold mb-1">
                    5. Previous Experiment Outcomes & Failed Assumptions
                  </div>
                  <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                    {copilot.previousExperimentOutcomes.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                    {copilot.failedAssumptions.map((item, idx) => (
                      <li key={`fa-${idx}`} className="text-amber-300">
                        Failed Assumption: {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-indigo-300 font-semibold mb-1">
                    6. Actions Requiring Approval & Blocked Items
                  </div>
                  <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                    {copilot.actionsRequiringApproval.map((item, idx) => (
                      <li key={idx} className="text-emerald-300">
                        {item}
                      </li>
                    ))}
                    {copilot.currentlyBlockedItems.map((item, idx) => (
                      <li key={`blk-${idx}`} className="text-amber-300">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
