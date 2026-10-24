import React, { useState, useMemo } from 'react';
import {
  AdsOutput,
  AdsProvenance,
  AdsExperimentItem,
  AdsCampaignMetricsInput,
} from '../types';
import { ensureArray, ensureCleanStringArray } from '../utils/arrayUtils';
import {
  calculateAdsMetrics,
  normalizeAndEnrichAdsOutput,
  verifyAdsApprovalGate,
} from '../utils/adsEngine';
import {
  Megaphone,
  Sparkles,
  Copy,
  Check,
  ShieldAlert,
  Calendar,
  Target,
  Eye,
  DollarSign,
  AlertTriangle,
  Lock,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Layers,
  Ban,
  FlaskConical,
  Calculator,
  GitBranch,
  FileCheck2,
  Plus,
  RotateCcw,
} from 'lucide-react';

interface AdsViewProps {
  output?: AdsOutput;
  adPlatform: string;
  onUpdateAdPlatform: (val: string) => void;
  onRunAgent: () => void;
  isRunning: boolean;
  isContentApproved?: boolean;
  onGoToContent?: () => void;
  onUpdateOutput?: (updated: AdsOutput) => void;
}

type ActiveTab =
  | 'strategy'
  | 'concepts'
  | 'targeting'
  | 'budget-metrics'
  | 'experiments'
  | 'handoffs-compliance';

const PROVENANCE_STYLES: Record<AdsProvenance, string> = {
  'USER PROVIDED': 'bg-blue-50 text-blue-800 border-blue-200',
  'AI GENERATED': 'bg-purple-50 text-purple-800 border-purple-200',
  'VERIFIED': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'NEEDS VERIFICATION': 'bg-amber-50 text-amber-800 border-amber-200',
  'ESTIMATE': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'REAL CRM DATA': 'bg-teal-50 text-teal-800 border-teal-200',
  'DEMO DATA': 'bg-slate-100 text-slate-700 border-slate-300',
  'DETERMINISTIC FALLBACK': 'bg-rose-50 text-rose-800 border-rose-200',
};

const ProvenanceBadge: React.FC<{ provenance?: AdsProvenance }> = ({ provenance }) => {
  const label: AdsProvenance = provenance || 'AI GENERATED';
  const style = PROVENANCE_STYLES[label] || PROVENANCE_STYLES['AI GENERATED'];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${style}`}
    >
      {label}
    </span>
  );
};

export const AdsView: React.FC<AdsViewProps> = ({
  output,
  adPlatform,
  onUpdateAdPlatform,
  onRunAgent,
  isRunning,
  isContentApproved = true,
  onGoToContent,
  onUpdateOutput,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('strategy');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Normalize output so legacy or partial objects always display all 14 structured sections cleanly
  const enrichedOutput = useMemo(() => {
    if (!output) return undefined;
    return normalizeAndEnrichAdsOutput(
      output,
      {},
      {},
      output.provenance || 'AI GENERATED'
    );
  }, [output]);

  const [newExpHypothesis, setNewExpHypothesis] = useState('');
  const [newExpVariable, setNewExpVariable] = useState('Opening Hook');
  const [newExpControl, setNewExpControl] = useState('');
  const [newExpVariant, setNewExpVariant] = useState('');

  const conceptsList = ensureArray(enrichedOutput?.concepts);
  const adCopyVariants = ensureArray(enrichedOutput?.adCopyVariants);
  const audienceTargetingList = ensureArray(enrichedOutput?.audienceTargeting);
  const platformStrategyList = ensureArray(enrichedOutput?.platformStrategy);
  const testingPlanList = ensureArray(enrichedOutput?.sevenDayTestingPlan);
  const creativeMatrixList = ensureArray(enrichedOutput?.creativeTestingMatrix);
  const experimentsList = ensureArray(enrichedOutput?.experimentPlan);
  const risksList = ensureArray(enrichedOutput?.risks);
  const assumptionsList = ensureArray(enrichedOutput?.assumptions);
  const evidenceList = ensureArray(enrichedOutput?.evidence);
  const nextActionsList = ensureArray(enrichedOutput?.nextActions);
  const painPointsList = ensureCleanStringArray(enrichedOutput?.painPoints);
  const creativeAnglesList = ensureCleanStringArray(enrichedOutput?.creativeAngles);
  const unsupportedClaimsList = ensureCleanStringArray(
    enrichedOutput?.complianceSafety?.unsupportedClaimsFlagged
  );
  const policySensitivityList = ensureCleanStringArray(enrichedOutput?.policySensitivityCheck);
  const metricsBeforeIncreasingSpendList = ensureCleanStringArray(
    enrichedOutput?.budgetPlan?.metricsBeforeIncreasingSpend ||
      enrichedOutput?.budgetFramework?.metricsBeforeIncreasingSpend
  );

  const campaignRecords = ensureArray(enrichedOutput?.campaignMetricsRecords);
  const currency = enrichedOutput?.budgetPlan?.currency || '$';
  const liveCalculatedMetrics = useMemo(
    () => calculateAdsMetrics(campaignRecords, currency),
    [campaignRecords, currency]
  );

  const gateCheck = useMemo(
    () =>
      verifyAdsApprovalGate(
        {
          product: { status: 'approved' },
          leads: { status: 'approved' },
          content: { status: isContentApproved ? 'approved' : 'pending' },
        },
        enrichedOutput
      ),
    [isContentApproved, enrichedOutput]
  );

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleUpdateCampaignMetric = (
    index: number,
    field: keyof AdsCampaignMetricsInput,
    rawVal: string
  ) => {
    if (!enrichedOutput) return;
    const numericVal = Math.max(0, Number(rawVal) || 0);
    const updatedRecords = campaignRecords.map((rec, i) =>
      i === index
        ? {
            ...rec,
            [field]: numericVal,
            provenance: 'USER PROVIDED' as AdsProvenance,
          }
        : rec
    );
    const recalculated = calculateAdsMetrics(updatedRecords, currency);
    onUpdateOutput?.({
      ...enrichedOutput,
      campaignMetricsRecords: updatedRecords,
      deterministicMetrics: recalculated,
      fieldProvenance: {
        ...(enrichedOutput.fieldProvenance || {}),
        deterministicMetrics: recalculated.provenance,
      },
    });
  };

  const handleResetCampaignMetrics = () => {
    if (!enrichedOutput) return;
    const resetRecords = campaignRecords.map((rec) => ({
      ...rec,
      spend: 0,
      impressions: 0,
      clicks: 0,
      leads: 0,
      conversions: 0,
      revenue: 0,
      provenance: 'NEEDS VERIFICATION' as AdsProvenance,
    }));
    const recalculated = calculateAdsMetrics(resetRecords, currency);
    onUpdateOutput?.({
      ...enrichedOutput,
      campaignMetricsRecords: resetRecords,
      deterministicMetrics: recalculated,
    });
  };

  const handleUpdateExperiment = (
    expId: string,
    updates: Partial<AdsExperimentItem>
  ) => {
    if (!enrichedOutput) return;
    const updatedExps = experimentsList.map((exp) =>
      exp.experimentId === expId
        ? {
            ...exp,
            ...updates,
            provenance: 'USER PROVIDED' as AdsProvenance,
          }
        : exp
    );
    onUpdateOutput?.({
      ...enrichedOutput,
      experimentPlan: updatedExps,
      adsExperiments: updatedExps,
    });
  };

  const handleAddExperiment = () => {
    if (!enrichedOutput || !newExpHypothesis.trim()) return;
    const newExp: AdsExperimentItem = {
      experimentId: `EXP-ADS-0${experimentsList.length + 1}`,
      hypothesis: newExpHypothesis.trim(),
      variable: newExpVariable.trim() || 'Creative Variable',
      control: newExpControl.trim() || 'Baseline Control A',
      variant: newExpVariant.trim() || 'Challenger Variant B',
      audience:
        typeof enrichedOutput.targetAudience === 'object'
          ? enrichedOutput.targetAudience.primarySegment
          : String(enrichedOutput.targetAudience || 'Primary ICP Segment'),
      primaryMetric: 'Outbound CTR (%) & Cost Per Lead (CPL)',
      successThreshold: 'CTR >= 1.8% after 1,000 impressions',
      failureThreshold: 'CTR < 1.0% after 1,000 impressions',
      status: 'PLANNED',
      result: 'Awaiting live execution — no fabricated results',
      decision: 'PENDING',
      provenance: 'USER PROVIDED',
    };
    const updatedExps = [...experimentsList, newExp];
    onUpdateOutput?.({
      ...enrichedOutput,
      experimentPlan: updatedExps,
      adsExperiments: updatedExps,
    });
    setNewExpHypothesis('');
    setNewExpControl('');
    setNewExpVariant('');
  };

  const targetAudienceObj =
    enrichedOutput?.targetAudience && typeof enrichedOutput.targetAudience === 'object'
      ? enrichedOutput.targetAudience
      : undefined;

  const ctaObj =
    enrichedOutput?.cta && typeof enrichedOutput.cta === 'object'
      ? enrichedOutput.cta
      : undefined;

  return (
    <div className="space-y-6">
      {/* APPROVAL GATE BANNER (IF CONTENT IS NOT YET APPROVED) */}
      {!isContentApproved && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 text-amber-800 rounded-lg shrink-0 mt-0.5">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                Approval Gate Enforced: Content Stage Required First
              </h4>
              <p className="text-xs text-amber-800 mt-0.5">
                The Ads Agent cannot run until the Organic Content Engine (Stage 4) has been reviewed and approved. Paid advertising directly amplifies the winning content hooks and offer positioning.
              </p>
            </div>
          </div>
          {onGoToContent && (
            <button
              type="button"
              id="btn-goto-content-gate"
              onClick={onGoToContent}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-lg transition whitespace-nowrap shrink-0 shadow-sm"
            >
              <span>Go to Content Agent</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Ads Command Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Megaphone className="w-4 h-4 text-rose-600" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">
              Ads Agent: Paid Acquisition, Experimentation & Deterministic Attribution Engine (Stage 5)
            </h3>
            {enrichedOutput?.provenance && (
              <ProvenanceBadge provenance={enrichedOutput.provenance} />
            )}
          </div>
          <span className="text-[11px] text-slate-600">
            14 Strategy Pillars • Deterministic KPI Math • Controlled A/B Lab • Zero Fabricated Metrics
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="flex-1 w-full">
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Target Ad Platform (Recommended for Target Customer)
            </label>
            <input
              type="text"
              id="input-ad-platform"
              value={adPlatform || ''}
              onChange={(e) => onUpdateAdPlatform(e.target.value)}
              placeholder="e.g. Meta (Facebook / Instagram Feed) or LinkedIn Sponsored Content"
              className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
          </div>

          <div className="self-end pt-1">
            <button
              type="button"
              id="btn-run-ads"
              onClick={onRunAgent}
              disabled={isRunning || !isContentApproved}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white transition shadow-sm whitespace-nowrap ${
                !isContentApproved
                  ? 'bg-slate-300 cursor-not-allowed text-slate-600'
                  : 'bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300'
              }`}
            >
              {!isContentApproved ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Locked (Approve Content First)</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{enrichedOutput ? 'Regenerate Ads Strategy' : 'Generate Paid Ads Strategy'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {!enrichedOutput && (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Megaphone className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-slate-800 text-sm">Ads Strategy Pending</h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            The Ads Agent synthesizes approved Product, Leads, and Content outputs into a 14-part paid acquisition strategy, 3 ad concepts, platform targeting, a 7-day testing plan, controlled A/B experiments, and a deterministic KPI calculator.
          </p>
        </div>
      )}

      {enrichedOutput && (
        <div className="space-y-4">
          {/* Sub-navigation tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
            <button
              type="button"
              id="tab-ads-strategy"
              onClick={() => setActiveTab('strategy')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === 'strategy'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Strategy Blueprint</span>
            </button>

            <button
              type="button"
              id="tab-ads-concepts"
              onClick={() => setActiveTab('concepts')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === 'concepts'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>3 Ad Concepts & Variants</span>
              <span className="ml-1 text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full">
                {conceptsList.length}
              </span>
            </button>

            <button
              type="button"
              id="tab-ads-targeting"
              onClick={() => setActiveTab('targeting')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === 'targeting'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Platform & Audience Strategy</span>
            </button>

            <button
              type="button"
              id="tab-ads-budget"
              onClick={() => setActiveTab('budget-metrics')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === 'budget-metrics'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Budget, 7-Day Plan & KPIs</span>
            </button>

            <button
              type="button"
              id="tab-ads-experiments"
              onClick={() => setActiveTab('experiments')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === 'experiments'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Experiments Lab ({experimentsList.length})</span>
            </button>

            <button
              type="button"
              id="tab-ads-compliance"
              onClick={() => setActiveTab('handoffs-compliance')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === 'handoffs-compliance'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Handoffs & Governance</span>
            </button>
          </div>

          {/* TAB 1: STRUCTURED STRATEGY BLUEPRINT */}
          {activeTab === 'strategy' && (
            <div className="space-y-4">
              {/* Objective & Value Proposition */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                      1. Campaign Objective
                    </span>
                    <ProvenanceBadge
                      provenance={enrichedOutput.fieldProvenance?.campaignObjective}
                    />
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed font-medium">
                    {enrichedOutput.campaignObjective}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      2. Core Value Proposition
                    </span>
                    <ProvenanceBadge
                      provenance={enrichedOutput.fieldProvenance?.valueProposition || 'VERIFIED'}
                    />
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed font-medium">
                    {enrichedOutput.valueProposition}
                  </p>
                </div>
              </div>

              {/* Target Audience Summary & CTA Architecture */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      3. Target Audience Definition
                    </span>
                    <ProvenanceBadge
                      provenance={targetAudienceObj?.provenance || 'VERIFIED'}
                    />
                  </div>
                  {targetAudienceObj ? (
                    <div className="text-xs space-y-1.5">
                      <div>
                        <span className="font-bold text-slate-700">Primary Segment: </span>
                        <span className="text-slate-600">{targetAudienceObj.primarySegment}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-700">Buyer Persona: </span>
                        <span className="text-slate-600">{targetAudienceObj.buyerPersona}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-700">Profile: </span>
                        <span className="text-slate-600">
                          {targetAudienceObj.firmographicsOrDemographics}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-rose-700">Negative Exclusions: </span>
                        <span className="text-slate-600">
                          {ensureCleanStringArray(targetAudienceObj.exclusions).join(', ')}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-700">
                      {String(enrichedOutput.targetAudience || '')}
                    </p>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      4. Call-To-Action (CTA) Architecture
                    </span>
                    <ProvenanceBadge provenance={ctaObj?.provenance || enrichedOutput.provenance} />
                  </div>
                  {ctaObj ? (
                    <div className="text-xs space-y-1.5">
                      <div>
                        <span className="font-bold text-slate-700">Primary CTA: </span>
                        <span className="font-semibold text-rose-700">{ctaObj.primaryCta}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-700">Secondary CTA: </span>
                        <span className="text-slate-600">{ctaObj.secondaryCta}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-700">Friction Level: </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold text-[10px]">
                          {ctaObj.frictionLevel} FRICTION
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-700">Conversion Destination: </span>
                        <span className="text-slate-600">{ctaObj.destinationType}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-700">{String(enrichedOutput.cta || '')}</p>
                  )}
                </div>
              </div>

              {/* Pain Points & Creative Angles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      5. Verified Buyer Pain Points
                    </span>
                    <ProvenanceBadge
                      provenance={enrichedOutput.fieldProvenance?.painPoints || 'VERIFIED'}
                    />
                  </div>
                  <ul className="text-xs text-slate-700 space-y-1.5 list-disc list-inside">
                    {painPointsList.map((p, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      6. Psychological Creative Angles
                    </span>
                    <ProvenanceBadge
                      provenance={enrichedOutput.fieldProvenance?.creativeAngles || enrichedOutput.provenance}
                    />
                  </div>
                  <ul className="text-xs text-slate-700 space-y-1.5 list-disc list-inside">
                    {creativeAnglesList.map((ang, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {ang}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Evidence & Assumptions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      7. Grounded Evidence Log
                    </span>
                    <ProvenanceBadge provenance="VERIFIED" />
                  </div>
                  <div className="space-y-2">
                    {evidenceList.map((ev) => (
                      <div
                        key={ev.evidenceId}
                        className="p-2.5 bg-slate-50 rounded-lg border border-slate-100 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold text-slate-500">
                            {ev.evidenceId} • {ev.sourceStage}
                          </span>
                          <ProvenanceBadge provenance={ev.provenance} />
                        </div>
                        <p className="text-slate-700">{ev.claim}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      8. Explicit Assumptions ([CHECK])
                    </span>
                    <ProvenanceBadge provenance="NEEDS VERIFICATION" />
                  </div>
                  <div className="space-y-2">
                    {assumptionsList.map((asmp) => (
                      <div
                        key={asmp.assumptionId}
                        className="p-2.5 bg-amber-50/50 rounded-lg border border-amber-200/70 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold text-amber-800">
                            {asmp.assumptionId}
                          </span>
                          <ProvenanceBadge provenance={asmp.provenance} />
                        </div>
                        <p className="text-slate-800 font-medium">{asmp.statement}</p>
                        <p className="text-[11px] text-slate-600">
                          <span className="font-semibold">Validation Protocol: </span>
                          {asmp.validationMethod}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Risks & Next Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      9. Campaign Risks & Mitigations
                    </span>
                    <ProvenanceBadge provenance={enrichedOutput.provenance} />
                  </div>
                  <div className="space-y-2">
                    {risksList.map((r) => (
                      <div
                        key={r.riskId}
                        className="p-2.5 bg-slate-50 rounded-lg border border-slate-100 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">
                            [{r.category}] {r.riskId}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              r.severity === 'HIGH'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {r.severity} RISK
                          </span>
                        </div>
                        <p className="text-slate-700">{r.description}</p>
                        <p className="text-[11px] text-emerald-800 font-medium">
                          Mitigation: {r.mitigation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      10. Execution Next Actions
                    </span>
                    <ProvenanceBadge provenance={enrichedOutput.provenance} />
                  </div>
                  <div className="space-y-2">
                    {nextActionsList.map((act) => (
                      <div
                        key={act.actionId}
                        className="p-2.5 bg-slate-50 rounded-lg border border-slate-100 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">
                            {act.actionId} • {act.timing}
                          </span>
                          <span className="text-[10px] font-semibold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">
                            Owner: {act.owner}
                          </span>
                        </div>
                        <p className="text-slate-700">{act.step}</p>
                        <p className="text-[11px] text-slate-500">
                          Prerequisite: {act.prerequisite}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 3 AD CONCEPTS & AD COPY VARIANTS */}
          {activeTab === 'concepts' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {conceptsList.map((concept, idx) => {
                  const title = concept.adName || concept.conceptName || `Concept #${idx + 1}`;
                  const angle = concept.coreAngle || concept.angle || 'Direct Problem-Solution';
                  const visual =
                    concept.creativeDirection ||
                    concept.visualConcept ||
                    'Clean screen recording or graphic';
                  const rawHooks = ensureCleanStringArray(concept.threeHooks);
                  const hooks =
                    rawHooks.length > 0 ? rawHooks : [concept.hook || 'High-impact hook'];

                  return (
                    <div
                      key={idx}
                      className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-4 hover:border-rose-300 transition"
                    >
                      <div className="space-y-3">
                        {/* Angle & Platform Header */}
                        <div className="pb-2 border-b border-slate-100 flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-extrabold text-rose-600 uppercase tracking-wider">
                              Concept #{idx + 1} • {concept.platform || 'Meta / LinkedIn'}
                            </span>
                            <h4 className="font-bold text-slate-900 text-sm mt-0.5">{title}</h4>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <ProvenanceBadge
                              provenance={concept.provenance || enrichedOutput.provenance}
                            />
                            <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                              {angle}
                            </span>
                          </div>
                        </div>

                        {/* Pain Point & Offer Positioning */}
                        <div className="space-y-1.5 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                          {concept.painPoint && (
                            <div>
                              <span className="font-bold text-slate-700 block text-[11px]">
                                Addressed Pain Point:
                              </span>
                              <p className="text-slate-600 text-[11px] leading-relaxed">
                                {concept.painPoint}
                              </p>
                            </div>
                          )}
                          {concept.offerPositioning && (
                            <div>
                              <span className="font-bold text-slate-700 block text-[11px]">
                                Offer Positioning:
                              </span>
                              <p className="text-slate-600 text-[11px] leading-relaxed">
                                {concept.offerPositioning}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* 3 Hooks to Test */}
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                            3 Scroll-Stopping Hooks to A/B Test:
                          </span>
                          {hooks.map((h, i) => (
                            <div
                              key={i}
                              className="text-[11px] bg-slate-50 p-1.5 rounded text-slate-800 italic border border-slate-100"
                            >
                              {i + 1}. "{h}"
                            </div>
                          ))}
                        </div>

                        {/* Primary Text */}
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                            Primary Copy:
                          </span>
                          <p className="text-xs text-slate-800 bg-slate-50/50 p-2.5 rounded-lg border border-slate-100 leading-relaxed whitespace-pre-line">
                            {concept.primaryText}
                          </p>
                        </div>

                        {/* Headline & CTA */}
                        <div className="p-2.5 bg-rose-50/60 rounded-lg border border-rose-100 space-y-1">
                          <div className="text-xs font-bold text-rose-950">
                            Headline: {concept.headline}
                          </div>
                          <div className="text-[11px] font-semibold text-rose-800">
                            CTA Button: {concept.cta}
                          </div>
                        </div>

                        {/* Creative Direction */}
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
                            <Eye className="w-3 h-3 text-slate-400" />
                            Creative Direction & Visual Staging:
                          </span>
                          <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-2 rounded">
                            {visual}
                          </p>
                        </div>

                        {/* Target Audience */}
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
                            <Target className="w-3 h-3 text-slate-400" />
                            Target Audience:
                          </span>
                          <p className="text-xs text-slate-700">{concept.targetAudience}</p>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              `CONCEPT: ${title} (${angle})\nPLATFORM: ${
                                concept.platform || 'Meta / LinkedIn'
                              }\nTARGET AUDIENCE: ${concept.targetAudience}\n\nHOOKS:\n${hooks.join(
                                '\n'
                              )}\n\nPRIMARY TEXT:\n${concept.primaryText}\n\nHEADLINE: ${
                                concept.headline
                              }\nCTA: ${concept.cta}\n\nCREATIVE DIRECTION:\n${visual}\nOFFER POSITIONING:\n${
                                concept.offerPositioning || 'Direct Offer'
                              }`,
                              `concept-${idx}`
                            )
                          }
                          className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                        >
                          {copiedKey === `concept-${idx}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedKey === `concept-${idx}` ? 'Copied' : 'Copy Concept'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Structured Ad Copy Variants Table */}
              {adCopyVariants.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Structured Ad Copy Variants Matrix ({adCopyVariants.length})
                    </h4>
                    <ProvenanceBadge
                      provenance={enrichedOutput.fieldProvenance?.adCopyVariants || enrichedOutput.provenance}
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[10px] uppercase tracking-wider">
                          <th className="py-2 px-3">Variant ID</th>
                          <th className="py-2 px-3">Angle</th>
                          <th className="py-2 px-3">Platform</th>
                          <th className="py-2 px-3">Hook</th>
                          <th className="py-2 px-3">Headline & CTA</th>
                          <th className="py-2 px-3">Provenance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {adCopyVariants.map((v) => (
                          <tr key={v.variantId} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">
                              {v.variantId}
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-800">{v.angleName}</td>
                            <td className="py-2 px-3 text-slate-600">{v.platform}</td>
                            <td className="py-2 px-3 italic text-slate-700">"{v.hook}"</td>
                            <td className="py-2 px-3">
                              <span className="font-bold text-slate-900 block">{v.headline}</span>
                              <span className="text-[11px] text-rose-700 font-semibold">
                                CTA: {v.cta}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <ProvenanceBadge provenance={v.provenance} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PLATFORM STRATEGY & AUDIENCE TARGETING */}
          {activeTab === 'targeting' && (
            <div className="space-y-4">
              {/* Platform Strategy Matrix */}
              {platformStrategyList.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-rose-600" />
                        Channel & Platform Execution Strategy
                      </h4>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Funnel role, ad formats, pacing rules, budget split, and deterministic kill thresholds
                      </p>
                    </div>
                    <ProvenanceBadge
                      provenance={enrichedOutput.fieldProvenance?.platformStrategy || enrichedOutput.provenance}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {platformStrategyList.map((ps, idx) => (
                      <div
                        key={idx}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                          <span className="font-extrabold text-slate-900">{ps.platform}</span>
                          <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded">
                            {ps.budgetSharePercent}% Share ({ps.dailyTestCap})
                          </span>
                        </div>
                        <div>
                          <span className="font-bold text-slate-700">Role in Funnel: </span>
                          <span className="text-slate-600">{ps.roleInFunnel}</span>
                        </div>
                        <div>
                          <span className="font-bold text-slate-700">Recommended Format: </span>
                          <span className="text-slate-600">{ps.recommendedFormat}</span>
                        </div>
                        <div>
                          <span className="font-bold text-slate-700">Targeting Approach: </span>
                          <span className="text-slate-600">{ps.targetingApproach}</span>
                        </div>
                        <div>
                          <span className="font-bold text-slate-700">Bidding & Pacing: </span>
                          <span className="text-slate-600">{ps.biddingAndPacing}</span>
                        </div>
                        <div className="pt-1 border-t border-slate-200 text-rose-800 font-medium">
                          <span className="font-bold">Stop-Loss / Kill Rule: </span>
                          {ps.killCriteria}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Platform-Specific Audience & Targeting Breakdown */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-rose-600" />
                      Platform-Specific Audience & Targeting Breakdown
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Precision parameters, buying signals, and negative exclusions to prevent wasted ad spend
                    </p>
                  </div>
                </div>

                {audienceTargetingList.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {audienceTargetingList.map((target, idx) => {
                      const interests = ensureCleanStringArray(target.interestsOrKeywords);
                      const signals = ensureCleanStringArray(target.buyingIntentSignals);
                      const exclusions = ensureCleanStringArray(target.exclusions);

                      return (
                        <div
                          key={idx}
                          className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                            <span className="text-xs font-extrabold text-slate-900">
                              {target.platform}
                            </span>
                            <span className="text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded">
                              {target.persona}
                            </span>
                          </div>

                          <div className="text-xs space-y-1">
                            <span className="font-bold text-slate-700 block text-[11px]">
                              Audience Segment:
                            </span>
                            <p className="text-slate-600">{target.audience}</p>
                          </div>

                          {interests.length > 0 && (
                            <div className="space-y-1">
                              <span className="font-bold text-slate-700 block text-[11px]">
                                Target Interests / Search Keywords:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {interests.map((item, i) => (
                                  <span
                                    key={i}
                                    className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-800"
                                  >
                                    {item}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {signals.length > 0 && (
                            <div className="space-y-1">
                              <span className="font-bold text-slate-700 block text-[11px]">
                                Buying Intent Signals:
                              </span>
                              <ul className="text-xs text-slate-600 space-y-0.5 list-disc list-inside">
                                {signals.map((signal, i) => (
                                  <li key={i}>{signal}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {exclusions.length > 0 && (
                            <div className="space-y-1 pt-1 border-t border-slate-200">
                              <span className="font-bold text-rose-800 block text-[11px] flex items-center gap-1">
                                <Ban className="w-3 h-3 text-rose-600" />
                                Exclusions (Negative Targeting):
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {exclusions.map((item, i) => (
                                  <span
                                    key={i}
                                    className="text-[10px] bg-rose-50 text-rose-900 border border-rose-200 px-2 py-0.5 rounded"
                                  >
                                    {item}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-xs text-slate-600 bg-slate-50 p-4 rounded-lg">
                    Target audience parameters are configured directly within the platform strategy cards above.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: BUDGET PLAN, 7-DAY TESTING PLAN & DETERMINISTIC KPI CALCULATOR */}
          {activeTab === 'budget-metrics' && (
            <div className="space-y-4">
              {/* Budget Plan */}
              {enrichedOutput.budgetPlan && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      Structured Budget Plan & Stop-Loss Guardrails
                    </h4>
                    <div className="flex items-center gap-2">
                      <ProvenanceBadge provenance={enrichedOutput.budgetPlan.provenance} />
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        {enrichedOutput.budgetPlan.suggestedBudgetRange}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    {ensureArray(enrichedOutput.budgetPlan.conceptAllocations).map((alloc, i) => (
                      <div
                        key={i}
                        className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-slate-800 block">{alloc.conceptName}</span>
                          <span className="text-[11px] text-slate-500">
                            Share: {alloc.sharePercent}%
                          </span>
                        </div>
                        <span className="font-mono font-bold text-emerald-700 text-sm">
                          {currency}
                          {alloc.plannedBudget}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <span className="font-bold text-slate-700 block text-[11px]">
                        Prerequisite Metrics Before Increasing Spend:
                      </span>
                      <ul className="text-slate-600 space-y-1 list-disc list-inside">
                        {metricsBeforeIncreasingSpendList.map((metric, i) => (
                          <li key={i}>{metric}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2 bg-rose-50/50 p-3 rounded-lg border border-rose-100">
                      <span className="font-bold text-rose-900 block text-[11px]">
                        Hard Stop-Loss Rules:
                      </span>
                      <ul className="text-rose-800 space-y-1 list-disc list-inside">
                        {ensureCleanStringArray(enrichedOutput.budgetPlan.stopLossRules).map(
                          (rule, i) => (
                            <li key={i}>{rule}</li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>

                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Scientific Test Notice:</span>
                      <span>{enrichedOutput.budgetPlan.cautionNotice}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* DETERMINISTIC CAMPAIGN METRICS CALCULATOR */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Calculator className="w-4 h-4 text-indigo-600" />
                      Deterministic Campaign KPI & ROAS Calculator (Zero-Fabrication Engine)
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      CTR, CPC, CPL, CPA, Conversion Rate, ROAS, Budget, Spend & Campaign Totals are computed deterministically from real user-entered records.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <ProvenanceBadge provenance={liveCalculatedMetrics.provenance} />
                    <button
                      type="button"
                      onClick={handleResetCampaignMetrics}
                      className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold transition"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Actuals</span>
                    </button>
                  </div>
                </div>

                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                  {[
                    { label: 'Total Budget', value: liveCalculatedMetrics.display.budget },
                    { label: 'Actual Spend', value: liveCalculatedMetrics.display.spend },
                    { label: 'CTR (%)', value: liveCalculatedMetrics.display.ctr },
                    { label: 'CPC', value: liveCalculatedMetrics.display.cpc },
                    { label: 'CPL', value: liveCalculatedMetrics.display.cpl },
                    { label: 'CPA', value: liveCalculatedMetrics.display.cpa },
                    { label: 'Conv. Rate', value: liveCalculatedMetrics.display.conversionRate },
                    { label: 'ROAS', value: liveCalculatedMetrics.display.roas },
                  ].map((kpi, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-center space-y-1"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                        {kpi.label}
                      </span>
                      <span
                        className={`font-mono font-bold block ${
                          kpi.value.includes('INSUFFICIENT')
                            ? 'text-[10px] text-amber-700'
                            : 'text-xs text-slate-900'
                        }`}
                      >
                        {kpi.value}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Campaign Input Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[10px] uppercase tracking-wider">
                        <th className="py-2 px-2.5">Campaign</th>
                        <th className="py-2 px-2.5">Budget ({currency})</th>
                        <th className="py-2 px-2.5">Spend ({currency})</th>
                        <th className="py-2 px-2.5">Impressions</th>
                        <th className="py-2 px-2.5">Clicks</th>
                        <th className="py-2 px-2.5">Leads</th>
                        <th className="py-2 px-2.5">Conversions</th>
                        <th className="py-2 px-2.5">Revenue ({currency})</th>
                        <th className="py-2 px-2.5">Calculated CTR / CPL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {campaignRecords.map((rec, idx) => {
                        const rowMetrics = calculateAdsMetrics(rec, currency);
                        return (
                          <tr key={rec.campaignId} className="hover:bg-slate-50/70">
                            <td className="py-2 px-2.5 font-semibold text-slate-800">
                              <div>{rec.campaignName}</div>
                              <div className="text-[10px] text-slate-500">{rec.platform}</div>
                            </td>
                            {(
                              [
                                'budget',
                                'spend',
                                'impressions',
                                'clicks',
                                'leads',
                                'conversions',
                                'revenue',
                              ] as const
                            ).map((field) => (
                              <td key={field} className="py-2 px-2.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={rec[field]}
                                  onChange={(e) =>
                                    handleUpdateCampaignMetric(idx, field, e.target.value)
                                  }
                                  className="w-20 px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </td>
                            ))}
                            <td className="py-2 px-2.5 font-mono text-[11px]">
                              <div>CTR: {rowMetrics.display.ctr}</div>
                              <div>CPL: {rowMetrics.display.cpl}</div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 7-Day Lean Testing Plan */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-rose-600" />
                      7-Day Lean Budget Testing Protocol
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Day-by-day testing isolation with strict pause rules and scale criteria
                    </p>
                  </div>
                  <span className="text-[10px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded font-semibold self-start sm:self-auto">
                    Rule: Equal Spend &rarr; Kill Losing Hooks &rarr; Scale Winners
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                        <th className="py-2.5 px-3">Day</th>
                        <th className="py-2.5 px-3">Variable Tested</th>
                        <th className="py-2.5 px-3">Action Protocol</th>
                        <th className="py-2.5 px-3">Success Metric</th>
                        <th className="py-2.5 px-3">Decision Rule</th>
                        <th className="py-2.5 px-3">What to Pause</th>
                        <th className="py-2.5 px-3">What to Scale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {testingPlanList.map((plan, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80 transition">
                          <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap align-top">
                            {plan.day ? `${plan.day}` : plan.dayRange || `Day ${idx + 1}`}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-800 align-top">
                            {plan.variableTested || 'Angle & Hook Resonance'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 align-top">
                            {plan.actionProtocol || plan.action}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-emerald-700 font-semibold align-top whitespace-nowrap">
                            {plan.successMetric || plan.metricsToWatch}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 text-[11px] align-top">
                            {plan.decisionRule || 'Compare CTR & CPC across variants'}
                          </td>
                          <td className="py-2.5 px-3 text-rose-700 text-[11px] align-top">
                            {plan.whatToPause || 'CTR < 0.8% or zero clicks after 24 hours'}
                          </td>
                          <td className="py-2.5 px-3 text-emerald-800 font-semibold text-[11px] align-top">
                            {plan.whatToScale || 'Variant with lowest qualified CPC'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ADS EXPERIMENT MANAGEMENT & A/B TESTING LAB */}
          {activeTab === 'experiments' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <FlaskConical className="w-4 h-4 text-rose-600" />
                      Ads Experiment Management & Hypothesis Registry
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Structured A/B experiments isolating Hook, Angle, CTA, and Creative Format with deterministic pass/kill thresholds.
                    </p>
                  </div>
                  <ProvenanceBadge
                    provenance={enrichedOutput.fieldProvenance?.experimentPlan || enrichedOutput.provenance}
                  />
                </div>

                {/* Experiment Cards */}
                <div className="space-y-3">
                  {experimentsList.map((exp) => (
                    <div
                      key={exp.experimentId}
                      className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                            {exp.experimentId}
                          </span>
                          <span className="font-bold text-slate-900">
                            Variable: {exp.variable}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <ProvenanceBadge provenance={exp.provenance} />
                          <select
                            value={exp.status}
                            onChange={(e) =>
                              handleUpdateExperiment(exp.experimentId, {
                                status: e.target.value as AdsExperimentItem['status'],
                              })
                            }
                            className="text-[11px] font-bold bg-white border border-slate-300 rounded px-2 py-0.5 text-slate-800"
                          >
                            <option value="PLANNED">STATUS: PLANNED</option>
                            <option value="RUNNING">STATUS: RUNNING</option>
                            <option value="PAUSED">STATUS: PAUSED</option>
                            <option value="COMPLETED">STATUS: COMPLETED</option>
                            <option value="INSUFFICIENT_DATA">STATUS: INSUFFICIENT DATA</option>
                          </select>
                          <select
                            value={exp.decision}
                            onChange={(e) =>
                              handleUpdateExperiment(exp.experimentId, {
                                decision: e.target.value as AdsExperimentItem['decision'],
                              })
                            }
                            className="text-[11px] font-bold bg-white border border-slate-300 rounded px-2 py-0.5 text-slate-800"
                          >
                            <option value="PENDING">DECISION: PENDING</option>
                            <option value="SCALE">DECISION: SCALE</option>
                            <option value="ITERATE">DECISION: ITERATE</option>
                            <option value="KILL">DECISION: KILL</option>
                            <option value="INSUFFICIENT_DATA">DECISION: INSUFFICIENT DATA</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <span className="font-bold text-slate-700">Hypothesis: </span>
                        <span className="text-slate-800">{exp.hypothesis}</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Control (Baseline A)
                          </span>
                          <p className="text-slate-800 mt-0.5">{exp.control}</p>
                        </div>
                        <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                          <span className="text-[10px] font-bold uppercase text-indigo-600 block">
                            Variant (Challenger B)
                          </span>
                          <p className="text-slate-800 mt-0.5">{exp.variant}</p>
                        </div>
                        <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Target Audience & Primary Metric
                          </span>
                          <p className="text-slate-800 mt-0.5 font-medium">{exp.primaryMetric}</p>
                          <p className="text-[11px] text-slate-500">{exp.audience}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-2.5">
                          <span className="text-[10px] font-bold uppercase text-emerald-800 block">
                            Success Threshold (Scale Rule)
                          </span>
                          <p className="text-emerald-950 mt-0.5">{exp.successThreshold}</p>
                        </div>
                        <div className="bg-rose-50/60 border border-rose-200 rounded-lg p-2.5">
                          <span className="text-[10px] font-bold uppercase text-rose-800 block">
                            Failure Threshold (Kill Rule)
                          </span>
                          <p className="text-rose-950 mt-0.5">{exp.failureThreshold}</p>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-600 block mb-1">
                          Recorded Experiment Result (User-Verified Only — Never Fabricated):
                        </label>
                        <input
                          type="text"
                          value={exp.result}
                          onChange={(e) =>
                            handleUpdateExperiment(exp.experimentId, { result: e.target.value })
                          }
                          className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add New Experiment Form */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-rose-600" />
                    Register New Paid Acquisition Experiment
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newExpVariable}
                      onChange={(e) => setNewExpVariable(e.target.value)}
                      placeholder="Variable (e.g., Opening Hook, Landing Page CTA)"
                      className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={newExpHypothesis}
                      onChange={(e) => setNewExpHypothesis(e.target.value)}
                      placeholder="Hypothesis (e.g., Specific number hook improves CTR by 30%)"
                      className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={newExpControl}
                      onChange={(e) => setNewExpControl(e.target.value)}
                      placeholder="Control Version A"
                      className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={newExpVariant}
                      onChange={(e) => setNewExpVariant(e.target.value)}
                      placeholder="Variant Version B"
                      className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddExperiment}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition"
                  >
                    Add Experiment to Registry
                  </button>
                </div>
              </div>

              {/* Creative Testing Matrix */}
              {creativeMatrixList.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-indigo-600" />
                      Creative Testing Matrix
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {creativeMatrixList.map((item, idx) => {
                      const optionsList = ensureCleanStringArray(item.optionsToTest);
                      return (
                        <div
                          key={idx}
                          className="bg-slate-50/70 border border-slate-200 rounded-lg p-3 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-slate-900">{item.variable}</span>
                            <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-bold">
                              Variable #{idx + 1}
                            </span>
                          </div>
                          <p className="text-slate-700 text-[11px]">{item.testHypothesis}</p>
                          {optionsList.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {optionsList.map((opt, i) => (
                                <span
                                  key={i}
                                  className="text-[10px] bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-800"
                                >
                                  {opt}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: CROSS-AGENT HANDOFFS, APPROVAL GATE & COMPLIANCE */}
          {activeTab === 'handoffs-compliance' && (
            <div className="space-y-4">
              {/* Upstream Line of Sight: Product -> Ads, Leads -> Ads, Content -> Ads */}
              {enrichedOutput.upstreamLineOfSight && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <GitBranch className="w-4 h-4 text-indigo-600" />
                      Upstream Line-of-Sight (Product &rarr; Ads • Leads &rarr; Ads • Content &rarr; Ads)
                    </h4>
                    <ProvenanceBadge provenance="VERIFIED" />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-900">Product &rarr; Ads</span>
                        <ProvenanceBadge
                          provenance={enrichedOutput.upstreamLineOfSight.fromProduct.provenance}
                        />
                      </div>
                      <p className="text-slate-700">
                        <span className="font-bold">Offer: </span>
                        {enrichedOutput.upstreamLineOfSight.fromProduct.offerName}
                      </p>
                      <p className="text-slate-600 text-[11px]">
                        <span className="font-bold">Pricing: </span>
                        {enrichedOutput.upstreamLineOfSight.fromProduct.pricingStructure}
                      </p>
                      <p className="text-slate-600 text-[11px]">
                        {enrichedOutput.upstreamLineOfSight.fromProduct.valueProposition}
                      </p>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-900">Leads &rarr; Ads</span>
                        <ProvenanceBadge
                          provenance={enrichedOutput.upstreamLineOfSight.fromLeads.provenance}
                        />
                      </div>
                      <p className="text-slate-700">
                        <span className="font-bold">ICP: </span>
                        {enrichedOutput.upstreamLineOfSight.fromLeads.icpSummary}
                      </p>
                      <p className="text-slate-600 text-[11px]">
                        <span className="font-bold">Buyer Titles: </span>
                        {enrichedOutput.upstreamLineOfSight.fromLeads.targetBuyerTitles.join(', ')}
                      </p>
                      <p className="text-slate-600 text-[11px]">
                        <span className="font-bold">Real CRM Leads: </span>
                        {enrichedOutput.upstreamLineOfSight.fromLeads.realCrmLeadsCount}
                      </p>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-900">Content &rarr; Ads</span>
                        <ProvenanceBadge
                          provenance={enrichedOutput.upstreamLineOfSight.fromContent.provenance}
                        />
                      </div>
                      <p className="text-slate-700">
                        <span className="font-bold">Angle: </span>
                        {enrichedOutput.upstreamLineOfSight.fromContent.coreContentAngle}
                      </p>
                      <p className="text-slate-600 text-[11px]">
                        <span className="font-bold">Proven Hook: </span>"
                        {enrichedOutput.upstreamLineOfSight.fromContent.provenHooks[0]}"
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Downstream Handoff: Ads -> Sales */}
              {enrichedOutput.downstreamHandoff?.forSales && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <ArrowRight className="w-4 h-4 text-emerald-600" />
                      Downstream Handoff Package (Ads &rarr; Sales Agent)
                    </h4>
                    <ProvenanceBadge
                      provenance={enrichedOutput.downstreamHandoff.forSales.provenance}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                      <span className="font-bold text-slate-800 block">
                        Promised Offer & CTA Context:
                      </span>
                      <p className="text-slate-700">
                        {enrichedOutput.downstreamHandoff.forSales.promisedOfferAndCta}
                      </p>
                      <span className="font-bold text-slate-800 block pt-1">
                        Ad Hooks Prospects Clicked On:
                      </span>
                      <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                        {enrichedOutput.downstreamHandoff.forSales.adHooksProspectsSaw.map(
                          (h, i) => (
                            <li key={i}>{h}</li>
                          )
                        )}
                      </ul>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                      <span className="font-bold text-slate-800 block">
                        Discovery Questions for Ad-Sourced Leads:
                      </span>
                      <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                        {enrichedOutput.downstreamHandoff.forSales.recommendedDiscoveryQuestions.map(
                          (q, i) => (
                            <li key={i}>{q}</li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Approval Gate Readiness Checklist */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Ads Stage Approval Gate Checklist
                  </h4>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      gateCheck.canApproveAds
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {gateCheck.canApproveAds ? 'READY FOR APPROVAL' : 'GATE CHECK ACTIVE'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                  {[
                    {
                      label: 'Upstream Content Approved',
                      ok: gateCheck.approvalChecklist.upstreamContentApproved,
                    },
                    {
                      label: '14 Structured Strategy Fields Valid',
                      ok: gateCheck.approvalChecklist.structuredStrategyComplete,
                    },
                    {
                      label: 'Provenance Badges Tagged',
                      ok: gateCheck.approvalChecklist.provenanceTagged,
                    },
                    {
                      label: 'Controlled A/B Experiments Defined',
                      ok: gateCheck.approvalChecklist.experimentsDefined,
                    },
                    {
                      label: 'Deterministic Metrics Guarded',
                      ok: gateCheck.approvalChecklist.deterministicMetricsGuarded,
                    },
                    {
                      label: 'Zero Fabricated Results Verified',
                      ok: gateCheck.approvalChecklist.noFabricatedResults,
                    },
                    {
                      label: 'Ads → Sales Handoff Ready',
                      ok: gateCheck.approvalChecklist.salesHandoffReady,
                    },
                  ].map((item, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 p-2 rounded bg-slate-50 border border-slate-200"
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          item.ok ? 'text-emerald-600' : 'text-amber-500'
                        }`}
                      />
                      <span className="text-slate-800 font-medium">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Compliance & Anti-Fabrication Audit */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                    Advertising Compliance, Truth-in-Advertising & Safety Audit
                  </h4>
                </div>

                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 flex items-start gap-3">
                  <Ban className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <span className="font-bold text-rose-950 block text-xs">
                      Mandatory Manual Deployment Directive:
                    </span>
                    <p className="text-rose-900 mt-0.5 leading-relaxed">
                      {enrichedOutput.complianceSafety?.manualDeploymentNotice}
                    </p>
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <span className="font-bold text-emerald-950 block text-xs">
                      Anti-Fabrication & Evidence Standard:
                    </span>
                    <p className="text-emerald-900 mt-0.5 leading-relaxed">
                      {enrichedOutput.complianceSafety?.antiFabricationStatement}
                    </p>
                  </div>
                </div>

                {unsupportedClaimsList.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                      Potentially Sensitive or Unsupported Claims Flagged for Verification:
                    </span>
                    <div className="space-y-1.5">
                      {unsupportedClaimsList.map((flag, idx) => (
                        <div
                          key={idx}
                          className="text-xs bg-slate-50 border border-slate-200 p-2.5 rounded-lg flex items-start gap-2 text-slate-800"
                        >
                          <span className="font-mono text-rose-600 font-bold shrink-0">[CHECK]</span>
                          <span>{flag}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {policySensitivityList.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                      Platform Policy Checkpoints (Meta / Google / LinkedIn):
                    </span>
                    <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                      {policySensitivityList.map((check, idx) => (
                        <li key={idx}>{check}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
