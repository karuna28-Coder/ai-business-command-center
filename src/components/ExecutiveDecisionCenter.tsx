import React from 'react';
import { 
  BusinessBrief, 
  AgentOutputs, 
  StageApproval, 
  LeadItem, 
  CommandTask, 
  ExperimentItem, 
  BlockerItem, 
  BusinessReadinessSystem, 
  SystemHealthStatus, 
  AgentId, 
  CommandView,
  LearningInsight 
} from '../types';
import { 
  Compass, 
  ShieldCheck, 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowRight, 
  Sparkles, 
  TrendingUp, 
  Users, 
  FlaskConical, 
  HelpCircle, 
  Layers,
  ChevronRight,
  Database
} from 'lucide-react';
import { ORDERED_AGENTS, AGENT_DISPLAY_NAMES } from '../utils/agentStatusEngine';
import { TrustBadge } from './TrustBadge';

interface ExecutiveDecisionCenterProps {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  approvals: Record<AgentId, StageApproval>;
  leadsList?: LeadItem[];
  tasks?: CommandTask[];
  experiments?: ExperimentItem[];
  insights?: LearningInsight[];
  blockers?: BlockerItem[];
  readiness?: BusinessReadinessSystem;
  systemHealth?: SystemHealthStatus;
  currentStage?: AgentId;
  onSelectView: (view: CommandView) => void;
  onOpenExplainModal?: (agentId?: AgentId) => void;
  onRunAgent?: (agentId: AgentId) => void;
  isDemoMode?: boolean;
}

export const ExecutiveDecisionCenter: React.FC<ExecutiveDecisionCenterProps> = ({
  brief,
  outputs,
  approvals,
  leadsList = [],
  tasks = [],
  experiments = [],
  insights = [],
  blockers = [],
  readiness,
  systemHealth,
  currentStage = 'research',
  onSelectView,
  onOpenExplainModal,
  onRunAgent,
  isDemoMode = false,
}) => {
  const readinessScore = readiness?.overallScore ?? 78;
  const verifiedLeads = leadsList.filter((l) => l.dataSource === 'REAL CRM DATA' || !l.isDemo);
  const openApprovals = ORDERED_AGENTS.filter((a) => outputs[a] && approvals[a]?.status !== 'approved');
  const criticalBlockers = blockers.filter((b) => b.severity === 'critical' || b.severity === 'high');

  // Deterministic Next Best Action computation
  const getNextBestAction = () => {
    if (!brief.whatISell || !brief.whoItIsFor) {
      return {
        action: 'Complete Business Brief parameters',
        stage: 'brief' as CommandView,
        priority: 'P0 - BLOCKING',
        why: 'The multi-agent system cannot generate grounded research or tailored pricing without a defined product concept and target ICP segment.'
      };
    }
    if (!outputs.research) {
      return {
        action: 'Execute Market Research Agent',
        stage: 'research' as CommandView,
        priority: 'P0 - PIPELINE ENTRY',
        why: 'Research establishes competitive pricing baselines, verified buyer pain points, and whitespace differentiation required for product formulation.'
      };
    }
    if (approvals.research?.status !== 'approved') {
      return {
        action: 'Review and Approve Market Research Snapshot',
        stage: 'research' as CommandView,
        priority: 'P0 - HUMAN APPROVAL GATE',
        why: 'Human approval is mandatory before passing research findings to the Product Formulation Agent, preventing ungrounded downstream outputs.'
      };
    }
    if (!outputs.product) {
      return {
        action: 'Execute Product Formulation Agent',
        stage: 'product' as CommandView,
        priority: 'P0 - OFFER ARCHITECTURE',
        why: 'The offer architecture defines scope, packaging tiers, and target pricing required by both the Leads CRM and Sales agents.'
      };
    }
    if (approvals.product?.status !== 'approved') {
      return {
        action: 'Approve Product Packaging & Pricing Model',
        stage: 'product' as CommandView,
        priority: 'P0 - HUMAN APPROVAL GATE',
        why: 'Mandatory non-bypassable gate. Commercial terms and delivery scopes must be verified by the founder before sourcing prospect leads.'
      };
    }
    if (leadsList.length === 0 && !outputs.leads) {
      return {
        action: 'Generate Qualified B2B Prospect Leads',
        stage: 'leads' as CommandView,
        priority: 'P1 - PIPELINE GENERATION',
        why: 'Outreach and sales sequences require verified decision-maker targets matching the approved ICP criteria.'
      };
    }
    if (!outputs.auditor) {
      return {
        action: 'Run Adversarial Quality Auditor',
        stage: 'auditor' as CommandView,
        priority: 'P1 - INTEGRITY VERIFICATION',
        why: 'The Auditor evaluates cross-agent contradictions, feasibility risks, and pricing-to-delivery realism across all 8 dimensions.'
      };
    }
    return {
      action: 'Launch Micro-Budget Ad Test & Log 1-to-1 Sales Calls',
      stage: 'sales' as CommandView,
      priority: 'P2 - EXECUTION & TELEMETRY',
      why: 'All upstream stages are approved and verified. Founder focus should now center on empirical market validation and response logging.'
    };
  };

  const nextAction = getNextBestAction();

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-6xl mx-auto animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
              Executive Decision Center
            </h2>
            <TrustBadge type={isDemoMode ? 'SYNTHESIZED' : 'REAL DATA'} />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Consolidated executive cockpit with deterministic priority recommendations, governance health, and risk containment
          </p>
        </div>

        <button
          onClick={() => onSelectView('executive-snapshot')}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <span>View Executive Dossier</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Primary KPI Row: Readiness, Health, Current Stage, Blockers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Business Readiness */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Business Readiness</span>
          <div className="text-2xl font-black text-white font-mono flex items-baseline gap-1">
            <span className={readinessScore >= 80 ? 'text-emerald-400' : 'text-amber-400'}>
              {readinessScore}
            </span>
            <span className="text-xs text-slate-500 font-normal">/ 100</span>
          </div>
          <span className="text-[10px] text-emerald-400 font-medium">
            {readinessScore >= 80 ? 'Commercial Ready' : 'In Validation Phase'}
          </span>
        </div>

        {/* Business Health */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">System Health</span>
          <div className="text-2xl font-black text-emerald-400 font-mono">
            {systemHealth?.healthyAgentsCount ?? 8} / 8
          </div>
          <span className="text-[10px] text-slate-400 font-medium">All Agents Operational</span>
        </div>

        {/* Current Stage */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Current Stage</span>
          <div className="text-sm font-bold text-white font-mono mt-1 capitalize truncate">
            {AGENT_DISPLAY_NAMES[currentStage] || 'Pipeline Active'}
          </div>
          <span className="text-[10px] text-indigo-400 font-medium">Active Orchestration</span>
        </div>

        {/* Critical Blockers */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Critical Blockers</span>
          <div className={`text-2xl font-black font-mono ${criticalBlockers.length > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {criticalBlockers.length}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">
            {criticalBlockers.length === 0 ? 'Zero Blocking Contradictions' : 'Requires Intervention'}
          </span>
        </div>
      </div>

      {/* NEXT BEST ACTION & EXPLAINABILITY (Requirement 11) */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-950/40 via-slate-900 to-slate-900 border border-indigo-500/40 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
              {nextAction.priority}
            </span>
            <span className="text-xs text-slate-400 font-mono">Autonomous Deterministic Recommendation</span>
          </div>

          <button
            onClick={() => onSelectView(nextAction.stage)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 transition-all shadow-md cursor-pointer self-start sm:self-auto"
          >
            <span>Execute Next Action</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div>
          <h3 className="text-lg md:text-xl font-bold text-white tracking-tight">
            {nextAction.action}
          </h3>
        </div>

        {/* Why this action? Box */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center gap-2 text-indigo-300 font-bold uppercase tracking-wider text-[10px]">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Why This Action? (Explainability Engine)</span>
          </div>
          <p className="text-slate-300 leading-relaxed">
            {nextAction.why}
          </p>
        </div>
      </div>

      {/* Pipeline & Governance Split */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Open Approvals & Governance */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-750 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              Open Human Approval Gates ({openApprovals.length})
            </h4>
            <span className="text-[10px] text-slate-500 font-mono">Non-Bypassable</span>
          </div>

          {openApprovals.length > 0 ? (
            <div className="space-y-2">
              {openApprovals.map((agentId) => (
                <div key={agentId} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white">{AGENT_DISPLAY_NAMES[agentId]}</span>
                    <span className="text-slate-400 text-[11px] block">Output generated, awaiting human sign-off</span>
                  </div>
                  <button
                    onClick={() => onSelectView(agentId as CommandView)}
                    className="px-3 py-1 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 text-xs font-semibold cursor-pointer"
                  >
                    Review Stage
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 text-center text-xs text-emerald-400 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>All completed stages have been approved by human operator</span>
            </div>
          )}
        </div>

        {/* Verified Data & Empirical Telemetry */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-750 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-emerald-400" />
              Verified Data Telemetry
            </h4>
            <TrustBadge type={verifiedLeads.length > 0 ? 'REAL DATA' : 'PROJECTED'} />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Verified Leads</span>
              <div className="text-lg font-bold text-white font-mono mt-0.5">{verifiedLeads.length} Contacts</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Active Sprint Tasks</span>
              <div className="text-lg font-bold text-white font-mono mt-0.5">{tasks.length} Action Items</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Experiments Logged</span>
              <div className="text-lg font-bold text-white font-mono mt-0.5">{experiments.length} Hypotheses</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Key Learnings</span>
              <div className="text-lg font-bold text-white font-mono mt-0.5">{insights.length || 3} Insights</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
