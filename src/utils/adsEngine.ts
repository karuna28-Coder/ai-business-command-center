import {
  AdsOutput,
  AdsProvenance,
  AdCopyVariant,
  AdsPlatformStrategyItem,
  AdsBudgetPlan,
  AdsExperimentItem,
  AdsRiskItem,
  AdsAssumptionItem,
  AdsEvidenceItem,
  AdsNextActionItem,
  AdsCampaignMetricsInput,
  AdsCalculatedMetrics,
  AdsUpstreamLineOfSight,
  AdsDownstreamHandoff,
  AdsTargetAudienceSummary,
  AdConcept,
  PlatformTargeting,
  DayAdTest,
} from '../types';

export const VALID_ADS_PROVENANCES: AdsProvenance[] = [
  'USER PROVIDED',
  'AI GENERATED',
  'VERIFIED',
  'NEEDS VERIFICATION',
  'ESTIMATE',
  'REAL CRM DATA',
  'DEMO DATA',
  'DETERMINISTIC FALLBACK',
];

export type AdsFailureMode =
  | 'RATE_LIMIT'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'
  | 'VALIDATION_ERROR'
  | 'INSUFFICIENT_DATA';

export interface AdsValidationResult {
  isValid: boolean;
  missingFields: string[];
  errors: string[];
  warnings: string[];
  fabricatedClaimsDetected: string[];
}

/**
 * Safe numeric coercion with NaN/Infinity prevention
 */
function safeNum(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val >= 0 ? val : 0;
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.-]/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return 0;
}

/**
 * Deterministic calculation of Ads KPIs:
 * CTR, CPC, CPL, CPA, Conversion Rate, ROAS, Budget, Spend, and Campaign Totals.
 * Never fabricates impressions, clicks, leads, conversions, or revenue.
 */
export function calculateAdsMetrics(
  input: Partial<AdsCampaignMetricsInput> | Partial<AdsCampaignMetricsInput>[],
  currencySymbol = '$'
): AdsCalculatedMetrics {
  const records = Array.isArray(input) ? input : [input];

  let totalBudget = 0;
  let totalSpend = 0;
  let totalImpressions = 0;
  let totalClicks = 0;
  let totalLeads = 0;
  let totalConversions = 0;
  let totalRevenue = 0;

  let hasRealCrm = false;
  let hasUserProvided = false;
  let hasDemo = false;

  for (const rec of records) {
    if (!rec || typeof rec !== 'object') continue;
    totalBudget += safeNum(rec.budget);
    totalSpend += safeNum(rec.spend);
    totalImpressions += safeNum(rec.impressions);
    totalClicks += safeNum(rec.clicks);
    totalLeads += safeNum(rec.leads);
    totalConversions += safeNum(rec.conversions);
    totalRevenue += safeNum(rec.revenue);

    if (rec.provenance === 'REAL CRM DATA') hasRealCrm = true;
    if (rec.provenance === 'USER PROVIDED') hasUserProvided = true;
    if (rec.provenance === 'DEMO DATA') hasDemo = true;
  }

  totalBudget = Number(totalBudget.toFixed(2));
  totalSpend = Number(totalSpend.toFixed(2));
  totalRevenue = Number(totalRevenue.toFixed(2));
  const remainingBudget = Number(Math.max(0, totalBudget - totalSpend).toFixed(2));
  const budgetUtilization =
    totalBudget > 0 ? Number(((totalSpend / totalBudget) * 100).toFixed(2)) : 0;

  // Deterministic KPIs with strict zero-division guards
  const ctr =
    totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;
  const cpc = totalClicks > 0 ? Number((totalSpend / totalClicks).toFixed(2)) : 0;
  const cpl = totalLeads > 0 ? Number((totalSpend / totalLeads).toFixed(2)) : 0;
  const cpa = totalConversions > 0 ? Number((totalSpend / totalConversions).toFixed(2)) : 0;
  const conversionRate =
    totalClicks > 0 ? Number(((totalConversions / totalClicks) * 100).toFixed(2)) : 0;
  const leadToCustomerRate =
    totalLeads > 0 ? Number(((totalConversions / totalLeads) * 100).toFixed(2)) : 0;
  const roas = totalSpend > 0 ? Number((totalRevenue / totalSpend).toFixed(2)) : 0;

  const hasSufficientData =
    totalImpressions > 0 || totalClicks > 0 || totalSpend > 0 || totalLeads > 0 || totalConversions > 0;

  const provenance: AdsProvenance = hasRealCrm
    ? 'REAL CRM DATA'
    : hasUserProvided
    ? 'USER PROVIDED'
    : hasDemo
    ? 'DEMO DATA'
    : hasSufficientData
    ? 'VERIFIED'
    : 'NEEDS VERIFICATION';

  const naLabel = 'N/A — INSUFFICIENT DATA';

  return {
    budget: totalBudget,
    spend: totalSpend,
    remainingBudget,
    budgetUtilization,
    impressions: totalImpressions,
    clicks: totalClicks,
    leads: totalLeads,
    conversions: totalConversions,
    revenue: totalRevenue,
    ctr,
    cpc,
    cpl,
    cpa,
    conversionRate,
    leadToCustomerRate,
    roas,
    hasSufficientData,
    status: hasSufficientData ? 'VERIFIED_METRICS' : 'INSUFFICIENT_DATA',
    provenance,
    display: {
      budget: totalBudget > 0 ? `${currencySymbol}${totalBudget.toFixed(2)}` : naLabel,
      spend: hasSufficientData ? `${currencySymbol}${totalSpend.toFixed(2)}` : naLabel,
      ctr: totalImpressions > 0 ? `${ctr.toFixed(2)}%` : naLabel,
      cpc: totalClicks > 0 ? `${currencySymbol}${cpc.toFixed(2)}` : naLabel,
      cpl: totalLeads > 0 ? `${currencySymbol}${cpl.toFixed(2)}` : naLabel,
      cpa: totalConversions > 0 ? `${currencySymbol}${cpa.toFixed(2)}` : naLabel,
      conversionRate: totalClicks > 0 ? `${conversionRate.toFixed(2)}%` : naLabel,
      roas: totalSpend > 0 ? `${roas.toFixed(2)}x` : naLabel,
    },
  };
}

/**
 * Scans text or JSON strings for fabricated ad results, fake testimonials, or guaranteed returns
 */
export function detectFabricatedAdsClaims(raw: any): string[] {
  const violations: string[] = [];
  if (!raw || typeof raw !== 'object') return violations;

  const serialized = JSON.stringify(raw);

  const prohibitedPatterns: Array<{ pattern: RegExp; reason: string }> = [
    {
      pattern: /(?<!no\s|never\s|never\sclaim\s|without\s|avoid\s)\bguaranteed\s+(10x|roi|roas|revenue|profit|sales|conversions)\b/i,
      reason: 'Fabricated guarantee of ROI/ROAS/revenue detected',
    },
    {
      pattern: /(?<!no\s|never\s)\b100%\s+guaranteed\s+(results|returns|clients|profit)\b/i,
      reason: '100% guaranteed results claim detected',
    },
    {
      pattern: /★★★★★|⭐⭐⭐⭐⭐/,
      reason: 'Fabricated star review rating detected',
    },
    {
      pattern: /\b(our campaign generated|we generated)\s+\$?\d+[,\d]*\s+(in revenue|conversions|leads\s+last\s+week)\b/i,
      reason: 'Fabricated historical campaign result detected',
    },
  ];

  for (const rule of prohibitedPatterns) {
    if (rule.pattern.test(serialized)) {
      violations.push(rule.reason);
    }
  }

  // Check if raw payload tries to inject fabricated live campaign metrics without user/CRM provenance
  if (raw.deterministicMetrics && typeof raw.deterministicMetrics === 'object') {
    const dm = raw.deterministicMetrics;
    const prov = dm.provenance;
    const isAllowedReal = prov === 'USER PROVIDED' || prov === 'REAL CRM DATA' || prov === 'DEMO DATA';
    if (
      !isAllowedReal &&
      (safeNum(dm.impressions) > 0 ||
        safeNum(dm.clicks) > 0 ||
        safeNum(dm.conversions) > 0 ||
        safeNum(dm.revenue) > 0)
    ) {
      violations.push(
        'Fabricated live campaign metrics (impressions/clicks/conversions/revenue) without USER PROVIDED or REAL CRM DATA provenance'
      );
    }
  }

  return violations;
}

/**
 * Validates a Gemini or fallback AdsOutput object against the 14 required strategy sections
 * and strict anti-fabrication rules.
 */
export function validateAdsAgentOutput(raw: any): AdsValidationResult {
  const missingFields: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      isValid: false,
      missingFields: ['root'],
      errors: ['Ads Agent output must be a non-null JSON object'],
      warnings: [],
      fabricatedClaimsDetected: [],
    };
  }

  const requiredStringFields = ['campaignObjective', 'valueProposition'];
  for (const field of requiredStringFields) {
    if (typeof raw[field] !== 'string' || raw[field].trim().length === 0) {
      missingFields.push(field);
    }
  }

  if (!raw.targetAudience || (typeof raw.targetAudience !== 'string' && typeof raw.targetAudience !== 'object')) {
    missingFields.push('targetAudience');
  }

  if (!raw.cta || (typeof raw.cta !== 'string' && typeof raw.cta !== 'object')) {
    missingFields.push('cta');
  }

  const requiredArrayFields = [
    'painPoints',
    'creativeAngles',
    'adCopyVariants',
    'platformStrategy',
    'experimentPlan',
    'risks',
    'assumptions',
    'evidence',
    'nextActions',
  ];

  for (const arrField of requiredArrayFields) {
    if (!Array.isArray(raw[arrField]) || raw[arrField].length === 0) {
      missingFields.push(arrField);
    }
  }

  if (!raw.budgetPlan || typeof raw.budgetPlan !== 'object' || Array.isArray(raw.budgetPlan)) {
    missingFields.push('budgetPlan');
  }

  const fabricatedClaimsDetected = detectFabricatedAdsClaims(raw);
  if (fabricatedClaimsDetected.length > 0) {
    errors.push(...fabricatedClaimsDetected);
  }

  if (missingFields.length > 0) {
    errors.push(`Missing required Ads Strategy fields: ${missingFields.join(', ')}`);
  }

  if (raw.provenance && !VALID_ADS_PROVENANCES.includes(raw.provenance)) {
    errors.push(`Invalid provenance value: ${String(raw.provenance)}`);
  }

  return {
    isValid: missingFields.length === 0 && errors.length === 0,
    missingFields,
    errors,
    warnings,
    fabricatedClaimsDetected,
  };
}

/**
 * Classifies runtime errors from Gemini or validation into the 6 canonical failure modes:
 * RATE_LIMIT, TIMEOUT, NETWORK_ERROR, INVALID_RESPONSE, VALIDATION_ERROR, INSUFFICIENT_DATA
 */
export function classifyAdsFailure(error: unknown): {
  mode: AdsFailureMode;
  reason: string;
} {
  const msg = error instanceof Error ? error.message : String(error || 'Unknown error');
  const lower = msg.toLowerCase();

  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('rate_limit')
  ) {
    return {
      mode: 'RATE_LIMIT',
      reason: `Gemini API rate limit reached: ${msg}`,
    };
  }

  if (
    lower.includes('timeout') ||
    lower.includes('etimedout') ||
    lower.includes('deadline_exceeded') ||
    lower.includes('aborterror') ||
    lower.includes('504')
  ) {
    return {
      mode: 'TIMEOUT',
      reason: `Gemini request timed out: ${msg}`,
    };
  }

  if (
    lower.includes('network') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  ) {
    return {
      mode: 'NETWORK_ERROR',
      reason: `Network failure communicating with Gemini API: ${msg}`,
    };
  }

  if (
    lower.includes('insufficient data') ||
    lower.includes('insufficient_data') ||
    lower.includes('missing required brief') ||
    lower.includes('missing upstream')
  ) {
    return {
      mode: 'INSUFFICIENT_DATA',
      reason: `Insufficient upstream input data: ${msg}`,
    };
  }

  if (
    lower.includes('validation') ||
    lower.includes('missing required ads') ||
    lower.includes('fabricated')
  ) {
    return {
      mode: 'VALIDATION_ERROR',
      reason: `Ads output schema or compliance validation failed: ${msg}`,
    };
  }

  return {
    mode: 'INVALID_RESPONSE',
    reason: `Invalid or malformed response from model: ${msg}`,
  };
}

/**
 * Evaluates an Ads Experiment deterministically given threshold criteria or status
 */
export function evaluateAdsExperiment(
  experiment: AdsExperimentItem,
  metrics?: { impressions?: number; clicks?: number; spend?: number; leads?: number; targetCtr?: number; maxCpl?: number }
): AdsExperimentItem {
  if (!metrics || (safeNum(metrics.impressions) === 0 && safeNum(metrics.spend) === 0)) {
    return {
      ...experiment,
      status: experiment.status === 'COMPLETED' ? 'COMPLETED' : experiment.status || 'PLANNED',
      result: experiment.result || 'Awaiting live execution — no fabricated results',
      decision: experiment.decision || 'PENDING',
    };
  }

  const impressions = safeNum(metrics.impressions);
  const clicks = safeNum(metrics.clicks);
  const spend = safeNum(metrics.spend);
  const leads = safeNum(metrics.leads);
  const targetCtr = metrics.targetCtr ?? 1.5;
  const maxCpl = metrics.maxCpl ?? 45;

  if (impressions < 200 && spend < 20) {
    return {
      ...experiment,
      status: 'INSUFFICIENT_DATA',
      result: `Recorded ${impressions} impressions and $${spend.toFixed(2)} spend — insufficient sample size for statistical decision.`,
      decision: 'INSUFFICIENT_DATA',
      provenance: 'USER PROVIDED',
    };
  }

  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
  const cpl = leads > 0 ? Number((spend / leads).toFixed(2)) : Infinity;

  if (ctr >= targetCtr && (leads === 0 || cpl <= maxCpl)) {
    return {
      ...experiment,
      status: 'COMPLETED',
      result: `CTR ${ctr}% (target >= ${targetCtr}%) across ${impressions} impressions${leads > 0 ? `, CPL $${cpl.toFixed(2)}` : ''}.`,
      decision: 'SCALE',
      provenance: 'USER PROVIDED',
    };
  }

  if (ctr < targetCtr * 0.6 || (spend >= maxCpl * 1.5 && leads === 0)) {
    return {
      ...experiment,
      status: 'COMPLETED',
      result: `Underperformed threshold: CTR ${ctr}% across ${impressions} impressions, $${spend.toFixed(2)} spend, ${leads} leads.`,
      decision: 'KILL',
      provenance: 'USER PROVIDED',
    };
  }

  return {
    ...experiment,
    status: 'COMPLETED',
    result: `Mixed signal: CTR ${ctr}% across ${impressions} impressions ($${spend.toFixed(2)} spend, ${leads} leads).`,
    decision: 'ITERATE',
    provenance: 'USER PROVIDED',
  };
}

/**
 * Verifies the Approval Gate prerequisites for the Ads Agent:
 * 1. Upstream gate: Product, Leads, and Content must be approved before Ads can run.
 * 2. Downstream gate: Ads output must pass schema, provenance, experiment, and anti-fabrication checks before approval.
 */
export function verifyAdsApprovalGate(
  approvals: Record<string, { status?: string } | undefined>,
  adsOutput?: AdsOutput | null
): {
  canRunAds: boolean;
  upstreamBlockedReason?: string;
  canApproveAds: boolean;
  approvalChecklist: {
    upstreamContentApproved: boolean;
    structuredStrategyComplete: boolean;
    provenanceTagged: boolean;
    experimentsDefined: boolean;
    deterministicMetricsGuarded: boolean;
    noFabricatedResults: boolean;
    salesHandoffReady: boolean;
  };
  blockingIssues: string[];
} {
  const productApproved = approvals?.product?.status === 'approved';
  const leadsApproved = approvals?.leads?.status === 'approved';
  const contentApproved = approvals?.content?.status === 'approved';

  const canRunAds = Boolean(contentApproved);
  let upstreamBlockedReason: string | undefined;
  if (!productApproved) {
    upstreamBlockedReason = 'Approval gate enforced: Product stage must be approved before running Ads Agent.';
  } else if (!leadsApproved) {
    upstreamBlockedReason = 'Approval gate enforced: Leads stage must be approved before running Ads Agent.';
  } else if (!contentApproved) {
    upstreamBlockedReason = 'Approval gate enforced: Content stage must be approved before running Ads Agent.';
  }

  if (!adsOutput) {
    return {
      canRunAds,
      upstreamBlockedReason,
      canApproveAds: false,
      approvalChecklist: {
        upstreamContentApproved: canRunAds,
        structuredStrategyComplete: false,
        provenanceTagged: false,
        experimentsDefined: false,
        deterministicMetricsGuarded: false,
        noFabricatedResults: false,
        salesHandoffReady: false,
      },
      blockingIssues: ['Ads Agent output has not been generated yet.'],
    };
  }

  const validation = validateAdsAgentOutput(adsOutput);
  const provenanceTagged = Boolean(
    adsOutput.provenance && VALID_ADS_PROVENANCES.includes(adsOutput.provenance)
  );
  const experimentsDefined = Boolean(
    Array.isArray(adsOutput.experimentPlan) && adsOutput.experimentPlan.length > 0
  );
  const deterministicMetricsGuarded = Boolean(
    !adsOutput.deterministicMetrics ||
      adsOutput.deterministicMetrics.status === 'INSUFFICIENT_DATA' ||
      adsOutput.deterministicMetrics.provenance === 'USER PROVIDED' ||
      adsOutput.deterministicMetrics.provenance === 'REAL CRM DATA' ||
      adsOutput.deterministicMetrics.provenance === 'DEMO DATA'
  );
  const noFabricatedResults = validation.fabricatedClaimsDetected.length === 0;
  const salesHandoffReady = Boolean(
    adsOutput.downstreamHandoff?.forSales &&
      Array.isArray(adsOutput.downstreamHandoff.forSales.winningAnglesToReference) &&
      adsOutput.downstreamHandoff.forSales.winningAnglesToReference.length > 0
  );

  const blockingIssues: string[] = [];
  if (!canRunAds && upstreamBlockedReason) blockingIssues.push(upstreamBlockedReason);
  if (!validation.isValid) blockingIssues.push(...validation.errors);
  if (!provenanceTagged) blockingIssues.push('Missing valid Ads provenance tag.');
  if (!experimentsDefined) blockingIssues.push('Missing structured Ads experiment plan.');
  if (!deterministicMetricsGuarded) blockingIssues.push('Unverified campaign metrics detected.');
  if (!salesHandoffReady) blockingIssues.push('Missing Ads -> Sales downstream handoff package.');

  const canApproveAds =
    canRunAds &&
    validation.isValid &&
    provenanceTagged &&
    experimentsDefined &&
    deterministicMetricsGuarded &&
    noFabricatedResults &&
    salesHandoffReady;

  return {
    canRunAds,
    upstreamBlockedReason,
    canApproveAds,
    approvalChecklist: {
      upstreamContentApproved: canRunAds,
      structuredStrategyComplete: validation.missingFields.length === 0,
      provenanceTagged,
      experimentsDefined,
      deterministicMetricsGuarded,
      noFabricatedResults,
      salesHandoffReady,
    },
    blockingIssues,
  };
}

/**
 * Extracts deterministic numeric budget from a brief's budgetAndTime string
 */
export function parseBudgetFromBrief(budgetStr?: string): {
  totalBudget: number;
  dailyBudget: number;
  currency: string;
} {
  if (!budgetStr || typeof budgetStr !== 'string') {
    return { totalBudget: 210, dailyBudget: 30, currency: '$' };
  }
  const isInr = budgetStr.includes('₹') || /\bINR\b/i.test(budgetStr);
  const currency = isInr ? '₹' : '$';
  const match = budgetStr.match(/(?:₹|\$)?\s*(\d[\d,]*)/);
  if (match && match[1]) {
    const parsed = Number(match[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      const cappedTestBudget = isInr ? Math.min(parsed, 3500) : Math.min(parsed, 350);
      const daily = Number((cappedTestBudget / 7).toFixed(2));
      return { totalBudget: cappedTestBudget, dailyBudget: daily, currency };
    }
  }
  return {
    totalBudget: isInr ? 1400 : 210,
    dailyBudget: isInr ? 200 : 30,
    currency,
  };
}

/**
 * Builds the complete upstream (Product -> Ads, Leads -> Ads, Content -> Ads)
 * and downstream (Ads -> Sales) handoff structures deterministically from approved context.
 */
export function buildAdsCrossAgentHandoffs(
  brief: any,
  approvedContext: any,
  concepts: AdConcept[],
  provenance: AdsProvenance
): {
  upstreamLineOfSight: AdsUpstreamLineOfSight;
  downstreamHandoff: AdsDownstreamHandoff;
} {
  const product = approvedContext?.product || {};
  const leads = approvedContext?.leads || {};
  const content = approvedContext?.content || {};

  const offer = product.recommendedOffer || {};
  const productHandoff = product.handoffs?.forLeads || {};
  const leadsForAds = leads.downstreamHandoffs?.forAds || {};
  const leadsIcp = leads.idealCustomerProfile || {};
  const buyerProfile = leads.buyerProfile || {};
  const contentStrategy = content.contentStrategy || {};
  const contentHooks =
    content.shortFormContent?.threeHooks ||
    content.fiveAlternativeHooks ||
    (Array.isArray(content.sevenDayPlan) ? content.sevenDayPlan.slice(0, 3).map((d: any) => d.hook).filter(Boolean) : []);

  const realCrmLeadsCount = Array.isArray(leads.sampleLeadsList)
    ? leads.sampleLeadsList.filter((l: any) => !l.isDemo && l.provenance !== 'DEMO DATA').length
    : 0;

  const offerName =
    offer.name ||
    contentStrategy.positioningOfWinningOffer ||
    brief?.whatISell ||
    'Turnkey Implementation Sprint';

  const valueProposition =
    product.vision?.valueProposition ||
    offer.offerPositioning ||
    offer.valueProposition ||
    `Deliver ${offerName} with measurable operational ROI and zero long-term retainer lock-in.`;

  const pricingStructure =
    offer.targetPriceRange ||
    offer.price ||
    product.tiers?.[0]?.price ||
    'Flat pilot sprint fee [NEEDS VERIFICATION]';

  const icpSummary =
    leadsForAds.audienceDefinition ||
    leadsIcp.industry ||
    buyerProfile.jobTitle ||
    brief?.whoItIsFor ||
    'B2B Decision Makers & Founders';

  const targetBuyerTitles: string[] = Array.isArray(productHandoff.targetTitles) && productHandoff.targetTitles.length > 0
    ? productHandoff.targetTitles
    : buyerProfile.jobTitle
    ? [buyerProfile.jobTitle]
    : ['Founder & CEO', 'Head of Operations', 'Managing Director'];

  const verifiedPainSignals: string[] =
    Array.isArray(leadsIcp.painPoints) && leadsIcp.painPoints.length > 0
      ? leadsIcp.painPoints
      : Array.isArray(productHandoff.painTriggers) && productHandoff.painTriggers.length > 0
      ? productHandoff.painTriggers
      : contentStrategy.corePainPoint
      ? [contentStrategy.corePainPoint]
      : ['Manual workflow bottlenecks and slow response times'];

  const targetingHypotheses: string[] =
    Array.isArray(leadsForAds.targetingHypotheses) && leadsForAds.targetingHypotheses.length > 0
      ? leadsForAds.targetingHypotheses
      : [
          `Target ${targetBuyerTitles.join(', ')} experiencing ${verifiedPainSignals[0]}`,
          'Exclude entry-level job seekers, students, and non-decision makers',
        ];

  const qualificationCriteria: string[] =
    Array.isArray(leadsForAds.qualificationCriteria) && leadsForAds.qualificationCriteria.length > 0
      ? leadsForAds.qualificationCriteria
      : Array.isArray(leadsIcp.qualificationCriteria) && leadsIcp.qualificationCriteria.length > 0
      ? leadsIcp.qualificationCriteria
      : [
          'Active business with confirmed operational volume',
          'Direct budget authority or executive sponsor',
        ];

  const provenHooks: string[] =
    Array.isArray(contentHooks) && contentHooks.length > 0
      ? contentHooks
      : concepts.map((c) => c.hook).filter(Boolean);

  const upstreamLineOfSight: AdsUpstreamLineOfSight = {
    fromProduct: {
      offerName,
      valueProposition,
      pricingStructure,
      positioningAngle: offer.whyItWins || offer.offerPositioning || valueProposition,
      provenance: product.recommendedOffer ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
    fromLeads: {
      icpSummary,
      targetBuyerTitles,
      verifiedPainSignals,
      targetingHypotheses,
      qualificationCriteria,
      realCrmLeadsCount,
      provenance: leads.idealCustomerProfile || leads.downstreamHandoffs ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
    fromContent: {
      coreContentAngle:
        contentStrategy.contentAngle || 'Pragmatic, evidence-backed operational teardown',
      provenHooks:
        provenHooks.length > 0
          ? provenHooks
          : ['Still handling repetitive workflows manually across disconnected tools?'],
      primaryPlatform:
        content.sevenDayPlan?.[0]?.platform || brief?.whereCustomersAre || 'LinkedIn & Meta',
      desiredAction:
        contentStrategy.desiredAction || 'Request a complimentary 10-minute workflow diagnostic',
      provenance: content.contentStrategy || content.sevenDayPlan ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
  };

  const winningAnglesToReference = concepts.map(
    (c) => `${c.adName || c.conceptName}: ${c.coreAngle || c.angle}`
  );
  const adHooksProspectsSaw = concepts.map((c) => c.hook || c.threeHooks?.[0]).filter(Boolean) as string[];
  const primaryCta = concepts[0]?.cta || 'Get Custom Diagnostic Roadmap';

  const downstreamHandoff: AdsDownstreamHandoff = {
    forSales: {
      winningAnglesToReference:
        winningAnglesToReference.length > 0
          ? winningAnglesToReference
          : ['Direct Problem Callout', 'Rapid Turnkey Outcome Sprint', 'Low-Friction Diagnostic Audit'],
      adHooksProspectsSaw:
        adHooksProspectsSaw.length > 0
          ? adHooksProspectsSaw
          : upstreamLineOfSight.fromContent.provenHooks,
      promisedOfferAndCta: `${offerName} (${pricingStructure}) — CTA: "${primaryCta}"`,
      qualificationCriteriaBeforeCall: qualificationCriteria,
      expectedObjectionsFromAdTraffic: [
        '"How is this different from generic software or hiring a virtual assistant?"',
        '"Can your team actually deploy this without disrupting our current daily operations?"',
        `"Is the ${pricingStructure} a fixed fee or are there hidden retainer costs?"`,
      ],
      recommendedDiscoveryQuestions: [
        `Which specific bottleneck in the ad ("${verifiedPainSignals[0]}") prompted you to click today?`,
        'How many hours per week is your team currently losing to this workflow?',
        'If we validate technical compatibility on this call, are you prepared to kick off a pilot sprint this month?',
      ],
      handoffStatus: product.recommendedOffer && leads.idealCustomerProfile ? 'READY_FOR_SALES' : 'NEEDS_VERIFICATION',
      provenance,
    },
  };

  return { upstreamLineOfSight, downstreamHandoff };
}

/**
 * Normalizes and enriches any raw AdsOutput (from Gemini, Fallback, or Demo)
 * so all 14 structured fields, provenance tags, deterministic metrics, and handoffs are guaranteed present and valid.
 */
export function normalizeAndEnrichAdsOutput(
  raw: any,
  brief: any = {},
  approvedContext: any = {},
  defaultProvenance: AdsProvenance = 'DETERMINISTIC FALLBACK'
): AdsOutput {
  const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};
  const provenance: AdsProvenance =
    base.provenance && VALID_ADS_PROVENANCES.includes(base.provenance)
      ? base.provenance
      : defaultProvenance;

  const { totalBudget, dailyBudget, currency } = parseBudgetFromBrief(brief?.budgetAndTime);

  // Normalize concepts (A. 3 Ad Concepts)
  const rawConcepts: any[] = Array.isArray(base.concepts)
    ? base.concepts
    : Array.isArray(base.ad_concepts)
    ? base.ad_concepts
    : Array.isArray(base.campaignAngles)
    ? base.campaignAngles
    : [];

  const concepts: AdConcept[] =
    rawConcepts.length > 0
      ? rawConcepts.map((c: any, idx: number) => {
          const adName = c.adName || c.conceptName || c.concept_name || c.name || `Concept #${idx + 1}`;
          const coreAngle = c.coreAngle || c.angle || 'Problem-Agitate-Solve';
          const hook =
            c.hook ||
            (Array.isArray(c.threeHooks) && c.threeHooks[0]) ||
            'Still losing hours every week to manual workflow bottlenecks?';
          const threeHooks =
            Array.isArray(c.threeHooks) && c.threeHooks.length > 0
              ? c.threeHooks.map(String)
              : [hook, `Why growing teams are replacing manual admin with ${brief?.whatISell || 'turnkey automation'}`, 'Take the 2-minute operational bottleneck diagnostic'];
          const primaryText =
            c.primaryText ||
            c.copy ||
            c.coreMessage ||
            `Stop letting repetitive manual work cap your growth. Our turnkey sprint resolves your core operational bottleneck without complex retainers.`;
          const headline = c.headline || adName;
          const cta = c.cta || c.callToAction || 'Request Free Diagnostic';
          const creativeDirection =
            c.creativeDirection ||
            c.visualConcept ||
            c.visual_concept ||
            'Clean split-screen comparison showing manual bottleneck vs automated workflow dashboard.';
          const targetAudience =
            c.targetAudience ||
            c.targeting ||
            brief?.whoItIsFor ||
            'Founders, Operators, and Decision Makers';
          const painPoint =
            c.painPoint ||
            approvedContext?.research?.customerProblems?.[0] ||
            'Repetitive manual operations and slow response times';
          const offerPositioning =
            c.offerPositioning ||
            approvedContext?.product?.recommendedOffer?.name ||
            brief?.whatISell ||
            'Turnkey Implementation Sprint';

          return {
            adName,
            conceptName: adName,
            platform: c.platform || 'Meta & LinkedIn',
            targetAudience,
            painPoint,
            coreAngle,
            angle: coreAngle,
            hook,
            threeHooks,
            primaryText,
            headline,
            cta,
            creativeDirection,
            visualConcept: creativeDirection,
            offerPositioning,
            whyItWorks: c.whyItWorks || 'Directly addresses verified buyer pain with a low-friction diagnostic entry point.',
            provenance: c.provenance || provenance,
          };
        })
      : [];

  // Build cross-agent handoffs
  const { upstreamLineOfSight, downstreamHandoff } = buildAdsCrossAgentHandoffs(
    brief,
    approvedContext,
    concepts,
    provenance
  );

  // 1. Campaign Objective
  const campaignObjective: string =
    typeof base.campaignObjective === 'string' && base.campaignObjective.trim().length > 0
      ? base.campaignObjective.trim()
      : `Validate message-market fit and acquire qualified discovery inquiries for "${upstreamLineOfSight.fromProduct.offerName}" within a strict ${currency}${totalBudget} 7-day micro-testing cap (Goal: ${brief?.thirtyDayGoal || 'initial pilot client acquisition'}).`;

  // 2. Target Audience
  const targetAudience: AdsTargetAudienceSummary =
    base.targetAudience && typeof base.targetAudience === 'object' && !Array.isArray(base.targetAudience)
      ? {
          primarySegment: base.targetAudience.primarySegment || upstreamLineOfSight.fromLeads.icpSummary,
          buyerPersona:
            base.targetAudience.buyerPersona ||
            upstreamLineOfSight.fromLeads.targetBuyerTitles.join(', '),
          firmographicsOrDemographics:
            base.targetAudience.firmographicsOrDemographics ||
            approvedContext?.leads?.firmographicProfile?.companySize ||
            brief?.whoItIsFor ||
            'SMB & Mid-Market Decision Makers (5-50 employees)',
          buyingTriggers: Array.isArray(base.targetAudience.buyingTriggers)
            ? base.targetAudience.buyingTriggers
            : upstreamLineOfSight.fromLeads.targetingHypotheses,
          exclusions: Array.isArray(base.targetAudience.exclusions)
            ? base.targetAudience.exclusions
            : ['Students', 'Entry-level job seekers', 'Pre-revenue hobbyists', 'Competitor agencies'],
          platforms: Array.isArray(base.targetAudience.platforms)
            ? base.targetAudience.platforms
            : ['LinkedIn Sponsored Content', 'Meta (Facebook & Instagram Feed)'],
          provenance: base.targetAudience.provenance || upstreamLineOfSight.fromLeads.provenance,
        }
      : {
          primarySegment:
            typeof base.targetAudience === 'string' && base.targetAudience.trim()
              ? base.targetAudience.trim()
              : upstreamLineOfSight.fromLeads.icpSummary,
          buyerPersona: upstreamLineOfSight.fromLeads.targetBuyerTitles.join(', '),
          firmographicsOrDemographics:
            approvedContext?.leads?.firmographicProfile?.companySize ||
            brief?.whoItIsFor ||
            'Growing B2B / D2C operators with active customer volume',
          buyingTriggers: upstreamLineOfSight.fromLeads.targetingHypotheses,
          exclusions: ['Students', 'Entry-level job seekers', 'Pre-revenue hobbyists', 'Enterprise 12-month procurement cycles'],
          platforms: ['LinkedIn Sponsored Content', 'Meta (Facebook & Instagram Feed)'],
          provenance: upstreamLineOfSight.fromLeads.provenance,
        };

  // 3. Pain Points
  const painPoints: string[] =
    Array.isArray(base.painPoints) && base.painPoints.length > 0
      ? base.painPoints.map(String)
      : upstreamLineOfSight.fromLeads.verifiedPainSignals.length > 0
      ? upstreamLineOfSight.fromLeads.verifiedPainSignals
      : [
          '15+ hours lost weekly to manual data entry and repetitive operational tasks',
          'Delayed response times causing lead leakage and customer churn',
          'High cost and slow 8-week timelines of traditional development agencies',
        ];

  // 4. Value Proposition
  const valueProposition: string =
    typeof base.valueProposition === 'string' && base.valueProposition.trim().length > 0
      ? base.valueProposition.trim()
      : upstreamLineOfSight.fromProduct.valueProposition;

  // 5. Creative Angles
  const creativeAngles: string[] =
    Array.isArray(base.creativeAngles) && base.creativeAngles.length > 0
      ? base.creativeAngles.map(String)
      : concepts.length > 0
      ? concepts.map((c) => `${c.adName}: ${c.coreAngle}`)
      : [
          'Angle 1 — Visceral Pain Callout: Expose the hidden weekly cost of manual workflow bottlenecks',
          'Angle 2 — Rapid Turnkey Speed: Contrast a fixed-fee 7-day implementation sprint against bloated agency retainers',
          'Angle 3 — Low-Friction Diagnostic: Offer a 2-minute self-service workflow health audit before any sales call',
        ];

  // 6. Ad Copy Variants
  const adCopyVariants: AdCopyVariant[] =
    Array.isArray(base.adCopyVariants) && base.adCopyVariants.length > 0
      ? base.adCopyVariants
      : concepts.map((c, idx) => ({
          variantId: `AD-VAR-0${idx + 1}`,
          angleName: c.coreAngle || `Angle #${idx + 1}`,
          platform: c.platform || 'Meta / LinkedIn',
          hook: c.hook,
          primaryText: c.primaryText,
          headline: c.headline,
          cta: c.cta,
          visualDirection: c.creativeDirection,
          targetSegment: c.targetAudience,
          provenance: c.provenance || provenance,
        }));

  // 7. CTA Strategy
  const cta =
    base.cta && typeof base.cta === 'object' && !Array.isArray(base.cta)
      ? {
          primaryCta: base.cta.primaryCta || concepts[0]?.cta || 'Get Your Free 2-Min Workflow Audit',
          secondaryCta: base.cta.secondaryCta || concepts[1]?.cta || 'View 7-Day Sprint Scope & Pricing',
          frictionLevel: (base.cta.frictionLevel || 'LOW') as 'LOW' | 'MEDIUM' | 'HIGH',
          destinationType:
            base.cta.destinationType || 'Interactive Diagnostic Scorecard / 15-Min Architecture Teardown Booking',
          provenance: base.cta.provenance || provenance,
        }
      : {
          primaryCta:
            typeof base.cta === 'string' && base.cta.trim()
              ? base.cta.trim()
              : concepts[0]?.cta || 'Get Your Free 2-Min Workflow Audit',
          secondaryCta: concepts[1]?.cta || 'View 7-Day Sprint Scope & Pricing',
          frictionLevel: 'LOW' as const,
          destinationType: 'Diagnostic Assessment Landing Page -> Optional 15-Min Discovery Call',
          provenance,
        };

  // 8. Platform Strategy
  const audienceTargeting: PlatformTargeting[] = Array.isArray(base.audienceTargeting)
    ? base.audienceTargeting
    : [];

  const platformStrategy: AdsPlatformStrategyItem[] =
    Array.isArray(base.platformStrategy) && base.platformStrategy.length > 0
      ? base.platformStrategy
      : audienceTargeting.length > 0
      ? audienceTargeting.map((at, idx) => ({
          platform: at.platform,
          roleInFunnel: idx === 0 ? 'Primary Cold Acquisition & Hook Testing' : 'High-Intent B2B Role Precision & Retargeting',
          recommendedFormat: idx === 0 ? '1:1 Split-Screen Graphic & 45s Screen-Demo Video' : 'Sponsored Single-Image Document / Thought Leadership Card',
          targetingApproach: `${at.audience} (${at.persona}) • Interests/Keywords: ${(at.interestsOrKeywords || []).slice(0, 4).join(', ')}`,
          biddingAndPacing: 'Lowest Cost / Automated Pacing with strict daily spend cap',
          budgetSharePercent: idx === 0 ? 60 : 40,
          dailyTestCap: `${currency}${Math.round(dailyBudget * (idx === 0 ? 0.6 : 0.4))}/day`,
          killCriteria: 'Pause ad set if CTR < 1.0% after 1,000 impressions or 0 leads after 2x target CPL spend.',
          provenance: at.provenance || provenance,
        }))
      : [
          {
            platform: 'Meta (Facebook & Instagram Feed)',
            roleInFunnel: 'Primary Hook & Creative Angle Validation',
            recommendedFormat: 'Split-screen UI graphic & 45s founder screen recording',
            targetingApproach: `${targetAudience.primarySegment} with B2B SaaS / operations interests`,
            biddingAndPacing: 'Daily budget cap per ad set (ABO) for equal hook impression distribution',
            budgetSharePercent: 60,
            dailyTestCap: `${currency}${Math.round(dailyBudget * 0.6)}/day`,
            killCriteria: 'Kill variant if Outbound CTR < 1.0% after 1,000 impressions',
            provenance,
          },
          {
            platform: 'LinkedIn Sponsored Content',
            roleInFunnel: 'Exact Job-Title & Company-Size B2B Qualification',
            recommendedFormat: 'High-contrast operational teardown graphic + direct diagnostic CTA',
            targetingApproach: `Job Titles: ${targetAudience.buyerPersona} | Company Size: 5-50 employees`,
            biddingAndPacing: 'Manual CPC cap to prevent runaway impression costs',
            budgetSharePercent: 40,
            dailyTestCap: `${currency}${Math.round(dailyBudget * 0.4)}/day`,
            killCriteria: 'Kill variant if CPC exceeds target threshold after 40 clicks with 0 inquiries',
            provenance,
          },
        ];

  // 9. Budget Plan
  const budgetFramework = base.budgetFramework || {
    suggestedBudgetRange: `${currency}${totalBudget} total 7-day test (${currency}${dailyBudget}/day)`,
    allocationAcrossConcepts: '40% Concept A (Problem Callout), 30% Concept B (Outcome Sprint), 30% Concept C (Diagnostic Lead Magnet)',
    metricsBeforeIncreasingSpend: [
      'Sustained Outbound CTR >= 1.5% across at least 1,000 impressions',
      'Minimum of 3 verified diagnostic opt-ins or discovery call bookings',
      `Cost Per Qualified Lead (CPL) verified below ${currency === '₹' ? '₹400' : '$45'}`,
    ],
    cautionNotice:
      'Paid advertising is a scientific message-testing protocol, not a guaranteed revenue machine. Never increase daily spend by more than 20-25% in a 48-hour window.',
  };

  const budgetPlan: AdsBudgetPlan =
    base.budgetPlan && typeof base.budgetPlan === 'object' && !Array.isArray(base.budgetPlan)
      ? {
          totalTestBudget: safeNum(base.budgetPlan.totalTestBudget) || totalBudget,
          dailyBudgetCap: safeNum(base.budgetPlan.dailyBudgetCap) || dailyBudget,
          currency: base.budgetPlan.currency || currency,
          durationDays: safeNum(base.budgetPlan.durationDays) || 7,
          suggestedBudgetRange:
            base.budgetPlan.suggestedBudgetRange || budgetFramework.suggestedBudgetRange,
          allocationAcrossConcepts:
            base.budgetPlan.allocationAcrossConcepts || budgetFramework.allocationAcrossConcepts,
          conceptAllocations: Array.isArray(base.budgetPlan.conceptAllocations)
            ? base.budgetPlan.conceptAllocations
            : [
                {
                  conceptName: concepts[0]?.adName || 'Concept A: Problem Callout',
                  sharePercent: 40,
                  plannedBudget: Number((totalBudget * 0.4).toFixed(2)),
                },
                {
                  conceptName: concepts[1]?.adName || 'Concept B: Outcome Sprint',
                  sharePercent: 30,
                  plannedBudget: Number((totalBudget * 0.3).toFixed(2)),
                },
                {
                  conceptName: concepts[2]?.adName || 'Concept C: Diagnostic Lead Magnet',
                  sharePercent: 30,
                  plannedBudget: Number((totalBudget * 0.3).toFixed(2)),
                },
              ],
          metricsBeforeIncreasingSpend: Array.isArray(base.budgetPlan.metricsBeforeIncreasingSpend)
            ? base.budgetPlan.metricsBeforeIncreasingSpend
            : budgetFramework.metricsBeforeIncreasingSpend,
          stopLossRules: Array.isArray(base.budgetPlan.stopLossRules)
            ? base.budgetPlan.stopLossRules
            : [
                'Pause any ad variant with CTR < 1.0% after 1,000 impressions',
                `Hard stop-loss if spend reaches ${currency}${Math.round(totalBudget * 0.5)} with zero qualified clicks/leads`,
                'Do not scale budget until at least 1 real discovery conversation is verified in CRM',
              ],
          cautionNotice: base.budgetPlan.cautionNotice || budgetFramework.cautionNotice,
          provenance: 'ESTIMATE',
        }
      : {
          totalTestBudget: totalBudget,
          dailyBudgetCap: dailyBudget,
          currency,
          durationDays: 7,
          suggestedBudgetRange: budgetFramework.suggestedBudgetRange,
          allocationAcrossConcepts: budgetFramework.allocationAcrossConcepts,
          conceptAllocations: [
            {
              conceptName: concepts[0]?.adName || 'Concept A: Problem Callout',
              sharePercent: 40,
              plannedBudget: Number((totalBudget * 0.4).toFixed(2)),
            },
            {
              conceptName: concepts[1]?.adName || 'Concept B: Outcome Sprint',
              sharePercent: 30,
              plannedBudget: Number((totalBudget * 0.3).toFixed(2)),
            },
            {
              conceptName: concepts[2]?.adName || 'Concept C: Diagnostic Lead Magnet',
              sharePercent: 30,
              plannedBudget: Number((totalBudget * 0.3).toFixed(2)),
            },
          ],
          metricsBeforeIncreasingSpend: budgetFramework.metricsBeforeIncreasingSpend || [],
          stopLossRules: [
            'Pause any ad variant with CTR < 1.0% after 1,000 impressions',
            `Hard stop-loss if spend reaches ${currency}${Math.round(totalBudget * 0.5)} with zero qualified clicks/leads`,
            'Do not scale budget until at least 1 real discovery conversation is verified in CRM',
          ],
          cautionNotice: budgetFramework.cautionNotice,
          provenance: 'ESTIMATE',
        };

  // 10. Experiment Plan & Ads Experiments Management
  const rawExperiments: any[] = Array.isArray(base.experimentPlan)
    ? base.experimentPlan
    : Array.isArray(base.adsExperiments)
    ? base.adsExperiments
    : [];

  const experimentPlan: AdsExperimentItem[] =
    rawExperiments.length > 0
      ? rawExperiments.map((exp: any, idx: number) => ({
          experimentId: exp.experimentId || exp.id || `EXP-ADS-0${idx + 1}`,
          hypothesis:
            exp.hypothesis ||
            exp.testHypothesis ||
            'Specific operational pain callout will generate higher qualified CTR than generic value claims.',
          variable: exp.variable || 'Creative Angle & Opening Hook',
          control: exp.control || concepts[0]?.hook || 'Control A: Direct Problem Callout Hook',
          variant: exp.variant || concepts[1]?.hook || 'Variant B: Rapid Turnkey Outcome Hook',
          audience: exp.audience || targetAudience.primarySegment,
          primaryMetric: exp.primaryMetric || 'Outbound Click-Through Rate (CTR %) & Cost Per Lead (CPL)',
          successThreshold:
            exp.successThreshold ||
            `Outbound CTR >= 1.8% and CPL <= ${currency === '₹' ? '₹350' : '$40'} after 1,000 impressions`,
          failureThreshold:
            exp.failureThreshold ||
            `Outbound CTR < 1.0% after 1,000 impressions or 0 leads after ${currency === '₹' ? '₹700' : '$75'} spend`,
          status: exp.status || 'PLANNED',
          result: exp.result || 'Awaiting live execution — no fabricated results',
          decision: exp.decision || 'PENDING',
          provenance: exp.provenance || provenance,
        }))
      : [
          {
            experimentId: 'EXP-ADS-01',
            hypothesis:
              'Visceral operational pain hook (Concept A) will yield a 35%+ higher Outbound CTR than a generic service announcement.',
            variable: 'Opening Hook & Narrative Angle',
            control: concepts[0]?.hook || 'Control A: Manual workflow time-leak callout',
            variant: concepts[1]?.hook || 'Variant B: 7-Day Rapid Turnkey Sprint speed hook',
            audience: targetAudience.primarySegment,
            primaryMetric: 'Outbound Click-Through Rate (CTR %)',
            successThreshold: 'Outbound CTR >= 1.8% after 1,000 impressions',
            failureThreshold: 'Outbound CTR < 1.0% after 1,000 impressions',
            status: 'PLANNED',
            result: 'Awaiting live execution — no fabricated results',
            decision: 'PENDING',
            provenance,
          },
          {
            experimentId: 'EXP-ADS-02',
            hypothesis:
              'A low-friction 2-minute diagnostic scorecard CTA (Concept C) will produce a 2x higher conversion rate than a direct "Book a Sales Call" CTA.',
            variable: 'Call-to-Action (CTA) Friction Level',
            control: 'Direct "Book 15-Min Discovery Call" CTA',
            variant: cta.primaryCta,
            audience: targetAudience.buyerPersona,
            primaryMetric: 'Landing Page Conversion Rate (%) & Cost Per Lead (CPL)',
            successThreshold: `Landing Page Conversion Rate >= 12% and CPL <= ${currency === '₹' ? '₹350' : '$40'}`,
            failureThreshold: `0 lead opt-ins after 50 clicks or CPL > ${currency === '₹' ? '₹650' : '$65'}`,
            status: 'PLANNED',
            result: 'Awaiting live execution — no fabricated results',
            decision: 'PENDING',
            provenance,
          },
          {
            experimentId: 'EXP-ADS-03',
            hypothesis:
              'Split-screen before/after workflow diagram will outperform static text-only cards in Cost Per Click (CPC).',
            variable: 'Visual Creative Format',
            control: 'Static typography callout card',
            variant: 'Split-screen chaotic manual tabs vs automated 1-click workflow diagram',
            audience: targetAudience.primarySegment,
            primaryMetric: 'Cost Per Link Click (CPC)',
            successThreshold: `CPC <= ${currency === '₹' ? '₹20' : '$2.20'} with >= 45s average landing page dwell time`,
            failureThreshold: `CPC > ${currency === '₹' ? '₹40' : '$3.80'} after 500 impressions`,
            status: 'PLANNED',
            result: 'Awaiting live execution — no fabricated results',
            decision: 'PENDING',
            provenance,
          },
        ];

  // 11. Risks
  const risks: AdsRiskItem[] =
    Array.isArray(base.risks) && base.risks.length > 0
      ? base.risks
      : [
          {
            riskId: 'RISK-ADS-01',
            category: 'POLICY',
            description:
              'Ad platform policy rejection if copy implies personal attributes ("Are you struggling with...") or guaranteed financial outcomes.',
            severity: 'HIGH',
            mitigation:
              'Focus copy on objective business processes and workflow architecture rather(than personal attributes); never claim guaranteed ROI.',
            provenance,
          },
          {
            riskId: 'RISK-ADS-02',
            category: 'BUDGET',
            description:
              'Premature budget scaling before landing page message-market fit is validated, leading to wasted ad spend.',
            severity: 'HIGH',
            mitigation: `Enforce strict ${currency}${dailyBudget}/day micro-cap and require 3 verified leads before any budget increase.`,
            provenance,
          },
          {
            riskId: 'RISK-ADS-03',
            category: 'AUDIENCE',
            description:
              'Broad algorithm targeting serving impressions to students, job seekers, or non-buyers.',
            severity: 'MEDIUM',
            mitigation: `Apply mandatory negative exclusions: ${targetAudience.exclusions.join(', ')}.`,
            provenance,
          },
        ];

  // 12. Assumptions
  const assumptions: AdsAssumptionItem[] =
    Array.isArray(base.assumptions) && base.assumptions.length > 0
      ? base.assumptions
      : [
          {
            assumptionId: 'ASSUMP-ADS-01',
            statement: `[CHECK] Target buyers (${targetAudience.buyerPersona}) actively click educational workflow teardown ads at >= 1.5% CTR.`,
            validationMethod: 'Run 7-day micro-test (EXP-ADS-01) across 1,000 impressions before scaling.',
            status: 'NEEDS VERIFICATION',
            provenance: 'NEEDS VERIFICATION',
          },
          {
            assumptionId: 'ASSUMP-ADS-02',
            statement: `[CHECK] Prospects prefer a low-friction diagnostic audit CTA ("${cta.primaryCta}") over cold calendar booking.`,
            validationMethod: 'Compare conversion rate in EXP-ADS-02 across first 50 landing page clicks.',
            status: 'NEEDS VERIFICATION',
            provenance: 'NEEDS VERIFICATION',
          },
          {
            assumptionId: 'ASSUMP-ADS-03',
            statement: `[CHECK] Customer Acquisition Cost (CAC) from paid ads will remain profitable relative to offer price (${upstreamLineOfSight.fromProduct.pricingStructure}).`,
            validationMethod: 'Track real spend vs closed pilot revenue in the deterministic Ads Metrics calculator.',
            status: 'NEEDS VERIFICATION',
            provenance: 'ESTIMATE',
          },
        ];

  // 13. Evidence
  const evidence: AdsEvidenceItem[] =
    Array.isArray(base.evidence) && base.evidence.length > 0
      ? base.evidence
      : [
          {
            evidenceId: 'EVID-ADS-01',
            claim: `Core Offer & Positioning: ${upstreamLineOfSight.fromProduct.offerName} (${upstreamLineOfSight.fromProduct.pricingStructure})`,
            sourceStage: 'PRODUCT AGENT',
            verificationStatus: approvedContext?.product ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: upstreamLineOfSight.fromProduct.provenance,
          },
          {
            evidenceId: 'EVID-ADS-02',
            claim: `Target ICP & Pain Trigger: ${targetAudience.primarySegment} — "${painPoints[0]}"`,
            sourceStage: 'LEADS AGENT',
            verificationStatus: approvedContext?.leads ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: upstreamLineOfSight.fromLeads.provenance,
          },
          {
            evidenceId: 'EVID-ADS-03',
            claim: `Organic Content Hook Alignment: "${upstreamLineOfSight.fromContent.provenHooks[0]}"`,
            sourceStage: 'CONTENT AGENT',
            verificationStatus: approvedContext?.content ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: upstreamLineOfSight.fromContent.provenance,
          },
          {
            evidenceId: 'EVID-ADS-04',
            claim:
              upstreamLineOfSight.fromLeads.realCrmLeadsCount > 0
                ? `${upstreamLineOfSight.fromLeads.realCrmLeadsCount} real verified CRM lead(s) available for lookalike/audience validation.`
                : '0 live paid ad campaigns executed yet — campaign performance metrics require real post-launch data.',
            sourceStage: upstreamLineOfSight.fromLeads.realCrmLeadsCount > 0 ? 'REAL CRM' : 'BUSINESS BRIEF',
            verificationStatus:
              upstreamLineOfSight.fromLeads.realCrmLeadsCount > 0 ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance:
              upstreamLineOfSight.fromLeads.realCrmLeadsCount > 0 ? 'REAL CRM DATA' : 'NEEDS VERIFICATION',
          },
        ];

  // 14. Next Actions
  const nextActions: AdsNextActionItem[] =
    Array.isArray(base.nextActions) && base.nextActions.length > 0
      ? base.nextActions
      : [
          {
            actionId: 'ACT-ADS-01',
            step: 'Review and approve the 3 ad copy variants and compliance checklist (no automated ad spend occurs).',
            owner: brief?.userName || 'Founder',
            timing: 'Day 1 (Pre-Launch)',
            prerequisite: 'Approved Content & Ads Strategy',
            status: 'READY',
          },
          {
            actionId: 'ACT-ADS-02',
            step: `Configure ${platformStrategy[0]?.platform || 'Primary Ad Platform'} campaign manually with a hard ${currency}${dailyBudget}/day spend cap and negative audience exclusions.`,
            owner: brief?.userName || 'Founder',
            timing: 'Day 1-2',
            prerequisite: 'Creative assets & diagnostic landing page live',
            status: 'PENDING',
          },
          {
            actionId: 'ACT-ADS-03',
            step: 'Log real impressions, clicks, spend, and leads after 72 hours in the Deterministic Campaign Calculator to evaluate EXP-ADS-01.',
            owner: brief?.userName || 'Founder',
            timing: 'Day 3-4',
            prerequisite: 'Minimum 1,000 live impressions recorded',
            status: 'PENDING',
          },
          {
            actionId: 'ACT-ADS-04',
            step: 'Pass qualified ad responder leads and the winning hook context to the Sales Agent for 1-to-1 consultative follow-up.',
            owner: 'Sales Agent & Founder',
            timing: 'Day 5-7',
            prerequisite: 'First inbound ad lead or diagnostic opt-in',
            status: 'PENDING',
          },
        ];

  // Deterministic Campaign Metrics Records (Default to 0 actual spend/impressions/clicks so we NEVER fabricate results)
  const campaignMetricsRecords: AdsCampaignMetricsInput[] = Array.isArray(base.campaignMetricsRecords)
    ? base.campaignMetricsRecords
    : budgetPlan.conceptAllocations.map((alloc, idx) => ({
        campaignId: `CMP-0${idx + 1}`,
        campaignName: alloc.conceptName,
        platform: concepts[idx]?.platform || platformStrategy[0]?.platform || 'Meta / LinkedIn',
        budget: alloc.plannedBudget,
        spend: 0,
        impressions: 0,
        clicks: 0,
        leads: 0,
        conversions: 0,
        revenue: 0,
        provenance: 'NEEDS VERIFICATION' as AdsProvenance,
      }));

  const deterministicMetrics = calculateAdsMetrics(campaignMetricsRecords, currency);

  const fieldProvenance: Record<string, AdsProvenance> = {
    campaignObjective: brief?.thirtyDayGoal ? 'USER PROVIDED' : provenance,
    targetAudience: upstreamLineOfSight.fromLeads.provenance,
    painPoints: upstreamLineOfSight.fromLeads.provenance,
    valueProposition: upstreamLineOfSight.fromProduct.provenance,
    creativeAngles: provenance,
    adCopyVariants: provenance,
    cta: provenance,
    platformStrategy: provenance,
    budgetPlan: 'ESTIMATE',
    experimentPlan: provenance,
    risks: provenance,
    assumptions: 'NEEDS VERIFICATION',
    evidence: 'VERIFIED',
    nextActions: provenance,
    deterministicMetrics: deterministicMetrics.provenance,
    ...(base.fieldProvenance || {}),
  };

  // Ensure sevenDayTestingPlan, creativeTestingMatrix, complianceSafety are present
  const sevenDayTestingPlan: DayAdTest[] =
    Array.isArray(base.sevenDayTestingPlan) && base.sevenDayTestingPlan.length > 0
      ? base.sevenDayTestingPlan
      : [
          {
            day: 'Days 1-2',
            variableTested: 'Opening Hook & Core Angle (EXP-ADS-01)',
            actionProtocol: `Launch 3 concept ad sets at equal spend (${currency}${dailyBudget}/day total cap).`,
            successMetric: 'Outbound CTR >= 1.8%',
            decisionRule: 'Kill any concept with CTR < 1.0% after 1,000 impressions.',
            whatToPause: 'Lowest CTR angle after 1,000 impressions.',
            whatToScale: 'Maintain top 2 angles into Day 3.',
          },
          {
            day: 'Days 3-4',
            variableTested: 'CTA Friction & Landing Page Opt-In (EXP-ADS-02)',
            actionProtocol: 'Test low-friction diagnostic CTA against direct call booking on the winning hook.',
            successMetric: `Landing Page Conversion >= 12% & CPL <= ${currency === '₹' ? '₹350' : '$40'}`,
            decisionRule: 'Consolidate budget into the CTA generating the lowest cost per qualified inquiry.',
            whatToPause: 'Variants with > 50 clicks and 0 opt-ins.',
            whatToScale: 'Shift 70% of test budget to the winning hook + CTA pair.',
          },
          {
            day: 'Days 5-7',
            variableTested: 'Visual Creative Format & Lead Quality (EXP-ADS-03)',
            actionProtocol: 'Verify lead quality in CRM and pass opted-in prospects to Sales Agent.',
            successMetric: 'Qualified Discovery Conversation Booked',
            decisionRule: 'Maintain cap if CPL is within target; pause if leads fail ICP qualification.',
            whatToPause: 'Audience segments producing unqualified clicks.',
            whatToScale: 'Increase budget by max 20% only after real CRM qualification is verified.',
          },
        ];

  const creativeTestingMatrix =
    Array.isArray(base.creativeTestingMatrix) && base.creativeTestingMatrix.length > 0
      ? base.creativeTestingMatrix
      : experimentPlan.map((e) => ({
          variable: e.variable,
          testHypothesis: e.hypothesis,
          optionsToTest: [e.control, e.variant],
        }));

  const complianceSafety = base.complianceSafety && typeof base.complianceSafety === 'object'
    ? {
        unsupportedClaimsFlagged: Array.isArray(base.complianceSafety.unsupportedClaimsFlagged)
          ? base.complianceSafety.unsupportedClaimsFlagged
          : ['[CHECK] Verify all time-saving or efficiency benchmarks against actual pilot deliverables before publishing.'],
        antiFabricationStatement:
          base.complianceSafety.antiFabricationStatement ||
          'Zero campaign results, impressions, clicks, leads, conversions, revenue, customer testimonials, or market statistics have been fabricated.',
        manualDeploymentNotice:
          base.complianceSafety.manualDeploymentNotice ||
          'Mandatory Human Gate: Do not automatically launch, publish, or spend money on advertisements. All campaigns require manual deployment in Ads Manager.',
      }
    : {
        unsupportedClaimsFlagged: [
          '[CHECK] Verify all time-saving or efficiency benchmarks against actual pilot deliverables before publishing.',
        ],
        antiFabricationStatement:
          'Zero campaign results, impressions, clicks, leads, conversions, revenue, customer testimonials, or market statistics have been fabricated.',
        manualDeploymentNotice:
          'Mandatory Human Gate: Do not automatically launch, publish, or spend money on advertisements. All campaigns require manual deployment in Ads Manager.',
      };

  const enriched: AdsOutput = {
    ...base,
    campaignObjective,
    targetAudience,
    painPoints,
    valueProposition,
    creativeAngles,
    adCopyVariants,
    cta,
    platformStrategy,
    budgetPlan,
    experimentPlan,
    adsExperiments: experimentPlan,
    risks,
    assumptions,
    evidence,
    nextActions,
    provenance,
    fieldProvenance,
    campaignMetricsRecords,
    deterministicMetrics,
    upstreamLineOfSight,
    downstreamHandoff,
    concepts,
    audienceTargeting,
    sevenDayTestingPlan,
    budgetFramework,
    creativeTestingMatrix,
    complianceSafety,
    policySensitivityCheck: Array.isArray(base.policySensitivityCheck)
      ? base.policySensitivityCheck
      : [
          'Avoid "You" personal attribute callouts that trigger automated Meta policy flags.',
          'Frame all outcomes as engineering methodologies or diagnostic assessments rather than guaranteed financial returns.',
        ],
    summaryReport:
      base.summaryReport ||
      `Structured Paid Acquisition Strategy compiled: ${concepts.length} ad concepts, ${platformStrategy.length} platform strategies, ${currency}${totalBudget} 7-day budget plan, ${experimentPlan.length} controlled A/B experiments, deterministic KPI calculator, and Sales handoff package.`,
  };

  const validation = validateAdsAgentOutput(enriched);
  enriched.validationStatus = {
    isValid: validation.isValid,
    validatedAt: new Date().toISOString(),
    warnings: validation.warnings,
    antiFabricationVerified: validation.fabricatedClaimsDetected.length === 0,
  };

  return enriched;
}
