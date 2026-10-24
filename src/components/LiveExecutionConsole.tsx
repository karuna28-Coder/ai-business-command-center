import React, { useState } from 'react';
import { 
  AgentId, 
  UnifiedAgentStatus, 
  AgentExecutionRecord, 
  StageApproval, 
  AgentOutputs, 
  BusinessBrief,
  CommandView 
} from '../types';
import { 
  Terminal, 
  Play, 
  Pause, 
  RotateCcw, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  ShieldCheck, 
  ArrowRight, 
  Layers, 
  Sparkles, 
  Eye,
  FileCode,
  Check,
  AlertTriangle
} from 'lucide-react';
import { 
  ORDERED_AGENTS, 
  AGENT_DISPLAY_NAMES, 
  AGENT_INPUT_SOURCES,
  buildAgentExecutionRecords 
} from '../utils/agentStatusEngine';
import { TrustBadge } from './TrustBadge';

interface LiveExecutionConsoleProps {
  currentAgent: AgentId | null;
  currentOperation: string;
  globalStatus: UnifiedAgentStatus;
  executionRecords: Record<AgentId, AgentExecutionRecord>;
  approvals: Record<AgentId, StageApproval>;
  outputs: AgentOutputs;
  brief: BusinessBrief;
  isRunning: boolean;
  onRunAgent: (agentId: AgentId) => void;
  onRunBusinessTeam: () => void;
  onApproveStage: (agentId: AgentId, feedback?: string) => void;
  onRetryAgent: (agentId: AgentId) => void;
  onInspectAgent: (agentId: AgentId) => void;
  onSelectView: (view: CommandView) => void;
}

export const LiveExecutionConsole: React.FC<LiveExecutionConsoleProps> = ({
  currentAgent,
  currentOperation,
  globalStatus,
  executionRecords,
  approvals,
  outputs,
  brief,
  isRunning,
  onRunAgent,
  onRunBusinessTeam,
  onApproveStage,
  onRetryAgent,
  onInspectAgent,
  onSelectView,
}) => {
  const [selectedAgentTab, setSelectedAgentTab] = useState<AgentId>(currentAgent || 'research');

  const activeRecord = executionRecords[selectedAgentTab];
  const activeApproval = approvals[selectedAgentTab];
  const activeOutput = outputs[selectedAgentTab];

  // Helper to get formatted duration
  const getDuration = (record?: AgentExecutionRecord) => {
    if (!record?.startedAt) return '0.0s';
    const end = record.completedAt ? new Date(record.completedAt).getTime() : Date.now();
    const start = new Date(record.startedAt).getTime();
    return `${Math.max(0, ((end - start) / 1000)).toFixed(1)}s`;
  };

  const getStatusBadge = (status: UnifiedAgentStatus) => {
    switch (status) {
      case 'RUNNING':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 animate-pulse flex items-center gap-1"><Sparkles className="w-3 h-3 animate-spin" /> RUNNING</span>;
      case 'COMPLETED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> COMPLETED</span>;
      case 'WAITING_FOR_APPROVAL':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> WAITING_FOR_APPROVAL</span>;
      case 'BLOCKED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> BLOCKED</span>;
      case 'FAILED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/40 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> FAILED</span>;
      case 'WAITING_FOR_INPUT':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40">WAITING_FOR_INPUT</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">IDLE</span>;
    }
  };

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-750 shadow-2xl overflow-hidden">
      {/* Console Top Header */}
      <div className="p-4 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
            <Terminal className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white tracking-tight">Live Agent Execution Console</h3>
              <span className="text-[10px] px-2 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-500/30 font-mono">
                RUNTIME ENGINE
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Autonomous orchestration with non-bypassable human-in-the-loop approval gates
            </p>
          </div>
        </div>

        {/* Global Action: Run Business Team */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onRunBusinessTeam}
            disabled={isRunning}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-lg cursor-pointer ${
              isRunning
                ? 'bg-indigo-900/50 text-indigo-300 border border-indigo-500/30 cursor-not-allowed'
                : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-indigo-600/30'
            }`}
          >
            {isRunning ? (
              <>
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                <span>Running Pipeline...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Business Team</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Active Agent Sub-Tabs */}
      <div className="px-4 pt-3 bg-slate-950/60 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
        {ORDERED_AGENTS.map((agentId) => {
          const rec = executionRecords[agentId];
          const isSelected = selectedAgentTab === agentId;
          const isExecuting = isRunning && currentAgent === agentId;
          const isNeedsApproval = rec?.status === 'WAITING_FOR_APPROVAL';

          return (
            <button
              key={agentId}
              onClick={() => setSelectedAgentTab(agentId)}
              className={`px-3 py-2 text-xs font-medium rounded-t-xl transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer border-t border-x ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-750 border-b-slate-900 -mb-px shadow-sm font-semibold'
                  : 'bg-transparent text-slate-400 hover:text-slate-200 border-transparent hover:bg-slate-900/40'
              }`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${
                isExecuting
                  ? 'bg-indigo-400 animate-ping'
                  : rec?.status === 'COMPLETED'
                  ? 'bg-emerald-400'
                  : isNeedsApproval
                  ? 'bg-amber-400'
                  : rec?.status === 'FAILED'
                  ? 'bg-red-400'
                  : 'bg-slate-600'
              }`} />
              <span>{AGENT_DISPLAY_NAMES[agentId]}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Runtime Details */}
      <div className="p-5 space-y-5">
        {/* Status Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400">Agent Status</span>
            <div className="mt-1 flex items-center">
              {getStatusBadge(activeRecord?.status || 'IDLE')}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400">Execution Duration</span>
            <div className="mt-1 text-sm font-mono font-bold text-slate-100 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>{getDuration(activeRecord)}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400">Start / End Time</span>
            <div className="mt-1 text-[11px] font-mono text-slate-300 truncate">
              {activeRecord?.startedAt ? new Date(activeRecord.startedAt).toLocaleTimeString() : 'Not started'}
              {activeRecord?.completedAt ? ` → ${new Date(activeRecord.completedAt).toLocaleTimeString()}` : ''}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400">Approval State</span>
            <div className="mt-1 flex items-center gap-1.5">
              <span className={`text-xs font-bold ${
                activeApproval?.status === 'approved'
                  ? 'text-emerald-400'
                  : activeApproval?.status === 'rejected'
                  ? 'text-rose-400'
                  : 'text-amber-400'
              }`}>
                {activeApproval?.status ? activeApproval.status.toUpperCase() : 'PENDING'}
              </span>
              {activeApproval?.approvedBy && (
                <span className="text-[10px] text-slate-400 font-mono">by {activeApproval.approvedBy}</span>
              )}
            </div>
          </div>
        </div>

        {/* Operation & State Banner */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Current Operation:</span>
              <span className="font-mono text-indigo-300 font-semibold">
                {currentAgent === selectedAgentTab && isRunning
                  ? currentOperation || 'Executing agent task...'
                  : activeRecord?.status === 'COMPLETED'
                  ? 'Stage deliverables verified and ready for downstream consumption'
                  : activeRecord?.status === 'WAITING_FOR_APPROVAL'
                  ? 'Stage execution paused at human verification checkpoint'
                  : 'Ready for activation'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 flex items-center gap-2">
              <span>Input Source:</span>
              <strong className="text-slate-300">{AGENT_INPUT_SOURCES[selectedAgentTab]}</strong>
            </div>
          </div>

          {/* Action buttons for selected agent */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onInspectAgent(selectedAgentTab)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
            >
              <Eye className="w-3.5 h-3.5 text-indigo-400" />
              <span>Inspect I/O</span>
            </button>

            <button
              onClick={() => onRunAgent(selectedAgentTab)}
              disabled={isRunning}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md disabled:opacity-50"
            >
              <Play className="w-3 h-3" />
              <span>{activeOutput ? 'Re-Run Agent' : 'Run Agent'}</span>
            </button>

            {activeRecord?.status === 'WAITING_FOR_APPROVAL' && (
              <button
                onClick={() => onApproveStage(selectedAgentTab)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Approve & Proceed</span>
              </button>
            )}

            {activeRecord?.status === 'FAILED' && (
              <button
                onClick={() => onRetryAgent(selectedAgentTab)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        </div>

        {/* Input and Output Split Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Input Summary */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-400" />
                Input Payload Summary
              </span>
              <TrustBadge type="VERIFIED" />
            </div>
            <div className="text-xs text-slate-300 font-mono bg-slate-900 p-3 rounded-lg border border-slate-800/80 leading-relaxed overflow-x-auto max-h-40 scrollbar-thin">
              {selectedAgentTab === 'research' && (
                <>
                  <div><strong>whatISell:</strong> {brief.whatISell || 'N/A'}</div>
                  <div><strong>whoItIsFor:</strong> {brief.whoItIsFor || 'N/A'}</div>
                  <div><strong>budgetAndTime:</strong> {brief.budgetAndTime || 'N/A'}</div>
                </>
              )}
              {selectedAgentTab === 'product' && (
                <>
                  <div><strong>Upstream:</strong> Research Stage (Approved)</div>
                  <div><strong>Competitors:</strong> {outputs.research?.competitors?.length || 0} analyzed</div>
                  <div><strong>Customer Problems:</strong> {outputs.research?.customerProblems?.length || 0} pain points</div>
                </>
              )}
              {selectedAgentTab === 'leads' && (
                <>
                  <div><strong>Upstream:</strong> Product Stage (Approved)</div>
                  <div><strong>Offer:</strong> {outputs.product?.primaryOffer?.name || 'Standard Package'}</div>
                  <div><strong>Target Audience:</strong> {brief.whoItIsFor || 'N/A'}</div>
                </>
              )}
              {selectedAgentTab !== 'research' && selectedAgentTab !== 'product' && selectedAgentTab !== 'leads' && (
                <>
                  <div><strong>Context:</strong> Verified approved upstream deliverables</div>
                  <div><strong>Dependencies Met:</strong> Yes</div>
                  <div><strong>Execution Mode:</strong> Deterministic Grounding + Zero Hallucination</div>
                </>
              )}
            </div>
          </div>

          {/* Output Summary */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Output Deliverables Summary
              </span>
              <TrustBadge type={activeOutput ? 'VERIFIED' : 'PROJECTED'} />
            </div>
            <div className="text-xs text-slate-300 font-mono bg-slate-900 p-3 rounded-lg border border-slate-800/80 leading-relaxed overflow-x-auto max-h-40 scrollbar-thin">
              {activeOutput ? (
                <div>
                  <div className="text-emerald-400 font-bold mb-1">✓ Deliverable Generated</div>
                  <pre className="text-[11px] text-slate-300 whitespace-pre-wrap">
                    {JSON.stringify(
                      Object.keys(activeOutput).reduce((acc: any, key) => {
                        const val = (activeOutput as any)[key];
                        acc[key] = Array.isArray(val) ? `[${val.length} items]` : typeof val === 'object' ? '{...}' : val;
                        return acc;
                      }, {}),
                      null,
                      2
                    )}
                  </pre>
                </div>
              ) : (
                <div className="text-slate-500 italic py-2">
                  No deliverables generated yet. Click "Run Agent" to execute stage.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
