import React from 'react';
import { 
  BusinessBrief, 
  AgentId, 
  StageApproval, 
  AgentOutputs,
  DataStatusType,
  SystemHealthStatus
} from '../types';
import { CommandCenterHealth } from './CommandCenterHealth';
import { 
  Search, 
  Sparkles, 
  Bell, 
  Play,
  ArrowUpRight,
  Database,
  RefreshCw,
  CheckCircle2,
  HardDrive,
  ShieldCheck,
  AlertTriangle,
  Presentation
} from 'lucide-react';

interface TopHeaderProps {
  brief: BusinessBrief;
  activeStage: AgentId;
  approvals: Record<AgentId, StageApproval>;
  outputs: AgentOutputs;
  onOpenCommandPalette: () => void;
  onRunNextAction: () => void;
  isRunning: boolean;
  runningAgent: AgentId | null;
  notificationCount: number;
  onOpenNotifications: () => void;
  onOpenReadinessModal: () => void;
  readinessScore?: number;
  dataStatus?: DataStatusType;
  onOpenDataManagement?: () => void;
  systemHealth?: SystemHealthStatus;
  onRefreshHealth?: () => void;
  isDemoMode?: boolean;
  onSelectExpoView?: () => void;
}

const STAGE_LIST: AgentId[] = ['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'];

export const TopHeader: React.FC<TopHeaderProps> = ({
  brief,
  activeStage,
  approvals,
  outputs,
  onOpenCommandPalette,
  onRunNextAction,
  isRunning,
  runningAgent,
  notificationCount,
  onOpenNotifications,
  onOpenReadinessModal,
  readinessScore = 0,
  dataStatus = 'DEMO',
  onOpenDataManagement,
  systemHealth,
  onRefreshHealth,
  isDemoMode = false,
  onSelectExpoView,
}) => {
  // Calculate progress
  const approvedCount = STAGE_LIST.filter(s => approvals[s]?.status === 'approved').length;
  const progressPercent = Math.round((approvedCount / STAGE_LIST.length) * 100);

  const currentStageIndex = STAGE_LIST.indexOf(activeStage) + 1;
  const businessTitle = brief.whatISell 
    ? brief.whatISell.length > 34 
      ? brief.whatISell.slice(0, 34) + '...' 
      : brief.whatISell
    : 'AI Business Execution OS';

  const getDataStatusBadge = () => {
    switch (dataStatus) {
      case 'REAL DATA':
        return {
          bg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
          dot: 'bg-emerald-400',
          label: 'REAL DATA'
        };
      case 'MIXED':
        return {
          bg: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
          dot: 'bg-sky-400',
          label: 'MIXED DATA'
        };
      case 'INSUFFICIENT DATA':
        return {
          bg: 'bg-slate-800 text-slate-400 border-slate-700',
          dot: 'bg-slate-500',
          label: 'INSUFFICIENT DATA'
        };
      case 'DEMO':
      default:
        return {
          bg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
          dot: 'bg-amber-400',
          label: 'DEMO DATA'
        };
    }
  };

  const statusBadge = getDataStatusBadge();

  return (
    <header className="h-16 sticky top-0 bg-slate-900/90 backdrop-blur-md border-b border-slate-800/80 px-4 md:px-6 flex items-center justify-between z-20">
      {/* Left: Business Title & Current Stage Badge */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm md:text-base font-bold text-white truncate" title={brief.whatISell || 'AI Business Execution OS'}>
              {businessTitle}
            </h1>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              Stage {currentStageIndex} of {STAGE_LIST.length}: <span className="capitalize ml-1">{activeStage}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">Pipeline:</span>
              <div className="w-16 sm:w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-[11px] font-mono text-slate-300 font-semibold">{progressPercent}%</span>
            </div>

            <span className="hidden md:inline-block text-slate-600">•</span>
            <button
              onClick={onOpenReadinessModal}
              className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-indigo-300 transition-colors cursor-pointer"
            >
              <span>Readiness:</span>
              <span className="font-mono font-bold text-indigo-400">{readinessScore}%</span>
              <ArrowUpRight className="w-3 h-3 text-indigo-400" />
            </button>
          </div>
        </div>
      </div>

      {/* Right: Command Search, Data Status Badge & System Controls */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Data Status Indicator Badge */}
        <div 
          onClick={onOpenDataManagement}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${statusBadge.bg}`}
          title="Data Provenance Status - Click to manage backups, demo data, or export snapshot"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
          <span>{statusBadge.label}</span>
        </div>

        {/* V7 System Health Indicator */}
        {systemHealth && (
          <div className="hidden lg:flex items-center">
            <CommandCenterHealth health={systemHealth} onRefresh={onRefreshHealth} />
          </div>
        )}

        {/* Expo Presentation Quick Trigger */}
        {onSelectExpoView && (
          <button
            onClick={onSelectExpoView}
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              isDemoMode 
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30' 
                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800'
            }`}
            title="Launch Expo Presentation Mode & Guided Walkthrough"
          >
            <Presentation className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden xl:inline">Expo Mode</span>
            {isDemoMode && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>
        )}

        {/* Command Search Trigger */}
        <button
          onClick={onOpenCommandPalette}
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 text-slate-400 hover:text-slate-200 text-xs transition-all shadow-inner cursor-pointer"
          title="Search stages, actions, and prompts (Ctrl + K)"
        >
          <Search className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-slate-300">Command Palette</span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-900 rounded border border-slate-700 text-slate-400">
            ⌘K
          </kbd>
        </button>

        {/* Data Management Trigger */}
        {onOpenDataManagement && (
          <button
            onClick={onOpenDataManagement}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border bg-slate-800/80 hover:bg-slate-800 text-slate-300 border-slate-700 cursor-pointer"
            title="Manage Data, Backups, and Workspaces"
          >
            <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Data OS</span>
          </button>
        )}

        {/* Primary Action Button: Run / Next Stage */}
        <button
          onClick={onRunNextAction}
          disabled={isRunning}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all cursor-pointer disabled:cursor-not-allowed"
          title="Execute active agent or next milestone"
        >
          {isRunning ? (
            <>
              <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span className="hidden sm:inline">Running {runningAgent || 'Agent'}...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Run {activeStage}</span>
            </>
          )}
        </button>

        {/* Notification Bell */}
        <button
          onClick={onOpenNotifications}
          className="relative p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-750 transition-colors cursor-pointer"
          title="Notifications & Operational Alerts"
          aria-label="View notifications"
        >
          <Bell className="w-4 h-4" />
          {notificationCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-indigo-500 ring-2 ring-slate-900" />
          )}
        </button>

        {/* User / Reviewer Badge */}
        <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-slate-800">
          <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 text-xs font-semibold">
            {brief.userName ? brief.userName[0].toUpperCase() : 'F'}
          </div>
          <div className="text-left leading-tight hidden xl:block">
            <div className="text-xs font-semibold text-slate-200">{brief.userName || 'Founder'}</div>
            <div className="text-[10px] text-slate-400">{brief.userRole || 'Lead Approver'}</div>
          </div>
        </div>
      </div>
    </header>
  );
};
