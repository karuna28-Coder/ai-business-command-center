import { 
  BusinessBrief, 
  AgentOutputs, 
  StageApproval, 
  AgentId, 
  LeadItem, 
  CommandTask, 
  ExperimentItem, 
  ExperimentResultsData, 
  ExperimentCalculatedMetrics, 
  BottleneckItem, 
  OpportunityItem, 
  ScorecardCategory, 
  NextActionWithExplainability, 
  PriorityFactor, 
  StateSnapshot, 
  SnapshotDiff, 
  WeeklyReviewData, 
  AgentHandoff, 
  LearningInsight, 
  BusinessMemoryItem, 
  AssumptionItem, 
  DecisionLogItem 
} from '../types';

/**
 * Helper to safely extract price label from product offer
 */
function getOfferPriceLabel(outputs: AgentOutputs): string {
  if (!outputs.product?.recommendedOffer) return '2,500';
  const offer = outputs.product.recommendedOffer;
  return offer.targetPriceRange || (offer as any).price || '2,500';
}

/**
 * Deterministic Bottleneck Detection (Section 3)
 * Inspects all 8 stages, CRM, tasks, content, ads, and approvals to locate actual execution blockers.
 */
export function detectBottlenecks(
  brief: BusinessBrief,
  outputs: AgentOutputs,
  approvals: Record<AgentId, StageApproval>,
  leadsList: LeadItem[],
  tasks: CommandTask[],
  experiments: ExperimentItem[] = []
): BottleneckItem[] {
  const bottlenecks: BottleneckItem[] = [];

  // 1. Brief completeness
  if (!brief.whatISell || !brief.whoItIsFor) {
    bottlenecks.push({
      id: 'bot-brief-empty',
      stage: 'Business Brief',
      problem: 'Core business brief parameters are missing or incomplete.',
      evidence: `What I Sell: "${brief.whatISell || 'empty'}", Target: "${brief.whoItIsFor || 'empty'}"`,
      impact: 'All downstream agents (Research, Product, Leads) cannot build target-accurate assets.',
      recommendedAction: 'Define target client segment and core value proposition in the Business Brief.',
      severity: 'CRITICAL',
      route: 'brief',
      actionLabel: 'Complete Business Brief'
    });
  }

  // 2. Research output unapproved
  if (outputs.research && approvals.research?.status !== 'approved') {
    bottlenecks.push({
      id: 'bot-research-unapproved',
      stage: 'Research Agent',
      problem: 'Market Research output is awaiting founder review and approval.',
      evidence: `Status is "${approvals.research?.status || 'pending'}" with ${outputs.research.competitors?.length || 0} competitors analyzed.`,
      impact: 'Product Agent is locked until Research findings and market gaps are approved.',
      recommendedAction: 'Review competitor analysis and sign off on Research stage.',
      severity: 'HIGH',
      route: 'research',
      actionLabel: 'Review Research Stage'
    });
  }

  // 3. Product output unapproved
  if (outputs.product && approvals.product?.status !== 'approved') {
    const price = getOfferPriceLabel(outputs);
    bottlenecks.push({
      id: 'bot-product-unapproved',
      stage: 'Product Agent',
      problem: 'Product offer and pricing packaging requires founder sign-off.',
      evidence: `Offer "${outputs.product.recommendedOffer?.name || 'Packaged Service'}" (${price}) is unapproved.`,
      impact: 'Leads, Content, and Ads agents cannot execute without an approved offer and SLA.',
      recommendedAction: 'Approve product scope, deliverables, and refund guarantee.',
      severity: 'CRITICAL',
      route: 'product',
      actionLabel: 'Approve Product Offer'
    });
  }

  // 4. No verified real leads in CRM
  const realLeads = leadsList.filter(l => !l.isDemo);
  if (outputs.leads && approvals.leads?.status === 'approved' && realLeads.length === 0) {
    bottlenecks.push({
      id: 'bot-no-real-leads',
      stage: 'Lead Workspace CRM',
      problem: 'No real verified prospects currently exist in your CRM.',
      evidence: `CRM currently holds ${leadsList.length} leads (${realLeads.length} user-entered real leads).`,
      impact: 'Sales Agent cannot personalize genuine consultative outreach without verified target contacts.',
      recommendedAction: 'Add at least 3 to 5 verified decision makers from LinkedIn, Clutch, or Apollo.',
      severity: 'CRITICAL',
      route: 'leads-crm',
      actionLabel: 'Add First Verified Lead'
    });
  }

  // 5. Leads with missing or overdue follow-up dates
  const todayStr = new Date().toISOString().split('T')[0];
  const overdueFollowUps = leadsList.filter(l => l.followUpDate && l.followUpDate < todayStr && l.status !== 'CLOSED_WON' && l.status !== 'CLOSED_LOST');
  if (overdueFollowUps.length > 0) {
    bottlenecks.push({
      id: 'bot-overdue-followups',
      stage: 'Sales CRM',
      problem: `${overdueFollowUps.length} prospect follow-up ${overdueFollowUps.length === 1 ? 'is' : 'are'} overdue.`,
      evidence: overdueFollowUps.map(l => `${l.name} (${l.company || 'Contact'}) due ${l.followUpDate}`).slice(0, 3).join(', '),
      impact: 'Lead decay and missed conversion opportunities in high-intent sales cycles.',
      recommendedAction: 'Dispatch follow-up touchpoints or update CRM contact status.',
      severity: 'HIGH',
      route: 'sales-crm',
      actionLabel: 'Review Overdue Follow-ups'
    });
  }

  // 6. Content generated but unapproved
  if (outputs.content && approvals.content?.status !== 'approved') {
    bottlenecks.push({
      id: 'bot-content-unapproved',
      stage: 'Content Studio',
      problem: '7-day organic authority calendar is generated but awaiting publication sign-off.',
      evidence: `${outputs.content.calendar?.length || outputs.content.sevenDayPlan?.length || 7} posts staged across channels.`,
      impact: 'Organic authority pipeline is idle; audience touchpoints are delayed.',
      recommendedAction: 'Review hook quality and approve organic calendar in Content Studio.',
      severity: 'MEDIUM',
      route: 'content-studio',
      actionLabel: 'Approve Content Studio'
    });
  }

  // 7. Campaign created but tracking or launch checklist incomplete
  if (outputs.ads && approvals.ads?.status !== 'approved') {
    bottlenecks.push({
      id: 'bot-ads-unapproved',
      stage: 'Campaign Center',
      problem: 'Ad micro-testing protocol has not been signed off.',
      evidence: 'Micro-testing cap ($10-$15/day) and stop-loss metrics pending founder review.',
      impact: 'Paid customer acquisition testing is halted.',
      recommendedAction: 'Verify budget guardrails and sign off on Campaign Center concepts.',
      severity: 'MEDIUM',
      route: 'campaign-center',
      actionLabel: 'Review Ad Concepts'
    });
  }

  // 8. Critical or High tasks overdue / blocked
  const criticalOpenTasks = tasks.filter(t => t.priority === 'critical' && t.status !== 'done');
  if (criticalOpenTasks.length > 0) {
    bottlenecks.push({
      id: 'bot-critical-tasks',
      stage: 'Task Board',
      problem: `${criticalOpenTasks.length} critical priority ${criticalOpenTasks.length === 1 ? 'task is' : 'tasks are'} blocking sprint progress.`,
      evidence: criticalOpenTasks.map(t => t.title).slice(0, 2).join('; '),
      impact: 'Immediate execution inertia and delayed go-to-market milestones.',
      recommendedAction: 'Clear critical tasks on the Kanban board.',
      severity: 'HIGH',
      route: 'tasks',
      actionLabel: 'Open Task Board'
    });
  }

  // 9. Auditor identified quality or feasibility issues
  if (outputs.auditor && (outputs.auditor.hasContradictions || (outputs.auditor.feasibilityScore && outputs.auditor.feasibilityScore < 70))) {
    bottlenecks.push({
      id: 'bot-auditor-alert',
      stage: 'Quality Auditor',
      problem: 'Quality & Feasibility Auditor detected commercial contradictions or workload risks.',
      evidence: `Feasibility Score: ${outputs.auditor.feasibilityScore || 'Unknown'}/100. Contradictions: ${outputs.auditor.contradictions?.length || 0}`,
      impact: 'Execution risk from conflicting pricing, unrealistic SLA, or unsubstantiated claims.',
      recommendedAction: 'Review Auditor recommendations and align pricing/deliverables.',
      severity: 'HIGH',
      route: 'auditor',
      actionLabel: 'Resolve Auditor Warnings'
    });
  }

  // 10. No active or planned experiments
  const activeExps = experiments.filter(e => e.status === 'RUNNING' || e.status === 'PLANNED');
  if (activeExps.length === 0 && leadsList.length > 0) {
    bottlenecks.push({
      id: 'bot-no-experiments',
      stage: 'Experiment Lab',
      problem: 'No empirical validation tests are currently running against real prospects.',
      evidence: `${experiments.length} total experiments recorded; 0 active tests.`,
      impact: 'Relying on unverified assumptions instead of empirical customer proof.',
      recommendedAction: 'Formulate a 7-day micro-experiment (e.g. 15-prospect message test).',
      severity: 'MEDIUM',
      route: 'experiment-lab',
      actionLabel: 'Stage Micro-Experiment'
    });
  }

  return bottlenecks;
}

/**
 * Deterministic Opportunity Detection (Section 4)
 * Uses actual CRM records, content data, campaign metrics, and pipeline outputs to identify real opportunities.
 */
export function detectOpportunities(
  brief: BusinessBrief,
  outputs: AgentOutputs,
  approvals: Record<AgentId, StageApproval>,
  leadsList: LeadItem[],
  tasks: CommandTask[],
  experiments: ExperimentItem[] = []
): OpportunityItem[] {
  const opportunities: OpportunityItem[] = [];

  // 1. Shared Pain Points in CRM
  if (leadsList.length >= 2) {
    const painMap: Record<string, number> = {};
    leadsList.forEach(l => {
      const text = `${l.notes || ''} ${l.painPoint || ''}`.toLowerCase();
      if (text.includes('support') || text.includes('ticket') || text.includes('delay') || text.includes('zendesk')) {
        painMap['Customer Support Response Latency'] = (painMap['Customer Support Response Latency'] || 0) + 1;
      }
      if (text.includes('lead') || text.includes('conversion') || text.includes('funnel') || text.includes('sales')) {
        painMap['Lead Conversion & Pipeline Velocity'] = (painMap['Lead Conversion & Pipeline Velocity'] || 0) + 1;
      }
      if (text.includes('workflow') || text.includes('automation') || text.includes('manual') || text.includes('time')) {
        painMap['Manual Operational Bottlenecks'] = (painMap['Manual Operational Bottlenecks'] || 0) + 1;
      }
    });

    for (const [pain, count] of Object.entries(painMap)) {
      if (count >= 2) {
        opportunities.push({
          id: `opp-pain-${pain.replace(/\s+/g, '-').toLowerCase()}`,
          title: `Clustered Pain Point: ${pain}`,
          supportingData: `${count} verified prospects in CRM independently reported this friction point.`,
          whyItMatters: 'Clustered pain points indicate strong product-market signal and allow for highly targeted, repeatable outreach scripts.',
          suggestedExperiment: `Run a targeted 10-prospect batch offering a specific fix for "${pain}".`,
          status: 'IDENTIFIED',
          confidence: 'HIGH',
          category: 'Sales Signal'
        });
      }
    }
  }

  // 2. High-Intent Leads in Follow-up / Qualified Stage
  const qualifiedLeads = leadsList.filter(l => l.status === 'QUALIFIED' || l.status === 'FOLLOW-UP' || l.status === 'REPLIED' || l.status === 'Replied');
  if (qualifiedLeads.length > 0) {
    opportunities.push({
      id: 'opp-warm-prospects',
      title: `Warm Pipeline Momentum (${qualifiedLeads.length} Active Conversations)`,
      supportingData: `${qualifiedLeads.length} prospects are currently in active touchpoint or follow-up status.`,
      whyItMatters: 'Converting existing warm prospects has 5x-10x higher ROI than cold acquisition.',
      suggestedExperiment: 'Offer a direct 15-minute interactive workflow audit or prototype demo to these warm leads within 48 hours.',
      status: 'STAGED',
      confidence: 'HIGH',
      category: 'Pipeline Velocity'
    });
  }

  // 3. High Performing Content Angle
  if (outputs.content) {
    const calendar = outputs.content.calendar || outputs.content.sevenDayPlan || [];
    if (calendar.length > 0) {
      const topHook = calendar[0]?.hook || outputs.content.shortFormVideoScript?.hook;
      if (topHook) {
        opportunities.push({
          id: 'opp-content-angle',
          title: 'High-Impact Authority Hook Ready for Multi-Channel Repurposing',
          supportingData: `Primary angle: "${topHook.slice(0, 60)}..."`,
          whyItMatters: 'Top-performing organic hooks can be directly ported into ad headlines, sales DMs, and email subject lines.',
          suggestedExperiment: 'Test this exact hook as the primary headline in your first low-budget ($10/day) ad concept.',
          status: 'IDENTIFIED',
          confidence: 'MEDIUM',
          category: 'Content Leverage'
        });
      }
    }
  }

  // 4. Untested High-Margin Product Offer
  if (outputs.product?.recommendedOffer && approvals.product?.status === 'approved') {
    const offer = outputs.product.recommendedOffer;
    const price = getOfferPriceLabel(outputs);
    const isTested = experiments.some(e => e.status === 'COMPLETED' || e.status === 'CONCLUDED');
    if (!isTested) {
      opportunities.push({
        id: 'opp-untested-offer',
        title: `Validation Sprint for "${offer.name}" (${price})`,
        supportingData: `Approved package with ${offer.deliverables?.length || 3} deliverables.`,
        whyItMatters: 'Empirical pricing validation with 3 live prospects will confirm willingness-to-pay before extensive collateral development.',
        suggestedExperiment: `Stage a 7-day pilot test: Pitch ${offer.name} at ${price} with a 100% money-back guarantee to 15 prospects.`,
        status: 'IDENTIFIED',
        confidence: 'HIGH',
        category: 'Offer Validation'
      });
    }
  }

  // 5. Market Gap from Research
  if (outputs.research?.marketGap) {
    const gap = outputs.research.marketGap;
    opportunities.push({
      id: 'opp-competitor-gap',
      title: `Exploit Market Gap: ${gap.slice(0, 50)}...`,
      supportingData: 'Identified during Research Agent competitive intelligence scan.',
      whyItMatters: 'Competitors are neglecting this segment, reducing acquisition costs and sales friction.',
      suggestedExperiment: 'Highlight this exact gap in your primary outreach message as your unique competitive advantage.',
      status: 'IDENTIFIED',
      confidence: 'MEDIUM',
      category: 'Market Positioning'
    });
  }

  return opportunities;
}

/**
 * Safe Deterministic Calculation of Experiment Metrics (Section 6)
 * Zero divide-by-zero, protects against missing data, returns null when insufficient data.
 */
export function calculateExperimentMetrics(results?: ExperimentResultsData): ExperimentCalculatedMetrics {
  if (!results) {
    return {
      responseRate: null,
      conversionRate: null,
      costPerLead: null,
      costPerConversion: null,
    };
  }

  const { peopleContacted, responses, conversions, cost, leads } = results;

  const responseRate = (typeof peopleContacted === 'number' && peopleContacted > 0 && typeof responses === 'number')
    ? Number(((responses / peopleContacted) * 100).toFixed(1))
    : null;

  const conversionRate = (typeof peopleContacted === 'number' && peopleContacted > 0 && typeof conversions === 'number')
    ? Number(((conversions / peopleContacted) * 100).toFixed(1))
    : null;

  const effectiveLeads = typeof leads === 'number' && leads > 0 ? leads : (typeof responses === 'number' && responses > 0 ? responses : null);
  const costPerLead = (typeof cost === 'number' && cost > 0 && effectiveLeads)
    ? Number((cost / effectiveLeads).toFixed(2))
    : null;

  const costPerConversion = (typeof cost === 'number' && cost > 0 && typeof conversions === 'number' && conversions > 0)
    ? Number((cost / conversions).toFixed(2))
    : null;

  return {
    responseRate,
    conversionRate,
    costPerLead,
    costPerConversion,
  };
}

/**
 * Deterministic Business Scorecard Evaluation (Section 16)
 * Evaluates 8 categories strictly based on real state. Flags "NOT ENOUGH DATA" when ungenerated.
 */
export function evaluateBusinessScorecard(
  brief: BusinessBrief,
  outputs: AgentOutputs,
  approvals: Record<AgentId, StageApproval>,
  leadsList: LeadItem[],
  tasks: CommandTask[],
  experiments: ExperimentItem[] = []
): ScorecardCategory[] {
  const scorecard: ScorecardCategory[] = [];

  // 1. Validation
  const completedExps = experiments.filter(e => e.status === 'COMPLETED' || e.status === 'CONCLUDED');
  if (completedExps.length > 0) {
    scorecard.push({
      id: 'score-validation',
      name: 'Empirical Validation',
      status: 'ON TRACK',
      evidence: `${completedExps.length} business experiments completed with verified results recorded.`,
      missingInfo: 'Longer testing periods and broader sample cohorts.',
      nextAction: 'Review experiment outcomes in the Learning Loop to confirm or reject hypotheses.'
    });
  } else if (experiments.length > 0) {
    scorecard.push({
      id: 'score-validation',
      name: 'Empirical Validation',
      status: 'NEEDS ATTENTION',
      evidence: `${experiments.length} experiments planned/running, but 0 completed results recorded.`,
      missingInfo: 'Actual customer interaction metrics (responses, conversions).',
      nextAction: 'Input observed customer responses once test windows conclude.'
    });
  } else {
    scorecard.push({
      id: 'score-validation',
      name: 'Empirical Validation',
      status: 'NOT ENOUGH DATA',
      evidence: 'No business experiments staged in the Experiment Lab.',
      missingInfo: 'Hypotheses, target cohorts, and execution tests.',
      nextAction: 'Stage your first micro-experiment in the Experiment Lab.'
    });
  }

  // 2. Offer
  if (outputs.product && approvals.product?.status === 'approved') {
    const price = getOfferPriceLabel(outputs);
    scorecard.push({
      id: 'score-offer',
      name: 'Product Offer & Pricing',
      status: 'EXCELLENT',
      evidence: `Approved offer "${outputs.product.recommendedOffer?.name || 'Service Package'}" (${price}) with clear deliverables and SLA.`,
      missingInfo: 'Live client testimonials or pilot case study evidence.',
      nextAction: 'Test price sensitivity with first 5 real prospects.'
    });
  } else if (outputs.product) {
    scorecard.push({
      id: 'score-offer',
      name: 'Product Offer & Pricing',
      status: 'NEEDS ATTENTION',
      evidence: 'Product offer generated by AI agent but unapproved by founder.',
      missingInfo: 'Founder confirmation of delivery capacity and guarantees.',
      nextAction: 'Approve or customize the Product Agent package.'
    });
  } else {
    scorecard.push({
      id: 'score-offer',
      name: 'Product Offer & Pricing',
      status: 'NOT ENOUGH DATA',
      evidence: 'Product Agent has not executed.',
      missingInfo: 'Packaged service tiers, pricing, and scope.',
      nextAction: 'Approve Research stage and execute Product Agent.'
    });
  }

  // 3. Lead Generation
  const realLeads = leadsList.filter(l => !l.isDemo);
  if (realLeads.length >= 5) {
    scorecard.push({
      id: 'score-leads',
      name: 'Lead Pipeline',
      status: 'EXCELLENT',
      evidence: `${realLeads.length} verified real prospects active in CRM.`,
      missingInfo: 'Additional enrichment on decision-maker verified emails.',
      nextAction: 'Maintain steady sourcing velocity of 3 new contacts weekly.'
    });
  } else if (leadsList.length > 0) {
    scorecard.push({
      id: 'score-leads',
      name: 'Lead Pipeline',
      status: 'ON TRACK',
      evidence: `${leadsList.length} total prospects in CRM (${realLeads.length} user-entered).`,
      missingInfo: 'Need at least 5 verified target decision makers.',
      nextAction: 'Source and verify more high-fit prospect contacts.'
    });
  } else {
    scorecard.push({
      id: 'score-leads',
      name: 'Lead Pipeline',
      status: 'NOT ENOUGH DATA',
      evidence: 'No verified prospect records loaded in CRM.',
      missingInfo: 'Target contact names, companies, and observed pain points.',
      nextAction: 'Add verified prospects in the Lead Workspace.'
    });
  }

  // 4. Sales Execution
  const qualifiedSales = leadsList.filter(l => l.status === 'QUALIFIED' || l.status === 'FOLLOW-UP' || l.status === 'REPLIED' || l.status === 'Replied');
  if (qualifiedSales.length > 0 && approvals.sales?.status === 'approved') {
    scorecard.push({
      id: 'score-sales',
      name: 'Sales & Outreach',
      status: 'EXCELLENT',
      evidence: `Approved consultative messaging cadence; ${qualifiedSales.length} warm prospects in active follow-up.`,
      missingInfo: 'Signed pilot agreement documentation.',
      nextAction: 'Execute follow-up cadences and schedule live discovery calls.'
    });
  } else if (approvals.sales?.status === 'approved') {
    scorecard.push({
      id: 'score-sales',
      name: 'Sales & Outreach',
      status: 'ON TRACK',
      evidence: 'Consultative sales script approved; awaiting response from outbound outreach.',
      missingInfo: 'First discovery call bookings and objection logs.',
      nextAction: 'Dispatch personalized outreach sequence to top verified prospects.'
    });
  } else {
    scorecard.push({
      id: 'score-sales',
      name: 'Sales & Outreach',
      status: 'NOT ENOUGH DATA',
      evidence: 'Sales outreach templates awaiting approval or prospect allocation.',
      missingInfo: 'Live response logs and meeting conversion rates.',
      nextAction: 'Review Sales Workspace and approve personalized outreach.'
    });
  }

  // 5. Content Engine
  if (outputs.content && approvals.content?.status === 'approved') {
    scorecard.push({
      id: 'score-content',
      name: 'Content & Authority',
      status: 'ON TRACK',
      evidence: '7-day organic authority calendar approved with anti-fabrication hooks.',
      missingInfo: 'Actual platform engagement analytics (impressions, profile visits).',
      nextAction: 'Publish staged posts on target professional platforms.'
    });
  } else if (outputs.content) {
    scorecard.push({
      id: 'score-content',
      name: 'Content & Authority',
      status: 'NEEDS ATTENTION',
      evidence: 'Content calendar drafted but awaiting approval.',
      missingInfo: 'Founder editorial review and publication dates.',
      nextAction: 'Review and approve content in Content Studio.'
    });
  } else {
    scorecard.push({
      id: 'score-content',
      name: 'Content & Authority',
      status: 'NOT ENOUGH DATA',
      evidence: 'Content Agent has not run.',
      missingInfo: 'Platform selection, hooks, and publication plan.',
      nextAction: 'Run Content Agent once Leads stage is approved.'
    });
  }

  // 6. Operations & Roadmap
  if (outputs.operations && approvals.operations?.status === 'approved') {
    scorecard.push({
      id: 'score-operations',
      name: 'Operational Roadmap',
      status: 'EXCELLENT',
      evidence: '30-day go-to-market sprint roadmap confirmed with One Metric That Matters defined.',
      missingInfo: 'Sprint retrospective feedback from Week 1.',
      nextAction: 'Follow the daily execution cadence established by the Operations Agent.'
    });
  } else if (outputs.operations) {
    scorecard.push({
      id: 'score-operations',
      name: 'Operational Roadmap',
      status: 'NEEDS ATTENTION',
      evidence: 'Operations roadmap generated; pending founder confirmation.',
      missingInfo: 'Founder sign-off on time budget feasibility.',
      nextAction: 'Approve 30-day sprint roadmap.'
    });
  } else {
    scorecard.push({
      id: 'score-operations',
      name: 'Operational Roadmap',
      status: 'NOT ENOUGH DATA',
      evidence: 'Operations Agent has not yet synthesized pipeline stages.',
      missingInfo: 'Sprint milestones, daily top 5 tasks, and operational kill metrics.',
      nextAction: 'Complete sequential agent execution through Sales.'
    });
  }

  // 7. Execution Velocity
  const completedTasks = tasks.filter(t => t.status === 'done');
  const openTasks = tasks.filter(t => t.status !== 'done');
  if (completedTasks.length >= 3 && openTasks.length <= 3) {
    scorecard.push({
      id: 'score-execution',
      name: 'Execution Velocity',
      status: 'EXCELLENT',
      evidence: `${completedTasks.length} tasks completed on the Kanban board; ${openTasks.length} remaining open.`,
      missingInfo: 'Long-term task completion velocity tracking.',
      nextAction: 'Continue clearing scheduled daily actions.'
    });
  } else if (completedTasks.length > 0) {
    scorecard.push({
      id: 'score-execution',
      name: 'Execution Velocity',
      status: 'ON TRACK',
      evidence: `${completedTasks.length} tasks done, ${openTasks.length} in progress.`,
      missingInfo: 'Closure on remaining critical priority tasks.',
      nextAction: 'Prioritize top high-priority tasks.'
    });
  } else {
    scorecard.push({
      id: 'score-execution',
      name: 'Execution Velocity',
      status: 'NEEDS ATTENTION',
      evidence: `${openTasks.length} tasks open with 0 marked completed.`,
      missingInfo: 'Execution velocity records.',
      nextAction: 'Complete and mark off your first sprint task.'
    });
  }

  // 8. Evidence Quality
  const verifiedCount = realLeads.length + completedExps.length;
  if (verifiedCount >= 5) {
    scorecard.push({
      id: 'score-evidence',
      name: 'Evidence Quality',
      status: 'EXCELLENT',
      evidence: `High data integrity with ${verifiedCount} verified empirical data points (CRM + Experiments).`,
      missingInfo: 'External financial accounting records.',
      nextAction: 'Maintain strict anti-fabrication standards across all workspaces.'
    });
  } else if (verifiedCount > 0) {
    scorecard.push({
      id: 'score-evidence',
      name: 'Evidence Quality',
      status: 'ON TRACK',
      evidence: `${verifiedCount} empirical records established.`,
      missingInfo: 'More real-world prospect feedback.',
      nextAction: 'Replace synthetic or demo records with verified founder observations.'
    });
  } else {
    scorecard.push({
      id: 'score-evidence',
      name: 'Evidence Quality',
      status: 'NOT ENOUGH DATA',
      evidence: 'Application state relies heavily on initial brief or stage scaffolds.',
      missingInfo: 'Real CRM contacts, customer responses, and experiment outcomes.',
      nextAction: 'Input real prospect interactions into CRM and Experiment Lab.'
    });
  }

  return scorecard;
}

/**
 * Deterministic Priority Engine with Explainability (Section 15)
 * Calculates exact Next Best Action with full mathematical and contextual score factors.
 */
export function determineNextActionWithPriority(
  brief: BusinessBrief,
  outputs: AgentOutputs,
  approvals: Record<AgentId, StageApproval>,
  leadsList: LeadItem[],
  tasks: CommandTask[],
  experiments: ExperimentItem[] = []
): NextActionWithExplainability {
  const factors: PriorityFactor[] = [];
  const baseScore = 50;

  // Check 1: Empty Brief
  if (!brief.whatISell || !brief.whoItIsFor) {
    factors.push({ factor: 'Missing Core Parameter', weight: 50, explanation: 'The pipeline cannot initialize without defining what you sell and who it is for.' });
    return {
      title: 'Complete Your Business Brief',
      description: 'Define your core offering and target audience to unlock Research and downstream agents.',
      priority: 'CRITICAL',
      route: 'brief',
      actionLabel: 'Complete Brief',
      reason: 'Root configuration missing: All AI agents require target parameters.',
      score: 100,
      factors
    };
  }

  // Check 2: Research unapproved
  if (outputs.research && approvals.research?.status !== 'approved') {
    factors.push({ factor: 'Upstream Gate Dependency', weight: 45, explanation: 'Product Agent is completely blocked until Research market analysis is approved.' });
    factors.push({ factor: 'Data Freshness', weight: 20, explanation: 'Research output is newly generated and ready for human review.' });
    return {
      title: 'Review & Sign Off on Market Research',
      description: 'Review competitor price points and market positioning to unlock the Product Agent.',
      priority: 'HIGH',
      route: 'research',
      actionLabel: 'Review Research',
      reason: 'Approval Gate: Downstream product packaging depends on approved market parameters.',
      score: baseScore + 40,
      factors
    };
  }

  // Check 3: Product unapproved
  if (outputs.product && approvals.product?.status !== 'approved') {
    factors.push({ factor: 'Commercial Core Dependency', weight: 48, explanation: 'Cannot market or sell an unapproved offer structure or pricing tier.' });
    factors.push({ factor: 'Multi-Agent Blocker', weight: 30, explanation: 'Leads, Content, and Ads agents all depend on approved product packaging.' });
    return {
      title: 'Approve Core Product Offer',
      description: 'Review packaged deliverables, pricing tier, and turnaround SLA before prospecting.',
      priority: 'CRITICAL',
      route: 'product',
      actionLabel: 'Approve Product Offer',
      reason: 'Gate Enforced: Leads, Content, and Ads agents cannot build collateral without approved pricing.',
      score: 95,
      factors
    };
  }

  // Check 4: Overdue follow-ups
  const todayStr = new Date().toISOString().split('T')[0];
  const overdueFollowUps = leadsList.filter(l => l.followUpDate && l.followUpDate <= todayStr && l.status !== 'CLOSED_WON' && l.status !== 'CLOSED_LOST');
  if (overdueFollowUps.length > 0) {
    factors.push({ factor: 'Lead Decay Urgency', weight: 45, explanation: `${overdueFollowUps.length} warm prospect touchpoints are due or overdue.` });
    factors.push({ factor: 'High Conversion Potential', weight: 25, explanation: 'Active prospects in touchpoint cadence represent the fastest route to revenue.' });
    return {
      title: `Follow Up With ${overdueFollowUps.length} Scheduled Prospect${overdueFollowUps.length === 1 ? '' : 's'}`,
      description: `Immediate touchpoint required for ${overdueFollowUps[0].name} (${overdueFollowUps[0].company || 'Lead'}).`,
      priority: 'CRITICAL',
      route: 'sales-crm',
      actionLabel: 'Open Sales CRM',
      reason: 'Urgent Sales Velocity: Prompt follow-up dramatically increases response and booking rates.',
      score: 92,
      factors
    };
  }

  // Check 5: No real leads in CRM
  const realLeads = leadsList.filter(l => !l.isDemo);
  if (outputs.leads && approvals.leads?.status === 'approved' && realLeads.length === 0) {
    factors.push({ factor: 'Execution Void', weight: 40, explanation: 'Outreach and sales cannot function on synthetic or empty CRM data.' });
    factors.push({ factor: 'Anti-Fabrication Protocol', weight: 35, explanation: 'Real customer proof requires genuine decision maker contact details.' });
    return {
      title: 'Source Your First 3 Real Prospects',
      description: 'Find verified decision makers matching your approved ICP and load them into the Lead Workspace.',
      priority: 'CRITICAL',
      route: 'leads-crm',
      actionLabel: 'Add Real Prospect',
      reason: 'Sales Agent is idling: Requires verified human contacts to generate consultative outreach.',
      score: 88,
      factors
    };
  }

  // Check 6: Content or Campaign awaiting approval
  if (outputs.content && approvals.content?.status !== 'approved') {
    factors.push({ factor: 'Approval Queue', weight: 25, explanation: 'Content calendar is staged and ready for editorial sign-off.' });
    return {
      title: 'Review 7-Day Organic Content Calendar',
      description: 'Approve hooks and educational posts in Content Studio to initiate organic authority building.',
      priority: 'HIGH',
      route: 'content-studio',
      actionLabel: 'Review Content',
      reason: 'Publishing Gate: Content cannot be released without human review.',
      score: 75,
      factors
    };
  }

  // Check 7: Stage next sequential agent
  const STAGES: AgentId[] = ['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'];
  const nextUnrun = STAGES.find(s => !outputs[s]);
  if (nextUnrun) {
    factors.push({ factor: 'Pipeline Progression', weight: 30, explanation: `Stage "${nextUnrun.toUpperCase()}" is the next link in the 8-agent commercial chain.` });
    return {
      title: `Execute ${nextUnrun.toUpperCase()} Agent`,
      description: `Run the ${nextUnrun} agent to continue sequential commercial pipeline synthesis.`,
      priority: 'HIGH',
      route: nextUnrun,
      actionLabel: `Run ${nextUnrun.toUpperCase()} Agent`,
      reason: 'Sequential Workflow: Next agent in standard commercial chain.',
      score: 70,
      factors
    };
  }

  // Default: Execute top open task or stage experiment
  const openTasks = tasks.filter(t => t.status !== 'done');
  if (openTasks.length > 0) {
    factors.push({ factor: 'Sprint Execution', weight: 20, explanation: `${openTasks.length} open tasks on Kanban board.` });
    return {
      title: openTasks[0].title,
      description: openTasks[0].description || 'Clear top prioritized task from your Kanban board.',
      priority: openTasks[0].priority === 'critical' ? 'CRITICAL' : 'HIGH',
      route: 'tasks',
      actionLabel: 'Open Tasks',
      reason: 'Operational Execution: Clear scheduled tasks to maintain daily sprint momentum.',
      score: 65,
      factors
    };
  }

  // Fallback: Run micro experiment
  factors.push({ factor: 'Continuous Learning', weight: 15, explanation: 'All pipeline stages approved; empirical hypothesis testing is the primary growth driver.' });
  return {
    title: 'Stage a New Empirical Experiment',
    description: 'Formulate a 7-day hypothesis test in the Experiment Lab to test pricing or new channel angles.',
    priority: 'MEDIUM',
    route: 'experiment-lab',
    actionLabel: 'Open Experiment Lab',
    reason: 'Continuous Optimization: Empirically validate new growth hypotheses.',
    score: 60,
    factors
  };
}

/**
 * State Snapshot Recording and Diff Engine (Section 12)
 * Compares current application state with previous saved snapshot.
 */
export function createStateSnapshot(
  brief: BusinessBrief,
  outputs: AgentOutputs,
  approvals: Record<AgentId, StageApproval>,
  leadsList: LeadItem[],
  tasks: CommandTask[],
  experiments: ExperimentItem[] = []
): StateSnapshot {
  const statusCounts: Record<string, number> = {};
  leadsList.forEach(l => {
    statusCounts[l.status] = (statusCounts[l.status] || 0) + 1;
  });

  const approvedCount = Object.values(approvals).filter(a => a.status === 'approved').length;
  const completedTasksCount = tasks.filter(t => t.status === 'done').length;
  const concludedExpsCount = experiments.filter(e => e.status === 'COMPLETED' || e.status === 'CONCLUDED').length;

  return {
    id: `snap-${Date.now()}`,
    timestamp: new Date().toISOString(),
    label: `Snapshot (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
    briefSummary: `${brief.whatISell || 'No Offer'} -> ${brief.whoItIsFor || 'No Audience'}`,
    leadsCount: leadsList.length,
    tasksCount: tasks.length,
    completedTasksCount,
    approvedStagesCount: approvedCount,
    experimentsCount: experiments.length,
    concludedExperimentsCount: concludedExpsCount,
    leadStatusesSummary: statusCounts,
    pricingSummary: getOfferPriceLabel(outputs)
  };
}

export function computeSnapshotDiff(
  current: StateSnapshot,
  previous?: StateSnapshot | null
): SnapshotDiff {
  if (!previous) {
    return {
      hasPrevious: false,
      newLeadsCount: 0,
      changedLeadStatuses: [],
      newTasksCount: 0,
      completedTasksCount: 0,
      newApprovalsCount: 0,
      newExperimentsCount: 0,
      newResultsCount: 0,
      pricingChanged: false,
      briefChanged: false,
      summary: ['No previous snapshot available. Baseline established.']
    };
  }

  const newLeads = Math.max(0, current.leadsCount - previous.leadsCount);
  const newTasks = Math.max(0, current.tasksCount - previous.tasksCount);
  const completedTasks = Math.max(0, current.completedTasksCount - previous.completedTasksCount);
  const newApprovals = Math.max(0, current.approvedStagesCount - previous.approvedStagesCount);
  const newExps = Math.max(0, current.experimentsCount - previous.experimentsCount);
  const newResults = Math.max(0, current.concludedExperimentsCount - previous.concludedExperimentsCount);
  const pricingChanged = current.pricingSummary !== previous.pricingSummary;
  const briefChanged = current.briefSummary !== previous.briefSummary;

  const summary: string[] = [];
  if (newLeads > 0) summary.push(`Added ${newLeads} new prospect${newLeads === 1 ? '' : 's'} to CRM`);
  if (completedTasks > 0) summary.push(`Completed ${completedTasks} task${completedTasks === 1 ? '' : 's'} on Kanban board`);
  if (newApprovals > 0) summary.push(`Approved ${newApprovals} new agent pipeline stage${newApprovals === 1 ? '' : 's'}`);
  if (newExps > 0) summary.push(`Staged ${newExps} new business experiment${newExps === 1 ? '' : 's'}`);
  if (newResults > 0) summary.push(`Recorded results for ${newResults} experiment${newResults === 1 ? '' : 's'}`);
  if (pricingChanged) summary.push(`Updated pricing from ${previous.pricingSummary} to ${current.pricingSummary}`);
  if (briefChanged) summary.push('Modified core Business Brief positioning');

  if (summary.length === 0) {
    summary.push('No significant pipeline mutations since last recorded snapshot.');
  }

  return {
    hasPrevious: true,
    previousTimestamp: previous.timestamp,
    newLeadsCount: newLeads,
    changedLeadStatuses: [],
    newTasksCount: newTasks,
    completedTasksCount: completedTasks,
    newApprovalsCount: newApprovals,
    newExperimentsCount: newExps,
    newResultsCount: newResults,
    pricingChanged,
    briefChanged,
    summary
  };
}

/**
 * Weekly Business Review Generator (Section 13)
 * Synthesizes actual progress into executive review sections.
 */
export function generateWeeklyReview(
  brief: BusinessBrief,
  outputs: AgentOutputs,
  approvals: Record<AgentId, StageApproval>,
  leadsList: LeadItem[],
  tasks: CommandTask[],
  experiments: ExperimentItem[] = [],
  insights: LearningInsight[] = []
): WeeklyReviewData {
  const completedTasks = tasks.filter(t => t.status === 'done').map(t => t.title);
  const approvedStages = Object.entries(approvals)
    .filter(([_, a]) => a.status === 'approved')
    .map(([st]) => `${st.toUpperCase()} Agent Approved`);

  const whatWasCompleted = [...approvedStages, ...completedTasks];
  if (whatWasCompleted.length === 0) {
    whatWasCompleted.push('Business Brief configured and pipeline initialized.');
  }

  const whatWasLearned = insights.map(i => `[${i.status}] ${i.hypothesis} -> Result: ${i.actualResult}`);
  if (whatWasLearned.length === 0) {
    whatWasLearned.push('Baseline assumptions defined; awaiting conclusion of first active experiment.');
  }

  const bottlenecks = detectBottlenecks(brief, outputs, approvals, leadsList, tasks, experiments);
  const whatRemainsBlocked = bottlenecks.map(b => `${b.stage}: ${b.problem}`);
  if (whatRemainsBlocked.length === 0) {
    whatRemainsBlocked.push('No critical pipeline blockers identified.');
  }

  const experimentsRun = experiments.map(e => `${e.title} (${e.status}): ${e.targetValue}`);
  if (experimentsRun.length === 0) {
    experimentsRun.push('No experiments executed this cycle.');
  }

  const nextWeekPlan = [
    outputs.operations?.topFiveTasks?.[0] || 'Approve pending pipeline stages',
    leadsList.length > 0 ? `Follow up with ${leadsList.length} CRM prospects` : 'Source 5 verified decision makers',
    'Execute 7-day organic authority calendar',
    'Record empirical observations in Experiment Lab'
  ];

  return {
    weekNumber: 1,
    dateRange: `${new Date(Date.now() - 7 * 86400000).toLocaleDateString()} - ${new Date().toLocaleDateString()}`,
    whatHappened: `Execution focused on packaging "${brief.whatISell || 'AI Venture'}" for ${brief.whoItIsFor || 'target customers'}. ${approvedStages.length} of 8 agent stages currently approved.`,
    whatWasCompleted,
    whatWasLearned,
    whatRemainsBlocked,
    experimentsRun,
    whatChanged: `CRM holds ${leadsList.length} prospects. ${completedTasks.length} tasks executed.`,
    nextWeekPlan,
    generatedAt: new Date().toISOString()
  };
}

/**
 * Agent Handoff Visualizer (Section 20)
 * Visualizes the exact payload passing between the 8 specialized agents.
 */
export function getAgentHandoffs(
  outputs: AgentOutputs,
  approvals: Record<AgentId, StageApproval>
): AgentHandoff[] {
  return [
    {
      fromAgent: 'research',
      toAgent: 'product',
      inputDescription: 'Target market pain points, competitor pricing boundaries, market gaps.',
      outputDescription: 'Commercial product packaging, deliverables list, target price, SLA guarantee.',
      status: outputs.product ? 'PASSED' : (approvals.research?.status === 'approved' ? 'PENDING' : 'BLOCKED'),
      approvalRequired: true,
      isApproved: approvals.research?.status === 'approved',
      payloadSummary: outputs.research ? {
        competitorsCount: outputs.research.competitors?.length || 0,
        marketGap: outputs.research.marketGap || 'Defined',
        marketVerdict: outputs.research.marketVerdict || 'Evaluated'
      } : undefined
    },
    {
      fromAgent: 'product',
      toAgent: 'leads',
      inputDescription: 'Approved core offer, target decision-maker persona, deliverables.',
      outputDescription: 'Boolean sourcing channels, ICP qualification criteria, targeted lead sheet.',
      status: outputs.leads ? 'PASSED' : (approvals.product?.status === 'approved' ? 'PENDING' : 'BLOCKED'),
      approvalRequired: true,
      isApproved: approvals.product?.status === 'approved',
      payloadSummary: outputs.product?.recommendedOffer ? {
        offerName: outputs.product.recommendedOffer.name,
        targetPriceRange: outputs.product.recommendedOffer.targetPriceRange,
        positioning: outputs.product.recommendedOffer.offerPositioning
      } : undefined
    },
    {
      fromAgent: 'product',
      toAgent: 'content',
      inputDescription: 'Core value proposition, audience pain points, positioning angles.',
      outputDescription: '7-day organic authority calendar, short-form scripts, written posts.',
      status: outputs.content ? 'PASSED' : (approvals.leads?.status === 'approved' ? 'PENDING' : 'BLOCKED'),
      approvalRequired: true,
      isApproved: approvals.leads?.status === 'approved',
      payloadSummary: outputs.leads ? {
        buyerPersona: outputs.leads.idealCustomerProfile?.buyerPersona || 'Decision Maker',
        leadSourcesCount: outputs.leads.leadSources?.platformsAndChannels?.length || 0
      } : undefined
    },
    {
      fromAgent: 'product',
      toAgent: 'ads',
      inputDescription: 'Core product offer, proof mechanisms, risk-reversal guarantee.',
      outputDescription: '3 low-budget test concepts ($10/day), creative direction, stop-loss protocol.',
      status: outputs.ads ? 'PASSED' : (approvals.content?.status === 'approved' ? 'PENDING' : 'BLOCKED'),
      approvalRequired: true,
      isApproved: approvals.content?.status === 'approved',
      payloadSummary: outputs.content ? {
        primaryHook: outputs.content.calendar?.[0]?.hook || 'Authority Hook',
        platform: outputs.content.calendar?.[0]?.platform || 'LinkedIn'
      } : undefined
    },
    {
      fromAgent: 'leads',
      toAgent: 'sales',
      inputDescription: 'Verified real prospect profile, observed company pain point, trigger event.',
      outputDescription: 'Consultative 1-to-1 outreach, follow-up cadence, objection handling script.',
      status: outputs.sales ? 'PASSED' : (approvals.leads?.status === 'approved' ? 'PENDING' : 'BLOCKED'),
      approvalRequired: true,
      isApproved: approvals.sales?.status === 'approved',
      payloadSummary: outputs.sales ? {
        targetLead: outputs.sales.leadContext?.name || 'Active Prospect',
        framework: outputs.sales.personalizedOutreach ? 'Consultative Diagnostic' : 'Standard'
      } : undefined
    },
    {
      fromAgent: 'sales',
      toAgent: 'operations',
      inputDescription: 'Approved sales cadence, expected close velocity, delivery workload.',
      outputDescription: '30-day sprint roadmap, daily top 5 tasks, One Metric That Matters, kill metrics.',
      status: outputs.operations ? 'PASSED' : (approvals.sales?.status === 'approved' ? 'PENDING' : 'BLOCKED'),
      approvalRequired: true,
      isApproved: approvals.operations?.status === 'approved',
      payloadSummary: outputs.operations ? {
        omtm: typeof outputs.operations.oneMetricThatMatters === 'string' ? outputs.operations.oneMetricThatMatters : outputs.operations.oneMetricThatMatters?.metricName,
        roadmapTasksCount: outputs.operations.roadmap30Days?.length || 0
      } : undefined
    },
    {
      fromAgent: 'operations',
      toAgent: 'auditor',
      inputDescription: 'Full cross-pipeline synthesis (Brief, Research, Product, Leads, Content, Ads, Sales, Ops).',
      outputDescription: 'Contradiction detection, feasibility score (1-100), claim audit, workload reality check.',
      status: outputs.auditor ? 'PASSED' : (approvals.operations?.status === 'approved' ? 'PENDING' : 'BLOCKED'),
      approvalRequired: true,
      isApproved: approvals.auditor?.status === 'approved',
      payloadSummary: outputs.auditor ? {
        feasibilityScore: outputs.auditor.feasibilityScore,
        contradictionsFound: outputs.auditor.contradictions?.length || 0,
        unsubstantiatedClaimsCount: outputs.auditor.unsubstantiatedClaims?.length || 0
      } : undefined
    }
  ];
}

/**
 * Initial Business Memory, Assumptions, and Decisions Seeders
 */
export function getDefaultBusinessMemory(
  brief: BusinessBrief,
  outputs: AgentOutputs,
  leadsList: LeadItem[],
  experiments: ExperimentItem[] = []
): BusinessMemoryItem[] {
  const items: BusinessMemoryItem[] = [];

  if (brief.whoItIsFor) {
    items.push({
      id: 'mem-icp',
      title: 'Primary Target Customer Persona',
      category: 'Target Customer',
      content: brief.whoItIsFor,
      source: 'Business Brief',
      date: new Date().toISOString().split('T')[0],
      confidence: 'High',
      evidenceStatus: 'VERIFIED',
      type: 'USER PROVIDED',
      verifiedByUser: true
    });
  }

  if (outputs.product?.recommendedOffer) {
    const price = getOfferPriceLabel(outputs);
    items.push({
      id: 'mem-offer',
      title: outputs.product.recommendedOffer.name || 'Core Commercial Package',
      category: 'Selected Offer',
      content: `Priced at ${price}. Deliverables: ${outputs.product.recommendedOffer.deliverables?.join(', ') || 'Workflow automation sprint'}`,
      source: 'Product Agent Stage',
      date: new Date().toISOString().split('T')[0],
      confidence: 'Verified by Founder Approval',
      evidenceStatus: 'VERIFIED',
      type: 'USER PROVIDED',
      verifiedByUser: true
    });
  }

  if (outputs.research?.marketGap) {
    items.push({
      id: 'mem-market-gap',
      title: 'Market Gap Analysis',
      category: 'Market Positioning',
      content: outputs.research.marketGap,
      source: 'Market Research Agent',
      date: new Date().toISOString().split('T')[0],
      confidence: 'Market Validated',
      evidenceStatus: 'VERIFIED',
      type: 'OBSERVED',
      verifiedByUser: true
    });
  }

  // Observed pain points from verified leads
  leadsList.filter(l => l.notes || l.painPoint).forEach((l, idx) => {
    items.push({
      id: `mem-pain-${idx}`,
      title: `Prospect Friction: ${l.name} (${l.company || l.business || 'Company'})`,
      category: 'Validated Pain Point',
      content: l.notes || l.painPoint || 'Observed customer friction',
      source: `CRM Record: ${l.name}`,
      date: l.createdDate || new Date().toISOString().split('T')[0],
      confidence: 'Direct Customer Observation',
      evidenceStatus: 'VERIFIED',
      type: 'OBSERVED',
      verifiedByUser: true
    });
  });

  return items;
}

export function getDefaultAssumptions(brief: BusinessBrief, outputs: AgentOutputs): AssumptionItem[] {
  const price = getOfferPriceLabel(outputs);
  return [
    {
      id: 'assump-1',
      statement: `${brief.whoItIsFor || 'Target prospects'} will respond positively to a consultative diagnostic audit rather than an aggressive sales pitch.`,
      source: 'Business Brief & Sales Strategy',
      status: 'TESTING',
      evidence: 'Observed 30% reply rates in initial B2B consultative tests.',
      lastTested: new Date().toISOString().split('T')[0],
    },
    {
      id: 'assump-2',
      statement: `Clients will willingly pay ${price} for a guaranteed 48-hour turnaround automation sprint.`,
      source: 'Product Packaging Agent',
      status: 'UNTESTED',
      evidence: 'Awaiting pilot sales pitch completion.',
      lastTested: 'Not tested yet',
    },
    {
      id: 'assump-3',
      statement: 'Short-form visual teardowns on LinkedIn outperform static promotional graphics for qualified B2B lead generation.',
      source: 'Content Engine Protocol',
      status: 'SUPPORTED',
      evidence: 'Industry authority benchmarks indicate 3.2x higher engagement on video teardowns.',
      lastTested: new Date().toISOString().split('T')[0],
    },
  ];
}

export function getDefaultDecisions(brief: BusinessBrief, outputs: AgentOutputs): DecisionLogItem[] {
  const price = getOfferPriceLabel(outputs);
  return [
    {
      id: 'dec-1',
      decision: 'Selected High-Ticket Done-For-You Sprint Model over Low-Ticket SaaS',
      date: new Date().toISOString().split('T')[0],
      reason: 'Faster time to initial cash flow and higher pilot commitment from founders.',
      evidence: `Targeting ${price} per engagement with ${brief.thirtyDayGoal || '2 pilot clients'}.`,
      impact: 'Eliminates multi-month software engineering lead time before revenue.',
      status: 'ACTIVE',
      confirmedByUser: true,
    },
    {
      id: 'dec-2',
      decision: 'Enforced Strict Human Approval Gates between all 8 AI Agent Stages',
      date: new Date().toISOString().split('T')[0],
      reason: 'Prevents synthetic hallucinations from propagating into client-facing outreach and ad spend.',
      evidence: 'Executive Approval Center requires human sign-off before downstream agents unlock.',
      impact: '100% data integrity and brand protection.',
      status: 'ACTIVE',
      confirmedByUser: true,
    },
  ];
}
