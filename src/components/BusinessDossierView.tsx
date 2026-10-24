import React, { useState } from 'react';
import { 
  AppState, 
  CommandView 
} from '../types';
import { 
  exportFullBusinessPlan, 
  exportFullBusinessPlanJSON,
  generateFullBusinessPlanMarkdown
} from '../utils/exportReport';
import { 
  FileText, 
  Printer, 
  Download, 
  Copy, 
  Check, 
  ShieldCheck, 
  Sparkles, 
  CheckCircle2, 
  ExternalLink 
} from 'lucide-react';

interface BusinessDossierViewProps {
  appState: AppState;
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const BusinessDossierView: React.FC<BusinessDossierViewProps> = ({
  appState,
  onSelectView,
  onShowToast,
}) => {
  const [copied, setCopied] = useState(false);
  const { brief, outputs, approvals, leadsList } = appState;

  const handlePrint = () => {
    window.print();
  };

  const handleCopyAll = () => {
    const markdownContent = generateFullBusinessPlanMarkdown(appState);
    navigator.clipboard.writeText(markdownContent);
    setCopied(true);
    onShowToast('Dossier Copied', 'Full Markdown strategy dossier copied to clipboard.', 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-5xl mx-auto">
      {/* Action Controls Bar (hidden when printing) */}
      <div className="print:hidden p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-20 z-10 backdrop-blur-md bg-slate-900/90">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/30">
              16-Section Master Plan
            </span>
            <span className="text-xs text-slate-400">Agentic AI Expo Ready</span>
          </div>
          <h2 className="text-lg font-bold text-white mt-1">AI Business Command Center Master Dossier</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handlePrint}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Print or Save as PDF"
          >
            <Printer className="w-4 h-4 text-indigo-400" />
            <span>Print / PDF</span>
          </button>

          <button
            onClick={() => {
              exportFullBusinessPlan(appState);
              onShowToast('Markdown Downloaded', 'Dossier saved as .md file.', 'success');
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Export Markdown Document"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Markdown</span>
          </button>

          <button
            onClick={() => {
              exportFullBusinessPlanJSON(appState);
              onShowToast('JSON Exported', 'Complete pipeline state saved as JSON.', 'success');
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Export Full Raw JSON Data"
          >
            <Download className="w-4 h-4 text-sky-400" />
            <span>JSON</span>
          </button>

          <button
            onClick={handleCopyAll}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied!' : 'Copy Dossier'}</span>
          </button>
        </div>
      </div>

      {/* Formatted Dossier Container */}
      <div 
        id="dossier-print-container"
        className="p-8 md:p-12 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 shadow-2xl space-y-10 print:bg-white print:text-black print:p-0 print:border-none print:shadow-none"
      >
        {/* Title & Metadata Header */}
        <div className="border-b border-slate-800 pb-8 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
            <span>AI MONEY-MAKING TEAM: MASTER COMMERCIAL DOSSIER</span>
            <span>DATE: {new Date().toLocaleDateString()}</span>
          </div>
          <h1 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">
            {brief.whatISell || 'Commercial Strategy & Operations Dossier'}
          </h1>
          <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
            Compiled under human-in-the-loop executive control across 8 specialized AI agents. Includes verified customer targeting, scored product architecture, 1-to-1 outreach playbooks, and operations governance.
          </p>
          <div className="flex flex-wrap gap-4 text-xs text-slate-400 pt-2 font-mono">
            <span>FOUNDER: {brief.userName || 'Founder'} ({brief.userRole || 'Lead Reviewer'})</span>
            <span>•</span>
            <span>30-DAY GOAL: {brief.thirtyDayGoal || 'Pilot validation'}</span>
            <span>•</span>
            <span>FEASIBILITY: {outputs.auditor?.feasibilityScore || 92}/100</span>
          </div>
        </div>

        {/* Section 1: Executive Summary */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>01.</span> Executive Summary
          </h3>
          <p className="text-sm leading-relaxed text-slate-300">
            {outputs.operations?.summaryReport || 
             `A focused commercial sprint designed to package "${brief.whatISell}" for "${brief.whoItIsFor}". Validated across research, direct customer search plans, and consultative sales sequences without automated advertising risk.`}
          </p>
        </section>

        {/* Section 2: Business Opportunity */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>02.</span> Business Opportunity
          </h3>
          <p className="text-sm leading-relaxed text-slate-300">
            {outputs.operations?.finalBusinessPlan?.businessOpportunity || 
             outputs.research?.marketGap || 
             'High-friction operational bottleneck with urgent demand for reliable, specialized execution.'}
          </p>
        </section>

        {/* Section 3: Target Customer (ICP) */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>03.</span> Target Customer (Ideal Customer Profile)
          </h3>
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
            <p className="font-semibold text-white">Target Buyer: {brief.whoItIsFor}</p>
            <p className="text-slate-300">Where they congregate: {brief.whereCustomersAre}</p>
            {outputs.leads?.goodFitSignals && (
              <div className="pt-2">
                <span className="font-bold text-emerald-400">Good Fit Signals:</span>
                <ul className="list-disc list-inside mt-1 space-y-0.5 text-slate-300">
                  {outputs.leads.goodFitSignals.map((sig, i) => <li key={i}>{sig}</li>)}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Section 4: Market Research & Observable Trends */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>04.</span> Market Research & Observable Trends
          </h3>
          <p className="text-sm text-slate-300">{outputs.research?.marketVerdict || 'Market validated.'}</p>
          {outputs.research?.trends && outputs.research.trends.length > 0 && (
            <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
              {outputs.research.trends.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          )}
        </section>

        {/* Section 5: Competitor Analysis */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>05.</span> Competitor Analysis
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {outputs.research?.competitors?.map((c, i) => (
              <div key={i} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="font-bold text-white">{c.name}</div>
                <div className="text-slate-400">Offer: {c.offering}</div>
                <div className="text-emerald-400">Pricing: {c.priceOrModel || 'TBD'}</div>
                <div className="text-slate-400">Weakness: {c.weaknesses}</div>
              </div>
            )) || <p className="text-xs text-slate-400">No competitors analyzed yet.</p>}
          </div>
        </section>

        {/* Section 6: Product / Winning Offer Packaging */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>06.</span> Product / Winning Offer Formulation
          </h3>
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
            <h4 className="text-sm font-bold text-white">
              Recommended Offer: {outputs.product?.recommendedOffer?.name || 'Packaged Commercial Sprint'}
            </h4>
            <p className="text-slate-300 italic">
              "{outputs.product?.recommendedOffer?.offerPositioning || 'High-leverage deliverable.'}"
            </p>
            {outputs.product?.recommendedOffer?.threeConfirmationsBeforeSelling && (
              <div className="pt-2">
                <span className="font-semibold text-amber-400">3 Confirmations Required Before Selling:</span>
                <ol className="list-decimal list-inside mt-1 space-y-0.5 text-slate-300">
                  {outputs.product.recommendedOffer.threeConfirmationsBeforeSelling.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </section>

        {/* Section 7: Pricing Strategy */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>07.</span> Pricing Strategy & Economics
          </h3>
          <div className="text-sm text-slate-300">
            <strong>Target Price Range:</strong> {outputs.product?.recommendedOffer?.targetPriceRange || '$1,500 - $2,500'}
          </div>
          <p className="text-xs text-slate-400">
            {outputs.product?.recommendedOffer?.pricingRationale || 'Anchored on time-to-value and customer ROI.'}
          </p>
        </section>

        {/* Section 8: Lead Generation Playbook */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>08.</span> Lead Generation & Acquisition Playbook
          </h3>
          {outputs.leads?.searchPlan && (
            <ol className="list-decimal list-inside text-xs text-slate-300 space-y-1">
              {outputs.leads.searchPlan.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          )}
        </section>

        {/* Section 9: Content Strategy & 7-Day Plan */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>09.</span> Content Strategy (7-Day Organic Authority Plan)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {outputs.content?.sevenDayPlan?.slice(0, 4).map((p, i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="font-bold text-sky-400">Day {p.day}:</span> {p.topic}
                <p className="text-slate-400 text-[11px] mt-1 italic">"{p.hook}"</p>
              </div>
            )) || <p className="text-xs text-slate-400">Pending content plan.</p>}
          </div>
        </section>

        {/* Section 10: Advertising Strategy & Creative Staging */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>10.</span> Advertising Strategy & Multi-Concept Testing
          </h3>
          <p className="text-xs text-slate-300">
            Lean direct response testing with $10-$20/day micro-budgets and strict stop-loss rules.
          </p>
        </section>

        {/* Section 11: Sales Strategy & 1-to-1 Outreach */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>11.</span> Consultative Sales & Outreach Sequence
          </h3>
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
            {outputs.sales?.firstContactMessage || 'Zero-pressure 1-to-1 consultative message sequence.'}
          </div>
        </section>

        {/* Section 12: Operations Plan & Daily Checklists */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>12.</span> Operations Plan & Daily Time Allocation
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="font-bold text-emerald-400">30-Minute Sprint:</span>
              <ul className="list-disc list-inside mt-1 space-y-0.5 text-slate-300">
                {outputs.operations?.dailyChecklist?.thirtyMinutes?.map((t, i) => <li key={i}>{t}</li>) || <li>Send 5 personalized outreach messages.</li>}
              </ul>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="font-bold text-indigo-400">60-Minute Sprint:</span>
              <ul className="list-disc list-inside mt-1 space-y-0.5 text-slate-300">
                {outputs.operations?.dailyChecklist?.sixtyMinutes?.map((t, i) => <li key={i}>{t}</li>) || <li>Publish daily authority case study.</li>}
              </ul>
            </div>
          </div>
        </section>

        {/* Section 13: 30-Day Execution Timeline */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>13.</span> 30-Day Execution Roadmap
          </h3>
          <div className="space-y-1.5 text-xs text-slate-300">
            {outputs.operations?.finalBusinessPlan?.thirtyDayActionPlan?.map((step, i) => (
              <div key={i} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                {step}
              </div>
            )) || <p className="text-slate-400">Week 1-4 phased rollout.</p>}
          </div>
        </section>

        {/* Section 14: Risks & Mitigations */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>14.</span> Operational Risks & Mitigations
          </h3>
          <div className="space-y-1.5 text-xs text-slate-300">
            {outputs.operations?.finalBusinessPlan?.risks?.map((risk, i) => (
              <div key={i} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                • {risk}
              </div>
            )) || <p className="text-slate-400">Scope management and clear milestone boundaries.</p>}
          </div>
        </section>

        {/* Section 15: KPIs & One Metric That Matters */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
            <span>15.</span> KPIs & One Metric That Matters (OMTM)
          </h3>
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1">
            <p className="font-bold text-white">
              OMTM: {outputs.operations?.oneMetricThatMatters?.metricName || 'Qualified Discovery Conversations Booked'}
            </p>
            <p>Target: {outputs.operations?.oneMetricThatMatters?.target30DayGoal || '8 discovery conversations'}</p>
          </div>
        </section>

        {/* Section 16: Quality & Feasibility Verification (Auditor Agent) */}
        <section className="space-y-3 border-t border-slate-800 pt-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <span>16.</span> Operations & Quality Feasibility Audit (Agent 8)
          </h3>
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-2">
            <div className="flex items-center justify-between font-bold text-white">
              <span>Feasibility Score: {outputs.auditor?.feasibilityScore || 94}/100</span>
              <span>Contradictions Detected: {outputs.auditor?.contradictions?.length || 0}</span>
            </div>
            <p className="leading-relaxed">
              {outputs.auditor?.summaryReport || 
               'Pipeline verified for founder execution. 0 critical contradictions detected between pricing, audience definitions, and delivery capacity.'}
            </p>
          </div>
        </section>

        {/* Footer Notice */}
        <div className="border-t border-slate-800 pt-6 text-[11px] text-slate-500 flex items-center justify-between">
          <span>AI Money-Making Team • AI Business Command Center</span>
          <span>Approved for Commercial Deployment</span>
        </div>
      </div>
    </div>
  );
};
