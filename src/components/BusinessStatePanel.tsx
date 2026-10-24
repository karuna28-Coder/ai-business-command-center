import React from 'react';
import { 
  BusinessBrief, 
  AgentOutputs, 
  StageApproval, 
  BlockerItem, 
  ExperimentItem, 
  CommandView,
  AgentId 
} from '../types';
import { 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  ArrowRight, 
  ShieldCheck, 
  Activity, 
  Layers,
  Sparkles,
  TrendingUp,
  FlaskConical,
  Target
} from 'lucide-react';
import { ORDERED_AGENTS } from '../utils/agentStatusEngine';
import { TrustBadge } from './TrustBadge';

interface BusinessStageState {
  key: string;
  name: string;
  viewTarget: CommandView;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'WAITING_APPROVAL' | 'BLOCKED' | 'NOT_STARTED';
  completionPercent: number;
  approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' | 'N/A';
  blockers: string[];
}

interface BusinessStatePanelProps {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  approvals: Record<AgentId, StageApproval>;
  blockers?: BlockerItem[];
  experiments?: ExperimentItem[];
  onSelectView: (view: CommandView) => void;
}

export const BusinessStatePanel: React.FC<BusinessStatePanelProps> = ({
  brief,
  outputs,
  approvals,
  blockers = [],
  experiments = [],
  onSelectView,
}) => {
  // Compute stage states deterministically
  const getBriefBlockers = () => {
    const list: string[] = [];
    if (!brief.whatISell) list.push('Missing product definition');
    if (!brief.whoItIsFor) list.push('Missing target ICP');
    return list;
  };

  const briefComplete = Boolean(brief.whatISell && brief.whoItIsFor);

  const stages: BusinessStageState[] = [
    {
      key: 'brief',
      name: 'BRIEF',
      viewTarget: 'brief',
      status: briefComplete ? 'COMPLETED' : 'IN_PROGRESS',
      completionPercent: briefComplete ? 100 : brief.whatISell ? 50 : 0,
      approvalStatus: briefComplete ? 'APPROVED' : 'PENDING',
      blockers: getBriefBlockers()
    },
    {
      key: 'research',
      name: 'RESEARCH',
      viewTarget: 'research',
      status: approvals.research?.status === 'approved' 
        ? 'COMPLETED' 
        : outputs.research 
        ? 'WAITING_APPROVAL' 
        : briefComplete ? 'IN_PROGRESS' : 'BLOCKED',
      completionPercent: approvals.research?.status === 'approved' ? 100 : outputs.research ? 80 : 0,
      approvalStatus: approvals.research?.status ? approvals.research.status.toUpperCase() as any : 'PENDING',
      blockers: !briefComplete ? ['Upstream Brief incomplete'] : []
    },
    {
      key: 'offer',
      name: 'OFFER (PRODUCT)',
      viewTarget: 'product',
      status: approvals.product?.status === 'approved' 
        ? 'COMPLETED' 
        : outputs.product 
        ? 'WAITING_APPROVAL' 
        : approvals.research?.status === 'approved' ? 'IN_PROGRESS' : 'BLOCKED',
      completionPercent: approvals.product?.status === 'approved' ? 100 : outputs.product ? 80 : 0,
      approvalStatus: approvals.product?.status ? approvals.product.status.toUpperCase() as any : 'PENDING',
      blockers: approvals.research?.status !== 'approved' ? ['Requires Approved Research'] : []
    },
    {
      key: 'leads',
      name: 'LEADS',
      viewTarget: 'leads',
      status: approvals.leads?.status === 'approved' 
        ? 'COMPLETED' 
        : outputs.leads 
        ? 'WAITING_APPROVAL' 
        : approvals.product?.status === 'approved' ? 'IN_PROGRESS' : 'BLOCKED',
      completionPercent: approvals.leads?.status === 'approved' ? 100 : outputs.leads ? 80 : 0,
      approvalStatus: approvals.leads?.status ? approvals.leads.status.toUpperCase() as any : 'PENDING',
      blockers: approvals.product?.status !== 'approved' ? ['Requires Approved Offer'] : []
    },
    {
      key: 'content',
      name: 'CONTENT',
      viewTarget: 'content',
      status: approvals.content?.status === 'approved' 
        ? 'COMPLETED' 
        : outputs.content 
        ? 'WAITING_APPROVAL' 
        : approvals.leads?.status === 'approved' ? 'IN_PROGRESS' : 'BLOCKED',
      completionPercent: approvals.content?.status === 'approved' ? 100 : outputs.content ? 80 : 0,
      approvalStatus: approvals.content?.status ? approvals.content.status.toUpperCase() as any : 'PENDING',
      blockers: approvals.leads?.status !== 'approved' ? ['Requires Approved Leads'] : []
    },
    {
      key: 'campaigns',
      name: 'CAMPAIGNS (ADS)',
      viewTarget: 'ads',
      status: approvals.ads?.status === 'approved' 
        ? 'COMPLETED' 
        : outputs.ads 
        ? 'WAITING_APPROVAL' 
        : approvals.content?.status === 'approved' ? 'IN_PROGRESS' : 'BLOCKED',
      completionPercent: approvals.ads?.status === 'approved' ? 100 : outputs.ads ? 80 : 0,
      approvalStatus: approvals.ads?.status ? approvals.ads.status.toUpperCase() as any : 'PENDING',
      blockers: approvals.content?.status !== 'approved' ? ['Requires Approved Content'] : []
    },
    {
      key: 'sales',
      name: 'SALES',
      viewTarget: 'sales',
      status: approvals.sales?.status === 'approved' 
        ? 'COMPLETED' 
        : outputs.sales 
        ? 'WAITING_APPROVAL' 
        : (approvals.content?.status === 'approved' || approvals.ads?.status === 'approved') ? 'IN_PROGRESS' : 'BLOCKED',
      completionPercent: approvals.sales?.status === 'approved' ? 100 : outputs.sales ? 80 : 0,
      approvalStatus: approvals.sales?.status ? approvals.sales.status.toUpperCase() as any : 'PENDING',
      blockers: (!approvals.content?.status && !approvals.ads?.status) ? ['Requires Content or Ads validation'] : []
    },
    {
      key: 'operations',
      name: 'OPERATIONS',
      viewTarget: 'operations',
      status: approvals.operations?.status === 'approved' 
        ? 'COMPLETED' 
        : outputs.operations 
        ? 'WAITING_APPROVAL' 
        : approvals.sales?.status === 'approved' ? 'IN_PROGRESS' : 'BLOCKED',
      completionPercent: approvals.operations?.status === 'approved' ? 100 : outputs.operations ? 80 : 0,
      approvalStatus: approvals.operations?.status ? approvals.operations.status.toUpperCase() as any : 'PENDING',
      blockers: approvals.sales?.status !== 'approved' ? ['Requires Sales approval'] : []
    },
    {
      key: 'audit',
      name: 'AUDIT',
      viewTarget: 'auditor',
      status: approvals.auditor?.status === 'approved' 
        ? 'COMPLETED' 
        : outputs.auditor 
        ? 'WAITING_APPROVAL' 
        : approvals.operations?.status === 'approved' ? 'IN_PROGRESS' : 'BLOCKED',
      completionPercent: approvals.auditor?.status === 'approved' ? 100 : outputs.auditor ? 80 : 0,
      approvalStatus: approvals.auditor?.status ? approvals.auditor.status.toUpperCase() as any : 'PENDING',
      blockers: approvals.operations?.status !== 'approved' ? ['Requires Operations completion'] : []
    },
    {
      key: 'experiments',
      name: 'EXPERIMENTS',
      viewTarget: 'experiments',
      status: experiments.length > 0 ? 'COMPLETED' : 'IN_PROGRESS',
      completionPercent: experiments.length > 0 ? Math.min(100, experiments.length * 25) : 10,
      approvalStatus: 'N/A',
      blockers: experiments.filter(e => e.status === 'blocked').map(e => e.title)
    },
    {
      key: 'intelligence',
      name: 'INTELLIGENCE',
      viewTarget: 'business-intelligence',
      status: outputs.auditor ? 'COMPLETED' : 'IN_PROGRESS',
      completionPercent: outputs.auditor ? 100 : 40,
      approvalStatus: 'APPROVED',
      blockers: []
    }
  ];

  const overallCompleted = stages.filter(s => s.status === 'COMPLETED').length;

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-750 p-6 space-y-6 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-white tracking-tight">Business State Matrix</h3>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              11 KEY LIFECYCLE STAGES
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time status, completion percentages, approval locks, and active blockers
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-slate-400">Total Progress</span>
            <div className="text-sm font-mono font-bold text-emerald-400">
              {overallCompleted} / {stages.length} Stages Ready
            </div>
          </div>
          <div className="w-16 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full transition-all duration-300"
              style={{ width: `${Math.round((overallCompleted / stages.length) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Visual State Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {stages.map((stage) => {
          const isDone = stage.status === 'COMPLETED';
          const isBlocked = stage.status === 'BLOCKED' || stage.blockers.length > 0;
          const isWaiting = stage.status === 'WAITING_APPROVAL';

          return (
            <div
              key={stage.key}
              onClick={() => onSelectView(stage.viewTarget)}
              className={`p-4 rounded-xl border transition-all duration-150 cursor-pointer flex flex-col justify-between group ${
                isDone
                  ? 'bg-slate-950/90 border-emerald-500/30 hover:border-emerald-500/50'
                  : isWaiting
                  ? 'bg-amber-950/20 border-amber-500/40 hover:border-amber-500/60'
                  : isBlocked
                  ? 'bg-slate-950/60 border-rose-500/30 hover:border-rose-500/50'
                  : 'bg-slate-950/60 border-slate-800 hover:border-indigo-500/40'
              }`}
            >
              <div className="space-y-2.5">
                {/* Title & Status */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 font-bold block">{stage.key.toUpperCase()}</span>
                    <h4 className="text-xs font-bold text-white group-hover:text-indigo-300 transition-colors">
                      {stage.name}
                    </h4>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold border shrink-0 ${
                    isDone
                      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                      : isWaiting
                      ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                      : isBlocked
                      ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                      : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                  }`}>
                    {stage.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>Completion</span>
                    <span className="text-slate-200 font-bold">{stage.completionPercent}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-300 ${
                        isDone ? 'bg-emerald-500' : isWaiting ? 'bg-amber-500' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${stage.completionPercent}%` }}
                    />
                  </div>
                </div>

                {/* Approval State */}
                <div className="flex items-center justify-between text-[11px] pt-1">
                  <span className="text-slate-400 text-[10px]">Gate:</span>
                  <span className={`font-mono text-[10px] font-bold ${
                    stage.approvalStatus === 'APPROVED'
                      ? 'text-emerald-400'
                      : stage.approvalStatus === 'REJECTED'
                      ? 'text-rose-400'
                      : stage.approvalStatus === 'PENDING'
                      ? 'text-amber-400'
                      : 'text-slate-500'
                  }`}>
                    {stage.approvalStatus}
                  </span>
                </div>

                {/* Blockers / Warnings */}
                {stage.blockers.length > 0 && (
                  <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-300 space-y-0.5">
                    <div className="font-bold flex items-center gap-1 text-rose-400">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>Blocker:</span>
                    </div>
                    <div className="truncate">{stage.blockers[0]}</div>
                  </div>
                )}
              </div>

              <div className="pt-3 mt-3 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 group-hover:text-indigo-400 transition-colors">
                <span>View Stage Details</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
