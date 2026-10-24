import React, { useState, useEffect } from 'react';
import { CommandView, AgentId } from '../types';
import { 
  Search, 
  LayoutDashboard, 
  Lightbulb, 
  Users, 
  PenTool, 
  Megaphone, 
  Briefcase, 
  CheckSquare, 
  BarChart3, 
  BrainCircuit, 
  FileText, 
  ShieldCheck, 
  Play, 
  Plus, 
  Download, 
  X,
  Sliders,
  Presentation,
  GitCommit,
  Award,
  Terminal,
  Compass
} from 'lucide-react';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectView: (view: CommandView) => void;
  onRunAgent: (agentId: AgentId) => void;
  onExportDossier: () => void;
  onOpenAddLeadModal: () => void;
}

interface PaletteItem {
  id: string;
  title: string;
  category: 'Views' | 'Agents' | 'Actions';
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectView,
  onRunAgent,
  onExportDossier,
  onOpenAddLeadModal,
}) => {
  const [query, setQuery] = useState('');

  // Keyboard shortcut Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          // Open
          setQuery('');
        }
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const items: PaletteItem[] = [
    // Views
    { id: 'view-judge-mode', title: 'Open Judge & Evaluation Mode (Rubrics, Scoring & Benchmarks)', category: 'Views', icon: <Award className="w-4 h-4 text-purple-400" />, action: () => onSelectView('judge-mode') },
    { id: 'view-console', title: 'Open Live Execution Console (Agent Telemetry & Prompt Trace)', category: 'Views', icon: <Terminal className="w-4 h-4 text-sky-400" />, action: () => onSelectView('execution-console') },
    { id: 'view-decision-center', title: 'Open Executive Decision Center (Pivots, Actions & Triage)', category: 'Views', icon: <Compass className="w-4 h-4 text-emerald-400" />, action: () => onSelectView('decision-center') },
    { id: 'view-expo-home', title: 'Open Expo Landing & Architecture', category: 'Views', icon: <Presentation className="w-4 h-4 text-amber-400" />, action: () => onSelectView('expo-home') },
    { id: 'view-snapshot', title: 'Open Executive Business Snapshot (Print & Export)', category: 'Views', icon: <FileText className="w-4 h-4 text-emerald-400" />, action: () => onSelectView('executive-snapshot') },
    { id: 'view-dash', title: 'Open Dashboard', category: 'Views', icon: <LayoutDashboard className="w-4 h-4 text-indigo-400" />, action: () => onSelectView('dashboard') },
    { id: 'view-expo', title: 'Open Expo Presentation Mode & Live Walkthrough', category: 'Views', icon: <Presentation className="w-4 h-4 text-amber-400" />, action: () => onSelectView('expo-presentation') },
    { id: 'view-timeline', title: 'Open Agent Execution & Verification Timeline', category: 'Views', icon: <GitCommit className="w-4 h-4 text-emerald-400" />, action: () => onSelectView('execution-timeline') },
    { id: 'view-bi', title: 'Open Business Intelligence Center (V5)', category: 'Views', icon: <BrainCircuit className="w-4 h-4 text-indigo-400" />, action: () => onSelectView('business-intelligence') },
    { id: 'view-brief', title: 'Edit Business Brief', category: 'Views', icon: <Lightbulb className="w-4 h-4 text-amber-400" />, action: () => onSelectView('brief') },
    { id: 'view-leads', title: 'Open Lead Workspace CRM', category: 'Views', icon: <Users className="w-4 h-4 text-emerald-400" />, action: () => onSelectView('leads-crm') },
    { id: 'view-content', title: 'Open Content Studio Calendar', category: 'Views', icon: <PenTool className="w-4 h-4 text-sky-400" />, action: () => onSelectView('content-studio') },
    { id: 'view-campaigns', title: 'Open Campaign Center', category: 'Views', icon: <Megaphone className="w-4 h-4 text-purple-400" />, action: () => onSelectView('campaign-center') },
    { id: 'view-sales', title: 'Open Sales Workspace', category: 'Views', icon: <Briefcase className="w-4 h-4 text-teal-400" />, action: () => onSelectView('sales-crm') },
    { id: 'view-tasks', title: 'Open Task Board (Kanban)', category: 'Views', icon: <CheckSquare className="w-4 h-4 text-orange-400" />, action: () => onSelectView('tasks') },
    { id: 'view-experiment-lab', title: 'Open Experiment Lab & Hypothesis Testing', category: 'Views', icon: <Play className="w-4 h-4 text-amber-400" />, action: () => onSelectView('experiment-lab') },
    { id: 'view-execution-plan', title: 'Open 30-Day Execution Roadmap', category: 'Views', icon: <BarChart3 className="w-4 h-4 text-emerald-400" />, action: () => onSelectView('execution-plan') },
    { id: 'view-agent-network', title: 'Open Multi-Agent Data Flow Visualizer', category: 'Views', icon: <BrainCircuit className="w-4 h-4 text-sky-400" />, action: () => onSelectView('agent-network') },
    { id: 'view-audit-log', title: 'Open Governance & Audit Trail', category: 'Views', icon: <ShieldCheck className="w-4 h-4 text-teal-400" />, action: () => onSelectView('audit-log') },
    { id: 'view-analytics', title: 'View Analytics & Performance', category: 'Views', icon: <BarChart3 className="w-4 h-4 text-indigo-400" />, action: () => onSelectView('analytics') },
    { id: 'view-assistant', title: 'Ask AI Business Assistant', category: 'Views', icon: <BrainCircuit className="w-4 h-4 text-violet-400" />, action: () => onSelectView('assistant') },
    { id: 'view-dossier', title: 'Open 16-Section Business Dossier', category: 'Views', icon: <FileText className="w-4 h-4 text-amber-300" />, action: () => onSelectView('dossier') },
    { id: 'view-memory', title: 'Open Business Memory & Context', category: 'Views', icon: <Sliders className="w-4 h-4 text-slate-400" />, action: () => onSelectView('memory') },

    // Agents
    { id: 'agent-research', title: 'Run Research Agent (Stage 1)', category: 'Agents', icon: <Play className="w-4 h-4 text-indigo-400" />, action: () => { onSelectView('research'); onRunAgent('research'); } },
    { id: 'agent-product', title: 'Run Product Agent (Stage 2)', category: 'Agents', icon: <Play className="w-4 h-4 text-indigo-400" />, action: () => { onSelectView('product'); onRunAgent('product'); } },
    { id: 'agent-leads', title: 'Run Leads Agent (Stage 3)', category: 'Agents', icon: <Play className="w-4 h-4 text-indigo-400" />, action: () => { onSelectView('leads'); onRunAgent('leads'); } },
    { id: 'agent-content', title: 'Run Content Agent (Stage 4)', category: 'Agents', icon: <Play className="w-4 h-4 text-indigo-400" />, action: () => { onSelectView('content'); onRunAgent('content'); } },
    { id: 'agent-ads', title: 'Run Ads Agent (Stage 5)', category: 'Agents', icon: <Play className="w-4 h-4 text-indigo-400" />, action: () => { onSelectView('ads'); onRunAgent('ads'); } },
    { id: 'agent-sales', title: 'Run Sales Agent (Stage 6)', category: 'Agents', icon: <Play className="w-4 h-4 text-indigo-400" />, action: () => { onSelectView('sales'); onRunAgent('sales'); } },
    { id: 'agent-operations', title: 'Run Operations Agent (Stage 7)', category: 'Agents', icon: <Play className="w-4 h-4 text-indigo-400" />, action: () => { onSelectView('operations'); onRunAgent('operations'); } },
    { id: 'agent-auditor', title: 'Run Auditor Agent (Stage 8 Quality Check)', category: 'Agents', icon: <ShieldCheck className="w-4 h-4 text-emerald-400" />, action: () => { onSelectView('auditor'); onRunAgent('auditor'); } },

    // Actions
    { id: 'act-add-lead', title: 'Add Real Prospect to Lead CRM', category: 'Actions', icon: <Plus className="w-4 h-4 text-emerald-400" />, action: onOpenAddLeadModal },
    { id: 'act-export', title: 'Export Full Strategy Dossier (.MD)', category: 'Actions', icon: <Download className="w-4 h-4 text-blue-400" />, action: onExportDossier },
  ];

  const filtered = items.filter(i => 
    i.title.toLowerCase().includes(query.toLowerCase()) || 
    i.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-start justify-center pt-24 px-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800">
          <Search className="w-5 h-5 text-indigo-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search views, agents, or type a command..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
            autoFocus
          />
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">
              No matching commands or views found for "{query}"
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  item.action();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-800/80 text-left transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="p-1.5 rounded-lg bg-slate-800 group-hover:bg-slate-700/80">
                    {item.icon}
                  </span>
                  <span className="text-sm font-medium text-slate-200 group-hover:text-white">
                    {item.title}
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                  {item.category}
                </span>
              </button>
            ))
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span>Navigation: <kbd className="px-1 bg-slate-800 rounded border border-slate-700">↑</kbd> <kbd className="px-1 bg-slate-800 rounded border border-slate-700">↓</kbd></span>
            <span>Select: <kbd className="px-1 bg-slate-800 rounded border border-slate-700">↵</kbd></span>
          </div>
          <span>Close: <kbd className="px-1 bg-slate-800 rounded border border-slate-700">ESC</kbd></span>
        </div>
      </div>
    </div>
  );
};
