import React from 'react';
import { ResearchOutput, ResearchInputs } from '../types';
import { ensureArray, ensureCleanStringArray } from '../utils/arrayUtils';
import { 
  TrendingUp, 
  Users, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldAlert, 
  Compass, 
  ExternalLink,
  Globe,
  Sparkles,
  Search,
  BookOpen
} from 'lucide-react';

interface ResearchViewProps {
  output?: ResearchOutput;
  inputs: ResearchInputs;
  onUpdateInputs: (inputs: ResearchInputs) => void;
  onRunAgent: () => void;
  isRunning: boolean;
}

export const ResearchView: React.FC<ResearchViewProps> = ({
  output,
  inputs,
  onUpdateInputs,
  onRunAgent,
  isRunning,
}) => {
  const competitorsList = ensureArray(output?.competitors);
  const trendsList = ensureCleanStringArray(output?.trends);
  const customerProblemsList = ensureCleanStringArray(output?.customerProblems);
  const demandSignalsList = ensureCleanStringArray(output?.demandSignals);
  const sourcesList = ensureCleanStringArray(output?.sourcesAndEvidence);
  return (
    <div className="space-y-6">
      {/* Optional Inputs & Parameters Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">
              Research Agent Data Feeds & Real Source Inputs
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={inputs.useWebSearch}
                onChange={(e) =>
                  onUpdateInputs({ ...inputs, useWebSearch: e.target.checked })
                }
                className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
              />
              <span className="font-medium flex items-center gap-1">
                <Globe className="w-3 h-3 text-emerald-600" />
                Live Google Web Grounding
              </span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Known Competitor URLs (Optional)
            </label>
            <input
              type="text"
              value={inputs.competitorWebsites || ''}
              onChange={(e) =>
                onUpdateInputs({ ...inputs, competitorWebsites: e.target.value })
              }
              placeholder="e.g. competitor1.com, agency.io"
              className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Customer Reviews / Feedback (Optional)
            </label>
            <input
              type="text"
              value={inputs.customerReviews || ''}
              onChange={(e) =>
                onUpdateInputs({ ...inputs, customerReviews: e.target.value })
              }
              placeholder="e.g. Complaining about slow setup in Trustpilot"
              className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Forum / Reddit Observations (Optional)
            </label>
            <input
              type="text"
              value={inputs.communityNotes || ''}
              onChange={(e) =>
                onUpdateInputs({ ...inputs, communityNotes: e.target.value })
              }
              placeholder="e.g. r/ecommerce thread on customer ticket backlog"
              className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            id="btn-run-research"
            onClick={onRunAgent}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-sm disabled:bg-slate-300"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{output ? 'Re-Run Research Agent' : 'Generate Market Snapshot'}</span>
          </button>
        </div>
      </div>

      {/* When no output yet */}
      {!output && (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <Search className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-slate-800 text-sm">Market Snapshot Pending</h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Click "Generate Market Snapshot" above to analyze trends, assess up to 5 competitors, detect real customer pain points, and uncover the market gap.
          </p>
        </div>
      )}

      {/* Output Display */}
      {output && (
        <div className="space-y-6">
          {/* Top Verdict & Risk Banner */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Market Verdict */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-emerald-600" />
                    Market Verdict
                  </span>
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    output.marketVerdict && output.marketVerdict.toLowerCase().includes('go') && !output.marketVerdict.toLowerCase().includes('caution')
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : output.marketVerdict && output.marketVerdict.toLowerCase().includes('pivot')
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    {output.marketVerdict ? output.marketVerdict.slice(0, 24) : 'Pending Review'}
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {output.marketVerdict}
                </p>
              </div>
            </div>

            {/* Biggest Risk */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div>
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                  Biggest Risk & Operational Hurdle
                </span>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {output.biggestRisk}
                </p>
              </div>
            </div>
          </div>

          {/* Market Gap Card */}
          <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 shadow-sm">
            <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              Identified Market Gap (Unmet Demand)
            </h4>
            <p className="text-xs text-emerald-950 font-medium leading-relaxed">
              {output.marketGap}
            </p>
          </div>

          {/* Competitor Analysis Table (Up to 5) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                Up to 5 Observable Competitors
              </h4>
              <span className="text-[11px] text-slate-600">
                Rule: No invented prices or false stats. Tagged with [CHECK] if unverified.
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">Competitor / Model</th>
                    <th className="py-2.5 px-3">Offering</th>
                    <th className="py-2.5 px-3">Pricing Model</th>
                    <th className="py-2.5 px-3">Key Strengths</th>
                    <th className="py-2.5 px-3">Weaknesses / Gaps</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {competitorsList.map((comp, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-1">
                          <span>{comp.name}</span>
                          {comp.url && (
                            <span className="text-[10px] text-slate-600 font-mono">({comp.url})</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{comp.offering}</td>
                      <td className="py-2.5 px-3 text-slate-700 font-mono text-[11px]">
                        {comp.priceOrModel || '[CHECK]'}
                      </td>
                      <td className="py-2.5 px-3 text-emerald-700">{comp.strengths}</td>
                      <td className="py-2.5 px-3 text-rose-700">{comp.weaknesses}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3 Columns: Trends, Customer Problems, Demand Signals */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Trends */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
                Verified Market Trends
              </h4>
              <ul className="space-y-2">
                {trendsList.map((trend, i) => (
                  <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                    <span>{trend}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Customer Problems */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Real Customer Problems
              </h4>
              <ul className="space-y-2">
                {customerProblemsList.map((prob, i) => (
                  <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                    <span>{prob}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Demand Signals */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Observable Demand Signals
              </h4>
              <ul className="space-y-2">
                {demandSignalsList.map((sig, i) => (
                  <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <span>{sig}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Sources and Evidence */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5 mb-2">
              <BookOpen className="w-3.5 h-3.5 text-slate-600" />
              Sources & Evidence Notes
            </h4>
            <div className="flex flex-wrap gap-2">
              {sourcesList.map((src, i) => (
                <span key={i} className="text-[11px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md border border-slate-200 font-mono">
                  {src}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
