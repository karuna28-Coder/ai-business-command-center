import React, { useState } from 'react';
import { AgentHandoff, AgentId } from '../types';
import { 
  ArrowRight, 
  CheckCircle2, 
  Lock, 
  Clock, 
  Eye, 
  Database, 
  Sparkles, 
  FileText, 
  X,
  Layers
} from 'lucide-react';

interface AgentHandoffMapProps {
  handoffs: AgentHandoff[];
  onSelectStage?: (stageId: AgentId) => void;
}

export const AgentHandoffMap: React.FC<AgentHandoffMapProps> = ({
  handoffs,
  onSelectStage,
}) => {
  const [selectedHandoff, setSelectedHandoff] = useState<AgentHandoff | null>(null);

  const STAGE_LABELS: Record<AgentId, string> = {
    research: 'Research',
    product: 'Product',
    leads: 'Leads',
    content: 'Content',
    ads: 'Ads',
    sales: 'Sales',
    operations: 'Operations',
    auditor: 'Auditor'
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400" />
            <span>Agent Sequential Handoff Map</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Strict pipeline protocol: Downstream agents consume structured payloads passed across verified human approval gates.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Passed
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Pending
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-slate-600 inline-block" /> Gate Blocked
          </span>
        </div>
      </div>

      {/* Sequential Handoff Flow Diagram */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {handoffs.map((h, idx) => {
          const isPassed = h.status === 'PASSED';
          const isPending = h.status === 'PENDING';

          return (
            <div
              key={idx}
              onClick={() => setSelectedHandoff(h)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between group ${
                isPassed
                  ? 'bg-slate-900/90 border-emerald-500/30 hover:border-emerald-500/60 shadow-lg shadow-emerald-500/5'
                  : isPending
                  ? 'bg-slate-900/90 border-amber-500/30 hover:border-amber-500/60'
                  : 'bg-slate-950/60 border-slate-800/80 opacity-70 hover:opacity-100'
              }`}
            >
              <div className="space-y-3">
                {/* Node Connection Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-xs font-bold capitalize">
                      {STAGE_LABELS[h.fromAgent]}
                    </span>
                    <ArrowRight className={`w-3.5 h-3.5 ${isPassed ? 'text-emerald-400' : 'text-slate-500'}`} />
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-xs font-bold capitalize">
                      {STAGE_LABELS[h.toAgent]}
                    </span>
                  </div>

                  {isPassed ? (
                    <span className="p-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </span>
                  ) : isPending ? (
                    <span className="p-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      <Clock className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span className="p-1 rounded-full bg-slate-800 text-slate-500 border border-slate-700">
                      <Lock className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                {/* Handoff Descriptions */}
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Input Payload:</span>
                    <p className="text-slate-300 leading-snug line-clamp-2">{h.inputDescription}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Output Target:</span>
                    <p className="text-slate-300 leading-snug line-clamp-2">{h.outputDescription}</p>
                  </div>
                </div>
              </div>

              {/* Status Footer */}
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                <span className={`font-semibold ${
                  h.isApproved ? 'text-emerald-400' : 'text-amber-400'
                }`}>
                  {h.isApproved ? 'Gate Approved' : 'Awaiting Sign-off'}
                </span>
                <span className="text-indigo-400 group-hover:text-indigo-300 font-medium flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  Inspect
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed Payload Inspection Modal */}
      {selectedHandoff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-slate-900 border border-slate-750 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-6 relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-100">
                    Handoff: {STAGE_LABELS[selectedHandoff.fromAgent]} &rarr; {STAGE_LABELS[selectedHandoff.toAgent]}
                  </h4>
                  <p className="text-xs text-slate-400">Exact data payload and state transmitted between agents</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedHandoff(null)}
                className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Transmission Status</span>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded font-bold ${
                    selectedHandoff.status === 'PASSED' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }`}>
                    {selectedHandoff.status}
                  </span>
                  <span className="text-slate-300">
                    Approval Gate: <strong>{selectedHandoff.isApproved ? 'Verified & Signed Off' : 'Pending Human Approval'}</strong>
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Data Consumed (Input)</span>
                <p className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-200 leading-relaxed">
                  {selectedHandoff.inputDescription}
                </p>
              </div>

              <div className="space-y-1">
                <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Data Produced (Output)</span>
                <p className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-200 leading-relaxed">
                  {selectedHandoff.outputDescription}
                </p>
              </div>

              {selectedHandoff.payloadSummary && (
                <div className="space-y-1">
                  <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Extracted Payload Keys</span>
                  <pre className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 font-mono text-[11px] text-indigo-300 overflow-x-auto">
                    {JSON.stringify(selectedHandoff.payloadSummary, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              {onSelectStage && (
                <button
                  onClick={() => {
                    const toStage = selectedHandoff.toAgent;
                    setSelectedHandoff(null);
                    onSelectStage(toStage);
                  }}
                  className="px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow transition-colors flex items-center gap-1.5"
                >
                  <span>Open {STAGE_LABELS[selectedHandoff.toAgent]} Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setSelectedHandoff(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition-colors ml-auto"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
