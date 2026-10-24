import { 
  BusinessBrief, 
  AgentOutputs, 
  StageApproval, 
  LeadItem, 
  AgentId,
  BusinessReadinessSystem,
  ReadinessCategoryScore,
  ReadinessCriterion
} from '../types';

export function calculateBusinessReadiness(
  brief?: BusinessBrief,
  outputs?: AgentOutputs,
  approvals?: Record<AgentId, StageApproval>,
  leadsList?: LeadItem[],
  tasks?: any[]
): BusinessReadinessSystem {
  const safeBrief = brief || ({} as BusinessBrief);
  const safeOutputs = outputs || ({} as AgentOutputs);
  const safeApprovals = approvals || ({} as Record<AgentId, StageApproval>);
  const safeLeads = Array.isArray(leadsList) ? leadsList : [];

  // 1. MARKET (Max 100)
  const marketCriteria: ReadinessCriterion[] = [
    {
      id: 'm1',
      name: 'Business Brief Baseline Defined',
      description: 'Business baseline, target market, and unfair advantage configured.',
      points: 25,
      met: Boolean(safeBrief?.whatISell && safeBrief?.whoItIsFor && safeBrief?.unfairAdvantage),
    },
    {
      id: 'm2',
      name: 'Market Research Completed',
      description: 'Research Agent completed market snapshot and customer problem analysis.',
      points: 25,
      met: Boolean(safeOutputs?.research?.customerProblems && safeOutputs?.research?.customerProblems.length > 0),
    },
    {
      id: 'm3',
      name: 'Competitors & Market Gap Identified',
      description: 'Direct competitors analyzed and distinct market positioning gap stated.',
      points: 25,
      met: Boolean(safeOutputs?.research?.competitors && safeOutputs?.research?.competitors.length > 0 && safeOutputs?.research?.marketGap),
    },
    {
      id: 'm4',
      name: 'Research Stage Approved',
      description: 'Human operator signed off on market snapshot findings.',
      points: 25,
      met: safeApprovals?.research?.status === 'approved',
    },
  ];

  const marketScore = marketCriteria.reduce((sum, c) => sum + (c.met ? c.points : 0), 0);
  const marketStatus =
    marketScore >= 75 ? 'READY' : marketScore >= 50 ? 'IN PROGRESS' : 'NEEDS ATTENTION';
  const marketReason = marketCriteria.find((c) => !c.met)?.name || 'Market foundations verified and approved.';
  const marketAction =
    marketScore < 25
      ? 'Complete the initial Business Brief.'
      : marketScore < 50
      ? 'Run Research Agent to uncover market gaps.'
      : marketScore < 100
      ? 'Review and approve Market Research findings.'
      : 'Market research is complete.';

  // 2. PRODUCT (Max 100)
  const productCriteria: ReadinessCriterion[] = [
    {
      id: 'p1',
      name: 'Core Offer Formulated',
      description: 'Recommended offer name and positioning defined.',
      points: 25,
      met: Boolean(safeOutputs?.product?.recommendedOffer?.name && safeOutputs?.product?.recommendedOffer?.offerPositioning),
    },
    {
      id: 'p2',
      name: 'Target Pricing Range Set',
      description: 'Price model and pricing rationale documented.',
      points: 25,
      met: Boolean(safeOutputs?.product?.recommendedOffer?.targetPriceRange),
    },
    {
      id: 'p3',
      name: '3 Confirmations Before Selling Defined',
      description: 'Operational check items verified before accepting customer funds.',
      points: 25,
      met: Boolean(safeOutputs?.product?.recommendedOffer?.threeConfirmationsBeforeSelling && safeOutputs?.product?.recommendedOffer?.threeConfirmationsBeforeSelling.length >= 2),
    },
    {
      id: 'p4',
      name: 'Product Stage Approved',
      description: 'Human approval recorded for recommended offer and deliverables.',
      points: 25,
      met: safeApprovals?.product?.status === 'approved',
    },
  ];

  const productScore = productCriteria.reduce((sum, c) => sum + (c.met ? c.points : 0), 0);
  const productStatus =
    productScore >= 75 ? 'READY' : productScore >= 25 ? 'IN PROGRESS' : 'LOCKED';
  const productReason = productCriteria.find((c) => !c.met)?.name || 'Product package and pricing verified.';
  const productAction =
    productScore < 25
      ? 'Approve Research stage to unlock Product formulation.'
      : productScore < 75
      ? 'Run Product Agent to generate offer positioning.'
      : productScore < 100
      ? 'Review and approve recommended Product offer.'
      : 'Product packaging is ready for commercial launch.';

  // 3. CUSTOMER (Max 100)
  const customerCriteria: ReadinessCriterion[] = [
    {
      id: 'c1',
      name: 'Target Buyer Persona Clear',
      description: 'Target customer profile documented in Business Brief.',
      points: 30,
      met: Boolean(safeBrief?.whoItIsFor && safeBrief?.whoItIsFor.length > 10),
    },
    {
      id: 'c2',
      name: 'Customer Problems Documented',
      description: 'Specific high-friction pain points identified from research.',
      points: 35,
      met: Boolean(safeOutputs?.research?.customerProblems && safeOutputs?.research?.customerProblems.length >= 2),
    },
    {
      id: 'c3',
      name: 'Where Customers Hang Out Specified',
      description: 'Specific online communities, directories, or platforms listed.',
      points: 35,
      met: Boolean(safeBrief?.whereCustomersAre && safeBrief?.whereCustomersAre.length > 5),
    },
  ];

  const customerScore = customerCriteria.reduce((sum, c) => sum + (c.met ? c.points : 0), 0);
  const customerStatus =
    customerScore >= 70 ? 'READY' : customerScore >= 35 ? 'IN PROGRESS' : 'NEEDS ATTENTION';
  const customerReason = customerCriteria.find((c) => !c.met)?.name || 'Target customer archetype documented.';
  const customerAction =
    customerScore < 70
      ? 'Detail target customer watering holes and pain points in Brief & Research.'
      : 'Customer profile validated against demand signals.';

  // 4. LEAD GENERATION (Max 100)
  const leadCriteria: ReadinessCriterion[] = [
    {
      id: 'l1',
      name: 'Sourcing Strategy Generated',
      description: 'Boolean search queries and lead qualification criteria drafted.',
      points: 25,
      met: Boolean((safeOutputs?.leads?.qualificationCriteria && safeOutputs.leads.qualificationCriteria.length > 0) || safeOutputs?.leads?.searchQueries || safeOutputs?.leads?.suggestedQueries),
    },
    {
      id: 'l2',
      name: 'Leads Stage Approved',
      description: 'Human approval granted for lead generation strategy.',
      points: 25,
      met: safeApprovals?.leads?.status === 'approved',
    },
    {
      id: 'l3',
      name: 'Real CRM Prospects Added',
      description: 'At least 1 verified prospect added to CRM (no fabricated leads).',
      points: 25,
      met: safeLeads.length >= 1,
    },
    {
      id: 'l4',
      name: 'Multiple Verified Prospects in Pipeline',
      description: 'At least 3 verified decision-makers added to CRM.',
      points: 25,
      met: safeLeads.length >= 3,
    },
  ];

  const leadScore = leadCriteria.reduce((sum, c) => sum + (c.met ? c.points : 0), 0);
  const leadStatus =
    leadScore >= 75 ? 'READY' : leadScore >= 25 ? 'IN PROGRESS' : 'NEEDS ATTENTION';
  const leadReason =
    safeLeads.length === 0
      ? 'No verified prospects added to CRM yet.'
      : leadCriteria.find((c) => !c.met)?.name || 'Prospect CRM active with verified contacts.';
  const leadAction =
    safeLeads.length === 0
      ? 'Source real contacts on LinkedIn/Clutch and add them to CRM.'
      : leadScore < 100
      ? 'Expand prospect pipeline to 3+ verified prospects.'
      : 'Lead pipeline active with qualified contacts.';

  // 5. CONTENT (Max 100)
  const contentCriteria: ReadinessCriterion[] = [
    {
      id: 'ct1',
      name: '7-Day Content Plan Generated',
      description: 'Editorial calendar with hooks, topics, and CTAs drafted.',
      points: 35,
      met: Boolean((safeOutputs?.content?.sevenDayPlan && safeOutputs.content.sevenDayPlan.length >= 3) || (safeOutputs?.content?.calendar && safeOutputs.content.calendar.length >= 3)),
    },
    {
      id: 'ct2',
      name: 'Conversion Hooks & Scripts Ready',
      description: 'Video scripts or long-form posts drafted for distribution.',
      points: 35,
      met: Boolean((safeOutputs?.content?.scripts && safeOutputs.content.scripts.length > 0) || safeOutputs?.content?.shortFormContent || safeOutputs?.content?.writtenPost),
    },
    {
      id: 'ct3',
      name: 'Content Stage Approved',
      description: 'Human sign-off recorded for organic content calendar.',
      points: 30,
      met: safeApprovals?.content?.status === 'approved',
    },
  ];

  const contentScore = contentCriteria.reduce((sum, c) => sum + (c.met ? c.points : 0), 0);
  const contentStatus =
    contentScore >= 70 ? 'READY' : contentScore >= 35 ? 'IN PROGRESS' : 'LOCKED';
  const contentReason = contentCriteria.find((c) => !c.met)?.name || '7-day organic authority content ready.';
  const contentAction =
    contentScore < 35
      ? 'Approve Leads stage then run Content Agent.'
      : contentScore < 100
      ? 'Review hooks and approve Content Engine.'
      : 'Content ready to publish on schedule.';

  // 6. ADVERTISING (Max 100)
  const adsCriteria: ReadinessCriterion[] = [
    {
      id: 'a1',
      name: 'Low-Budget Ad Angles Designed',
      description: 'Direct response hooks and test concepts formulated.',
      points: 35,
      met: Boolean((safeOutputs?.ads?.campaigns && safeOutputs.ads.campaigns.length >= 1) || (safeOutputs?.ads?.concepts && safeOutputs.ads.concepts.length >= 1)),
    },
    {
      id: 'a2',
      name: 'Budget & Stop-Loss Rules Set',
      description: 'Strict $10-$20/day micro-testing cap and kill metrics defined.',
      points: 35,
      met: Boolean((safeOutputs?.ads?.killMetrics && safeOutputs.ads.killMetrics.length > 0) || safeOutputs?.ads?.budgetFramework),
    },
    {
      id: 'a3',
      name: 'Ads Stage Approved',
      description: 'Human approval recorded for ad copy and creative staging.',
      points: 30,
      met: safeApprovals?.ads?.status === 'approved',
    },
  ];

  const adsScore = adsCriteria.reduce((sum, c) => sum + (c.met ? c.points : 0), 0);
  const adsStatus =
    adsScore >= 70 ? 'READY' : adsScore >= 35 ? 'IN PROGRESS' : 'LOCKED';
  const adsReason = adsCriteria.find((c) => !c.met)?.name || 'Ad staging verified with safety stop-loss caps.';
  const adsAction =
    adsScore < 35
      ? 'Complete Content stage to unlock Ads formulation.'
      : adsScore < 100
      ? 'Review ad angles and verify daily testing caps.'
      : 'Ad concepts staged (no auto-spend).';

  // 7. SALES (Max 100)
  const salesCriteria: ReadinessCriterion[] = [
    {
      id: 's1',
      name: 'Personalized 1-to-1 Outreach Drafted',
      description: 'Consultative messages tailored to a verified CRM prospect.',
      points: 35,
      met: Boolean((safeOutputs?.sales?.personalizedOutreach && safeOutputs.sales.personalizedOutreach.length > 20) || safeOutputs?.sales?.firstOutreach),
    },
    {
      id: 's2',
      name: 'Objection Defense & Discovery Questions Ready',
      description: 'Key qualification questions and objection scripts prepared.',
      points: 35,
      met: Boolean((safeOutputs?.sales?.objectionHandling && safeOutputs.sales.objectionHandling.length >= 1) || safeOutputs?.sales?.replyHowMuch),
    },
    {
      id: 's3',
      name: 'Sales Stage Approved',
      description: 'Human operator signed off on sales messaging.',
      points: 30,
      met: safeApprovals?.sales?.status === 'approved',
    },
  ];

  const salesScore = salesCriteria.reduce((sum, c) => sum + (c.met ? c.points : 0), 0);
  const salesStatus =
    salesScore >= 70 ? 'READY' : salesScore >= 35 ? 'IN PROGRESS' : 'LOCKED';
  const salesReason = salesCriteria.find((c) => !c.met)?.name || 'Consultative outreach engine ready.';
  const salesAction =
    salesScore < 35
      ? 'Select a verified CRM lead and run Sales Agent.'
      : salesScore < 100
      ? 'Review outreach script and approve Sales stage.'
      : 'Ready for 1-to-1 manual outreach.';

  // 8. OPERATIONS & AUDIT (Max 100)
  const opCriteria: ReadinessCriterion[] = [
    {
      id: 'o1',
      name: 'Operations Sprint Roadmap Defined',
      description: 'Top 5 daily tasks and One Metric That Matters (OMTM) set.',
      points: 35,
      met: Boolean((safeOutputs?.operations?.topFiveTasks && safeOutputs.operations.topFiveTasks.length >= 2) || (safeOutputs?.operations?.weeklyActionPlan && safeOutputs.operations.weeklyActionPlan.length >= 2)),
    },
    {
      id: 'o2',
      name: 'Operations Stage Approved',
      description: 'Human approved operational roadmap and next actions.',
      points: 35,
      met: safeApprovals?.operations?.status === 'approved',
    },
    {
      id: 'o3',
      name: 'Quality & Feasibility Audit Passed',
      description: 'Auditor Agent checked cross-stage alignment and contradictions.',
      points: 30,
      met: Boolean(safeOutputs?.auditor && safeApprovals?.auditor?.status === 'approved'),
    },
  ];

  const opScore = opCriteria.reduce((sum, c) => sum + (c.met ? c.points : 0), 0);
  const opStatus =
    opScore >= 70 ? 'READY' : opScore >= 35 ? 'IN PROGRESS' : 'LOCKED';
  const opReason = opCriteria.find((c) => !c.met)?.name || 'Operations and Auditor governance completed.';
  const opAction =
    opScore < 35
      ? 'Run Operations Agent to generate sprint roadmap.'
      : opScore < 70
      ? 'Review and approve Operations roadmap.'
      : opScore < 100
      ? 'Run Quality & Feasibility Auditor.'
      : 'Cross-pipeline operational governance approved.';

  // Weighted Overall Commercial Readiness
  const overallScore = Math.round(
    marketScore * 0.15 +
    productScore * 0.20 +
    customerScore * 0.10 +
    leadScore * 0.15 +
    contentScore * 0.10 +
    adsScore * 0.10 +
    salesScore * 0.10 +
    opScore * 0.10
  );

  const overallStatus =
    overallScore >= 80 ? 'READY' : overallScore >= 45 ? 'IN PROGRESS' : 'NEEDS ATTENTION';

  return {
    overallScore,
    status: overallStatus,
    categories: {
      market: {
        name: 'Market Research',
        score: marketScore,
        maxScore: 100,
        status: marketStatus,
        reason: marketReason,
        requiredAction: marketAction,
        criteria: marketCriteria,
      },
      product: {
        name: 'Product & Pricing',
        score: productScore,
        maxScore: 100,
        status: productStatus,
        reason: productReason,
        requiredAction: productAction,
        criteria: productCriteria,
      },
      customer: {
        name: 'Customer Definition',
        score: customerScore,
        maxScore: 100,
        status: customerStatus,
        reason: customerReason,
        requiredAction: customerAction,
        criteria: customerCriteria,
      },
      leads: {
        name: 'Lead Generation & CRM',
        score: leadScore,
        maxScore: 100,
        status: leadStatus,
        reason: leadReason,
        requiredAction: leadAction,
        criteria: leadCriteria,
      },
      content: {
        name: 'Content Production',
        score: contentScore,
        maxScore: 100,
        status: contentStatus,
        reason: contentReason,
        requiredAction: contentAction,
        criteria: contentCriteria,
      },
      ads: {
        name: 'Advertising Staging',
        score: adsScore,
        maxScore: 100,
        status: adsStatus,
        reason: adsReason,
        requiredAction: adsAction,
        criteria: adsCriteria,
      },
      sales: {
        name: 'Sales & Outreach',
        score: salesScore,
        maxScore: 100,
        status: salesStatus,
        reason: salesReason,
        requiredAction: salesAction,
        criteria: salesCriteria,
      },
      operations: {
        name: 'Operations & Audit',
        score: opScore,
        maxScore: 100,
        status: opStatus,
        reason: opReason,
        requiredAction: opAction,
        criteria: opCriteria,
      },
    },
  };
}

export const calculateReadinessScore = calculateBusinessReadiness;
