import React from 'react';
import { NextActionWithExplainability } from '../types';
import { X, Target, HelpCircle, CheckCircle, ArrowRight } from 'lucide-react';

interface PriorityExplainModalProps {
  isOpen: boolean;
  onClose: () => void;
  nextAction: NextActionWithExplainability;
  onExecute: () => void;
}

export const PriorityExplainModal: React.FC<PriorityExplainModalProps> = ({
  isOpen,
  onClose,
  nextAction,
  onExecute,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-750 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-6 relative overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-100">Why is this my next action?</h3>
              <p className="text-xs text-slate-400">Mathematical & contextual priority engine breakdown</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Overview Card */}
        <div className="p-4 rounded-xl bg-slate-950/60 border border-indigo-500/30 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Top Ranked Action ({nextAction.score}/100 Priority Score)
            </span>
            <span className={`text-xs font-bold ${
              nextAction.priority === 'CRITICAL' ? 'text-rose-400' : 'text-amber-400'
            }`}>
              {nextAction.priority} PRIORITY
            </span>
          </div>
          <h4 className="text-base font-bold text-slate-100">{nextAction.title}</h4>
          <p className="text-xs text-slate-300 leading-relaxed">{nextAction.description}</p>
          <div className="pt-1 text-[11px] text-slate-400">
            <strong>Core Driver:</strong> {nextAction.reason}
          </div>
        </div>

        {/* Priority Engine Factors Breakdown */}
        <div className="space-y-3">
          <h5 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Scoring Factors Evaluated
          </h5>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {nextAction.factors.map((f, i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-800/60 border border-slate-700/60 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-xs font-semibold text-slate-200">{f.factor}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed pl-5.5">{f.explanation}</p>
                </div>
                <span className="text-xs font-mono font-bold text-indigo-400 shrink-0 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                  +{f.weight} pts
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition-colors"
          >
            Close
          </button>
          <button
            onClick={() => {
              onClose();
              onExecute();
            }}
            className="px-5 py-2.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all cursor-pointer"
          >
            <span>{nextAction.actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
