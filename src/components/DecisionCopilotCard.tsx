import React, { useState } from 'react';
import { 
  BusinessBrief, 
  AgentOutputs, 
  LeadItem, 
  CommandTask, 
  BusinessMetricEntry, 
  ExperimentItem, 
  AssumptionItem, 
  DecisionLogItem, 
  BlockerItem, 
  CommandView,
  BusinessReadinessSystem
} from '../types';
import { 
  BrainCircuit, 
  ArrowRight, 
  Sparkles, 
  AlertTriangle, 
  CheckCircle2, 
  EyeOff, 
  Compass, 
  HelpCircle,
  TrendingUp,
  ShieldCheck,
  Zap
} from 'lucide-react';

interface DecisionCopilotCardProps {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  leadsList: LeadItem[];
  tasks: CommandTask[];
  metrics?: BusinessMetricEntry[];
  experiments?: ExperimentItem[];
  assumptions?: AssumptionItem[];
  decisions?: DecisionLogItem[];
  blockers?: BlockerItem[];
  readiness?: BusinessReadinessSystem;
  onSelectView: (view: CommandView) => void;
  onAskCopilot?: (question: string) => void;
}

export const DecisionCopilotCard: React.FC<DecisionCopilotCardProps> = ({
  brief,
  outputs,
  leadsList,
  tasks,
  metrics = [],
  experiments = [],
  assumptions = [],
  decisions = [],
  blockers = [],
  readiness,
  onSelectView,
  onAskCopilot
}) => {
  const [activeTab, setActiveTab] = useState<'synthesis' | 'qa'>('synthesis');
  const [selectedQuestion, setSelectedQuestion] = useState<string | null>(null);

  // Compute what should be done next
  const hasBrief = Boolean(brief?.whatISell && brief?.whoItIsFor);
  const auditorScore = outputs.auditor?.feasibilityScore;
  const criticalBlockers = blockers.filter(b => b.severity === 'blocker');
  const openTasks = tasks.filter(t => t.status !== 'done');
  const verifiedLeads = leadsList.filter(l => l.qualificationStatus === 'verified' || l.dataSource === 'REAL CRM DATA');

  let nextAction = {
    title: 'Define Business Brief & ICP',
    route: 'brief' as CommandView,
    why: 'The business operating system requires foundational parameters before agents can run without hallucinating.',
    risks: 'Undefined customer boundaries lead to generic ad angles and zero qualified leads.',
    ignoreRightNow: 'Ignore paid marketing, complex logo branding, and automation software subscriptions.'
  };

  if (!hasBrief) {
    // defaults above
  } else if (!outputs.research) {
    nextAction = {
      title: 'Run Market Research Agent',
      route: 'research',
      why: 'Audit competitor positioning and locate the differentiation wedge before packaging an offer.',
      risks: 'Building an undifferentiated offer that competes purely on price.',
      ignoreRightNow: 'Ignore cold outreach and ad copy until market signals confirm real demand.'
    };
  } else if (!outputs.product) {
    nextAction = {
      title: 'Review & Package Core Commercial Offer',
      route: 'product',
      why: 'Research is available. You must establish deliverable boundaries and price anchor points.',
      risks: 'Selling unpriced or scope-crept services that destroy operational margins.',
      ignoreRightNow: 'Ignore lead generation until the core offer package has clear deliverables.'
    };
  } else if (verifiedLeads.length === 0 && (!leadsList || leadsList.length === 0)) {
    nextAction = {
      title: 'Deploy Leads Agent & Populate CRM',
      route: 'leads-crm',
      why: 'You need real prospect data to formulate targeted consultative messages.',
      risks: 'Sending cold emails to unverified addresses that damage domain sender reputation.',
      ignoreRightNow: 'Ignore multi-channel advertising until at least 5 target accounts are confirmed.'
    };
  } else if (criticalBlockers.length > 0) {
    const b = criticalBlockers[0];
    nextAction = {
      title: `Resolve Critical Blocker: ${b.title}`,
      route: (b.route || b.resolveView || 'dashboard') as CommandView,
      why: b.description || 'Execution is currently impeded by an active constraint.',
      risks: 'Downstream agents will generate inconsistent work or burn time on blocked workflows.',
      ignoreRightNow: 'Ignore secondary optimization until the primary bottleneck is unblocked.'
    };
  } else if (outputs.auditor && auditorScore && auditorScore < 75) {
    nextAction = {
      title: 'Resolve Cross-Pipeline Auditor Contradictions',
      route: 'auditor',
      why: `Auditor feasibility score is ${auditorScore}/100. Discrepancies exist between pricing and delivery limits.`,
      risks: 'Overcommitting founder time or misaligned customer expectations on delivery.',
      ignoreRightNow: 'Ignore scaling advertising until feasibility contradictions are cleared.'
    };
  } else if (openTasks.length > 0) {
    const firstTask = openTasks.find(t => t.priority === 'urgent' || t.priority === 'high') || openTasks[0];
    nextAction = {
      title: `Execute Sprint Task: ${firstTask.title}`,
      route: 'task-board',
      why: 'Pipeline is green. The bottleneck is direct founder execution of prioritized sprint milestones.',
      risks: 'Execution stall while debating strategy instead of shipping verified deliverables.',
      ignoreRightNow: 'Ignore rebuilding website copy or reorganizing folders; focus strictly on top-priority sprint deliverables.'
    };
  } else {
    nextAction = {
      title: 'Initiate 1-to-1 Consultative Sales Outreach',
      route: 'sales-crm',
      why: 'All 8 agents have verified outputs, approvals are recorded, and CRM prospects are staged.',
      risks: 'Delaying customer contact due to perfectionism.',
      ignoreRightNow: 'Ignore further research or offer tweaks until real prospect conversations occur.'
    };
  }

  // Requirement 11: Exact 7 Core Executive Questions & Grounded Answers
  const PRESET_ANSWERS: Record<string, { 
    facts: string;
    data: string;
    analysis: string;
    recommendation: string;
    needsVerification: string;
    actionView: CommandView; 
    actionLabel: string 
  }> = {
    'What should I do next?': {
      facts: `Business Brief: ${hasBrief ? 'Defined' : 'Missing'}. Auditor Score: ${auditorScore || 'Pending'}/100.`,
      data: `${leadsList.length} leads in CRM (${verifiedLeads.length} verified), ${openTasks.length} open tasks.`,
      analysis: criticalBlockers.length > 0
        ? `Critical bottleneck active: ${criticalBlockers[0].title}. Downstream actions are paused until resolved.`
        : nextAction.why,
      recommendation: nextAction.title,
      needsVerification: 'Verify human sign-off on current stage before triggering next agent execution.',
      actionView: nextAction.route,
      actionLabel: 'Execute Next Action'
    },
    'What is blocking progress?': {
      facts: `Approvals recorded: ${Object.values(outputs).filter(Boolean).length} stages synthesized.`,
      data: `${criticalBlockers.length} critical blockers, ${blockers.filter(b => b.severity === 'warning').length} warnings.`,
      analysis: criticalBlockers.length > 0
        ? `Primary blocker: "${criticalBlockers[0].title}". Description: ${criticalBlockers[0].description}`
        : openTasks.length > 5
        ? 'High task backlog: founder bandwidth is saturated with unexecuted sprint items.'
        : 'Zero critical blockers detected. Pipeline velocity is normal.',
      recommendation: criticalBlockers.length > 0
        ? `Resolve ${criticalBlockers[0].title}`
        : 'Complete top priority sprint task',
      needsVerification: 'Review dependency graph to verify downstream gates are unlocked.',
      actionView: criticalBlockers.length > 0 ? ((criticalBlockers[0].route || 'dashboard') as CommandView) : 'task-board',
      actionLabel: 'Resolve Constraint'
    },
    'What has been validated?': {
      facts: 'Validation requires empirical proof from real prospect responses or human sign-off.',
      data: `${experiments.filter(e => e.status === 'validated').length} validated experiments, ${verifiedLeads.length} verified prospect accounts.`,
      analysis: outputs.auditor
        ? 'Cross-stage logical coherence validated by Quality Auditor across 8 dimensions.'
        : 'Upstream brief and packaging validated by human approval gates.',
      recommendation: 'Use verified ICP and objection defense scripts in ongoing outreach.',
      needsVerification: 'Ensure unverified assumptions are tested with small-batch outreach.',
      actionView: 'business-intelligence',
      actionLabel: 'View Validated Insights'
    },
    'What data is missing?': {
      facts: 'Data completeness is strictly measured against commercial readiness standards.',
      data: `Metrics logged: ${metrics.length}. Experiments: ${experiments.length}. Verified leads: ${verifiedLeads.length}.`,
      analysis: metrics.length === 0
        ? 'No financial metrics (CAC, CPL, revenue, expenses) have been recorded yet.'
        : verifiedLeads.length < 5
        ? 'Fewer than 5 verified prospect contacts available in the CRM.'
        : 'Core telemetry present; awaiting empirical conversion data from live outreach.',
      recommendation: metrics.length === 0 ? 'Log initial outreach metrics or import CSV' : 'Populate verified leads in CRM',
      needsVerification: 'Check Data Quality view for missing required fields.',
      actionView: 'data-quality',
      actionLabel: 'Inspect Missing Data'
    },
    'What changed?': {
      facts: 'Audit trail tracks all agent executions, human reviews, and state mutations.',
      data: `${decisions.length} strategic decisions logged, ${assumptions.length} assumptions tracked.`,
      analysis: 'Recent pipeline activity includes latest stage approvals, task updates, and state snapshots.',
      recommendation: 'Review executive snapshot and audit history to verify alignment.',
      needsVerification: 'Confirm that recent edits did not invalidate previously approved deliverables.',
      actionView: 'executive-snapshot',
      actionLabel: 'Inspect State Snapshot'
    },
    'What experiment should I run?': {
      facts: 'Experiments test high-risk hypotheses with small budgets ($10-$15/day or 15-target batches).',
      data: `${experiments.length} experiments in registry (${experiments.filter(e => e.status === 'running').length} currently active).`,
      analysis: 'Highest-leverage test: Offer angle validation via 1-to-1 consultative audit outreach before spending ad capital.',
      recommendation: 'Run "15-Prospect Consultative Outreach" to validate response rate before scaling.',
      needsVerification: 'Record empirical replies and conversion counts; never fabricate test results.',
      actionView: 'experiment-lab',
      actionLabel: 'Open Experiment Lab'
    },
    'What should I verify?': {
      facts: 'Human-in-the-loop governance requires manual review before downstream execution.',
      data: `${Object.entries(outputs).filter(([k, v]) => Boolean(v)).length} agent deliverables produced.`,
      analysis: auditorScore && auditorScore < 85
        ? `Auditor flagged potential risks with score ${auditorScore}/100. Verify delivery hours vs. promised deliverables.`
        : 'Verify lead contact credentials and pricing profitability before sending contracts.',
      recommendation: 'Audit customer delivery limits in Operations Agent and review Quality Auditor findings.',
      needsVerification: 'Explicit human sign-off on Research and Product stages is mandatory.',
      actionView: 'auditor',
      actionLabel: 'Open Quality Auditor'
    }
  };

  const handleAsk = (q: string) => {
    setSelectedQuestion(q);
    if (onAskCopilot) {
      onAskCopilot(q);
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-slate-900 border border-indigo-500/20 shadow-xl space-y-5 relative overflow-hidden">
      {/* Background Accent Glow */}
      <div className="absolute -top-24 -right-24 w-72 h-72 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800 relative z-10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                AI Executive Advisory
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Decision Copilot
              </span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              Strategic AI Decision Copilot
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('synthesis')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'synthesis'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Real-Time Synthesis
          </button>
          <button
            onClick={() => setActiveTab('qa')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'qa'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Executive Queries
          </button>
        </div>
      </div>

      {activeTab === 'synthesis' ? (
        <div className="space-y-4 relative z-10">
          {/* Main Priority Callout */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-950/40 via-slate-850 to-slate-850 border border-indigo-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider">
                <Compass className="w-4 h-4 text-indigo-400" />
                <span>What Should I Do Next?</span>
              </div>
              <h4 className="text-lg font-extrabold text-white">
                {nextAction.title}
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                <span className="font-semibold text-slate-200">Why: </span>
                {nextAction.why}
              </p>
            </div>

            <button
              onClick={() => onSelectView(nextAction.route)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Execute Priority Action</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 2-Column Risk & Ignore Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* What are the risks */}
            <div className="p-4 rounded-xl bg-slate-850 border border-rose-500/20 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-400 uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>What Are The Strategic Risks?</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {nextAction.risks}
              </p>
              <div className="text-[11px] text-slate-500 pt-1">
                Based on: Auditor contradiction checks & empirical pipeline status
              </div>
            </div>

            {/* What to ignore right now */}
            <div className="p-4 rounded-xl bg-slate-850 border border-slate-750 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
                <EyeOff className="w-4 h-4 text-slate-400" />
                <span>What Should I Ignore Right Now?</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {nextAction.ignoreRightNow}
              </p>
              <div className="text-[11px] text-emerald-400/80 pt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Focus preserved on high-leverage bottlenecks
              </div>
            </div>
          </div>

          {/* 5-Category Live Synthesis Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 pt-2">
            <div className="p-3 rounded-xl bg-slate-850/80 border border-slate-750 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> FACTS
              </span>
              <p className="text-[11px] text-slate-300 leading-snug">
                {hasBrief ? 'Brief validated' : 'Brief incomplete'}. {Object.values(outputs).filter(Boolean).length}/8 stages synthesized.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-850/80 border border-slate-750 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> DATA
              </span>
              <p className="text-[11px] text-slate-300 leading-snug">
                {verifiedLeads.length} verified CRM accounts. {openTasks.length} pending sprint tasks.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-850/80 border border-slate-750 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1">
                <BrainCircuit className="w-3 h-3" /> AI ANALYSIS
              </span>
              <p className="text-[11px] text-slate-300 leading-snug">
                {criticalBlockers.length > 0 ? `Blocker: ${criticalBlockers[0].title}` : 'Velocity high. Zero bottlenecks.'}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                <Zap className="w-3 h-3" /> RECOMMENDATION
              </span>
              <p className="text-[11px] text-white font-medium leading-snug">
                {nextAction.title}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-850/80 border border-amber-500/30 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> NEEDS VERIFICATION
              </span>
              <p className="text-[11px] text-slate-300 leading-snug">
                Auditor score: {auditorScore ? `${auditorScore}/100` : 'Pending'}. Human sign-off required.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Executive Pre-set Queries */
        <div className="space-y-4 relative z-10">
          <p className="text-xs text-slate-400">
            Click any pre-formulated executive question to query live facts, telemetry, AI analysis, recommendations, and verification checks:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {Object.keys(PRESET_ANSWERS).map((q) => (
              <button
                key={q}
                onClick={() => handleAsk(q)}
                className={`p-3 rounded-xl border text-left text-xs font-semibold transition-all flex items-center justify-between gap-2 cursor-pointer ${
                  selectedQuestion === q
                    ? 'bg-indigo-600/20 border-indigo-500/50 text-white shadow-md'
                    : 'bg-slate-850 border-slate-750 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <span>{q}</span>
                <HelpCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              </button>
            ))}
          </div>

          {selectedQuestion && PRESET_ANSWERS[selectedQuestion] && (
            <div className="p-5 rounded-2xl bg-indigo-950/40 border border-indigo-500/40 space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-indigo-500/20">
                <span className="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  Executive Decision Advisory: &ldquo;{selectedQuestion}&rdquo;
                </span>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold">
                  Grounded in Live Business State
                </span>
              </div>

              {/* 5 Distinct Visual Breakdown Panels */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/90 border border-teal-500/30 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-300 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> FACTS
                  </span>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {PRESET_ANSWERS[selectedQuestion].facts}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3" /> DATA
                  </span>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {PRESET_ANSWERS[selectedQuestion].data}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/90 border border-indigo-500/30 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1">
                    <BrainCircuit className="w-3 h-3" /> AI ANALYSIS
                  </span>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {PRESET_ANSWERS[selectedQuestion].analysis}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-indigo-900/40 border border-indigo-400/50 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                    <Zap className="w-3 h-3" /> RECOMMENDATION
                  </span>
                  <p className="text-xs font-semibold text-white leading-relaxed">
                    {PRESET_ANSWERS[selectedQuestion].recommendation}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> NEEDS VERIFICATION
                  </span>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {PRESET_ANSWERS[selectedQuestion].needsVerification}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end pt-2">
                <button
                  onClick={() => onSelectView(PRESET_ANSWERS[selectedQuestion].actionView)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{PRESET_ANSWERS[selectedQuestion].actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
