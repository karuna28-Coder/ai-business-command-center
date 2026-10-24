import React from 'react';
import { 
  CommandView, 
  AgentId, 
  StageApproval, 
  AgentOutputs, 
  BusinessBrief, 
  LeadItem, 
  CommandTask 
} from '../types';
import { 
  LayoutDashboard, 
  Play, 
  Network, 
  ShieldCheck, 
  Sparkles, 
  Search, 
  Package, 
  Users, 
  FileText, 
  Megaphone, 
  Send, 
  Sliders, 
  CheckCircle2, 
  Clock, 
  Lock, 
  ArrowRight,
  Database,
  Briefcase,
  Layers,
  Award
} from 'lucide-react';
import { ORDERED_AGENTS, AGENT_DISPLAY_NAMES } from '../utils/agentStatusEngine';
import { BusinessJourneyStoryline } from './BusinessJourneyStoryline';
import { ProjectCredibilityPanel } from './ProjectCredibilityPanel';

interface ExpoHomeViewProps {
  onSelectView: (view: CommandView) => void;
  onLaunchDemo: () => void;
  onOpenCredibility?: () => void;
  approvals: Record<AgentId, StageApproval>;
  outputs: AgentOutputs;
  leadsList?: LeadItem[];
  tasks?: CommandTask[];
  brief: BusinessBrief;
  isDemoMode?: boolean;
}

const AGENTS_METADATA: Record<AgentId, { role: string; deliverable: string; icon: React.ElementType }> = {
  research: { role: 'Market Analyst', deliverable: 'Demand signals, competitor audit & differentiation wedge', icon: Search },
  product: { role: 'Offer Packaging & CPO', deliverable: 'Recommended offer package, price model, 3 pre-sale checks', icon: Package },
  leads: { role: 'Growth Strategist', deliverable: 'Boolean search strings, ICP criteria, verified prospect CRM', icon: Users },
  content: { role: 'Editorial Lead', deliverable: '7-day organic authority calendar & conversion hooks', icon: FileText },
  ads: { role: 'Paid Performance', deliverable: 'Direct response copy, micro-test budgets ($10/day), kill metrics', icon: Megaphone },
  sales: { role: 'Consultative CRM', deliverable: 'Personalized 1-to-1 diagnostic outreach & objection defense', icon: Send },
  operations: { role: 'COO & Execution', deliverable: 'Daily top 5 sprint priorities & 30-day velocity roadmap', icon: Sliders },
  auditor: { role: 'Quality & Feasibility', deliverable: 'Cross-pipeline contradiction check & feasibility audit', icon: ShieldCheck },
};

export const ExpoHomeView: React.FC<ExpoHomeViewProps> = ({
  onSelectView,
  onLaunchDemo,
  onOpenCredibility,
  approvals,
  outputs,
  leadsList = [],
  tasks = [],
  brief,
  isDemoMode = false,
}) => {
  const approvedCount = ORDERED_AGENTS.filter((a) => approvals?.[a]?.status === 'approved').length;
  const verifiedLeads = leadsList.filter((l) => l.dataSource === 'REAL CRM DATA' || !l.isDemo);

  return (
    <div className="p-6 md:p-10 space-y-10 max-w-6xl mx-auto animate-in fade-in duration-300">
      {/* Hero Section */}
      <div className="relative p-8 md:p-12 rounded-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-slate-750 shadow-2xl overflow-hidden space-y-6">
        {/* Ambient Glow */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Autonomous Multi-Agent Enterprise OS • Expo Edition</span>
          </div>

          <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight leading-tight">
            AI BUSINESS <span className="bg-gradient-to-r from-indigo-400 via-purple-300 to-emerald-400 bg-clip-text text-transparent">COMMAND CENTER</span>
          </h1>

          <p className="text-base md:text-lg font-medium text-indigo-200">
            &ldquo;An 8-Agent AI System for Business Research, Execution, Measurement and Decision Support&rdquo;
          </p>

          <p className="text-xs md:text-sm text-slate-300 leading-relaxed max-w-3xl">
            An executive autonomous operating system where 8 specialized AI agents orchestrate market research, offer architecture, prospect qualification, editorial content, micro-budget ad staging, 1-to-1 consultative sales, sprint operations, and adversarial quality auditing — bound by non-bypassable human approval gates and empirical provenance.
          </p>

          {/* 4 Core Expo CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => onSelectView('dashboard')}
              className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Launch Workspace</span>
            </button>

            <button
              onClick={onLaunchDemo}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Launch Expo Demo</span>
            </button>

            <button
              onClick={() => onSelectView('judge-mode')}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>Judge Mode</span>
            </button>

            <button
              onClick={() => onSelectView('agent-network')}
              className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
            >
              <Network className="w-4 h-4 text-sky-400" />
              <span>View Architecture</span>
            </button>
          </div>
        </div>

        {/* 7 Core Capabilities Pillars */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-4 border-t border-slate-800/80 relative z-10">
          <div className="p-3 rounded-xl bg-slate-850/70 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">1. Architecture</span>
            <div className="text-xs font-bold text-white mt-1">8-Agent System</div>
            <span className="text-[9px] text-indigo-400">Sequential Flow</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-850/70 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">2. Governance</span>
            <div className="text-xs font-bold text-amber-300 mt-1">Human-in-the-Loop</div>
            <span className="text-[9px] text-slate-400">{approvedCount}/8 Approved</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-850/70 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">3. Memory</span>
            <div className="text-xs font-bold text-sky-300 mt-1">Persistent Memory</div>
            <span className="text-[9px] text-slate-400">Cross-Session State</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-850/70 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">4. Integrity</span>
            <div className="text-xs font-bold text-emerald-400 mt-1">Real Data + Provenance</div>
            <span className="text-[9px] text-emerald-400">8 Trust Badges</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-850/70 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">5. Intelligence</span>
            <div className="text-xs font-bold text-purple-300 mt-1">Business Intelligence</div>
            <span className="text-[9px] text-slate-400">Synthesis Engine</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-850/70 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">6. Growth Loop</span>
            <div className="text-xs font-bold text-teal-300 mt-1">Experimentation</div>
            <span className="text-[9px] text-slate-400">Hypothesis Testing</span>
          </div>

          <div className="p-3 rounded-xl bg-slate-850/70 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">7. Action</span>
            <div className="text-xs font-bold text-rose-300 mt-1">Decision Support</div>
            <span className="text-[9px] text-rose-400">Next Best Action</span>
          </div>
        </div>
      </div>

      {/* 8-Agent Architecture Visualizer */}
      <div className="p-6 md:p-8 rounded-3xl bg-slate-900 border border-slate-750 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                System Topology
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/10 text-sky-300 border border-sky-500/20">
                Cross-Agent Pipeline
              </span>
            </div>
            <h2 className="text-xl font-bold text-white mt-1">
              8-Agent Autonomous Architecture
            </h2>
          </div>

          <button
            onClick={() => onSelectView('agent-network')}
            className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Interactive Network Map</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 8-Agent Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ORDERED_AGENTS.map((agentId, index) => {
            const meta = AGENTS_METADATA[agentId];
            const Icon = meta.icon;
            const approval = approvals?.[agentId];
            const hasOut = Boolean(outputs?.[agentId]);
            const isApproved = approval?.status === 'approved';

            return (
              <div
                key={agentId}
                onClick={() => onSelectView(agentId)}
                className="p-4 rounded-2xl bg-slate-850 hover:bg-slate-800 border border-slate-750 hover:border-indigo-500/40 transition-all duration-150 flex flex-col justify-between space-y-3 cursor-pointer group"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold text-slate-500 group-hover:text-indigo-400 transition-colors">
                      Agent #0{index + 1}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      isApproved
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                        : hasOut
                        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}>
                      {isApproved ? '✓ APPROVED' : hasOut ? 'REVIEW' : 'IDLE'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 mt-2.5">
                    <div className="p-2 rounded-xl bg-slate-800 text-indigo-400 border border-slate-700 group-hover:border-indigo-500/40 group-hover:bg-indigo-500/10 transition-colors shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white group-hover:text-indigo-300 transition-colors">
                        {AGENT_DISPLAY_NAMES[agentId]}
                      </h4>
                      <span className="text-[11px] text-slate-400 block">{meta.role}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-2.5 line-clamp-2 leading-relaxed">
                    {meta.deliverable}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 group-hover:text-indigo-400 transition-colors">
                  <span>Inspect Agent Stage</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 10-Step Business Journey Component */}
      <BusinessJourneyStoryline
        brief={brief}
        outputs={outputs}
        approvals={approvals}
        leadsList={leadsList}
        tasks={tasks}
        onSelectView={onSelectView}
      />

      {/* Project Credibility Component (Directly Visible on Expo Landing) */}
      <div id="project-credibility-section">
        <ProjectCredibilityPanel
          isDemoMode={isDemoMode}
          realLeadsCount={verifiedLeads.length}
          tasksCount={tasks.length}
          approvedStagesCount={approvedCount}
        />
      </div>
    </div>
  );
};
