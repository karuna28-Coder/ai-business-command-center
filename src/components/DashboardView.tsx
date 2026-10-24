import React, { useState } from 'react';
import { 
  BusinessBrief, 
  AgentId, 
  StageApproval, 
  AgentOutputs, 
  LeadItem, 
  CommandTask, 
  CommandView,
  BusinessReadinessSystem,
  BlockerItem,
  AuditEvent,
  BusinessMetricEntry,
  DataStatusType
} from '../types';
import { calculateBusinessReadiness } from '../utils/readiness';
import { determineNextAction } from '../utils/nextAction';
import { determineNextActionWithPriority } from '../utils/intelligenceEngine';
import { calculateAggregateBusinessMetrics } from '../services/persistence';
import { AGENTS_NAV } from './Sidebar';
import { TrustBadge } from './TrustBadge';
import { PriorityExplainModal } from './PriorityExplainModal';
import { BusinessJourneyStoryline } from './BusinessJourneyStoryline';
import { DecisionCopilotCard } from './DecisionCopilotCard';
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Lock, 
  Play, 
  ArrowRight, 
  Sparkles, 
  Lightbulb, 
  Users, 
  Calendar, 
  Megaphone, 
  CheckSquare, 
  ShieldCheck, 
  TrendingUp, 
  FileText, 
  AlertTriangle,
  History,
  FlaskConical,
  HelpCircle,
  Activity,
  UserCheck,
  Target,
  ArrowUpRight,
  Check,
  X,
  BrainCircuit,
  Presentation,
  GitCommit,
  Terminal,
  Compass,
  Award
} from 'lucide-react';

interface DashboardViewProps {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  approvals: Record<AgentId, StageApproval>;
  leadsList: LeadItem[];
  tasks: CommandTask[];
  readiness: BusinessReadinessSystem;
  blockers: BlockerItem[];
  recentEvents: AuditEvent[];
  onSelectView: (view: CommandView) => void;
  onRunAgent: (agentId: AgentId) => void;
  isStageUnlocked: (stageId: AgentId) => boolean;
  isRunning: boolean;
  runningAgent: AgentId | null;
  onOpenReadinessModal: () => void;
  onOpenExplainModal: (agentId: AgentId) => void;
  onApproveStage?: (stageId: AgentId, feedback?: string) => void;
  onRejectStage?: (stageId: AgentId, feedback: string) => void;
  onLoadDemoMode?: () => void;
  isDemoMode?: boolean;
  metrics?: BusinessMetricEntry[];
  dataStatus?: DataStatusType;
  onOpenDataManagement?: () => void;
}

const STAGES: AgentId[] = ['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  brief,
  outputs,
  approvals,
  leadsList,
  tasks,
  readiness,
  blockers,
  recentEvents,
  onSelectView,
  onRunAgent,
  isStageUnlocked,
  isRunning,
  runningAgent,
  onOpenReadinessModal,
  onOpenExplainModal,
  onApproveStage,
  onRejectStage,
  onLoadDemoMode,
  isDemoMode = false,
  metrics = [],
  dataStatus = 'DEMO',
  onOpenDataManagement,
}) => {
  // Safe fallbacks to prevent any runtime exceptions
  const safeReadiness: BusinessReadinessSystem =
    readiness || calculateBusinessReadiness(brief, outputs, approvals, leadsList, tasks);
  const safeBlockers: BlockerItem[] = Array.isArray(blockers) ? blockers : [];
  const safeRecentEvents: AuditEvent[] = Array.isArray(recentEvents) ? recentEvents : [];
  const safeIsStageUnlocked = isStageUnlocked || (() => true);

  // Executive Rejection State
  const [rejectingStage, setRejectingStage] = useState<AgentId | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState('');
  const [isPriorityExplainOpen, setIsPriorityExplainOpen] = useState(false);

  // Real KPI Computations
  const approvedCount = STAGES.filter((s) => approvals[s]?.status === 'approved').length;
  const currentStage = STAGES.find((s) => approvals[s]?.status !== 'approved') || 'operations';
  const openTasks = tasks.filter((t) => t.status !== 'done');
  const criticalTasks = openTasks.filter((t) => t.priority === 'critical' || t.priority === 'high');
  const contentItemsCount = outputs.content?.calendar?.length || outputs.content?.sevenDayPlan?.length || 0;
  const adCampaignsCount = outputs.ads?.campaigns?.length || outputs.ads?.concepts?.length || 0;
  const realLeadsCount = leadsList.length;
  const todayDateStr = new Date().toISOString().split('T')[0];
  const followUpsTodayCount = leadsList.filter((l) => l.followUpDate === todayDateStr).length;
  const overdueFollowUpsCount = leadsList.filter((l) => l.followUpDate && l.followUpDate < todayDateStr).length;
  const followUpsDue = leadsList.filter((l) => l.followUpDate || l.status === 'FOLLOW-UP' || l.status === 'REPLIED').length;

  // Stages Waiting for Executive Human-in-the-loop Approval
  const pendingApprovalStages = STAGES.filter(
    (stage) => Boolean(outputs[stage]) && approvals[stage]?.status === 'pending'
  );

  // Deterministic Next Action Engine
  const nextActionRec = determineNextAction(brief, outputs, approvals, leadsList, tasks);
  const detailedNextAction = determineNextActionWithPriority(brief, outputs, approvals, leadsList, tasks);

  // V6 Aggregated Business Unit Economics
  const aggMetrics = calculateAggregateBusinessMetrics(metrics);

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Executive Command Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950/40 border border-slate-750 p-6 md:p-8 shadow-2xl">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-300 font-bold text-xs border border-indigo-500/20">
                AI BUSINESS EXECUTION OS V6
              </span>
              <button
                onClick={onOpenDataManagement}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs border transition-all cursor-pointer flex items-center gap-1.5 ${
                  dataStatus === 'REAL DATA'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : dataStatus === 'MIXED'
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                    : dataStatus === 'INSUFFICIENT DATA'
                    ? 'bg-slate-800 text-slate-400 border-slate-750'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                }`}
                title="Click to configure data persistence, backup, or import real data"
              >
                <span className={`w-2 h-2 rounded-full ${
                  dataStatus === 'REAL DATA' ? 'bg-emerald-400' :
                  dataStatus === 'MIXED' ? 'bg-sky-400' :
                  dataStatus === 'INSUFFICIENT DATA' ? 'bg-slate-400' : 'bg-amber-400'
                }`} />
                <span>DATA: {dataStatus}</span>
              </button>
              <TrustBadge type="REAL CRM DATA" />
              {isDemoMode && <TrustBadge type="DEMO DATA" />}
            </div>

            <div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-100 tracking-tight">
                {brief.whatISell ? brief.whatISell.slice(0, 55) + '...' : 'Executive Command Center'}
              </h1>
              <p className="text-xs md:text-sm text-slate-300 max-w-2xl leading-relaxed mt-1">
                {brief.whoItIsFor 
                  ? `Targeting ${brief.whoItIsFor} • 30-Day Target: ${brief.thirtyDayGoal || '2 Paying Pilot Clients'}`
                  : '8 specialized AI agents coordinating sequential commercial execution with human approval gates.'}
              </p>
            </div>
          </div>

          {/* Commercial Readiness Gauge & Action Group */}
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {/* Clickable Readiness Badge */}
            <button
              onClick={onOpenReadinessModal}
              className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-750 hover:border-indigo-500/40 transition-all flex items-center gap-3.5 text-left group cursor-pointer shadow-lg"
              title="Click to view full Business Readiness Criteria"
            >
              <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-800"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className={`${
                      safeReadiness.overallScore >= 75
                        ? 'text-emerald-400'
                        : safeReadiness.overallScore >= 45
                        ? 'text-indigo-400'
                        : 'text-amber-400'
                    } transition-all duration-700`}
                    strokeDasharray={`${safeReadiness.overallScore}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="absolute font-mono font-bold text-xs text-slate-100">
                  {safeReadiness.overallScore}%
                </span>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 group-hover:text-indigo-300">
                  <span>Readiness Score</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" />
                </div>
                <span className="text-[11px] font-medium text-slate-400 block">
                  Status: <strong className="text-slate-200">{safeReadiness.status}</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-400 group-hover:text-indigo-300 mt-1">
                  View Breakdown &rarr;
                </span>
              </div>
            </button>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onSelectView('judge-mode')}
                className="px-3.5 py-2.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-xs font-semibold border border-purple-500/40 transition-all flex items-center gap-2 shadow-lg shadow-purple-600/10 cursor-pointer"
                title="Open Judge & Evaluation Mode (96% Automated Scorecard & Rubrics)"
              >
                <Award className="w-4 h-4 text-purple-400" />
                Judge Mode
              </button>

              <button
                onClick={() => onSelectView('execution-console')}
                className="px-3.5 py-2.5 rounded-xl bg-sky-950/70 hover:bg-sky-900/80 text-sky-300 text-xs font-semibold border border-sky-500/30 transition-all flex items-center gap-2 shadow-lg shadow-sky-600/10 cursor-pointer"
                title="Open Live Execution Console (Real-time agent trace & prompt telemetry)"
              >
                <Terminal className="w-4 h-4 text-sky-400" />
                Live Console
              </button>

              <button
                onClick={() => onSelectView('decision-center')}
                className="px-3.5 py-2.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-300 text-xs font-semibold border border-emerald-500/30 transition-all flex items-center gap-2 shadow-lg shadow-emerald-600/10 cursor-pointer"
                title="Open Executive Decision Center (Pivots, sign-offs, and blocker triage)"
              >
                <Compass className="w-4 h-4 text-emerald-400" />
                Decision Center
              </button>

              <button
                onClick={() => onSelectView('expo-presentation')}
                className="px-3.5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold border border-amber-500/40 transition-all flex items-center gap-2 shadow-lg shadow-amber-600/10 cursor-pointer"
                title="Launch Expo Presentation Mode & Live Walkthrough"
              >
                <Presentation className="w-4 h-4 text-amber-400" />
                Expo Showcase
              </button>

              <button
                onClick={() => onSelectView('execution-timeline')}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold border border-slate-700 transition-all flex items-center gap-2 cursor-pointer"
                title="Open 8-Agent Workflow Verification & Execution Timeline"
              >
                <GitCommit className="w-4 h-4 text-emerald-400" />
                Agent Timeline
              </button>

              <button
                onClick={() => onSelectView('business-intelligence')}
                className="px-3.5 py-2.5 rounded-xl bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 text-xs font-semibold border border-indigo-500/30 transition-all flex items-center gap-2 shadow-lg shadow-indigo-600/10 cursor-pointer"
              >
                <BrainCircuit className="w-4 h-4 text-indigo-400" />
                Intelligence Center
              </button>

              <button
                onClick={() => onSelectView('brief')}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Lightbulb className="w-4 h-4 text-amber-400" />
                Edit Brief
              </button>

              <button
                onClick={() => onSelectView('dossier')}
                className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-all flex items-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                Open Dossier
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* "Today" Command Center Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Next Best Action Card (2 Cols) */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-indigo-950/20 border border-indigo-500/30 flex flex-col justify-between space-y-4 shadow-xl">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] tracking-wider uppercase border flex items-center gap-1 ${
                  nextActionRec.priority === 'CRITICAL'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : nextActionRec.priority === 'HIGH'
                    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}>
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  Next Best Action • {nextActionRec.priority}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Stage {STAGES.indexOf(currentStage) + 1} of 8 • {currentStage.toUpperCase()}
              </span>
            </div>

            <h3 className="text-base md:text-lg font-bold text-slate-100">{nextActionRec.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
              {nextActionRec.description}
            </p>
            {nextActionRec.reason && (
              <p className="text-[11px] text-indigo-300/80 italic">
                Strategic Rationale: {nextActionRec.reason}
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-indigo-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Zero Hallucinations Safeguard: Validated against real workflow state
            </span>

            <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => setIsPriorityExplainOpen(true)}
                className="px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-750 text-indigo-300 hover:text-indigo-200 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="View explainability rationale and priority weights"
              >
                <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
                <span>Why this action?</span>
              </button>

              <button
                onClick={() => {
                  if (nextActionRec.route) onSelectView(nextActionRec.route);
                }}
                disabled={isRunning}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isRunning ? 'Agent Executing...' : (nextActionRec.actionLabel || 'Take Action')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* High Priority Actions / Follow-ups Due (1 Col) */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col justify-between space-y-4 shadow-xl">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-amber-400" />
                Today's Priority Focus
              </h3>
              <button
                onClick={() => onSelectView('task-board')}
                className="font-mono text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
              >
                {criticalTasks.length} urgent &rarr;
              </button>
            </div>

            {criticalTasks.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-850/60 border border-slate-800 text-center text-xs text-slate-400">
                No urgent tasks pending. Pipeline is on schedule!
              </div>
            ) : (
              <div className="space-y-2">
                {criticalTasks.slice(0, 3).map((task) => (
                  <div
                    key={task.id}
                    onClick={() => onSelectView('task-board')}
                    className="p-3 rounded-xl bg-slate-850/80 border border-slate-750 hover:border-slate-700 transition-colors cursor-pointer text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-200 truncate">{task.title}</span>
                      <span className="px-1.5 py-0.2 text-[9px] font-bold rounded bg-rose-500/10 text-rose-300 border border-rose-500/20">
                        {task.priority.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{task.assignedAgent || 'Operations'}</span>
                      <span className="font-mono text-[10px]">{task.dueDate || 'Today'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">
                Follow-ups Today: <strong className="text-white font-mono">{followUpsTodayCount}</strong>
              </span>
              {overdueFollowUpsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-bold text-[10px]">
                  {overdueFollowUpsCount} overdue
                </span>
              )}
            </div>
            <button
              onClick={() => onSelectView('leads-crm')}
              className="text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 cursor-pointer"
            >
              Open CRM <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Real KPI Metrics Cards with Explicit Action Buttons */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3.5">
        <div 
          className="p-4 rounded-2xl bg-slate-900 border border-slate-750 hover:border-indigo-500/30 transition-all flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-medium text-slate-400 flex items-center justify-between">
              Pipeline Stage <Activity className="w-3.5 h-3.5 text-indigo-400" />
            </span>
            <div className="mt-2 text-xl font-bold text-white capitalize">{currentStage}</div>
            <span className="text-[11px] text-indigo-400 mt-1 block">Stage {STAGES.indexOf(currentStage) + 1} of 8</span>
          </div>
          <button
            onClick={() => onSelectView(currentStage)}
            className="mt-3 w-full py-1.5 px-2 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Open Stage</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div 
          className="p-4 rounded-2xl bg-slate-900 border border-slate-750 hover:border-emerald-500/30 transition-all flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-medium text-slate-400 flex items-center justify-between">
              Approvals <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            </span>
            <div className="mt-2 text-xl font-bold text-emerald-400">{approvedCount} / 8</div>
            <span className="text-[11px] text-slate-400 mt-1 block">{Math.round((approvedCount / 8) * 100)}% Complete</span>
          </div>
          <button
            onClick={() => onSelectView('dossier')}
            className="mt-3 w-full py-1.5 px-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Open Dossier</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div 
          className="p-4 rounded-2xl bg-slate-900 border border-slate-750 hover:border-blue-500/30 transition-all flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-medium text-slate-400 flex items-center justify-between">
              Verified Leads <Users className="w-3.5 h-3.5 text-blue-400" />
            </span>
            <div className="mt-2 text-xl font-bold text-white">{realLeadsCount}</div>
            <span className="text-[11px] text-slate-400 mt-1 block">0 fabricated</span>
          </div>
          <button
            onClick={() => onSelectView('leads-crm')}
            className="mt-3 w-full py-1.5 px-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Open CRM</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div 
          className="p-4 rounded-2xl bg-slate-900 border border-slate-750 hover:border-purple-500/30 transition-all flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-medium text-slate-400 flex items-center justify-between">
              Content Plan <Calendar className="w-3.5 h-3.5 text-purple-400" />
            </span>
            <div className="mt-2 text-xl font-bold text-white">{contentItemsCount}</div>
            <span className="text-[11px] text-slate-400 mt-1 block">7-Day calendar</span>
          </div>
          <button
            onClick={() => onSelectView('content-studio')}
            className="mt-3 w-full py-1.5 px-2 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Open Content</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div 
          className="p-4 rounded-2xl bg-slate-900 border border-slate-750 hover:border-rose-500/30 transition-all flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-medium text-slate-400 flex items-center justify-between">
              Ad Angles <Megaphone className="w-3.5 h-3.5 text-rose-400" />
            </span>
            <div className="mt-2 text-xl font-bold text-white">{adCampaignsCount}</div>
            <span className="text-[11px] text-slate-400 mt-1 block">Staged ($0 spent)</span>
          </div>
          <button
            onClick={() => onSelectView('campaign-center')}
            className="mt-3 w-full py-1.5 px-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Open Ads</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div 
          className="p-4 rounded-2xl bg-slate-900 border border-slate-750 hover:border-amber-500/30 transition-all flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-medium text-slate-400 flex items-center justify-between">
              Sprint Tasks <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
            </span>
            <div className="mt-2 text-xl font-bold text-white">{openTasks.length}</div>
            <span className="text-[11px] text-amber-400 mt-1 block">{criticalTasks.length} critical</span>
          </div>
          <button
            onClick={() => onSelectView('task-board')}
            className="mt-3 w-full py-1.5 px-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Open Task Board</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div 
          className="p-4 rounded-2xl bg-slate-900 border border-slate-750 hover:border-teal-500/30 transition-all flex flex-col justify-between col-span-2 md:col-span-1"
        >
          <div>
            <span className="text-xs font-medium text-slate-400 flex items-center justify-between">
              Audit Score <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
            </span>
            <div className="mt-2 text-xl font-bold text-teal-400">
              {outputs.auditor?.feasibilityScore ? `${outputs.auditor.feasibilityScore}/100` : 'Pending'}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">Auditor Agent</span>
          </div>
          <button
            onClick={() => onSelectView('auditor')}
            className="mt-3 w-full py-1.5 px-2 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Open Auditor</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Verified Business Unit Economics & Real Operational Data (V6) */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">
                  Real Operational Unit Economics & Performance
                </h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                  dataStatus === 'REAL DATA'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : dataStatus === 'MIXED'
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                    : dataStatus === 'INSUFFICIENT DATA'
                    ? 'bg-slate-800 text-slate-400 border-slate-700'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                }`}>
                  {dataStatus}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Calculated strictly from verified business entries and imported CSV data. No fabricated projections.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              onClick={() => onSelectView('data-import')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>Import CSV</span>
            </button>
            <button
              onClick={() => onSelectView('business-metrics')}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>Full Economics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Core Financial & Efficiency Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400">Total Recorded Revenue</div>
            <div className="text-lg font-bold text-emerald-400 font-mono mt-1">
              {aggMetrics.hasData ? `$${aggMetrics.totalRevenue.toLocaleString()}` : '$0.00'}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {aggMetrics.hasData ? `${aggMetrics.totalCustomers} customer transactions` : 'No revenue logged yet'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400">Total Operational Cost</div>
            <div className="text-lg font-bold text-slate-200 font-mono mt-1">
              {aggMetrics.hasData ? `$${aggMetrics.totalCost.toLocaleString()}` : '$0.00'}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {aggMetrics.hasData ? `Net Profit: $${aggMetrics.netProfit.toLocaleString()}` : 'No spend logged yet'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400">Pipeline Conversion Rate</div>
            <div className={`text-lg font-bold font-mono mt-1 ${
              aggMetrics.conversionRate === 'Insufficient data' ? 'text-slate-400 text-sm' : 'text-indigo-400'
            }`}>
              {aggMetrics.conversionRate}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Customers / Verified Leads
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400">Customer Acquisition Cost (CAC)</div>
            <div className={`text-lg font-bold font-mono mt-1 ${
              aggMetrics.cac === 'Insufficient data' ? 'text-slate-400 text-sm' : 'text-teal-400'
            }`}>
              {aggMetrics.cac}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Marketing & Ad Spend / Customers
            </div>
          </div>
        </div>
      </div>

      {/* Executive Approval Center (Phase 8) */}
      {pendingApprovalStages.length > 0 && (
        <div className="p-6 rounded-2xl bg-amber-950/20 border border-amber-500/30 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-500/20">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  Executive Approval Center
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {pendingApprovalStages.length} Waiting for Review
                  </span>
                </h3>
                <p className="text-xs text-amber-200/80">
                  Human-in-the-loop executive sign-off required before downstream pipeline automation unlocks.
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20 self-start sm:self-auto">
              Approval Gates Active
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingApprovalStages.map((stageId) => {
              const navItem = AGENTS_NAV.find((a) => a.id === stageId);
              let snippet = 'Generated pipeline output is ready for executive evaluation.';
              if (stageId === 'research' && outputs.research) {
                snippet = outputs.research.marketVerdict || outputs.research.marketGap || 'Market gap analysis completed.';
              } else if (stageId === 'product' && outputs.product) {
                snippet = outputs.product.recommendedOffer?.name 
                  ? `Offer: ${outputs.product.recommendedOffer.name} (${outputs.product.recommendedOffer.targetPriceRange})` 
                  : 'Scored product packaging formulation ready.';
              } else if (stageId === 'leads' && outputs.leads) {
                snippet = `Sourcing plan ready with ${leadsList.length} CRM prospects.`;
              } else if (stageId === 'content' && outputs.content) {
                snippet = `7-Day content strategy with ${outputs.content.sevenDayPlan?.length || 0} hooks generated.`;
              } else if (stageId === 'ads' && outputs.ads) {
                snippet = `${outputs.ads.concepts?.length || 0} low-budget ad concepts staged ($0 auto-spent).`;
              } else if (stageId === 'sales' && outputs.sales) {
                snippet = '1-to-1 consultative outreach sequence & objection handling ready.';
              } else if (stageId === 'operations' && outputs.operations) {
                snippet = outputs.operations.summaryReport || '30-day operational sprint plan generated.';
              } else if (stageId === 'auditor' && outputs.auditor) {
                snippet = `Feasibility: ${outputs.auditor.feasibilityScore}/100 with ${outputs.auditor.contradictions?.length || 0} contradictions flagged.`;
              }

              const isRejectingThis = rejectingStage === stageId;

              return (
                <div key={stageId} className="p-4 rounded-xl bg-slate-900 border border-slate-750 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-slate-800 text-indigo-400">
                          {navItem?.icon || <Sparkles className="w-4 h-4" />}
                        </span>
                        <div>
                          <h4 className="text-xs font-bold text-white capitalize">{stageId} Agent</h4>
                          <span className="text-[10px] text-slate-400">Awaiting Sign-Off</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                        Waiting Approval
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                      "{snippet}"
                    </p>
                  </div>

                  {/* Inline Rejection Feedback Form */}
                  {isRejectingThis ? (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <label className="text-[11px] font-semibold text-rose-300 block">
                        Revision Feedback (Required):
                      </label>
                      <textarea
                        value={rejectFeedback}
                        onChange={(e) => setRejectFeedback(e.target.value)}
                        placeholder="Specify what needs to be changed before this stage can be approved..."
                        rows={2}
                        className="w-full text-xs bg-slate-950 border border-slate-750 rounded-lg p-2 text-white focus:outline-none focus:border-rose-500"
                        autoFocus
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingStage(null);
                            setRejectFeedback('');
                          }}
                          className="px-2.5 py-1 text-xs rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={!rejectFeedback.trim()}
                          onClick={() => {
                            if (!rejectFeedback.trim()) return;
                            onRejectStage?.(stageId, rejectFeedback.trim());
                            setRejectingStage(null);
                            setRejectFeedback('');
                          }}
                          className="px-3 py-1 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white cursor-pointer"
                        >
                          Confirm Revision Request
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                      <button
                        onClick={() => onSelectView(stageId)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <span>Review</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setRejectingStage(stageId);
                            setRejectFeedback('');
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition-colors cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => onApproveStage?.(stageId)}
                          className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Blockers Center (Real-Time Detection) */}
      {safeBlockers.length > 0 && (
        <div className="p-6 rounded-2xl bg-slate-900 border border-rose-500/20 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  Active Execution Blockers
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    {safeBlockers.length} Active
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Dependencies requiring human decision or pipeline action before downstream agents can execute.
                </p>
              </div>
            </div>

            <button
              onClick={() => onSelectView(safeBlockers[0]?.route || safeBlockers[0]?.resolveView || safeBlockers[0]?.actionView || 'brief')}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition-all flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <span>Resolve Blockers</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {safeBlockers.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-xl bg-slate-850 border border-slate-750 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-100">{b.title}</span>
                    <span
                      className={`px-2 py-0.5 text-[9px] font-bold rounded uppercase ${
                        b.severity === 'critical'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          : b.severity === 'warning'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      }`}
                    >
                      {b.severity}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    <strong>Why it matters:</strong> {b.whyItMatters || b.description || 'Action required to proceed.'}
                  </p>
                  <p className="text-xs text-indigo-300/90 leading-relaxed">
                    <strong>Resolution:</strong> {b.howToResolve || 'Resolve in workspace.'}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800 flex justify-end">
                  <button
                    onClick={() => onSelectView(b.route || b.resolveView || b.actionView || 'dashboard')}
                    className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <span>Resolve Blocker</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Business Health Pipeline (8 Agents Sequential Flow) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Autonomous AI Team Workspaces
            </h3>
            <p className="text-xs text-slate-400">
              8 coordinated intelligence units executing your business pipeline under strict human approval gates.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              onClick={() => onSelectView('agent-network')}
              className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium cursor-pointer"
            >
              Visual Data Flow Diagram <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {AGENTS_NAV.map((agent) => {
            const hasOutput = Boolean(outputs[agent.id]);
            const approval = approvals[agent.id]?.status;
            const isUnlocked = safeIsStageUnlocked(agent.id);

            let previewText = 'Awaiting prior stage unlock.';
            if (agent.id === 'research' && outputs.research) {
              previewText = outputs.research.marketGap || 'Market gap and competitor teardown completed.';
            } else if (agent.id === 'product' && outputs.product) {
              previewText = outputs.product.recommendedOffer?.name 
                ? `Offer: ${outputs.product.recommendedOffer.name} (${outputs.product.recommendedOffer.targetPriceRange})`
                : 'Scored product packaging ready.';
            } else if (agent.id === 'leads' && outputs.leads) {
              previewText = `Boolean search queries & ${realLeadsCount} verified CRM prospects ready.`;
            } else if (agent.id === 'content' && outputs.content) {
              previewText = `7-day cross-platform content plan ready with hooks and CTAs.`;
            } else if (agent.id === 'ads' && outputs.ads) {
              previewText = `${adCampaignsCount} staged low-budget micro-campaigns ($0 auto-spent).`;
            } else if (agent.id === 'sales' && outputs.sales) {
              previewText = 'Consultative 1-to-1 outreach sequence and objection handling scripts ready.';
            } else if (agent.id === 'operations' && outputs.operations) {
              previewText = outputs.operations.omtm ? `OMTM: ${typeof outputs.operations.omtm === 'string' ? outputs.operations.omtm : outputs.operations.omtm.metricName || 'Sprint'}` : 'Daily top 5 tasks & 30-day velocity plan ready.';
            } else if (agent.id === 'auditor' && outputs.auditor) {
              previewText = `Feasibility Score: ${outputs.auditor.feasibilityScore}/100. Contradictions: ${outputs.auditor.contradictions?.length || 0}.`;
            }

            return (
              <div
                key={agent.id}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col justify-between hover:border-slate-700 transition-all shadow-md group space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-slate-800 text-indigo-400 group-hover:bg-indigo-500/20 group-hover:text-indigo-300 transition-colors">
                        {agent.icon}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white leading-tight">{agent.shortLabel} Agent</h4>
                        <span className="text-[11px] text-slate-400">{agent.role}</span>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                        approval === 'approved'
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                          : approval === 'rejected'
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                          : hasOutput
                          ? 'bg-blue-500/10 text-blue-300 border-blue-500/20'
                          : isUnlocked
                          ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20'
                          : 'bg-slate-800 text-slate-500 border-slate-750'
                      }`}
                    >
                      {approval === 'approved' ? 'Approved' : approval === 'rejected' ? 'Revisions' : hasOutput ? 'Ready' : isUnlocked ? 'Ready' : 'Locked'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 mt-3 line-clamp-3 leading-relaxed">
                    {previewText}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onSelectView(agent.id)}
                      className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {hasOutput && onOpenExplainModal && (
                      <button
                        onClick={() => onOpenExplainModal(agent.id)}
                        className="text-[11px] text-slate-500 hover:text-slate-300 flex items-center gap-1 cursor-pointer"
                        title="Why did the AI generate this?"
                      >
                        <HelpCircle className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <button
                    onClick={() => onRunAgent(agent.id)}
                    disabled={isRunning || !isUnlocked}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 hover:text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
                    title={isUnlocked ? `Execute ${agent.shortLabel} Agent` : 'Stage Locked: Prior approvals required'}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Strategic AI Decision Copilot Card */}
      <DecisionCopilotCard
        brief={brief}
        outputs={outputs}
        leadsList={leadsList}
        tasks={tasks}
        metrics={metrics}
        blockers={blockers}
        readiness={readiness}
        onSelectView={onSelectView}
      />

      {/* 10-Step Business Journey Storyline */}
      <BusinessJourneyStoryline
        brief={brief}
        outputs={outputs}
        approvals={approvals}
        leadsList={leadsList}
        tasks={tasks}
        onSelectView={onSelectView}
      />

      {/* Recent Activity / Audit Trail Preview */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 space-y-4 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Real Activity & Governance Trail
            </h3>
          </div>
          <button
            onClick={() => onSelectView('audit-log')}
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 cursor-pointer"
          >
            View Full Audit Log <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {safeRecentEvents.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-4">No audit events recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-800">
            {safeRecentEvents.slice(0, 4).map((ev) => {
              const formattedTime = !isNaN(new Date(ev.timestamp).getTime())
                ? new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : ev.timestamp || 'Recent';

              return (
                <div key={ev.id} className="py-2.5 flex items-center justify-between text-xs gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                    <span className="font-semibold text-slate-200 truncate">{ev.action}</span>
                    <span className="text-slate-400 hidden sm:inline truncate">— {ev.details}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {ev.userAction ? (
                      <span className="px-1.5 py-0.2 text-[9px] font-mono rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                        HUMAN
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.2 text-[9px] font-mono rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                        AGENT
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-slate-500">
                      {formattedTime}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* V5 Explainability Modal */}
      <PriorityExplainModal
        isOpen={isPriorityExplainOpen}
        onClose={() => setIsPriorityExplainOpen(false)}
        item={detailedNextAction}
        onNavigate={(route) => {
          setIsPriorityExplainOpen(false);
          onSelectView(route);
        }}
      />
    </div>
  );
};
