import React from 'react';
import { X, CheckCircle2, AlertCircle, Lock, ArrowRight, ShieldCheck, HelpCircle } from 'lucide-react';
import { BusinessReadinessSystem } from '../types';
import { TrustBadge } from './TrustBadge';

interface ReadinessModalProps {
  isOpen: boolean;
  onClose: () => void;
  readiness?: BusinessReadinessSystem;
  breakdown?: BusinessReadinessSystem;
  onNavigateToCategory?: (categoryKey: string) => void;
  onFixCategory?: (categoryKey: string) => void;
}

export const ReadinessModal: React.FC<ReadinessModalProps> = ({
  isOpen,
  onClose,
  readiness,
  breakdown,
  onNavigateToCategory,
  onFixCategory,
}) => {
  if (!isOpen) return null;

  const data: BusinessReadinessSystem = readiness || breakdown || {
    overallScore: 0,
    status: 'IN PROGRESS',
    categories: {
      market: { name: 'Market Research', score: 0, maxScore: 100, status: 'IN PROGRESS', reason: 'Awaiting brief', requiredAction: 'Fill business brief', criteria: [] },
      product: { name: 'Product & Pricing', score: 0, maxScore: 100, status: 'IN PROGRESS', reason: 'Awaiting brief', requiredAction: 'Define product', criteria: [] },
      customer: { name: 'Customer Definition', score: 0, maxScore: 100, status: 'IN PROGRESS', reason: 'Awaiting brief', requiredAction: 'Define target ICP', criteria: [] },
      leads: { name: 'Lead Generation', score: 0, maxScore: 100, status: 'IN PROGRESS', reason: 'Awaiting leads', requiredAction: 'Add prospects', criteria: [] },
      content: { name: 'Content Production', score: 0, maxScore: 100, status: 'IN PROGRESS', reason: 'Awaiting content', requiredAction: 'Plan content', criteria: [] },
      ads: { name: 'Advertising Staging', score: 0, maxScore: 100, status: 'IN PROGRESS', reason: 'Awaiting ads', requiredAction: 'Draft ads', criteria: [] },
      sales: { name: 'Sales & Outreach', score: 0, maxScore: 100, status: 'IN PROGRESS', reason: 'Awaiting sales', requiredAction: 'Draft script', criteria: [] },
      operations: { name: 'Operations & Audit', score: 0, maxScore: 100, status: 'IN PROGRESS', reason: 'Awaiting operations', requiredAction: 'Set roadmap', criteria: [] },
    },
  };

  const categories = Object.entries(data.categories || {});
  const navigateAction = onNavigateToCategory || onFixCategory;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-750 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-750 flex items-center justify-between bg-slate-850">
          <div className="flex items-center gap-4">
            <div className="relative w-12 h-12 flex items-center justify-center">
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
                    data.overallScore >= 75
                      ? 'text-emerald-400'
                      : data.overallScore >= 45
                      ? 'text-indigo-400'
                      : 'text-amber-400'
                  }`}
                  strokeDasharray={`${data.overallScore}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <span className="absolute font-mono font-bold text-xs text-slate-100">
                {data.overallScore}%
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-100">
                  Business Readiness Breakdown
                </h3>
                <TrustBadge type="REAL CRM DATA" />
              </div>
              <p className="text-xs text-slate-400">
                Deterministic calculation across 8 operational dimensions • Never fabricated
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

        {/* Categories List */}
        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-750 flex items-center justify-between text-xs text-slate-300">
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <strong>Scoring Methodology:</strong> Each category score is derived strictly from real state parameters, approved outputs, and verified CRM leads.
            </span>
            <span className="text-[11px] font-mono text-slate-400">8 Categories • Weighted Average</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categories.map(([key, cat]) => {
              let statusBadge = (
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                  READY
                </span>
              );
              if (cat.status === 'IN PROGRESS') {
                statusBadge = (
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-blue-500/10 text-blue-300 border border-blue-500/20">
                    IN PROGRESS
                  </span>
                );
              } else if (cat.status === 'NEEDS ATTENTION') {
                statusBadge = (
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20">
                    NEEDS ATTENTION
                  </span>
                );
              } else if (cat.status === 'LOCKED') {
                statusBadge = (
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-slate-800 text-slate-400 border border-slate-700">
                    LOCKED
                  </span>
                );
              }

              return (
                <div
                  key={key}
                  className="p-4 rounded-xl bg-slate-850/60 border border-slate-750 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-slate-200">{cat.name}</h4>
                      <div className="flex items-center gap-2">
                        {statusBadge}
                        <span className="font-mono font-bold text-xs text-slate-100">
                          {cat.score}/100
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          cat.score >= 75
                            ? 'bg-emerald-400'
                            : cat.score >= 40
                            ? 'bg-indigo-400'
                            : 'bg-amber-400'
                        }`}
                        style={{ width: `${cat.score}%` }}
                      />
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed">
                      <strong>Status:</strong> {cat.reason}
                    </p>
                  </div>

                  {/* Checklist Criteria Details */}
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-slate-400">Criteria Met:</span>
                    <div className="space-y-1">
                      {cat.criteria.map((cr) => (
                        <div key={cr.id} className="flex items-center justify-between text-[11px]">
                          <span className={`flex items-center gap-1.5 ${cr.met ? 'text-slate-300' : 'text-slate-500'}`}>
                            {cr.met ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                            ) : (
                              <div className="w-3 h-3 rounded-full border border-slate-600 shrink-0" />
                            )}
                            {cr.name}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            +{cr.points} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-amber-300/80 font-medium">
                      Action: {cat.requiredAction}
                    </span>
                    {navigateAction && (
                      <button
                        onClick={() => {
                          onClose();
                          navigateAction(key);
                        }}
                        className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium cursor-pointer"
                      >
                        Open <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-750 bg-slate-850 flex items-center justify-between">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" />
            Scores automatically re-evaluate upon stage approval and CRM updates.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
