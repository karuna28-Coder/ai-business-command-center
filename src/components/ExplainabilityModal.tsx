import React from 'react';
import { X, Sparkles, CheckCircle2, AlertTriangle, BookOpen, Layers } from 'lucide-react';
import { TrustBadge } from './TrustBadge';

export interface ExplainabilityDetails {
  agentName: string;
  deliverableTitle: string;
  inputContext: string[];
  businessContext: string[];
  previousAgentOutputsUsed: string[];
  reasoningSummary: string;
  assumptions: string[];
  needsVerification: string[];
}

interface ExplainabilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  details: ExplainabilityDetails | null;
}

export const ExplainabilityModal: React.FC<ExplainabilityModalProps> = ({ isOpen, onClose, details }) => {
  if (!isOpen || !details) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-750 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-750 flex items-center justify-between bg-slate-850">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                Why did the AI generate this?
                <TrustBadge type="AI GENERATED" />
              </h3>
              <p className="text-xs text-slate-400">
                Transparent attribution for {details.agentName} • {details.deliverableTitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Reasoning Summary */}
          <div className="p-4 rounded-xl bg-indigo-950/20 border border-indigo-500/20 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300">
              <BookOpen className="w-3.5 h-3.5" />
              Executive Reasoning Summary
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {details.reasoningSummary}
            </p>
          </div>

          {/* Business & Input Context */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-850/60 border border-slate-750 space-y-2">
              <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-400" />
                Input Context Used
              </h4>
              <ul className="space-y-1 text-xs text-slate-400">
                {details.inputContext.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-blue-400 mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-850/60 border border-slate-750 space-y-2">
              <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Approved Previous Outputs
              </h4>
              <ul className="space-y-1 text-xs text-slate-400">
                {details.previousAgentOutputsUsed.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-emerald-400 mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Assumptions & Verification */}
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-850/40 border border-slate-750 space-y-2">
              <h4 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                Key Assumptions Made
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-400">
                {details.assumptions.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-slate-500 font-mono text-[10px]">{idx + 1}.</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-2">
              <h4 className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                Items Requiring Human Verification
              </h4>
              <ul className="space-y-1 text-xs text-amber-200/90">
                {details.needsVerification.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-amber-400 mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-750 bg-slate-850 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Zero-hallucination compliance checked by Quality Auditor
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-750 hover:text-white rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
