import React, { useState, useMemo } from 'react';
import {
  SalesOutput,
  LeadItem,
  SalesDealStage,
  SalesProvenance,
} from '../types';
import {
  calculateSalesMetrics,
  determineSalesReadiness,
  determineDealStage,
  determineFollowUpState,
  VALID_SALES_DEAL_STAGES,
} from '../utils/salesEngine';
import {
  Send,
  Sparkles,
  Copy,
  Check,
  ShieldAlert,
  MessageSquare,
  Clock,
  UserCheck,
  DollarSign,
  Info,
  Lock,
  ArrowRight,
  Target,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  TrendingUp,
  Layers,
  FileCheck,
  Calendar,
} from 'lucide-react';

interface SalesViewProps {
  output?: SalesOutput;
  leadsList: LeadItem[];
  selectedLeadId?: string;
  onSelectLead: (id: string) => void;
  onRunAgent: (lead: LeadItem) => void;
  isRunning: boolean;
  isAdsApproved?: boolean;
  onGoToAds?: () => void;
  onUpdateOutput?: (updated: SalesOutput) => void;
  onUpdateLeadsList?: React.Dispatch<React.SetStateAction<LeadItem[]>>;
}

const PROVENANCE_COLORS: Record<SalesProvenance, string> = {
  'REAL DATA': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'USER ENTERED': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  IMPORTED: 'bg-teal-50 text-teal-700 border-teal-200',
  VERIFIED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'AI GENERATED': 'bg-violet-50 text-violet-700 border-violet-200',
  'NEEDS VERIFICATION': 'bg-amber-50 text-amber-700 border-amber-200',
  'DEMO DATA': 'bg-amber-50 text-amber-800 border-amber-300',
  'DETERMINISTIC FALLBACK': 'bg-slate-100 text-slate-700 border-slate-300',
};

function ProvenancePill({ tag }: { tag?: SalesProvenance }) {
  const resolved: SalesProvenance = tag || 'NEEDS VERIFICATION';
  const style = PROVENANCE_COLORS[resolved] || PROVENANCE_COLORS['NEEDS VERIFICATION'];
  return (
    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${style}`}>
      {resolved}
    </span>
  );
}

export const SalesView: React.FC<SalesViewProps> = ({
  output,
  leadsList,
  selectedLeadId,
  onSelectLead,
  onRunAgent,
  isRunning,
  isAdsApproved = true,
  onGoToAds,
  onUpdateOutput,
  onUpdateLeadsList,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [includeDemoInMetrics, setIncludeDemoInMetrics] = useState<boolean>(false);

  const currentLead = leadsList.find((l) => l.id === selectedLeadId) || leadsList[0];

  const liveReadiness = useMemo(
    () => determineSalesReadiness(currentLead),
    [currentLead]
  );
  const liveDealStage = useMemo(
    () => determineDealStage(currentLead),
    [currentLead]
  );
  const liveFollowUpState = useMemo(
    () => determineFollowUpState(currentLead),
    [currentLead]
  );

  const livePipelineMetrics = useMemo(
    () =>
      calculateSalesMetrics(leadsList, {
        includeDemo:
          includeDemoInMetrics ||
          output?.provenance === 'DEMO DATA' ||
          Boolean(currentLead?.isDemo && leadsList.every((l) => l.isDemo)),
      }),
    [leadsList, includeDemoInMetrics, output?.provenance, currentLead?.isDemo]
  );

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleUpdateCurrentLeadField = (updates: Partial<LeadItem>) => {
    if (!currentLead || !onUpdateLeadsList) return;
    onUpdateLeadsList((prev) =>
      prev.map((l) => (l.id === currentLead.id ? { ...l, ...updates } : l))
    );
  };

  return (
    <div className="space-y-6">
      {/* Mandatory Approval Gate Lock Banner */}
      {!isAdsApproved && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-1">
              <div className="font-bold text-sm">
                Approval Gate Locked: Ads Stage Sign-Off Required
              </div>
              <p>
                The Sales Agent requires an approved Paid Acquisition & Messaging Strategy from the Ads Agent before generating 1-to-1 sales intelligence and outreach sequences.
              </p>
            </div>
          </div>
          {onGoToAds && (
            <button
              type="button"
              onClick={onGoToAds}
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <span>Review & Approve Ads Stage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Human-in-the-loop Anti-Fabrication & Anti-Spam Mandate */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold">Zero-Hallucination & Human-in-the-Loop Sales Mandate:</strong>{' '}
            The Sales Agent uses strictly real lead/customer data and approved upstream context. It never fabricates customer identity, calls, meetings, emails, purchase intent, deal values, or conversions. Every outreach message must be manually reviewed and sent 1-to-1.
          </div>
        </div>
        {output?.provenance && <ProvenancePill tag={output.provenance} />}
      </div>

      {/* Deterministic Sales Pipeline Metrics Calculator */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">
              Deterministic Sales Pipeline Metrics (Calculated From Real CRM Data)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] text-slate-600 flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDemoInMetrics}
                onChange={(e) => setIncludeDemoInMetrics(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Include Demo Leads</span>
            </label>
            <ProvenancePill tag={livePipelineMetrics.provenance} />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {[
            { label: 'Total Leads', value: livePipelineMetrics.display.leads },
            { label: 'Qualified Leads', value: livePipelineMetrics.display.qualifiedLeads },
            { label: 'Opportunities', value: livePipelineMetrics.display.opportunities },
            { label: 'Conversion Rate', value: livePipelineMetrics.display.conversionRate },
            { label: 'Pipeline Value', value: livePipelineMetrics.display.pipelineValue },
            { label: 'Won Deals', value: livePipelineMetrics.display.wonDeals },
            { label: 'Lost Deals', value: livePipelineMetrics.display.lostDeals },
            { label: 'Avg Deal Value', value: livePipelineMetrics.display.averageDealValue },
          ].map((metric) => (
            <div
              key={metric.label}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col justify-between"
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {metric.label}
              </span>
              <span className="text-sm font-bold text-slate-900 mt-1 font-mono">
                {metric.value}
              </span>
            </div>
          ))}
        </div>

        {!livePipelineMetrics.hasSufficientData && (
          <div className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              <strong>INSUFFICIENT REAL CRM DATA:</strong> Metrics return <code>N/A</code> until verified real leads and deal values are recorded in the CRM.
            </span>
          </div>
        )}
      </div>

      {/* Real Lead Selector & Deterministic State Machine Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">
              Target Prospect & Deterministic State Machine
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                liveReadiness.state === 'READY'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : liveReadiness.state === 'NEEDS RESEARCH'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              Readiness: {liveReadiness.state}
            </span>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              Deal Stage: {liveDealStage}
            </span>
            <span
              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                liveFollowUpState === 'OVERDUE'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : liveFollowUpState === 'DUE TODAY'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : liveFollowUpState === 'RESPONSE RECEIVED'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              Follow-Up: {liveFollowUpState}
            </span>
          </div>
        </div>

        {leadsList.length === 0 ? (
          <div className="text-xs text-slate-700 bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2">
            <div className="font-bold text-slate-900">
              Sales Readiness: NOT READY — No Real Leads in CRM
            </div>
            <p>
              Add a real verified prospect in the <strong>Leads</strong> stage or import your CRM sheet to generate personalized sales intelligence. If you run the Sales Agent without a lead, it will explicitly flag missing lead data rather than inventing a fake prospect.
            </p>
            <button
              type="button"
              id="btn-run-sales-empty"
              onClick={() => onRunAgent(undefined as any)}
              disabled={isRunning || !isAdsApproved}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 cursor-pointer"
            >
              Generate Baseline Sales Intelligence Framework
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5">
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                  Active Prospect (1-to-1 Target):
                </label>
                <select
                  value={selectedLeadId || (currentLead ? currentLead.id : '')}
                  onChange={(e) => onSelectLead(e.target.value)}
                  className="w-full text-xs px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold text-slate-800"
                >
                  {leadsList.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.name} — {lead.company || lead.business} ({lead.bestContactChannel || 'Channel TBD'})
                    </option>
                  ))}
                </select>
              </div>

              {currentLead && onUpdateLeadsList && (
                <>
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Deal Stage:
                    </label>
                    <select
                      value={liveDealStage}
                      onChange={(e) =>
                        handleUpdateCurrentLeadField({
                          salesStage: e.target.value as SalesDealStage,
                        })
                      }
                      className="w-full text-xs px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                    >
                      {VALID_SALES_DEAL_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Deal Value ($):
                    </label>
                    <input
                      type="number"
                      min={0}
                      placeholder="e.g. 2500"
                      value={currentLead.dealValue ?? ''}
                      onChange={(e) =>
                        handleUpdateCurrentLeadField({
                          dealValue: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full text-xs px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <button
                      type="button"
                      id="btn-run-sales"
                      onClick={() => onRunAgent(currentLead)}
                      disabled={isRunning || !isAdsApproved}
                      className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition shadow-sm disabled:bg-slate-300 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {isRunning
                          ? 'Synthesizing...'
                          : `Run Sales Agent for ${currentLead.name.split(' ')[0]}`}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {currentLead && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs grid grid-cols-1 md:grid-cols-3 gap-2">
                <div className="text-slate-800">
                  <strong className="text-slate-900">Why They Fit:</strong>{' '}
                  {currentLead.whyTheyFit || currentLead.painPoint || '[NEEDS VERIFICATION]'}
                </div>
                <div className="text-slate-700">
                  <strong className="text-slate-900">Observed Trigger / Hook:</strong>{' '}
                  "{currentLead.personalDetail || currentLead.triggerSignal || '[NEEDS VERIFICATION]'}"
                </div>
                <div className="text-slate-700 flex items-center justify-between">
                  <span>
                    <strong className="text-slate-900">Readiness Check:</strong> {liveReadiness.reason}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {!output && (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <Send className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-slate-800 text-sm">
            AI Sales Intelligence & 7-Script Sequence Pending
          </h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Select a real prospect and click "Run Sales Agent" to generate all 15 structured Sales Intelligence sections, evidence-backed objection responses, discovery questions, follow-up cadence, and cross-agent Operations handoff.
          </p>
        </div>
      )}

      {output && (
        <div className="space-y-6">
          {/* Failure Recovery Banner if applicable */}
          {output.failureMetadata?.hadFailure && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Resilient Fallback Active ({output.failureMetadata.failureMode}):</strong>{' '}
                {output.failureMetadata.failureReason}. Recovered via deterministic zero-hallucination Sales synthesis.
              </div>
            </div>
          )}

          {/* 1. Lead Qualification Summary & 2. Buyer / Persona Context */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-indigo-600" />
                  1. Lead Qualification Summary
                </h4>
                <ProvenancePill tag={output.leadQualificationSummary?.provenance || output.provenance} />
              </div>
              <div className="text-xs text-slate-700 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>
                    <strong>Prospect:</strong> {output.leadQualificationSummary?.leadName || output.leadContext?.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold text-[10px]">
                    {output.leadQualificationSummary?.qualificationStatus || 'VERIFIED'}
                  </span>
                </div>
                <div>
                  <strong>Company:</strong> {output.leadQualificationSummary?.company || output.leadContext?.business}
                </div>
                <p className="text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                  {output.leadQualificationSummary?.summary}
                </p>
                {output.leadQualificationSummary?.missingInformation &&
                  output.leadQualificationSummary.missingInformation.length > 0 && (
                    <div className="text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded border border-amber-200">
                      <strong>Missing Fields to Verify:</strong>{' '}
                      {output.leadQualificationSummary.missingInformation.join(', ')}
                    </div>
                  )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                  2. Buyer / Persona Context
                </h4>
                <ProvenancePill tag={output.buyerPersonaContext?.provenance || output.provenance} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                <div className="p-2 bg-slate-50 rounded border border-slate-100">
                  <span className="text-[10px] text-slate-500 block uppercase font-semibold">Designation</span>
                  <strong className="text-slate-900">{output.buyerPersonaContext?.designation || 'Decision Maker'}</strong>
                </div>
                <div className="p-2 bg-slate-50 rounded border border-slate-100">
                  <span className="text-[10px] text-slate-500 block uppercase font-semibold">Authority</span>
                  <strong className="text-slate-900">{output.buyerPersonaContext?.decisionAuthority || 'VERIFIED'}</strong>
                </div>
                <div className="p-2 bg-slate-50 rounded border border-slate-100">
                  <span className="text-[10px] text-slate-500 block uppercase font-semibold">Industry & Size</span>
                  <strong className="text-slate-900">
                    {output.buyerPersonaContext?.industry} ({output.buyerPersonaContext?.companySize})
                  </strong>
                </div>
                <div className="p-2 bg-slate-50 rounded border border-slate-100">
                  <span className="text-[10px] text-slate-500 block uppercase font-semibold">Best Channel</span>
                  <strong className="text-slate-900">{output.buyerPersonaContext?.bestContactChannel}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Lead Pain Points, 4. Product Value Proposition & 10. Next Best Action */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">
                  3. Verified Lead Pain Points
                </h4>
                <ProvenancePill tag={output.fieldProvenance?.leadPainPoints || output.provenance} />
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {(output.leadPainPoints || []).map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">
                  4. Product Value Proposition
                </h4>
                <ProvenancePill tag={output.fieldProvenance?.productValueProposition || 'VERIFIED'} />
              </div>
              <p className="text-xs text-slate-700 leading-relaxed bg-indigo-50/50 p-3 rounded-lg border border-indigo-100">
                {output.productValueProposition}
              </p>
            </div>

            <div className="bg-indigo-950 text-white border border-indigo-800 rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between border-b border-indigo-800 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-indigo-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  10. Next Best Action
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-800 text-indigo-200">
                  {output.nextBestAction?.timing || 'Immediate'}
                </span>
              </div>
              <p className="text-xs font-bold text-white leading-relaxed">
                {output.nextBestAction?.action}
              </p>
              <p className="text-[11px] text-indigo-200/90">
                <strong>Why:</strong> {output.nextBestAction?.reason}
              </p>
              <div className="text-[10px] text-indigo-300 pt-1 flex items-center justify-between">
                <span>Channel: {output.nextBestAction?.channel}</span>
                <span>Owner: {output.nextBestAction?.owner}</span>
              </div>
            </div>
          </div>

          {/* Main 3 Touch Outreach Sequence */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1. First Outreach Message */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3 hover:border-indigo-300 transition">
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center">
                      1
                    </span>
                    <h4 className="font-bold text-xs text-slate-900">First Outreach Message</h4>
                  </div>
                  <span className="text-[10px] text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-semibold">
                    Day 1 Touch
                  </span>
                </div>
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line bg-slate-50 p-3 rounded-lg border border-slate-100 font-sans">
                  {output.firstOutreach}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopy(output.firstOutreach || '', 'first-outreach')}
                  className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-700 transition cursor-pointer"
                >
                  {copiedKey === 'first-outreach' ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === 'first-outreach' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* 2. Follow-Up 1 */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3 hover:border-indigo-300 transition">
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center">
                      2
                    </span>
                    <h4 className="font-bold text-xs text-slate-900">Value-Add Follow-Up 1</h4>
                  </div>
                  <span className="text-[10px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded font-semibold">
                    Day 4-5 Touch
                  </span>
                </div>
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line bg-slate-50 p-3 rounded-lg border border-slate-100 font-sans">
                  {output.followUp1}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopy(output.followUp1 || '', 'follow-up-1')}
                  className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-700 transition cursor-pointer"
                >
                  {copiedKey === 'follow-up-1' ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === 'follow-up-1' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* 3. Follow-Up 2 (Polite Final Check-in) */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3 hover:border-indigo-300 transition">
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center">
                      3
                    </span>
                    <h4 className="font-bold text-xs text-slate-900">Polite Final Check-In</h4>
                  </div>
                  <span className="text-[10px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded font-semibold">
                    Day 8-10 Touch
                  </span>
                </div>
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line bg-slate-50 p-3 rounded-lg border border-slate-100 font-sans">
                  {output.followUp2}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopy(output.followUp2 || '', 'follow-up-2')}
                  className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-700 transition cursor-pointer"
                >
                  {copiedKey === 'follow-up-2' ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === 'follow-up-2' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 5. Objection Analysis & 6. Structured Objection Responses */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                5 & 6. Evidence-Backed Objection Analysis & Structured Responses
              </h4>
              <ProvenancePill tag={output.objectionAnalysis?.provenance || output.provenance} />
            </div>

            {output.objectionAnalysis && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                <div>
                  <strong className="text-slate-900">Primary Risk Factor:</strong>{' '}
                  {output.objectionAnalysis.primaryRiskFactor}
                </div>
                <div>
                  <strong className="text-slate-900">Pre-Framing Strategy:</strong>{' '}
                  {output.objectionAnalysis.preFramingStrategy}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(output.objectionResponses || []).map((obj, idx) => (
                <div
                  key={idx}
                  className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{obj.objection}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {obj.confidence} CONFIDENCE
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {obj.verificationStatus}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(obj.recommendedResponse, `obj-${idx}`)}
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                          title="Copy Response"
                        >
                          {copiedKey === `obj-${idx}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-600 bg-white px-2.5 py-1.5 rounded border border-slate-200/80">
                      <strong className="text-slate-800">Supporting Evidence:</strong> {obj.evidence}
                    </div>

                    <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                      {obj.recommendedResponse}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 text-[11px] text-indigo-900 bg-indigo-50/60 px-2.5 py-1.5 rounded">
                    <strong>Diagnostic Follow-Up Question:</strong> {obj.followUpQuestion}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 7. Discovery Questions, 8. Sales Talking Points & 9. Follow-Up Strategy */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
                  7. Discovery Questions
                </h4>
              </div>
              <ol className="space-y-2 text-xs text-slate-700 list-decimal pl-4">
                {(output.discoveryQuestions || []).map((q, i) => (
                  <li key={i} className="leading-relaxed">
                    {q}
                  </li>
                ))}
              </ol>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  8. Sales Talking Points
                </h4>
              </div>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
                {(output.salesTalkingPoints || []).map((tp, i) => (
                  <li key={i} className="leading-relaxed">
                    {tp}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  9. Follow-Up Cadence Plan
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  {output.followUpStrategy?.followUpState || liveFollowUpState}
                </span>
              </div>
              <div className="space-y-2 text-xs">
                {(output.followUpStrategy?.cadencePlan || []).map((step) => (
                  <div
                    key={step.step}
                    className="p-2 rounded bg-slate-50 border border-slate-200 space-y-0.5"
                  >
                    <div className="font-bold text-slate-900">
                      Step {step.step}: {step.timing} ({step.channel})
                    </div>
                    <div className="text-[11px] text-slate-600">{step.objective}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 13. Risks, 14. Evidence & 15. Assumptions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                13. Sales Risks & Mitigation
              </h4>
              <div className="space-y-2 text-xs">
                {(output.risks || []).map((r) => (
                  <div key={r.riskId} className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{r.category}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700">
                        {r.severity}
                      </span>
                    </div>
                    <p className="text-slate-700">{r.description}</p>
                    <p className="text-[11px] text-emerald-800">
                      <strong>Mitigation:</strong> {r.mitigation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                14. Grounded Evidence Log
              </h4>
              <div className="space-y-2 text-xs">
                {(output.evidence || []).map((ev) => (
                  <div key={ev.evidenceId} className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-[10px]">{ev.source}</span>
                      <ProvenancePill tag={ev.provenance} />
                    </div>
                    <p className="text-slate-700">{ev.claim}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-amber-600" />
                15. Explicit Assumptions ([CHECK])
              </h4>
              <div className="space-y-2 text-xs">
                {(output.assumptions || []).map((asmp) => (
                  <div key={asmp.assumptionId} className="p-2.5 rounded bg-amber-50/50 border border-amber-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-900 text-[10px]">{asmp.status}</span>
                      <ProvenancePill tag={asmp.provenance} />
                    </div>
                    <p className="text-slate-800">{asmp.statement}</p>
                    <p className="text-[11px] text-slate-600">
                      <strong>Verify by asking:</strong> "{asmp.verificationQuestion}"
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cross-Agent Handoffs: Upstream (Product, Leads, Ads -> Sales) & Downstream (Sales -> Operations) */}
          {output.upstreamLineOfSight && output.downstreamHandoff && (
            <div className="bg-slate-900 text-slate-100 rounded-xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-400" />
                  Cross-Agent Handoff Line of Sight (Product / Leads / Ads → Sales → Operations)
                </h4>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                  {output.downstreamHandoff.forOperations.handoffStatus}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-indigo-400">From Product Agent</span>
                  <div className="font-semibold text-white">
                    {output.upstreamLineOfSight.fromProduct.offerName}
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Pricing: {output.upstreamLineOfSight.fromProduct.pricingStructure}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-emerald-400">From Leads Agent</span>
                  <div className="font-semibold text-white">
                    {output.upstreamLineOfSight.fromLeads.leadName} ({output.upstreamLineOfSight.fromLeads.company})
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Status: {output.upstreamLineOfSight.fromLeads.qualificationStatus}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-amber-400">From Ads Agent</span>
                  <div className="font-semibold text-white truncate">
                    {output.upstreamLineOfSight.fromAds.promisedOfferAndCta}
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Angle: {output.upstreamLineOfSight.fromAds.winningAnglesToReference[0]}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-indigo-950/60 border border-indigo-500/30 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-indigo-300">To Operations Agent</span>
                  <div className="font-semibold text-white">
                    {output.downstreamHandoff.forOperations.immediateSalesTasks[0]}
                  </div>
                  <div className="text-indigo-200 text-[11px]">
                    SLA: {output.downstreamHandoff.forOperations.cadenceAndSlaRules[0]}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
