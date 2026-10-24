import {
  LeadItem,
  SalesOutput,
  SalesProvenance,
  SalesReadinessState,
  SalesDealStage,
  SalesFollowUpState,
  SalesObjectionItem,
  SalesRiskItem,
  SalesEvidenceItem,
  SalesAssumptionItem,
  SalesCalculatedMetrics,
  SalesUpstreamLineOfSight,
  SalesDownstreamHandoff,
} from '../types';

export const VALID_SALES_PROVENANCES: SalesProvenance[] = [
  'REAL DATA',
  'USER ENTERED',
  'IMPORTED',
  'AI GENERATED',
  'VERIFIED',
  'NEEDS VERIFICATION',
  'DEMO DATA',
  'DETERMINISTIC FALLBACK',
];

export const VALID_SALES_READINESS_STATES: SalesReadinessState[] = [
  'READY',
  'NEEDS RESEARCH',
  'INSUFFICIENT CONTEXT',
  'NOT READY',
];

export const VALID_SALES_DEAL_STAGES: SalesDealStage[] = [
  'NEW',
  'QUALIFIED',
  'DISCOVERY',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
  'LOST',
];

export const VALID_SALES_FOLLOW_UP_STATES: SalesFollowUpState[] = [
  'DUE TODAY',
  'OVERDUE',
  'UPCOMING',
  'RESPONSE RECEIVED',
  'NO FOLLOW-UP',
];

export type SalesFailureMode =
  | 'RATE_LIMIT'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'
  | 'VALIDATION_FAILURE'
  | 'INSUFFICIENT_DATA';

export interface SalesValidationResult {
  isValid: boolean;
  missingFields: string[];
  errors: string[];
  warnings: string[];
  hallucinationsDetected: string[];
}

function isNonEmptyStr(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0 && !val.includes('[NEEDS');
}

/**
 * 1. Deterministic Sales Readiness State Machine:
 * Returns READY | NEEDS RESEARCH | INSUFFICIENT CONTEXT | NOT READY
 */
export function determineSalesReadiness(
  lead?: Partial<LeadItem> | null
): {
  state: SalesReadinessState;
  reason: string;
  missingFields: string[];
} {
  if (!lead || typeof lead !== 'object') {
    return {
      state: 'NOT READY',
      reason: 'No target lead supplied. Select or add a real prospect in the CRM before initiating outreach.',
      missingFields: ['name', 'company', 'contactChannel', 'painPoint'],
    };
  }

  const rawStatus = String(lead.status || '').toUpperCase();
  const rawQual = String(lead.qualificationStatus || '').toUpperCase();
  const rawStage = String(lead.salesStage || '').toUpperCase();

  if (
    rawStatus === 'DISQUALIFIED' ||
    rawStatus === 'DO_NOT_CONTACT' ||
    rawStatus === 'NOT INTERESTED' ||
    rawStatus === 'CLOSED_LOST' ||
    rawStage === 'LOST' ||
    rawQual === 'UNVERIFIED'
  ) {
    return {
      state: 'NOT READY',
      reason: 'Prospect is disqualified, unverified, or marked Closed-Lost / Do-Not-Contact.',
      missingFields: [],
    };
  }

  const hasName = isNonEmptyStr(lead.name) || isNonEmptyStr(lead.contactName);
  const hasCompany = isNonEmptyStr(lead.company) || isNonEmptyStr(lead.business);
  const hasChannel =
    isNonEmptyStr(lead.email) ||
    isNonEmptyStr(lead.linkedin) ||
    isNonEmptyStr(lead.bestContactChannel) ||
    isNonEmptyStr(lead.website) ||
    isNonEmptyStr(lead.phone);
  const hasPainOrTrigger =
    isNonEmptyStr(lead.painPoint) ||
    isNonEmptyStr(lead.painSignal) ||
    isNonEmptyStr(lead.personalDetail) ||
    isNonEmptyStr(lead.triggerSignal) ||
    isNonEmptyStr(lead.whyTheyFit);

  const missingFields: string[] = [];
  if (!hasName) missingFields.push('contactName');
  if (!hasCompany) missingFields.push('company');
  if (!hasChannel) missingFields.push('contactChannel');
  if (!hasPainOrTrigger) missingFields.push('painPointOrTrigger');

  if (!hasName && !hasCompany) {
    return {
      state: 'NOT READY',
      reason: 'Lead record is missing both contact name and company name.',
      missingFields,
    };
  }

  if (rawQual === 'INSUFFICIENT DATA' || (!hasChannel && !hasPainOrTrigger) || (!hasName || !hasCompany)) {
    return {
      state: 'INSUFFICIENT CONTEXT',
      reason: `Insufficient context to personalize outreach (missing: ${missingFields.join(', ') || 'verified qualification data'}).`,
      missingFields,
    };
  }

  if (rawQual === 'PARTIALLY VERIFIED' || !hasPainOrTrigger || !hasChannel) {
    return {
      state: 'NEEDS RESEARCH',
      reason:
        'Lead identity is known, but observable pain signal, trigger event, or direct contact channel requires verification before sending outreach.',
      missingFields,
    };
  }

  return {
    state: 'READY',
    reason:
      'Verified contact identity, reachable channel, and observable business pain/trigger confirmed.',
    missingFields: [],
  };
}

/**
 * 2. Deterministic Deal Stage State Machine:
 * Returns NEW | QUALIFIED | DISCOVERY | PROPOSAL | NEGOTIATION | WON | LOST
 */
export function determineDealStage(lead?: Partial<LeadItem> | null): SalesDealStage {
  if (!lead || typeof lead !== 'object') return 'NEW';

  const stageStr = String(lead.salesStage || '').toUpperCase();
  const statusStr = String(lead.status || '').toUpperCase();
  const qualStr = String(lead.qualificationStatus || '').toUpperCase();

  // Check explicit canonical deal stage first
  if (VALID_SALES_DEAL_STAGES.includes(stageStr as SalesDealStage)) {
    return stageStr as SalesDealStage;
  }

  if (
    statusStr === 'CONVERTED' ||
    statusStr === 'CLOSED_WON' ||
    statusStr === 'WON' ||
    /\bWON\b/i.test(stageStr)
  ) {
    return 'WON';
  }

  if (
    statusStr === 'DISQUALIFIED' ||
    statusStr === 'NOT INTERESTED' ||
    statusStr === 'CLOSED_LOST' ||
    statusStr === 'LOST' ||
    /\b(LOST|DISQUALIFIED)\b/i.test(stageStr)
  ) {
    return 'LOST';
  }

  if (/\b(NEGOTIAT|CONTRACT|CLOSING|REDLINE)\b/i.test(stageStr)) {
    return 'NEGOTIATION';
  }

  if (/\b(PROPOSAL|QUOTED|SCOPE SENT|PRICING)\b/i.test(stageStr)) {
    return 'PROPOSAL';
  }

  if (
    statusStr === 'REPLIED' ||
    /\b(DISCOVERY|MEETING|CALL|DEMO|AUDIT|DIAGNOSTIC)\b/i.test(stageStr)
  ) {
    return 'DISCOVERY';
  }

  if (
    statusStr === 'QUALIFIED' ||
    statusStr === 'CONTACTED' ||
    qualStr === 'VERIFIED' ||
    /\bQUALIFIED\b/i.test(stageStr)
  ) {
    return 'QUALIFIED';
  }

  return 'NEW';
}

/**
 * 3. Deterministic Follow-Up State Machine:
 * Returns DUE TODAY | OVERDUE | UPCOMING | RESPONSE RECEIVED | NO FOLLOW-UP
 */
export function determineFollowUpState(
  lead?: Partial<LeadItem> | null,
  referenceDateStr?: string
): SalesFollowUpState {
  if (!lead || typeof lead !== 'object') return 'NO FOLLOW-UP';

  const statusStr = String(lead.status || '').toUpperCase();
  const stageStr = String(lead.salesStage || '').toUpperCase();
  const followUpStageStr = String(lead.followUpStage || '').toUpperCase();

  if (
    statusStr === 'REPLIED' ||
    /\b(REPLIED|RESPONSE RECEIVED)\b/i.test(followUpStageStr) ||
    /\bRESPONSE RECEIVED\b/i.test(stageStr)
  ) {
    return 'RESPONSE RECEIVED';
  }

  if (
    statusStr === 'CONVERTED' ||
    statusStr === 'CLOSED_WON' ||
    statusStr === 'DISQUALIFIED' ||
    statusStr === 'NOT INTERESTED' ||
    statusStr === 'CLOSED_LOST' ||
    stageStr === 'WON' ||
    stageStr === 'LOST'
  ) {
    return 'NO FOLLOW-UP';
  }

  const rawDate = (lead.nextFollowUp || lead.followUpDate || '').trim();
  if (!rawDate || !/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
    return 'NO FOLLOW-UP';
  }

  const dateOnly = rawDate.slice(0, 10);
  const today = (referenceDateStr || new Date().toISOString()).slice(0, 10);

  if (dateOnly === today) return 'DUE TODAY';
  if (dateOnly < today) return 'OVERDUE';
  return 'UPCOMING';
}

/**
 * 4. Maps a LeadItem's provenance to the canonical SalesProvenance
 */
export function resolveLeadSalesProvenance(
  lead?: Partial<LeadItem> | null,
  fallbackProvenance: SalesProvenance = 'DETERMINISTIC FALLBACK'
): SalesProvenance {
  if (!lead) return 'NEEDS VERIFICATION';
  if (lead.isDemo || lead.provenance === 'DEMO DATA' || lead.dataSource === 'DEMO DATA') {
    return 'DEMO DATA';
  }
  if (lead.provenance === 'IMPORTED' || lead.dataSource === 'IMPORTED') {
    return 'IMPORTED';
  }
  if (lead.provenance === 'USER ENTERED' || lead.dataSource === 'USER PROVIDED') {
    return 'USER ENTERED';
  }
  if (lead.provenance === 'REAL DATA') {
    return 'REAL DATA';
  }
  if (lead.provenance === 'VERIFIED' || lead.qualificationStatus === 'VERIFIED') {
    return 'VERIFIED';
  }
  if (lead.provenance === 'NEEDS VERIFICATION' || lead.dataSource === 'NEEDS VERIFICATION') {
    return 'NEEDS VERIFICATION';
  }
  return fallbackProvenance;
}

/**
 * 5. Deterministic Sales Metrics Calculator:
 * Calculates Leads, Qualified Leads, Opportunities, Conversion Rate, Pipeline Value,
 * Won Deals, Lost Deals, and Average Deal Value exclusively from real CRM records.
 * Returns "N/A" when sufficient real data does not exist.
 */
export function calculateSalesMetrics(
  leadsInput?: Array<Partial<LeadItem> & { dealValue?: number }> | null,
  options?: { includeDemo?: boolean; currency?: string }
): SalesCalculatedMetrics {
  const currency = options?.currency || '$';
  const rawList = Array.isArray(leadsInput) ? leadsInput : [];

  const filteredLeads = options?.includeDemo
    ? rawList
    : rawList.filter(
        (l) =>
          l &&
          typeof l === 'object' &&
          !l.isDemo &&
          l.provenance !== 'DEMO DATA' &&
          l.dataSource !== 'DEMO DATA'
      );

  if (filteredLeads.length === 0) {
    return {
      leads: 0,
      qualifiedLeads: 0,
      opportunities: 0,
      conversionRate: null,
      pipelineValue: null,
      wonDeals: 0,
      lostDeals: 0,
      averageDealValue: null,
      hasSufficientData: false,
      status: 'INSUFFICIENT_DATA',
      provenance: 'NEEDS VERIFICATION',
      display: {
        leads: 'N/A',
        qualifiedLeads: 'N/A',
        opportunities: 'N/A',
        conversionRate: 'N/A',
        pipelineValue: 'N/A',
        wonDeals: 'N/A',
        lostDeals: 'N/A',
        averageDealValue: 'N/A',
      },
    };
  }

  let qualifiedLeads = 0;
  let opportunities = 0;
  let wonDeals = 0;
  let lostDeals = 0;
  let totalPipelineValue = 0;
  let totalWonValue = 0;
  let countDealsWithValue = 0;
  let countWonWithValue = 0;

  for (const lead of filteredLeads) {
    const stage = determineDealStage(lead);
    const qualStatus = String(lead.qualificationStatus || '').toUpperCase();

    if (stage !== 'NEW' && stage !== 'LOST') {
      qualifiedLeads += 1;
    } else if (qualStatus === 'VERIFIED') {
      qualifiedLeads += 1;
    }

    if (['DISCOVERY', 'PROPOSAL', 'NEGOTIATION', 'WON'].includes(stage)) {
      opportunities += 1;
    }

    if (stage === 'WON') {
      wonDeals += 1;
    } else if (stage === 'LOST') {
      lostDeals += 1;
    }

    const dealVal =
      typeof lead.dealValue === 'number' && Number.isFinite(lead.dealValue) && lead.dealValue > 0
        ? lead.dealValue
        : 0;

    if (dealVal > 0 && stage !== 'LOST') {
      totalPipelineValue += dealVal;
      countDealsWithValue += 1;
      if (stage === 'WON') {
        totalWonValue += dealVal;
        countWonWithValue += 1;
      }
    }
  }

  const leadsCount = filteredLeads.length;
  const conversionRate =
    leadsCount > 0 ? Number(((wonDeals / leadsCount) * 100).toFixed(2)) : null;

  const pipelineValue =
    countDealsWithValue > 0 ? Number(totalPipelineValue.toFixed(2)) : null;

  const averageDealValue =
    countWonWithValue > 0
      ? Number((totalWonValue / countWonWithValue).toFixed(2))
      : countDealsWithValue > 0
      ? Number((totalPipelineValue / countDealsWithValue).toFixed(2))
      : null;

  const provenance: SalesProvenance = options?.includeDemo ? 'DEMO DATA' : 'REAL DATA';

  return {
    leads: leadsCount,
    qualifiedLeads,
    opportunities,
    conversionRate,
    pipelineValue,
    wonDeals,
    lostDeals,
    averageDealValue,
    hasSufficientData: true,
    status: 'VERIFIED_METRICS',
    provenance,
    display: {
      leads: String(leadsCount),
      qualifiedLeads: String(qualifiedLeads),
      opportunities: String(opportunities),
      conversionRate: conversionRate !== null ? `${conversionRate.toFixed(2)}%` : 'N/A',
      pipelineValue:
        pipelineValue !== null ? `${currency}${pipelineValue.toLocaleString()}` : 'N/A',
      wonDeals: String(wonDeals),
      lostDeals: String(lostDeals),
      averageDealValue:
        averageDealValue !== null ? `${currency}${averageDealValue.toLocaleString()}` : 'N/A',
    },
  };
}

/**
 * 6. Anti-Fabrication & Hallucination Detector for Sales Agent Outputs:
 * Detects fabricated customer identities, unrecorded calls/meetings/emails,
 * fake purchase intent, or hallucinated deal values/conversions.
 */
export function detectHallucinatedSalesClaims(
  raw: any,
  lead?: Partial<LeadItem> | null
): string[] {
  const hallucinations: string[] = [];
  if (!raw || typeof raw !== 'object') return hallucinations;

  const serialized = JSON.stringify(raw);

  // Check for fabricated prior meetings, Zoom calls, or verbal purchase confirmations when lead hasn't had a meeting
  const hasPriorMeetingOrReply =
    lead &&
    (String(lead.status || '').toUpperCase() === 'REPLIED' ||
      String(lead.status || '').toUpperCase() === 'CONVERTED' ||
      Boolean(lead.lastContact));

  if (!hasPriorMeetingOrReply) {
    if (
      /\b(great speaking with you on our call|during our zoom meeting yesterday|per your verbal confirmation to purchase|thank you for signing the contract)\b/i.test(
        serialized
      )
    ) {
      hallucinations.push(
        'Hallucinated prior call, meeting, or purchase confirmation not present in CRM lead record'
      );
    }
  }

  // Check if lead is missing, yet output claims REAL DATA provenance or invents a specific verified person
  const hasRealLeadIdentity =
    lead && (isNonEmptyStr(lead.name) || isNonEmptyStr(lead.contactName) || isNonEmptyStr(lead.company) || isNonEmptyStr(lead.business));

  if (!hasRealLeadIdentity) {
    if (raw.provenance === 'REAL DATA' || raw.salesReadiness === 'READY') {
      hallucinations.push(
        'Hallucinated REAL DATA provenance or READY state when no lead information was provided'
      );
    }
    const ctxName = raw.buyerPersonaContext?.contactName || raw.leadQualificationSummary?.leadName || '';
    if (
      typeof ctxName === 'string' &&
      ctxName.trim().length > 0 &&
      !ctxName.includes('[') &&
      !/target|prospect|unspecified|needs|unknown/i.test(ctxName)
    ) {
      hallucinations.push(
        `Hallucinated customer name "${ctxName}" when no lead information was supplied`
      );
    }
  } else if (lead) {
    // Lead is provided: verify output does not substitute a completely different person's name
    const actualName = (lead.name || lead.contactName || '').trim();
    const reportedName = (
      raw.leadQualificationSummary?.leadName ||
      raw.buyerPersonaContext?.contactName ||
      ''
    ).trim();
    if (
      actualName &&
      reportedName &&
      !reportedName.includes('[') &&
      actualName.toLowerCase() !== reportedName.toLowerCase() &&
      !reportedName.toLowerCase().includes(actualName.toLowerCase().split(' ')[0])
    ) {
      hallucinations.push(
        `Hallucinated customer identity "${reportedName}" does not match supplied CRM lead "${actualName}"`
      );
    }
  }

  // Check for fabricated dealStage = WON when lead is not won
  const expectedStage = determineDealStage(lead);
  if (raw.dealStage === 'WON' && expectedStage !== 'WON') {
    hallucinations.push(
      'Hallucinated WON deal stage when CRM lead has not converted'
    );
  }

  // Check for fabricated metrics (pipelineValue or wonDeals > 0 without real CRM data)
  if (raw.deterministicMetrics && typeof raw.deterministicMetrics === 'object') {
    const dm = raw.deterministicMetrics;
    if (
      !hasRealLeadIdentity &&
      ((typeof dm.wonDeals === 'number' && dm.wonDeals > 0) ||
        (typeof dm.pipelineValue === 'number' && dm.pipelineValue > 0))
    ) {
      hallucinations.push(
        'Hallucinated sales pipeline value or won deals when no real CRM data exists'
      );
    }
  }

  return hallucinations;
}

/**
 * 7. Validates a SalesOutput payload against all 15 required Sales Intelligence sections,
 * deterministic enums, and anti-hallucination rules.
 */
export function validateSalesAgentOutput(
  raw: any,
  lead?: Partial<LeadItem> | null
): SalesValidationResult {
  const missingFields: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      isValid: false,
      missingFields: ['root'],
      errors: ['Sales Agent output must be a non-null JSON object'],
      warnings: [],
      hallucinationsDetected: [],
    };
  }

  const requiredObjectFields = [
    'leadQualificationSummary',
    'buyerPersonaContext',
    'objectionAnalysis',
    'followUpStrategy',
    'nextBestAction',
  ];

  for (const field of requiredObjectFields) {
    if (!raw[field] || typeof raw[field] !== 'object' || Array.isArray(raw[field])) {
      missingFields.push(field);
    }
  }

  if (
    typeof raw.productValueProposition !== 'string' ||
    raw.productValueProposition.trim().length === 0
  ) {
    missingFields.push('productValueProposition');
  }

  const requiredArrayFields = [
    'leadPainPoints',
    'objectionResponses',
    'discoveryQuestions',
    'salesTalkingPoints',
    'risks',
    'evidence',
    'assumptions',
  ];

  for (const arrField of requiredArrayFields) {
    if (!Array.isArray(raw[arrField]) || raw[arrField].length === 0) {
      missingFields.push(arrField);
    }
  }

  if (!raw.dealStage || !VALID_SALES_DEAL_STAGES.includes(raw.dealStage)) {
    missingFields.push('dealStage');
  }

  if (!raw.salesReadiness || !VALID_SALES_READINESS_STATES.includes(raw.salesReadiness)) {
    missingFields.push('salesReadiness');
  }

  // Validate structured objection items
  if (Array.isArray(raw.objectionResponses)) {
    for (let i = 0; i < raw.objectionResponses.length; i++) {
      const obj = raw.objectionResponses[i];
      if (
        !obj ||
        !obj.objection ||
        !obj.evidence ||
        !obj.recommendedResponse ||
        !obj.followUpQuestion ||
        !obj.confidence ||
        !obj.verificationStatus
      ) {
        errors.push(
          `Objection response at index ${i} is missing required structured fields (objection, evidence, recommendedResponse, followUpQuestion, confidence, verificationStatus)`
        );
      }
    }
  }

  if (raw.provenance && !VALID_SALES_PROVENANCES.includes(raw.provenance)) {
    errors.push(`Invalid Sales provenance: ${String(raw.provenance)}`);
  }

  const hallucinationsDetected = detectHallucinatedSalesClaims(raw, lead);
  if (hallucinationsDetected.length > 0) {
    errors.push(...hallucinationsDetected);
  }

  if (missingFields.length > 0) {
    errors.push(`Missing required Sales Intelligence fields: ${missingFields.join(', ')}`);
  }

  return {
    isValid: missingFields.length === 0 && errors.length === 0,
    missingFields,
    errors,
    warnings,
    hallucinationsDetected,
  };
}

/**
 * 8. Classifies Gemini or validation errors into the 6 canonical Sales failure modes:
 * RATE_LIMIT, TIMEOUT, NETWORK_ERROR, INVALID_RESPONSE, VALIDATION_FAILURE, INSUFFICIENT_DATA
 */
export function classifySalesFailure(error: unknown): {
  mode: SalesFailureMode;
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
      reason: `Gemini API request timed out: ${msg}`,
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
      reason: `Network error calling Gemini API: ${msg}`,
    };
  }

  if (
    lower.includes('insufficient data') ||
    lower.includes('insufficient_data') ||
    lower.includes('missing lead') ||
    lower.includes('no target lead')
  ) {
    return {
      mode: 'INSUFFICIENT_DATA',
      reason: `Insufficient lead or upstream context data: ${msg}`,
    };
  }

  if (
    lower.includes('validation') ||
    lower.includes('missing required sales') ||
    lower.includes('hallucinat') ||
    lower.includes('fabricated')
  ) {
    return {
      mode: 'VALIDATION_FAILURE',
      reason: `Sales output validation failure: ${msg}`,
    };
  }

  return {
    mode: 'INVALID_RESPONSE',
    reason: `Invalid or malformed response from model: ${msg}`,
  };
}

/**
 * Verifies the Approval Gate for the Sales stage:
 * - Sales Agent requires approved Ads (or Content & Ads) upstream stage
 * - Operations Agent requires approved Sales stage
 */
export function verifySalesApprovalGate(
  approvals: Record<string, { status?: string } | undefined> = {},
  salesOutput?: SalesOutput | null,
  lead?: Partial<LeadItem> | null
): {
  canRunSales: boolean;
  upstreamBlockedReason: string | null;
  canApproveSales: boolean;
  canRunOperations: boolean;
  approvalChecklist: {
    upstreamAdsApproved: boolean;
    structuredIntelligenceComplete: boolean;
    provenanceTagged: boolean;
    objectionsStructured: boolean;
    noHallucinatedClaims: boolean;
    operationsHandoffReady: boolean;
  };
  blockingIssues: string[];
} {
  const adsApproved = approvals.ads?.status === 'approved';
  const productApproved = approvals.product?.status === 'approved';
  const leadsApproved = approvals.leads?.status === 'approved';

  const canRunSales = Boolean(adsApproved && productApproved && leadsApproved);
  let upstreamBlockedReason: string | null = null;
  if (!productApproved) {
    upstreamBlockedReason = 'Product stage must be approved before running Sales Agent.';
  } else if (!leadsApproved) {
    upstreamBlockedReason = 'Leads stage must be approved before running Sales Agent.';
  } else if (!adsApproved) {
    upstreamBlockedReason = 'Ads stage must be approved before running Sales Agent.';
  }

  if (!salesOutput) {
    return {
      canRunSales,
      upstreamBlockedReason,
      canApproveSales: false,
      canRunOperations: false,
      approvalChecklist: {
        upstreamAdsApproved: canRunSales,
        structuredIntelligenceComplete: false,
        provenanceTagged: false,
        objectionsStructured: false,
        noHallucinatedClaims: true,
        operationsHandoffReady: false,
      },
      blockingIssues: upstreamBlockedReason
        ? [upstreamBlockedReason]
        : ['Sales Agent output has not been generated yet.'],
    };
  }

  const validation = validateSalesAgentOutput(salesOutput, lead);
  const provenanceTagged = Boolean(
    salesOutput.provenance && VALID_SALES_PROVENANCES.includes(salesOutput.provenance)
  );
  const objectionsStructured = Boolean(
    Array.isArray(salesOutput.objectionResponses) &&
      salesOutput.objectionResponses.length > 0 &&
      salesOutput.objectionResponses.every(
        (o) =>
          o.objection &&
          o.evidence &&
          o.recommendedResponse &&
          o.followUpQuestion &&
          o.confidence &&
          o.verificationStatus
      )
  );
  const noHallucinatedClaims = validation.hallucinationsDetected.length === 0;
  const operationsHandoffReady = Boolean(
    salesOutput.downstreamHandoff?.forOperations &&
      Array.isArray(salesOutput.downstreamHandoff.forOperations.immediateSalesTasks) &&
      salesOutput.downstreamHandoff.forOperations.immediateSalesTasks.length > 0
  );

  const blockingIssues: string[] = [];
  if (!canRunSales && upstreamBlockedReason) blockingIssues.push(upstreamBlockedReason);
  if (!validation.isValid) blockingIssues.push(...validation.errors);
  if (!provenanceTagged) blockingIssues.push('Missing valid Sales provenance tag.');
  if (!objectionsStructured) blockingIssues.push('Missing structured objection responses.');
  if (!operationsHandoffReady) blockingIssues.push('Missing Sales -> Operations handoff package.');

  const canApproveSales =
    canRunSales &&
    validation.isValid &&
    provenanceTagged &&
    objectionsStructured &&
    noHallucinatedClaims &&
    operationsHandoffReady;

  const canRunOperations = canApproveSales && approvals.sales?.status === 'approved';

  return {
    canRunSales,
    upstreamBlockedReason,
    canApproveSales,
    canRunOperations,
    approvalChecklist: {
      upstreamAdsApproved: canRunSales,
      structuredIntelligenceComplete: validation.missingFields.length === 0,
      provenanceTagged,
      objectionsStructured,
      noHallucinatedClaims,
      operationsHandoffReady,
    },
    blockingIssues,
  };
}

/**
 * 9. Builds Cross-Agent Handoffs for the Sales Agent:
 * - Upstream: Product -> Sales, Leads -> Sales, Ads -> Sales
 * - Downstream: Sales -> Operations
 */
export function buildSalesCrossAgentHandoffs(
  brief: any,
  approvedContext: any,
  lead: Partial<LeadItem> | null | undefined,
  dealStage: SalesDealStage,
  salesReadiness: SalesReadinessState,
  followUpState: SalesFollowUpState,
  provenance: SalesProvenance
): {
  upstreamLineOfSight: SalesUpstreamLineOfSight;
  downstreamHandoff: SalesDownstreamHandoff;
} {
  const product = approvedContext?.product || {};
  const leads = approvedContext?.leads || {};
  const ads = approvedContext?.ads || {};

  const offer = product.recommendedOffer || {};
  const productForSales = product.handoffs?.forSales || {};
  const leadsForSales = leads.downstreamHandoffs?.forSales || {};
  const adsForSales = ads.downstreamHandoff?.forSales || {};

  const offerName =
    offer.name ||
    ads.upstreamLineOfSight?.fromProduct?.offerName ||
    brief?.whatISell ||
    'Turnkey Implementation Sprint';

  const valueProposition =
    product.vision?.valueProposition ||
    offer.offerPositioning ||
    ads.valueProposition ||
    `Deliver ${offerName} with rapid time-to-value and zero long-term lock-in.`;

  const pricingStructure =
    offer.targetPriceRange ||
    offer.price ||
    product.tiers?.[0]?.price ||
    'Flat pilot investment [NEEDS VERIFICATION]';

  const leadProvenance = resolveLeadSalesProvenance(lead, provenance);
  const hasRealLead = Boolean(
    lead && (isNonEmptyStr(lead.name) || isNonEmptyStr(lead.contactName) || isNonEmptyStr(lead.company) || isNonEmptyStr(lead.business))
  );

  const leadName = hasRealLead
    ? (lead?.contactName || lead?.name || '[NEEDS VERIFICATION]').trim()
    : '[UNSPECIFIED PROSPECT — NEEDS REAL LEAD]';
  const companyName = hasRealLead
    ? (lead?.company || lead?.business || '[NEEDS VERIFICATION]').trim()
    : '[UNSPECIFIED COMPANY — NEEDS REAL LEAD]';

  const verifiedPain: string[] = [];
  if (lead?.painPoint) verifiedPain.push(lead.painPoint);
  if (lead?.painSignal && !verifiedPain.includes(lead.painSignal)) verifiedPain.push(lead.painSignal);
  if (Array.isArray(leadsForSales.verifiedPain)) {
    for (const p of leadsForSales.verifiedPain) {
      if (p && !verifiedPain.includes(p)) verifiedPain.push(p);
    }
  }
  if (verifiedPain.length === 0) {
    verifiedPain.push(
      approvedContext?.research?.customerProblems?.[0] ||
        'Manual repetitive operational bottlenecks [NEEDS VERIFICATION]'
    );
  }

  const observedTriggers: string[] = [];
  if (lead?.triggerSignal) observedTriggers.push(lead.triggerSignal);
  if (lead?.personalDetail && !observedTriggers.includes(lead.personalDetail)) {
    observedTriggers.push(lead.personalDetail);
  }
  if (Array.isArray(leadsForSales.triggers)) {
    for (const t of leadsForSales.triggers) {
      if (t && !observedTriggers.includes(t)) observedTriggers.push(t);
    }
  }
  if (observedTriggers.length === 0) {
    observedTriggers.push('[NEEDS VERIFICATION — No specific trigger recorded on lead yet]');
  }

  const upstreamLineOfSight: SalesUpstreamLineOfSight = {
    fromProduct: {
      offerName,
      valueProposition,
      pricingStructure,
      objectionPlaybook:
        Array.isArray(productForSales.objectionPlaybook) && productForSales.objectionPlaybook.length > 0
          ? productForSales.objectionPlaybook
          : [
              `Contrast ${pricingStructure} flat pilot against expensive long-term agency retainers`,
              'Emphasize turnkey implementation with zero disruption to daily operations',
            ],
      provenance: product.recommendedOffer ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
    fromLeads: {
      leadId: lead?.id || 'UNASSIGNED',
      leadName,
      company: companyName,
      qualificationStatus: String(lead?.qualificationStatus || (hasRealLead ? 'PARTIALLY VERIFIED' : 'INSUFFICIENT DATA')),
      verifiedPain,
      observedTriggers,
      leadProvenance,
    },
    fromAds: {
      winningAnglesToReference:
        Array.isArray(adsForSales.winningAnglesToReference) && adsForSales.winningAnglesToReference.length > 0
          ? adsForSales.winningAnglesToReference
          : Array.isArray(ads.creativeAngles) && ads.creativeAngles.length > 0
          ? ads.creativeAngles
          : ['Direct Operational Pain Callout', 'Rapid Turnkey Outcome Sprint'],
      adHooksProspectsSaw:
        Array.isArray(adsForSales.adHooksProspectsSaw) && adsForSales.adHooksProspectsSaw.length > 0
          ? adsForSales.adHooksProspectsSaw
          : ads.concepts?.[0]?.hook
          ? [ads.concepts[0].hook]
          : ['Still losing 15+ hours weekly to manual workflow bottlenecks?'],
      promisedOfferAndCta:
        adsForSales.promisedOfferAndCta ||
        `${offerName} (${pricingStructure}) — Low-Friction Diagnostic Audit`,
      recommendedDiscoveryQuestions:
        Array.isArray(adsForSales.recommendedDiscoveryQuestions) && adsForSales.recommendedDiscoveryQuestions.length > 0
          ? adsForSales.recommendedDiscoveryQuestions
          : Array.isArray(leadsForSales.discoveryQuestions) && leadsForSales.discoveryQuestions.length > 0
          ? leadsForSales.discoveryQuestions
          : [
              'What percentage of your current weekly volume is handled manually across spreadsheets or tickets?',
              'What is your target turnaround time for resolving this operational bottleneck?',
            ],
      provenance: ads.downstreamHandoff || ads.concepts ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
  };

  const immediateSalesTasks: string[] =
    salesReadiness === 'READY'
      ? [
          `Manually review and send First Outreach message to ${leadName} at ${companyName} via ${lead?.bestContactChannel || 'preferred channel'}.`,
          `Log outreach timestamp in CRM and set follow-up reminder for 3 business days out.`,
          `Prepare 90-second diagnostic walkthrough tailored to ${companyName}'s workflow.`,
        ]
      : [
          `Complete prospect research for ${leadName} (${companyName}) to resolve missing context before sending outreach.`,
          'Verify decision-maker contact channel and observe at least 1 real business trigger.',
        ];

  const downstreamHandoff: SalesDownstreamHandoff = {
    forOperations: {
      targetLeadSummary: `${leadName} (${companyName}) — Stage: ${dealStage}, Readiness: ${salesReadiness}, Follow-Up: ${followUpState}`,
      activeDealStage: dealStage,
      salesReadiness,
      followUpState,
      immediateSalesTasks,
      cadenceAndSlaRules: [
        'Strictly manual human-reviewed 1-to-1 outreach — zero automated cold blasting.',
        'Maximum 25 personalized outreach messages per day to protect domain and account reputation.',
        'Respond to prospect replies within 2 business hours with a consultative diagnostic frame.',
      ],
      bottlenecksOrRisks:
        salesReadiness !== 'READY'
          ? [`Outreach blocked until lead readiness moves from ${salesReadiness} to READY.`]
          : ['Ensure delivery capacity is confirmed before quoting pilot kickoff dates.'],
      handoffStatus: salesReadiness === 'READY' ? 'READY_FOR_OPERATIONS' : 'NEEDS_VERIFICATION',
      provenance,
    },
  };

  return { upstreamLineOfSight, downstreamHandoff };
}

/**
 * 10. Normalizes and enriches any raw SalesOutput (from Gemini, Fallback, or Demo)
 * using ONLY real available lead/customer information and approved upstream context.
 */
export function normalizeAndEnrichSalesOutput(
  raw: any,
  brief: any = {},
  approvedContext: any = {},
  lead?: Partial<LeadItem> | null,
  leadsList?: Array<Partial<LeadItem>> | null,
  defaultProvenance: SalesProvenance = 'DETERMINISTIC FALLBACK'
): SalesOutput {
  const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};

  // Determine if a real lead was supplied, or pick from approvedContext.leads.sampleLeadsList if none supplied
  const effectiveLead: Partial<LeadItem> | null | undefined = lead || undefined;
  const hasLead = Boolean(
    effectiveLead &&
      (isNonEmptyStr(effectiveLead.name) ||
        isNonEmptyStr(effectiveLead.contactName) ||
        isNonEmptyStr(effectiveLead.company) ||
        isNonEmptyStr(effectiveLead.business))
  );

  // Deterministic state machines (always controlled by deterministic code, never overridden by hallucinated states)
  const readinessEval = determineSalesReadiness(effectiveLead);
  const salesReadiness: SalesReadinessState = readinessEval.state;
  const dealStage: SalesDealStage = determineDealStage(effectiveLead);
  const followUpState: SalesFollowUpState = determineFollowUpState(effectiveLead);
  const leadProvenance: SalesProvenance = resolveLeadSalesProvenance(effectiveLead, defaultProvenance);

  const provenance: SalesProvenance =
    base.provenance && VALID_SALES_PROVENANCES.includes(base.provenance)
      ? base.provenance
      : defaultProvenance;

  const { upstreamLineOfSight, downstreamHandoff } = buildSalesCrossAgentHandoffs(
    brief,
    approvedContext,
    effectiveLead,
    dealStage,
    salesReadiness,
    followUpState,
    provenance
  );

  const leadName = upstreamLineOfSight.fromLeads.leadName;
  const companyName = upstreamLineOfSight.fromLeads.company;
  const designation = hasLead
    ? effectiveLead?.designation || effectiveLead?.title || effectiveLead?.role || '[NEEDS VERIFICATION]'
    : '[NEEDS VERIFICATION]';
  const industry = hasLead
    ? effectiveLead?.industry || approvedContext?.leads?.firmographicProfile?.industry || '[NEEDS VERIFICATION]'
    : approvedContext?.leads?.firmographicProfile?.industry || '[NEEDS VERIFICATION]';
  const companySize = hasLead
    ? effectiveLead?.companySize || approvedContext?.leads?.firmographicProfile?.companySize || '[NEEDS VERIFICATION]'
    : approvedContext?.leads?.firmographicProfile?.companySize || '[NEEDS VERIFICATION]';
  const location = hasLead
    ? effectiveLead?.location || '[NEEDS VERIFICATION]'
    : '[NEEDS VERIFICATION]';
  const bestChannel = hasLead
    ? effectiveLead?.bestContactChannel || effectiveLead?.email || effectiveLead?.linkedin || '[NEEDS VERIFICATION]'
    : '[NEEDS VERIFICATION]';

  // 1. Lead Qualification Summary
  const qualStatusRaw = String(effectiveLead?.qualificationStatus || '').toUpperCase();
  const qualificationStatus: 'VERIFIED' | 'PARTIALLY VERIFIED' | 'UNVERIFIED' | 'INSUFFICIENT DATA' =
    qualStatusRaw === 'VERIFIED' ||
    qualStatusRaw === 'PARTIALLY VERIFIED' ||
    qualStatusRaw === 'UNVERIFIED' ||
    qualStatusRaw === 'INSUFFICIENT DATA'
      ? (qualStatusRaw as any)
      : salesReadiness === 'READY'
      ? 'VERIFIED'
      : salesReadiness === 'NEEDS RESEARCH'
      ? 'PARTIALLY VERIFIED'
      : 'INSUFFICIENT DATA';

  const leadQualificationSummary = {
    leadId: effectiveLead?.id || 'UNASSIGNED',
    leadName,
    company: companyName,
    icpFit: String(effectiveLead?.icpFit || (hasLead ? 'VERIFIED' : 'INSUFFICIENT DATA')),
    qualificationStatus,
    summary:
      base.leadQualificationSummary?.summary ||
      (hasLead
        ? `${leadName} (${designation} at ${companyName}) is in deal stage ${dealStage} with readiness ${salesReadiness}. Why they fit: ${effectiveLead?.whyTheyFit || upstreamLineOfSight.fromLeads.verifiedPain[0]}.`
        : 'No real lead selected yet. Qualification requires a verified prospect record from the Leads CRM.'),
    missingInformation: readinessEval.missingFields,
    provenance: leadProvenance,
  };

  // 2. Buyer / Persona Context
  const buyerPersonaContext = {
    contactName: leadName,
    designation,
    company: companyName,
    industry,
    companySize,
    location,
    bestContactChannel: bestChannel,
    decisionAuthority:
      effectiveLead?.qualificationDimensions?.authority ||
      (/founder|ceo|owner|partner|director|head|vp|chief/i.test(designation)
        ? 'VERIFIED DECISION MAKER'
        : '[NEEDS VERIFICATION]'),
    provenance: leadProvenance,
  };

  // 3. Lead Pain Points
  const leadPainPoints: string[] =
    Array.isArray(base.leadPainPoints) && base.leadPainPoints.length > 0
      ? base.leadPainPoints.map(String)
      : upstreamLineOfSight.fromLeads.verifiedPain;

  // 4. Product Value Proposition
  const productValueProposition: string =
    typeof base.productValueProposition === 'string' && base.productValueProposition.trim().length > 0
      ? base.productValueProposition.trim()
      : upstreamLineOfSight.fromProduct.valueProposition;

  // 5. Objection Analysis
  const objectionAnalysis = {
    primaryRiskFactor:
      base.objectionAnalysis?.primaryRiskFactor ||
      'Prospect skepticism around implementation disruption, pricing ROI payback, or comparison against existing manual/in-house workflows.',
    likelyObjectionCategories:
      Array.isArray(base.objectionAnalysis?.likelyObjectionCategories) &&
      base.objectionAnalysis.likelyObjectionCategories.length > 0
        ? base.objectionAnalysis.likelyObjectionCategories
        : ['Pricing & ROI Payback', 'Timing & Bandwidth', 'In-House / Existing Provider', 'Technical Compatibility'],
    preFramingStrategy:
      base.objectionAnalysis?.preFramingStrategy ||
      `Lead with a zero-pressure diagnostic teardown of ${companyName}'s workflow and anchor the ${upstreamLineOfSight.fromProduct.pricingStructure} investment against weekly hours saved.`,
    provenance: approvedContext?.product ? ('VERIFIED' as SalesProvenance) : provenance,
  };

  // Ensure the 7 outreach scripts use real lead context or explicit placeholders when missing
  const displayTargetName = hasLead ? leadName : '[Prospect First Name]';
  const displayTargetCompany = hasLead ? companyName : '[Prospect Company]';
  const displayTargetDetail = hasLead
    ? effectiveLead?.personalDetail ||
      effectiveLead?.triggerSignal ||
      effectiveLead?.painPoint ||
      effectiveLead?.whyTheyFit ||
      'your current operational workflow'
    : '[Observed Prospect Trigger — Needs Verification]';
  const founderName = brief?.userName || 'Founder';

  const firstOutreach =
    typeof base.firstOutreach === 'string' && base.firstOutreach.trim().length > 0
      ? base.firstOutreach
      : `Hi ${displayTargetName} — noticed ${displayTargetCompany} and ${displayTargetDetail}.

Quick question: is your team still handling ${leadPainPoints[0]?.toLowerCase() || 'this workflow'} manually, or have you already automated that process?

We engineered ${upstreamLineOfSight.fromProduct.offerName} to resolve that exact bottleneck without disrupting daily operations.

Mind if I send over a 90-second walkthrough showing how the architecture works?

Best,
${founderName}`;

  const followUp1 =
    typeof base.followUp1 === 'string' && base.followUp1.trim().length > 0
      ? base.followUp1
      : `Hi ${displayTargetName} — quick follow-up in case my previous note got buried.

Put together a brief 1-page diagnostic checklist on eliminating ${leadPainPoints[0]?.toLowerCase() || 'manual operational bottlenecks'} for ${displayTargetCompany}.

Happy to share the link here if helpful — zero strings attached.

Best,
${founderName}`;

  const followUp2 =
    typeof base.followUp2 === 'string' && base.followUp2.trim().length > 0
      ? base.followUp2
      : `Hi ${displayTargetName} — assuming timing is tight at ${displayTargetCompany} right now, which is completely understandable.

I won't clutter your inbox further, but if automating ${leadPainPoints[0]?.toLowerCase() || 'your core workflow'} becomes a priority this quarter, feel free to reach out anytime.

Wishing you and the ${displayTargetCompany} team a great week!
${founderName}`;

  const replyHowMuch =
    typeof base.replyHowMuch === 'string' && base.replyHowMuch.trim().length > 0
      ? base.replyHowMuch
      : `Appreciate you asking directly, ${displayTargetName}.

${upstreamLineOfSight.fromProduct.offerName} is structured at ${upstreamLineOfSight.fromProduct.pricingStructure}, including full configuration, testing, documentation, and post-launch support.

Before quoting a firm scope, I always verify technical compatibility first. What 2-3 tools does ${displayTargetCompany} rely on most heavily right now?`;

  const replyNotRightNow =
    typeof base.replyNotRightNow === 'string' && base.replyNotRightNow.trim().length > 0
      ? base.replyNotRightNow
      : `Completely understand, ${displayTargetName} — bandwidth and timing are everything.

Would it be alright if I shared our 1-page diagnostic checklist for your team to keep on file, and checked back in next quarter?`;

  const replyAlreadyHaveSomeone =
    typeof base.replyAlreadyHaveSomeone === 'string' && base.replyAlreadyHaveSomeone.trim().length > 0
      ? base.replyAlreadyHaveSomeone
      : `Glad to hear you already have support in place, ${displayTargetName}.

Out of curiosity, does your current setup already automate ${leadPainPoints[0]?.toLowerCase() || 'tier-1 workflow routing'} end-to-end, or is your team still handling exceptions manually?`;

  const replyTellMeMore =
    typeof base.replyTellMeMore === 'string' && base.replyTellMeMore.trim().length > 0
      ? base.replyTellMeMore
      : `Gladly, ${displayTargetName}! Here is how ${upstreamLineOfSight.fromProduct.offerName} works:

1. We audit ${displayTargetCompany}'s current workflow and map the exact bottleneck.
2. We build and stress-test the turnkey integration in a sandbox environment.
3. We hand over the live system with recorded staff walkthroughs.

Are you open to a 10-minute diagnostic screen-share this week to verify fit?`;

  // 6. Structured Objection Responses (Requirement 10)
  const rawObjections: any[] =
    Array.isArray(base.objectionResponses) && base.objectionResponses.length > 0
      ? base.objectionResponses
      : Array.isArray(base.objectionHandling) && base.objectionHandling.length > 0
      ? base.objectionHandling
      : [];

  const objectionResponses: SalesObjectionItem[] =
    rawObjections.length > 0 &&
    rawObjections.every(
      (o) => o && o.objection && o.evidence && o.recommendedResponse && o.followUpQuestion
    )
      ? rawObjections.map((o) => ({
          objection: String(o.objection),
          evidence: String(o.evidence),
          recommendedResponse: String(o.recommendedResponse || o.response),
          response: String(o.recommendedResponse || o.response),
          followUpQuestion: String(o.followUpQuestion),
          confidence: (o.confidence === 'HIGH' || o.confidence === 'MEDIUM' || o.confidence === 'LOW'
            ? o.confidence
            : 'HIGH') as 'HIGH' | 'MEDIUM' | 'LOW',
          verificationStatus: (o.verificationStatus === 'VERIFIED' ||
          o.verificationStatus === 'NEEDS VERIFICATION' ||
          o.verificationStatus === 'UNVERIFIED'
            ? o.verificationStatus
            : 'VERIFIED') as 'VERIFIED' | 'NEEDS VERIFICATION' | 'UNVERIFIED',
          provenance: (o.provenance && VALID_SALES_PROVENANCES.includes(o.provenance)
            ? o.provenance
            : provenance) as SalesProvenance,
        }))
      : [
          {
            objection: '"How much does this cost? The price feels high for right now."',
            evidence: `Grounded in approved Product Offer pricing (${upstreamLineOfSight.fromProduct.pricingStructure}) and pain signal ("${leadPainPoints[0]}").`,
            recommendedResponse: replyHowMuch,
            response: replyHowMuch,
            followUpQuestion: `How many hours per week is your team at ${displayTargetCompany} currently spending on this workflow manually?`,
            confidence: approvedContext?.product ? 'HIGH' : 'MEDIUM',
            verificationStatus: approvedContext?.product ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: approvedContext?.product ? 'VERIFIED' : provenance,
          },
          {
            objection: '"Not right now — our team is too busy to take on a new project."',
            evidence: `Addresses operational bandwidth concern for ${companySize} teams.`,
            recommendedResponse: replyNotRightNow,
            response: replyNotRightNow,
            followUpQuestion:
              'If our turnkey setup requires less than 45 minutes of your team’s time for API credentials, would a quick diagnostic next month make sense?',
            confidence: 'HIGH',
            verificationStatus: 'VERIFIED',
            provenance,
          },
          {
            objection: '"We already have someone handling this / we use existing tools."',
            evidence: `Grounded in competitive differentiation from Research & Product (${upstreamLineOfSight.fromProduct.offerName}).`,
            recommendedResponse: replyAlreadyHaveSomeone,
            response: replyAlreadyHaveSomeone,
            followUpQuestion:
              'What is the single biggest manual exception that still slips through your current setup during peak volume?',
            confidence: 'HIGH',
            verificationStatus: 'VERIFIED',
            provenance,
          },
          {
            objection: '"Tell me more — how do we know this will work with our stack?"',
            evidence: `Grounded in technical validation specification and low-friction diagnostic offer.`,
            recommendedResponse: replyTellMeMore,
            response: replyTellMeMore,
            followUpQuestion:
              'Would a 10-minute sandbox demonstration using your actual workflow criteria be helpful this week?',
            confidence: 'HIGH',
            verificationStatus: 'VERIFIED',
            provenance,
          },
        ];

  // 7. Discovery Questions
  const discoveryQuestions: string[] =
    Array.isArray(base.discoveryQuestions) && base.discoveryQuestions.length > 0
      ? base.discoveryQuestions.map(String)
      : [
          ...upstreamLineOfSight.fromAds.recommendedDiscoveryQuestions,
          `When ${displayTargetCompany} experiences peak volume, where does the current process break down first?`,
          'Who else on the leadership or operations team needs to sign off on workflow changes?',
          'If we validate technical fit during a 10-minute diagnostic, what timeline are you targeting for deployment?',
        ];

  // 8. Sales Talking Points
  const salesTalkingPoints: string[] =
    Array.isArray(base.salesTalkingPoints) && base.salesTalkingPoints.length > 0
      ? base.salesTalkingPoints.map(String)
      : [
          `Core Value Proposition: ${productValueProposition}`,
          `Prospect-Specific Anchor: Reference ${displayTargetCompany}'s observed context (${displayTargetDetail}).`,
          `Pricing & Risk Reversal: ${upstreamLineOfSight.fromProduct.pricingStructure} flat scope with clear pre-sale technical verification.`,
          `Ad & Content Continuity: Align conversation with "${upstreamLineOfSight.fromAds.winningAnglesToReference[0]}".`,
        ];

  // 9. Follow-Up Strategy
  const lastContactDate = effectiveLead?.lastContact || 'Not contacted yet';
  const nextFollowUpDate =
    effectiveLead?.nextFollowUp || effectiveLead?.followUpDate || 'Not scheduled yet';

  const followUpStrategy = {
    followUpState,
    lastContactDate,
    nextFollowUpDate,
    cadencePlan:
      Array.isArray(base.followUpStrategy?.cadencePlan) &&
      base.followUpStrategy.cadencePlan.length > 0
        ? base.followUpStrategy.cadencePlan
        : [
            {
              step: 1,
              timing: 'Day 1 (Initial Touch)',
              channel: bestChannel,
              objective: 'Open consultative dialogue anchored to observed prospect trigger',
              messageDraft: firstOutreach,
            },
            {
              step: 2,
              timing: 'Day 4 (Value-Add Follow-Up #1)',
              channel: bestChannel,
              objective: 'Share non-pushy diagnostic asset or architecture teardown',
              messageDraft: followUp1,
            },
            {
              step: 3,
              timing: 'Day 8 (Polite Close-the-Loop Follow-Up #2)',
              channel: bestChannel,
              objective: 'Leave helpful resource and part ways gracefully with zero spam pressure',
              messageDraft: followUp2,
            },
          ],
    provenance: leadProvenance,
  };

  // 10. Next Best Action
  const nextBestAction =
    base.nextBestAction && typeof base.nextBestAction === 'object' && base.nextBestAction.action
      ? {
          action: String(base.nextBestAction.action),
          reason: String(base.nextBestAction.reason || readinessEval.reason),
          channel: String(base.nextBestAction.channel || bestChannel),
          timing: String(
            base.nextBestAction.timing ||
              (followUpState === 'OVERDUE' || followUpState === 'DUE TODAY'
                ? 'Immediate (Today)'
                : salesReadiness === 'READY'
                ? 'Within 24 hours'
                : 'Before initiating outreach')
          ),
          owner: String(base.nextBestAction.owner || founderName),
          provenance: leadProvenance,
        }
      : {
          action:
            salesReadiness === 'READY'
              ? followUpState === 'RESPONSE RECEIVED'
                ? `Reply to ${leadName}'s inbound message and schedule a 10-minute diagnostic call.`
                : followUpState === 'OVERDUE' || followUpState === 'DUE TODAY'
                ? `Send scheduled follow-up to ${leadName} at ${companyName} via ${bestChannel}.`
                : `Review and manually send First Outreach message to ${leadName} at ${companyName}.`
              : salesReadiness === 'NEEDS RESEARCH'
              ? `Research ${companyName} to verify missing context (${readinessEval.missingFields.join(', ')}) before sending outreach.`
              : 'Select or import a verified real prospect in the Leads CRM before executing outreach.',
          reason: readinessEval.reason,
          channel: bestChannel,
          timing:
            followUpState === 'OVERDUE' || followUpState === 'DUE TODAY'
              ? 'Immediate (Today)'
              : salesReadiness === 'READY'
              ? 'Within 24 hours'
              : 'Prerequisite Step',
          owner: founderName,
          provenance: leadProvenance,
        };

  // 11. Risks
  const risks: SalesRiskItem[] =
    Array.isArray(base.risks) && base.risks.length > 0
      ? base.risks
      : [
          {
            riskId: 'RISK-SALES-01',
            category: 'QUALIFICATION',
            description:
              salesReadiness !== 'READY'
                ? `Outreach readiness is currently "${salesReadiness}" (${readinessEval.reason}). Sending generic outreach risks low response rates.`
                : `Prospect budget authority and internal timeline at ${companyName} must be confirmed live during discovery.`,
            severity: salesReadiness !== 'READY' ? 'HIGH' : 'MEDIUM',
            mitigation:
              salesReadiness !== 'READY'
                ? 'Complete prospect verification in Leads CRM before dispatching messages.'
                : 'Ask discovery question #1 and confirm technical compatibility before quoting.',
            provenance,
          },
          {
            riskId: 'RISK-SALES-02',
            category: 'COMPLIANCE',
            description:
              'Unsolicited automated bulk messaging can damage domain reputation and violate anti-spam rules.',
            severity: 'HIGH',
            mitigation:
              'Manually review, customize, and send every message 1-to-1; never automate cold sequences.',
            provenance,
          },
        ];

  // 12. Evidence
  const evidence: SalesEvidenceItem[] =
    Array.isArray(base.evidence) && base.evidence.length > 0
      ? base.evidence
      : [
          {
            evidenceId: 'EVID-SALES-01',
            claim: hasLead
              ? `Target Prospect Record: ${leadName} at ${companyName} (Stage: ${dealStage}, Readiness: ${salesReadiness}, Source: ${effectiveLead?.evidenceSource || effectiveLead?.sourceLink || 'CRM'})`
              : 'No target lead record supplied — outreach drafts are unpersonalized templates requiring real lead selection.',
            source: 'REAL CRM',
            verificationStatus: hasLead && salesReadiness === 'READY' ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: leadProvenance,
          },
          {
            evidenceId: 'EVID-SALES-02',
            claim: `Approved Product Offer: ${upstreamLineOfSight.fromProduct.offerName} (${upstreamLineOfSight.fromProduct.pricingStructure})`,
            source: 'PRODUCT AGENT',
            verificationStatus: approvedContext?.product ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: upstreamLineOfSight.fromProduct.provenance,
          },
          {
            evidenceId: 'EVID-SALES-03',
            claim: `Observed Pain / Trigger Context: "${displayTargetDetail}"`,
            source: 'LEADS AGENT',
            verificationStatus: hasLead && isNonEmptyStr(effectiveLead?.painPoint || effectiveLead?.personalDetail) ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: leadProvenance,
          },
          {
            evidenceId: 'EVID-SALES-04',
            claim: `Aligned Paid Ad Hook & CTA: "${upstreamLineOfSight.fromAds.promisedOfferAndCta}"`,
            source: 'ADS AGENT',
            verificationStatus: approvedContext?.ads ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: upstreamLineOfSight.fromAds.provenance,
          },
        ];

  // 13. Assumptions
  const assumptions: SalesAssumptionItem[] =
    Array.isArray(base.assumptions) && base.assumptions.length > 0
      ? base.assumptions
      : [
          {
            assumptionId: 'ASSUMP-SALES-01',
            statement: `[CHECK] ${leadName} has direct budget authority at ${companyName} to approve ${upstreamLineOfSight.fromProduct.pricingStructure}.`,
            verificationQuestion:
              'Besides yourself, who else on the team reviews new operational workflow tools before kickoff?',
            status: 'NEEDS VERIFICATION',
            provenance: 'NEEDS VERIFICATION',
          },
          {
            assumptionId: 'ASSUMP-SALES-02',
            statement: `[CHECK] ${companyName}'s current software stack exposes API/webhook endpoints compatible with ${upstreamLineOfSight.fromProduct.offerName}.`,
            verificationQuestion:
              'Which specific software tiers are you currently using for intake and fulfillment?',
            status: 'NEEDS VERIFICATION',
            provenance: 'NEEDS VERIFICATION',
          },
        ];

  // Deterministic Sales Metrics calculated from real CRM leads
  const allLeadsForMetrics: Array<Partial<LeadItem>> =
    Array.isArray(leadsList) && leadsList.length > 0
      ? leadsList
      : Array.isArray(approvedContext?.leads?.sampleLeadsList)
      ? approvedContext.leads.sampleLeadsList
      : hasLead && effectiveLead
      ? [effectiveLead]
      : [];

  const isDemoContext = provenance === 'DEMO DATA' || Boolean(effectiveLead?.isDemo);
  const deterministicMetrics = calculateSalesMetrics(allLeadsForMetrics, {
    includeDemo: isDemoContext,
  });

  const fieldProvenance: Record<string, SalesProvenance> = {
    leadQualificationSummary: leadProvenance,
    buyerPersonaContext: leadProvenance,
    leadPainPoints: leadProvenance,
    productValueProposition: upstreamLineOfSight.fromProduct.provenance,
    objectionAnalysis: provenance,
    objectionResponses: provenance,
    discoveryQuestions: provenance,
    salesTalkingPoints: provenance,
    followUpStrategy: leadProvenance,
    nextBestAction: leadProvenance,
    dealStage: leadProvenance,
    salesReadiness: leadProvenance,
    followUpState: leadProvenance,
    risks: provenance,
    evidence: leadProvenance,
    assumptions: 'NEEDS VERIFICATION',
    deterministicMetrics: deterministicMetrics.provenance,
    ...(base.fieldProvenance || {}),
  };

  const enriched: SalesOutput = {
    ...base,
    leadQualificationSummary,
    buyerPersonaContext,
    leadPainPoints,
    productValueProposition,
    objectionAnalysis,
    objectionResponses,
    discoveryQuestions,
    salesTalkingPoints,
    followUpStrategy,
    nextBestAction,
    dealStage,
    salesReadiness,
    salesReadinessReason: readinessEval.reason,
    followUpState,
    risks,
    evidence,
    assumptions,
    provenance,
    fieldProvenance,
    deterministicMetrics,
    upstreamLineOfSight,
    downstreamHandoff,
    leadContext: {
      name: leadName,
      business: companyName,
      detail: displayTargetDetail,
    },
    firstOutreach,
    followUp1,
    followUp2,
    replyHowMuch,
    replyNotRightNow,
    replyAlreadyHaveSomeone,
    replyTellMeMore,
    personalizedOutreach: base.personalizedOutreach || firstOutreach,
    closingScript:
      base.closingScript ||
      `Once we verify technical compatibility on our 10-minute diagnostic call, we lock in the ${upstreamLineOfSight.fromProduct.pricingStructure} sprint scope and complete full deployment with team walkthroughs.`,
    objectionHandling: objectionResponses.map((o) => ({
      objection: o.objection,
      response: o.recommendedResponse,
    })),
    antiSpamRuleReminders:
      Array.isArray(base.antiSpamRuleReminders) && base.antiSpamRuleReminders.length > 0
        ? base.antiSpamRuleReminders
        : [
            'Always verify the prospect’s recent public activity before sending to ensure genuine 1-to-1 relevance.',
            'Limit cold outbound messages to a maximum of 25 personalized contacts per day.',
            'Never send automated spam blasts; every outreach message requires manual human review and dispatch.',
          ],
    summaryReport:
      base.summaryReport ||
      `AI Sales Intelligence Package compiled for ${leadName} (${companyName}): Readiness=${salesReadiness}, Stage=${dealStage}, FollowUp=${followUpState}, 4 evidence-backed objection handlers, discovery script, and Operations handoff.`,
  };

  const validation = validateSalesAgentOutput(enriched, effectiveLead);
  enriched.validationStatus = {
    isValid: validation.isValid,
    validatedAt: new Date().toISOString(),
    warnings: validation.warnings,
    antiFabricationVerified: validation.hallucinationsDetected.length === 0,
  };

  return enriched;
}
