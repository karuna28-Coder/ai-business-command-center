import React from 'react';
import { AgentId, AgentStatus, StageApproval } from '../types';
import { 
  Search, 
  Package, 
  Users, 
  FileText, 
  Megaphone, 
  Send, 
  Activity, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  RefreshCw,
  Lock,
  FileCheck,
  ShieldCheck
} from 'lucide-react';

export interface WorkflowNavProps {
  activeStage?: AgentId | 'brief';
  currentAgent?: AgentId;
  approvals?: Record<AgentId, StageApproval>;
  agentStatuses?: Record<AgentId, AgentStatus>;
  onSelectStage?: (stage: AgentId | 'brief') => void;
  onSelectAgent?: (agentId: AgentId) => void;
  isStageUnlocked?: (stageId: AgentId) => boolean;
  isRunning?: boolean;
  runningAgent?: AgentId | null;
}

export const AGENT_CONFIGS: Record<
  AgentId,
  {
    number: number;
    title: string;
    shortTitle: string;
    role: string;
    icon: React.ElementType;
    color: string;
  }
> = {
  research: {
    number: 1,
    title: 'Research Agent',
    shortTitle: 'Research',
    role: 'Market Snapshot & Competitors',
    icon: Search,
    color: 'emerald',
  },
  product: {
    number: 2,
    title: 'Product Agent',
    shortTitle: 'Product',
    role: 'Scored Offer & Positioning',
    icon: Package,
    color: 'blue',
  },
  leads: {
    number: 3,
    title: 'Leads Agent',
    shortTitle: 'Leads',
    role: 'Search Plan & Real Prospects',
    icon: Users,
    color: 'violet',
  },
  content: {
    number: 4,
    title: 'Content Agent',
    shortTitle: 'Content',
    role: '7-Day Plan & Scripts',
    icon: FileText,
    color: 'amber',
  },
  ads: {
    number: 5,
    title: 'Ads Agent',
    shortTitle: 'Ads',
    role: 'Low-Budget Ads & Testing',
    icon: Megaphone,
    color: 'rose',
  },
  sales: {
    number: 6,
    title: 'Sales Agent',
    shortTitle: 'Sales',
    role: 'Personalized 1-to-1 Outreach',
    icon: Send,
    color: 'indigo',
  },
  operations: {
    number: 7,
    title: 'Operations Agent',
    shortTitle: 'Operations',
    role: 'Manager, Status & Next Actions',
    icon: Activity,
    color: 'teal',
  },
  auditor: {
    number: 8,
    title: 'Auditor Agent',
    shortTitle: 'Auditor',
    role: 'Feasibility, Alignment & Quality Audit',
    icon: ShieldCheck,
    color: 'emerald',
  },
};

const ORDERED_AGENTS: AgentId[] = [
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
];

export const WorkflowNav: React.FC<WorkflowNavProps> = ({
  activeStage,
  currentAgent,
  approvals = {} as Record<AgentId, StageApproval>,
  agentStatuses,
  onSelectStage,
  onSelectAgent,
  isStageUnlocked,
  isRunning = false,
  runningAgent,
}) => {
  const currentSelected = activeStage ?? currentAgent ?? 'brief';
  const handleSelect = (stage: AgentId | 'brief') => {
    if (onSelectStage) {
      onSelectStage(stage);
    } else if (onSelectAgent && stage !== 'brief') {
      onSelectAgent(stage);
    }
  };

  const getAgentStatus = (agentId: AgentId): AgentStatus => {
    if (agentStatuses && agentStatuses[agentId]) {
      return agentStatuses[agentId];
    }
    if (isRunning && runningAgent === agentId) {
      return 'running';
    }
    const approval = approvals?.[agentId];
    if (approval?.status === 'approved') {
      return 'approved';
    }
    if (approval?.status === 'rejected') {
      return 'revision_needed';
    }
    if (approval?.status === 'pending') {
      return 'awaiting_approval';
    }
    return 'idle';
  };

  const renderStatusBadge = (status: AgentStatus, isUnlocked: boolean) => {
    if (!isUnlocked) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-full">
          <Lock className="w-2.5 h-2.5" />
          Locked
        </span>
      );
    }

    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-200">
            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
            Approved
          </span>
        );
      case 'awaiting_approval':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200">
            <Clock className="w-2.5 h-2.5 text-amber-600" />
            Review
          </span>
        );
      case 'running':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded-full border border-blue-200">
            <RefreshCw className="w-2.5 h-2.5 text-blue-600 animate-spin" />
            Working
          </span>
        );
      case 'revision_needed':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded-full border border-rose-200">
            <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
            Revise
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-full">
            Ready
          </span>
        );
    }
  };

  const isBriefActive = currentSelected === 'brief';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-100">
        <div>
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
            8-Agent Sequential Pipeline
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
            Verified output from each approved stage feeds directly into subsequent agents.
          </p>
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-600 font-mono bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
          <span className="text-slate-400">Sequence:</span>
          <span className="font-semibold text-slate-800">Brief → Research → Product → Leads → Content → Ads → Sales → Ops</span>
        </div>
      </div>

      {/* Steps visualization including Brief and all 7 Agents */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {/* Step 0: Business Brief */}
        <button
          type="button"
          id="nav-stage-brief"
          onClick={() => handleSelect('brief')}
          className={`relative flex flex-col text-left p-2.5 rounded-xl border transition-all duration-150 cursor-pointer ${
            isBriefActive
              ? 'border-indigo-600 bg-indigo-50/50 shadow-xs ring-2 ring-indigo-500/20'
              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1">
              <span className="w-4 h-4 rounded-full bg-slate-700 text-white text-[10px] font-bold flex items-center justify-center">
                0
              </span>
              <div className={`p-1 rounded-md ${
                isBriefActive ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}>
                <FileCheck className="w-3 h-3" />
              </div>
            </div>
            <span className="inline-flex items-center text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded-full border border-indigo-100">
              Brief
            </span>
          </div>

          <div className="font-semibold text-xs text-slate-900 leading-tight">
            Business Brief
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
            Foundation & Shared Truth
          </div>
        </button>

        {/* Steps 1 to 7: Agents */}
        {ORDERED_AGENTS.map((agentId) => {
          const config = AGENT_CONFIGS[agentId];
          const Icon = config.icon;
          const isUnlocked = isStageUnlocked ? isStageUnlocked(agentId) : true;
          const status = getAgentStatus(agentId);
          const isSelected = currentSelected === agentId;

          return (
            <button
              key={agentId}
              type="button"
              id={`nav-stage-${agentId}`}
              onClick={() => {
                if (isUnlocked) {
                  handleSelect(agentId);
                }
              }}
              disabled={!isUnlocked}
              title={!isUnlocked ? 'Complete and approve previous stages first to unlock this agent' : config.title}
              className={`relative flex flex-col text-left p-2.5 rounded-xl border transition-all duration-150 ${
                !isUnlocked
                  ? 'opacity-60 bg-slate-50/70 border-dashed border-slate-200 cursor-not-allowed'
                  : isSelected
                  ? 'border-indigo-600 bg-indigo-50/50 shadow-xs ring-2 ring-indigo-500/20 cursor-pointer'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 cursor-pointer'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1">
                  <span className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${
                    !isUnlocked ? 'bg-slate-300 text-slate-600' : 'bg-slate-800 text-white'
                  }`}>
                    {config.number}
                  </span>
                  <div className={`p-1 rounded-md ${
                    isSelected
                      ? 'bg-indigo-600 text-white'
                      : !isUnlocked
                      ? 'bg-slate-100 text-slate-400'
                      : 'bg-slate-100 text-slate-700'
                  }`}>
                    <Icon className="w-3 h-3" />
                  </div>
                </div>
                {renderStatusBadge(status, isUnlocked)}
              </div>

              <div className={`font-semibold text-xs leading-tight ${
                !isUnlocked ? 'text-slate-400' : 'text-slate-900'
              }`}>
                {config.shortTitle}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                {config.role}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
