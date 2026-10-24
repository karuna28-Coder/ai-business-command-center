import React from 'react';
import { 
  AgentId, 
  CommandView, 
  StageApproval, 
  AgentOutputs 
} from '../types';
import { 
  LayoutDashboard, 
  Lightbulb, 
  Bot, 
  Users, 
  PenTool, 
  Megaphone, 
  Briefcase, 
  CheckSquare, 
  BarChart3, 
  BrainCircuit, 
  FileText, 
  Sliders, 
  ChevronLeft, 
  ChevronRight, 
  Search, 
  Package, 
  Target, 
  Share2, 
  ShieldCheck, 
  Lock, 
  CheckCircle2, 
  AlertCircle, 
  Clock,
  Sparkles,
  FlaskConical,
  Calendar,
  Network,
  History,
  FileSpreadsheet,
  TrendingUp,
  Database,
  HardDrive,
  Presentation,
  GitCommit,
  FileCheck,
  Terminal,
  Compass,
  Award
} from 'lucide-react';

interface SidebarProps {
  currentView: CommandView;
  onSelectView: (view: CommandView) => void;
  approvals: Record<AgentId, StageApproval>;
  outputs: AgentOutputs;
  isStageUnlocked: (stageId: AgentId) => boolean;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  activeStageId: AgentId;
  isDemoMode?: boolean;
}

interface AgentNavItem {
  id: AgentId;
  label: string;
  shortLabel: string;
  role: string;
  icon: React.ReactNode;
}

export const AGENTS_NAV: AgentNavItem[] = [
  { id: 'research', label: '1. Research Agent', shortLabel: 'Research', role: 'Market Analyst', icon: <Search className="w-4 h-4" /> },
  { id: 'product', label: '2. Product Agent', shortLabel: 'Product', role: 'CPO & Packaging', icon: <Package className="w-4 h-4" /> },
  { id: 'leads', label: '3. Leads Agent', shortLabel: 'Leads', role: 'Growth Strategist', icon: <Target className="w-4 h-4" /> },
  { id: 'content', label: '4. Content Agent', shortLabel: 'Content', role: 'Editorial Lead', icon: <Share2 className="w-4 h-4" /> },
  { id: 'ads', label: '5. Ads Agent', shortLabel: 'Ads', role: 'Paid Performance', icon: <Megaphone className="w-4 h-4" /> },
  { id: 'sales', label: '6. Sales Agent', shortLabel: 'Sales', role: 'Consultative CRM', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'operations', label: '7. Operations Agent', shortLabel: 'Operations', role: 'COO & Execution', icon: <Sliders className="w-4 h-4" /> },
  { id: 'auditor', label: '8. Auditor Agent', shortLabel: 'Auditor', role: 'Quality & Feasibility', icon: <ShieldCheck className="w-4 h-4" /> },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  approvals,
  outputs,
  isStageUnlocked,
  isCollapsed,
  onToggleCollapse,
  activeStageId,
  isDemoMode = false,
}) => {
  const getStageState = (agentId: AgentId) => {
    const isUnlocked = isStageUnlocked(agentId);
    const approval = approvals[agentId]?.status;
    const hasOutput = Boolean(outputs[agentId]);

    if (!isUnlocked) {
      return { label: 'LOCKED', icon: <Lock className="w-3.5 h-3.5 text-slate-500" />, badgeColor: 'text-slate-500' };
    }
    if (approval === 'approved') {
      return { label: 'COMPLETED', icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />, badgeColor: 'text-emerald-400' };
    }
    if (approval === 'rejected') {
      return { label: 'REVISION', icon: <AlertCircle className="w-3.5 h-3.5 text-amber-400" />, badgeColor: 'text-amber-400' };
    }
    if (hasOutput) {
      return { label: 'REVIEW', icon: <Clock className="w-3.5 h-3.5 text-blue-400" />, badgeColor: 'text-blue-400' };
    }
    if (agentId === activeStageId) {
      return { label: 'ACTIVE', icon: <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse inline-block" />, badgeColor: 'text-indigo-400' };
    }
    return { label: 'WAITING', icon: <Clock className="w-3.5 h-3.5 text-slate-400" />, badgeColor: 'text-slate-400' };
  };

  const navItemClass = (active: boolean) =>
    `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
      active
        ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 shadow-sm'
        : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
    }`;

  return (
    <aside
      className={`h-screen sticky top-0 flex flex-col bg-slate-950 text-slate-200 border-r border-slate-800/80 transition-all duration-300 z-30 select-none ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
        {!isCollapsed ? (
          <div className="overflow-hidden">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs shadow-md shadow-indigo-500/20">
                AI
              </span>
              <span className="font-bold tracking-tight text-white text-sm truncate">
                MONEY-MAKING TEAM
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium tracking-wide">
              AI Business Command Center
            </p>
          </div>
        ) : (
          <div className="w-full flex justify-center">
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
              AI
            </span>
          </div>
        )}
        <button
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label="Toggle sidebar"
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4 scrollbar-thin scrollbar-thumb-slate-800">
        {/* Core Navigation */}
        <div className="space-y-1">
          <button
            onClick={() => onSelectView('dashboard')}
            className={`w-full ${navItemClass(currentView === 'dashboard')}`}
            title="Command Center Dashboard"
          >
            <LayoutDashboard className="w-4 h-4 shrink-0 text-slate-400" />
            {!isCollapsed && <span>Dashboard</span>}
          </button>

          <button
            onClick={() => onSelectView('business-intelligence')}
            className={`w-full ${navItemClass(currentView === 'business-intelligence' || currentView === 'intelligence')}`}
            title="Business Intelligence Center"
          >
            <BrainCircuit className="w-4 h-4 shrink-0 text-indigo-400" />
            {!isCollapsed && (
              <div className="flex items-center justify-between w-full">
                <span className="font-semibold">Intelligence Center</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold">
                  V5
                </span>
              </div>
            )}
          </button>

          <button
            onClick={() => onSelectView('brief')}
            className={`w-full ${navItemClass(currentView === 'brief')}`}
            title="Business Brief"
          >
            <Lightbulb className="w-4 h-4 shrink-0 text-amber-400" />
            {!isCollapsed && (
              <div className="flex items-center justify-between w-full">
                <span>Business Brief</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                  Input
                </span>
              </div>
            )}
          </button>
        </div>

        {/* AI Team Workflow Section */}
        <div>
          {!isCollapsed && (
            <div className="px-3 pb-1.5 pt-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-indigo-400" />
                AI Team (8 Agents)
              </span>
            </div>
          )}

          <div className="space-y-1">
            {AGENTS_NAV.map((agent) => {
              const state = getStageState(agent.id);
              const isActive = currentView === agent.id;
              return (
                <button
                  key={agent.id}
                  onClick={() => onSelectView(agent.id)}
                  className={`w-full ${navItemClass(isActive)}`}
                  title={`${agent.label} (${agent.role}) - ${state.label}`}
                >
                  <span className="shrink-0">{agent.icon}</span>
                  {!isCollapsed && (
                    <div className="flex items-center justify-between w-full min-w-0">
                      <span className="truncate text-xs">{agent.shortLabel}</span>
                      <span className="flex items-center gap-1 text-[10px] ml-1">
                        {state.icon}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspaces & Operational Execution */}
        <div>
          {!isCollapsed && (
            <div className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Execution Workspaces
            </div>
          )}

          <div className="space-y-1">
            <button
              onClick={() => onSelectView('leads-crm')}
              className={`w-full ${navItemClass(currentView === 'leads-crm')}`}
              title="Lead Workspace CRM"
            >
              <Users className="w-4 h-4 shrink-0 text-emerald-400" />
              {!isCollapsed && <span>Lead Workspace</span>}
            </button>

            <button
              onClick={() => onSelectView('content-studio')}
              className={`w-full ${navItemClass(currentView === 'content-studio')}`}
              title="Content Studio Calendar"
            >
              <PenTool className="w-4 h-4 shrink-0 text-sky-400" />
              {!isCollapsed && <span>Content Studio</span>}
            </button>

            <button
              onClick={() => onSelectView('campaign-center')}
              className={`w-full ${navItemClass(currentView === 'campaign-center')}`}
              title="Campaign Center"
            >
              <Megaphone className="w-4 h-4 shrink-0 text-purple-400" />
              {!isCollapsed && <span>Campaign Center</span>}
            </button>

            <button
              onClick={() => onSelectView('sales-crm')}
              className={`w-full ${navItemClass(currentView === 'sales-crm')}`}
              title="Sales CRM & Outreach"
            >
              <Briefcase className="w-4 h-4 shrink-0 text-teal-400" />
              {!isCollapsed && <span>Sales Workspace</span>}
            </button>

            <button
              onClick={() => onSelectView('tasks')}
              className={`w-full ${navItemClass(currentView === 'tasks')}`}
              title="Task Board (Kanban)"
            >
              <CheckSquare className="w-4 h-4 shrink-0 text-orange-400" />
              {!isCollapsed && <span>Task Board</span>}
            </button>

            <button
              onClick={() => onSelectView('experiment-lab')}
              className={`w-full ${navItemClass(currentView === 'experiment-lab')}`}
              title="Experiment Lab & Hypotheses"
            >
              <FlaskConical className="w-4 h-4 shrink-0 text-amber-400" />
              {!isCollapsed && <span>Experiment Lab</span>}
            </button>

            <button
              onClick={() => onSelectView('execution-plan')}
              className={`w-full ${navItemClass(currentView === 'execution-plan')}`}
              title="30-Day Execution Roadmap"
            >
              <Calendar className="w-4 h-4 shrink-0 text-emerald-400" />
              {!isCollapsed && <span>30-Day Plan</span>}
            </button>

            <button
              onClick={() => onSelectView('analytics')}
              className={`w-full ${navItemClass(currentView === 'analytics')}`}
              title="Pipeline Analytics"
            >
              <BarChart3 className="w-4 h-4 shrink-0 text-indigo-400" />
              {!isCollapsed && <span>Analytics</span>}
            </button>
          </div>
        </div>

        {/* Real Operations & Data Governance (V6) */}
        <div>
          {!isCollapsed && (
            <div className="px-3 pb-1.5 pt-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
                Real Data & Operations
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                V6
              </span>
            </div>
          )}

          <div className="space-y-1">
            <button
              onClick={() => onSelectView('data-import')}
              className={`w-full ${navItemClass(currentView === 'data-import')}`}
              title="Real Data Import Center (CSV)"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0 text-indigo-400" />
              {!isCollapsed && <span>Data Import</span>}
            </button>

            <button
              onClick={() => onSelectView('business-metrics')}
              className={`w-full ${navItemClass(currentView === 'business-metrics')}`}
              title="Business Metrics & Unit Economics"
            >
              <TrendingUp className="w-4 h-4 shrink-0 text-emerald-400" />
              {!isCollapsed && <span>Business Metrics</span>}
            </button>

            <button
              onClick={() => onSelectView('data-quality')}
              className={`w-full ${navItemClass(currentView === 'data-quality')}`}
              title="Data Quality & Hygiene Center"
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-teal-400" />
              {!isCollapsed && <span>Data Quality</span>}
            </button>
          </div>
        </div>

        {/* Expo & Workflow Verification (V8) */}
        <div>
          {!isCollapsed && (
            <div className="px-3 pb-1.5 pt-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <Presentation className="w-3.5 h-3.5 text-amber-400" />
                Expo & Governance
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold">
                V8
              </span>
            </div>
          )}

          <div className="space-y-1">
            <button
              onClick={() => onSelectView('expo-home')}
              className={`w-full ${navItemClass(currentView === 'expo-home')}`}
              title="Expo Landing Experience & Architecture"
            >
              <Sparkles className="w-4 h-4 shrink-0 text-amber-400" />
              {!isCollapsed && <span>Expo Landing</span>}
            </button>

            <button
              onClick={() => onSelectView('expo-presentation')}
              className={`w-full ${navItemClass(currentView === 'expo-presentation')}`}
              title="Expo Presentation Mode & Walkthrough"
            >
              <Presentation className="w-4 h-4 shrink-0 text-amber-400" />
              {!isCollapsed && (
                <div className="flex items-center justify-between w-full">
                  <span>Expo Showcase</span>
                  {isDemoMode && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/30 text-amber-300 font-bold">
                      DEMO
                    </span>
                  )}
                </div>
              )}
            </button>

            <button
              onClick={() => onSelectView('executive-snapshot')}
              className={`w-full ${navItemClass(currentView === 'executive-snapshot')}`}
              title="Executive Business Snapshot (Print & Export)"
            >
              <FileCheck className="w-4 h-4 shrink-0 text-emerald-400" />
              {!isCollapsed && <span>Executive Snapshot</span>}
            </button>

            <button
              onClick={() => onSelectView('execution-timeline')}
              className={`w-full ${navItemClass(currentView === 'execution-timeline')}`}
              title="Workflow Execution & Verification Timeline"
            >
              <GitCommit className="w-4 h-4 shrink-0 text-sky-400" />
              {!isCollapsed && <span>Agent Timeline</span>}
            </button>
          </div>
        </div>

        {/* V9 Strategic Governance & Live Ops */}
        <div>
          {!isCollapsed && (
            <div className="px-3 pb-1.5 pt-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-purple-400" />
                Strategic Ops (V9)
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-bold">
                NEW
              </span>
            </div>
          )}

          <div className="space-y-1">
            <button
              onClick={() => onSelectView('judge-mode')}
              className={`w-full ${navItemClass(currentView === 'judge-mode')}`}
              title="Judge & Evaluation Mode - Rubric scoring, comparative audits, and automated grading"
            >
              <Award className="w-4 h-4 shrink-0 text-purple-400" />
              {!isCollapsed && (
                <div className="flex items-center justify-between w-full">
                  <span>Judge & Scoring</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-500/30 text-purple-300 font-mono">
                    96%
                  </span>
                </div>
              )}
            </button>

            <button
              onClick={() => onSelectView('execution-console')}
              className={`w-full ${navItemClass(currentView === 'execution-console')}`}
              title="Live Execution Console - Real-time trace, token telemetry, error recovery"
            >
              <Terminal className="w-4 h-4 shrink-0 text-sky-400" />
              {!isCollapsed && <span>Live Console</span>}
            </button>

            <button
              onClick={() => onSelectView('decision-center')}
              className={`w-full ${navItemClass(currentView === 'decision-center')}`}
              title="Executive Decision Center - Strategic sign-offs, pivot calculus, and blocker triage"
            >
              <Compass className="w-4 h-4 shrink-0 text-emerald-400" />
              {!isCollapsed && <span>Decision Center</span>}
            </button>
          </div>
        </div>

        {/* Intelligence & Outputs */}
        <div>
          {!isCollapsed && (
            <div className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Intelligence & Governance
            </div>
          )}

          <div className="space-y-1">
            <button
              onClick={() => onSelectView('agent-network')}
              className={`w-full ${navItemClass(currentView === 'agent-network')}`}
              title="Multi-Agent Data Flow Visualizer"
            >
              <Network className="w-4 h-4 shrink-0 text-sky-400" />
              {!isCollapsed && <span>Agent Network</span>}
            </button>

            <button
              onClick={() => onSelectView('audit-log')}
              className={`w-full ${navItemClass(currentView === 'audit-log')}`}
              title="Governance & Activity Audit Trail"
            >
              <History className="w-4 h-4 shrink-0 text-teal-400" />
              {!isCollapsed && <span>Audit Trail</span>}
            </button>

            <button
              onClick={() => onSelectView('assistant')}
              className={`w-full ${navItemClass(currentView === 'assistant')}`}
              title="AI Business Assistant"
            >
              <BrainCircuit className="w-4 h-4 shrink-0 text-violet-400" />
              {!isCollapsed && <span>AI Assistant</span>}
            </button>

            <button
              onClick={() => onSelectView('dossier')}
              className={`w-full ${navItemClass(currentView === 'dossier')}`}
              title="Master Business Dossier"
            >
              <FileText className="w-4 h-4 shrink-0 text-amber-300" />
              {!isCollapsed && (
                <div className="flex items-center justify-between w-full">
                  <span>Business Dossier</span>
                  <span className="text-[10px] bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded font-semibold">
                    16 Sec
                  </span>
                </div>
              )}
            </button>

            <button
              onClick={() => onSelectView('memory')}
              className={`w-full ${navItemClass(currentView === 'memory')}`}
              title="Shared Business Memory & Settings"
            >
              <Sliders className="w-4 h-4 shrink-0 text-slate-400" />
              {!isCollapsed && <span>Business Memory</span>}
            </button>
          </div>
        </div>
      </div>

      {/* Footer Status Pill */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-900/50">
        {!isCollapsed ? (
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-slate-300 font-medium">AI Team Online</span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">v2.5 Pro</span>
          </div>
        ) : (
          <div className="flex justify-center" title="AI Team Online">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          </div>
        )}
      </div>
    </aside>
  );
};
