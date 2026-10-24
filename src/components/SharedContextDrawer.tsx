import React, { useState } from 'react';
import { BusinessBrief, AgentOutputs, StageApproval, AgentId } from '../types';
import { Layers, ChevronDown, ChevronUp, CheckCircle2, AlertCircle, Database } from 'lucide-react';

interface SharedContextDrawerProps {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  approvals: Record<AgentId, StageApproval>;
}

export const SharedContextDrawer: React.FC<SharedContextDrawerProps> = ({
  brief,
  outputs,
  approvals,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const approvedStagesCount = (Object.values(approvals || {}) as StageApproval[]).filter(
    (a) => a?.status === 'approved'
  ).length;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
      <button
        type="button"
        id="btn-toggle-shared-context"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 transition"
      >
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-600" />
          <div>
            <span className="text-xs font-bold text-slate-800">
              Shared Context Pipeline ({approvedStagesCount}/7 Stages Approved)
            </span>
            <span className="text-[11px] text-slate-500 ml-2 hidden sm:inline">
              Verified outputs flowing from stage to stage
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
            {isOpen ? 'Collapse' : 'Inspect Context'}
          </span>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </button>

      {isOpen && (
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 space-y-4 text-xs">
          {/* Brief snapshot */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              Core Business Brief
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
              <div><strong>Sell:</strong> {brief.whatISell || '[Needs Input]'}</div>
              <div><strong>Target:</strong> {brief.whoItIsFor || '[Needs Input]'}</div>
              <div><strong>Channels:</strong> {brief.whereCustomersAre || '[Needs Input]'}</div>
              <div><strong>Advantage:</strong> {brief.unfairAdvantage || '[Needs Input]'}</div>
            </div>
          </div>

          {/* Approved research */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Approved Research Market Snapshot
              </span>
              {approvals?.research?.status === 'approved' ? (
                <span className="text-[10px] text-emerald-700 font-bold">✓ Approved</span>
              ) : (
                <span className="text-[10px] text-slate-400">Not Approved</span>
              )}
            </div>
            {outputs?.research ? (
              <div className="text-slate-700 space-y-1">
                <div><strong>Verdict:</strong> {outputs.research.marketVerdict}</div>
                <div><strong>Gap:</strong> {outputs.research.marketGap}</div>
                <div><strong>Risk:</strong> {outputs.research.biggestRisk}</div>
              </div>
            ) : (
              <span className="text-slate-400 italic">No research data generated yet</span>
            )}
          </div>

          {/* Approved offer */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Approved Product Offer & Positioning
              </span>
              {approvals?.product?.status === 'approved' ? (
                <span className="text-[10px] text-emerald-700 font-bold">✓ Approved</span>
              ) : (
                <span className="text-[10px] text-slate-400">Not Approved</span>
              )}
            </div>
            {outputs.product ? (
              <div className="text-slate-700 space-y-1">
                <div><strong>Offer:</strong> {outputs.product.recommendedOffer?.name}</div>
                <div><strong>Pricing:</strong> {outputs.product.recommendedOffer?.targetPriceRange}</div>
                <div><strong>Positioning:</strong> {outputs.product.recommendedOffer?.offerPositioning}</div>
              </div>
            ) : (
              <span className="text-slate-400 italic">No product offer generated yet</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
