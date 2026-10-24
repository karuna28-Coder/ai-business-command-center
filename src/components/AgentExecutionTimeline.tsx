import React from 'react';
import { 
  AgentId, 
  CommandView, 
  AgentExecutionRecord, 
  UnifiedAgentStatus 
} from '../types';
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  RefreshCw, 
  Lock, 
  ArrowRight,
  ShieldCheck,
  Zap,
  Play
} from 'lucide-react';

interface AgentExecutionTimelineProps {
  records: AgentExecutionRecord[];
  onSelectAgent?: (agentId: AgentId) => void;
  onSelectView?: (view: CommandView) => void;
  onRunAgent?: (agentId: AgentId) => void;
  isRunning?: boolean;
}

export const AgentExecutionTimeline: React.FC<AgentExecutionTimelineProps> = ({
  records,
  onSelectAgent,
  onSelectView,
  onRunAgent,
  isRunning = false,
}) => {
  const getStatusBadge = (status: UnifiedAgentStatus) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            COMPLETED
          </span>
        );
      case 'RUNNING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 animate-pulse">
            <RefreshCw className="w-3.5 h-3.5 text-blue-600 animate-spin" />
            RUNNING
          </span>
        );
      case 'WAITING_FOR_APPROVAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            WAITING_FOR_APPROVAL
          </span>
        );
      case 'WAITING_FOR_INPUT':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <AlertCircle className="w-3.5 h-3.5 text-indigo-600" />
            WAITING_FOR_INPUT
          </span>
        );
      case 'BLOCKED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            BLOCKED
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
            FAILED
          </span>
        );
      case 'IDLE':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-50 text-slate-600 border border-slate-200">
            <Zap className="w-3.5 h-3.5 text-slate-400" />
            IDLE
          </span>
        );
    }
  };

  const getApprovalBadge = (approvalState: AgentExecutionRecord['approvalState']) => {
    switch (approvalState) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800">
            APPROVED
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800">
            PENDING REVIEW
          </span>
        );
      case 'REVISED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800">
            REVISION NEEDED
          </span>
        );
      case 'NOT_STARTED':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-500">
            NOT STARTED
          </span>
        );
    }
  };

  const handleStageClick = (agentId: AgentId) => {
    if (onSelectView) {
      onSelectView(agentId as CommandView);
    } else if (onSelectAgent) {
      onSelectAgent(agentId);
    }
  };

  const completedCount = records.filter(r => r.status === 'COMPLETED').length;
  const pendingApprovalCount = records.filter(r => r.status === 'WAITING_FOR_APPROVAL').length;
  const blockedCount = records.filter(r => r.status === 'BLOCKED').length;

  return (
    <div className="space-y-6">
      {/* Header Overview Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-900 text-white uppercase tracking-wider">
                V7 Verified Pipeline
              </span>
              <span className="text-xs text-slate-500 font-medium">8-Agent Sequential Lifecycle</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-1">Agent Execution Timeline & Provenance</h1>
            <p className="text-sm text-slate-600 mt-0.5 max-w-3xl">
              Strict deterministic tracking of agent run states, inputs, outputs, timestamps, and human approval gates. Downstream execution is strictly blocked until preceding stages are verified.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-center">
              <div className="text-xs font-medium text-slate-500 uppercase">Approved</div>
              <div className="text-lg font-bold text-emerald-600">{completedCount} / 8</div>
            </div>
            <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-center">
              <div className="text-xs font-medium text-slate-500 uppercase">Review Pending</div>
              <div className="text-lg font-bold text-amber-600">{pendingApprovalCount}</div>
            </div>
            <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-center">
              <div className="text-xs font-medium text-slate-500 uppercase">Blocked</div>
              <div className="text-lg font-bold text-slate-600">{blockedCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Execution Timeline Table / Cards */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Sequential Execution Records
          </h2>
          <span className="text-xs text-slate-500">
            Click any stage row to inspect full inputs, outputs, and revision history
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {records.map((record) => {
            const isClickable = record.status !== 'BLOCKED' || record.stageNumber === 1;

            return (
              <div 
                key={record.agentId}
                id={`timeline-row-${record.agentId}`}
                className={`p-5 transition-colors ${
                  record.status === 'RUNNING' 
                    ? 'bg-blue-50/40' 
                    : record.status === 'WAITING_FOR_APPROVAL'
                    ? 'bg-amber-50/20 hover:bg-amber-50/40'
                    : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Column: Stage #, Name, Status, Timing */}
                  <div className="flex items-start gap-4 min-w-[280px]">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${
                      record.status === 'COMPLETED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : record.status === 'RUNNING'
                        ? 'bg-blue-100 text-blue-800 animate-pulse'
                        : record.status === 'WAITING_FOR_APPROVAL'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {record.stageNumber}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{record.agentName}</h3>
                        {getStatusBadge(record.status)}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                        <span>
                          <strong>Duration:</strong> {record.durationFormatted}
                        </span>
                        <span>•</span>
                        <span>
                          <strong>Started:</strong> {record.startedAt || 'Not started'}
                        </span>
                        <span>•</span>
                        <span>
                          <strong>Completed:</strong> {record.completedAt || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Middle Column: Inputs & Outputs */}
                  <div className="flex-1 space-y-1.5 text-xs">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-slate-500 shrink-0 w-24">Input Source:</span>
                      <span className="text-slate-800 font-medium truncate">{record.inputSource}</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-slate-500 shrink-0 w-24">Output:</span>
                      <span className="text-slate-900 font-semibold truncate">{record.outputSummary}</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-slate-500 shrink-0 w-24">Next Action:</span>
                      <span className="text-slate-600 italic">{record.nextAction}</span>
                    </div>
                  </div>

                  {/* Right Column: Approval Badge & Navigation Action */}
                  <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <div className="flex flex-col items-start lg:items-end">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase">Human Gate</span>
                      {getApprovalBadge(record.approvalState)}
                    </div>

                    <div className="flex items-center gap-2">
                      {record.status === 'IDLE' && onRunAgent && (
                        <button
                          type="button"
                          onClick={() => onRunAgent(record.agentId)}
                          disabled={isRunning}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-white" />
                          Run Agent
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleStageClick(record.agentId)}
                        disabled={!isClickable}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
                          isClickable 
                            ? 'text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shadow-2xs'
                            : 'text-slate-400 bg-slate-50 border border-slate-200 cursor-not-allowed'
                        }`}
                      >
                        Inspect
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Blockers alert if present */}
                {record.blockers && record.blockers.length > 0 && (
                  <div className="mt-3 p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>Prerequisite Pending: </strong>
                      {record.blockers.join(' • ')}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
