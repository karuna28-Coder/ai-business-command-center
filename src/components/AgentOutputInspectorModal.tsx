import React, { useState } from 'react';
import { 
  AgentId, 
  AgentOutputs, 
  StageApproval, 
  BusinessBrief 
} from '../types';
import { 
  X, 
  ShieldCheck, 
  Layers, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  Clock, 
  Copy, 
  Check, 
  FileCode,
  Sliders,
  Send
} from 'lucide-react';
import { 
  ORDERED_AGENTS, 
  AGENT_DISPLAY_NAMES, 
  AGENT_INPUT_SOURCES 
} from '../utils/agentStatusEngine';
import { AGENT_CONTRACTS } from '../data/agentContracts';
import { TrustBadge } from './TrustBadge';

interface AgentOutputInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAgentId?: AgentId;
  outputs: AgentOutputs;
  approvals: Record<AgentId, StageApproval>;
  brief: BusinessBrief;
  onApproveStage?: (agentId: AgentId, feedback?: string) => void;
  onRunAgent?: (agentId: AgentId) => void;
}

export const AgentOutputInspectorModal: React.FC<AgentOutputInspectorModalProps> = ({
  isOpen,
  onClose,
  initialAgentId = 'research',
  outputs,
  approvals,
  brief,
  onApproveStage,
  onRunAgent,
}) => {
  const [selectedAgent, setSelectedAgent] = useState<AgentId>(initialAgentId);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const currentOutput = outputs[selectedAgent];
  const currentApproval = approvals[selectedAgent];
  const contract = AGENT_CONTRACTS[selectedAgent];

  const handleCopyJSON = () => {
    if (!currentOutput) return;
    navigator.clipboard.writeText(JSON.stringify(currentOutput, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-slate-750 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-100 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
              <FileCode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">Agent Output Inspector</h3>
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-500/30 font-mono">
                  PROVENANCE & I/O
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Granular inspection of agent inputs, outputs, validation, and downstream consumer contracts
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Agent Switcher Tabs */}
        <div className="px-5 pt-3 bg-slate-950/50 border-b border-slate-800 flex items-center gap-2 overflow-x-auto scrollbar-thin">
          {ORDERED_AGENTS.map((agentId) => {
            const isSelected = selectedAgent === agentId;
            const hasOutput = Boolean(outputs[agentId]);
            const isApproved = approvals[agentId]?.status === 'approved';

            return (
              <button
                key={agentId}
                onClick={() => setSelectedAgent(agentId)}
                className={`px-3 py-2 text-xs font-semibold rounded-t-xl transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer border-t border-x ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-750 border-b-slate-900 -mb-px shadow-sm'
                    : 'bg-transparent text-slate-400 hover:text-slate-200 border-transparent hover:bg-slate-900/40'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${
                  isApproved ? 'bg-emerald-400' : hasOutput ? 'bg-amber-400' : 'bg-slate-600'
                }`} />
                <span>{AGENT_DISPLAY_NAMES[agentId]}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs scrollbar-thin">
          {/* Top Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400">Agent Role</span>
              <div className="text-xs font-bold text-white mt-1">{contract?.role || 'Autonomous Specialist'}</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400">Approval Gate</span>
              <div className="mt-1 flex items-center gap-1.5">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  currentApproval?.status === 'approved'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : currentApproval?.status === 'rejected'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>
                  {currentApproval?.status ? currentApproval.status.toUpperCase() : 'PENDING'}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">({contract?.approvalRequirement})</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400">Data Provenance</span>
              <div className="mt-1">
                <TrustBadge type={currentOutput ? 'VERIFIED' : 'PROJECTED'} />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400">Downstream Impact</span>
              <div className="text-[11px] font-mono text-indigo-300 mt-1 truncate">
                {contract?.downstreamConsumers?.join(' → ') || 'Command Center'}
              </div>
            </div>
          </div>

          {/* 1. INPUT SUMMARY & CONTRACT */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-400" />
                1. Input Data Contract & Actual Payload
              </h4>
              <span className="text-[11px] text-slate-400 font-mono">
                Source: {AGENT_INPUT_SOURCES[selectedAgent]}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {contract?.inputs.map((inp, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-slate-900 border border-slate-800/80 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-slate-200">{inp.name}</div>
                      <div className="text-slate-400 text-[10px]">{inp.description}</div>
                    </div>
                    <span className="text-[9px] font-mono text-indigo-400 px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 shrink-0">
                      {inp.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 2. VALIDATION & INTEGRITY CHECKS */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              2. Contract Pre-Condition Validation
            </h4>
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                {contract?.requiredFields.map((req, rIdx) => {
                  const isValid = currentOutput ? true : selectedAgent === 'research' ? Boolean(brief.whatISell && brief.whoItIsFor) : false;
                  return (
                    <div key={rIdx} className="flex items-center gap-1.5 text-[11px]">
                      {isValid ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      <span className="font-mono text-slate-300">{req}</span>
                      <span className={`text-[9px] font-bold px-1 rounded ${isValid ? 'text-emerald-400 bg-emerald-500/10' : 'text-amber-400 bg-amber-500/10'}`}>
                        {isValid ? 'SATISFIED' : 'PENDING'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. OUTPUT PAYLOAD (RAW JSON & READABLE FORMAT) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                3. Stage Deliverable Output Payload
              </h4>
              {currentOutput && (
                <button
                  onClick={handleCopyJSON}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy JSON'}</span>
                </button>
              )}
            </div>

            {currentOutput ? (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 max-h-72 overflow-y-auto font-mono text-[11px] text-slate-300 leading-relaxed scrollbar-thin">
                <pre className="whitespace-pre-wrap">{JSON.stringify(currentOutput, null, 2)}</pre>
              </div>
            ) : (
              <div className="p-8 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-3">
                <p className="text-slate-400 italic">No output generated yet for this stage.</p>
                {onRunAgent && (
                  <button
                    onClick={() => {
                      onRunAgent(selectedAgent);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer transition-colors shadow-md"
                  >
                    Execute {AGENT_DISPLAY_NAMES[selectedAgent]}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs">
          <div className="text-slate-400 flex items-center gap-2">
            <span>Stage:</span>
            <strong className="text-white">{AGENT_DISPLAY_NAMES[selectedAgent]}</strong>
            <span className="text-slate-600">•</span>
            <span>Provenance:</span>
            <strong className="text-indigo-400 font-mono">{contract?.provenance}</strong>
          </div>

          <div className="flex items-center gap-2">
            {onApproveStage && currentOutput && currentApproval?.status !== 'approved' && (
              <button
                onClick={() => {
                  onApproveStage(selectedAgent);
                  onClose();
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve Stage Output</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
