import { 
  BusinessBrief, 
  AgentOutputs, 
  StageApproval, 
  LeadItem, 
  CommandTask, 
  CommandView, 
  AgentId,
  NextActionRecommendation 
} from '../types';

export function determineNextAction(
  brief?: BusinessBrief,
  outputs?: AgentOutputs,
  approvals?: Record<AgentId, StageApproval>,
  leadsList?: LeadItem[],
  tasks?: CommandTask[]
): NextActionRecommendation {
  const safeBrief = brief || { whatISell: '', whoItIsFor: '', whereCustomersAre: '', budgetAndTime: '', unfairAdvantage: '', thirtyDayGoal: '' };
  const safeOutputs = outputs || {};
  const safeApprovals = approvals || ({} as Record<AgentId, StageApproval>);
  const safeLeads = leadsList || [];
  const safeTasks = tasks || [];

  // 1. Check Business Brief Completeness
  const hasBriefSelling = Boolean(safeBrief.whatISell?.trim());
  const hasBriefAudience = Boolean(safeBrief.whoItIsFor?.trim());
  if (!hasBriefSelling || !hasBriefAudience) {
    return {
      title: 'Complete Business Brief',
      description: 'Your core product offering, target ICP, and commercial constraints must be established before launching AI agent pipelines.',
      priority: 'CRITICAL',
      route: 'brief',
      actionLabel: 'Complete Brief',
      reason: 'Business brief is missing foundational fields (What you sell / Target customer).'
    };
  }

  // 2. Check Stage Approval Gates in sequential order
  // Stage 1: Research
  if (safeOutputs.research && safeApprovals.research?.status !== 'approved') {
    return {
      title: 'Review Market Research',
      description: 'Research Agent completed the competitive landscape, customer problem analysis, and market demand snapshot. Human sign-off is required.',
      priority: 'HIGH',
      route: 'research',
      actionLabel: 'Review Research',
      reason: 'Product Stage remains locked until Research output is explicitly approved.'
    };
  }
  if (!safeOutputs.research) {
    return {
      title: 'Run Market Research Agent',
      description: 'Analyze competitors, validate customer pain points, and assess willingness to pay with Agent 1.',
      priority: 'HIGH',
      route: 'research',
      actionLabel: 'Run Research',
      reason: 'Market Research has not yet been executed for this brief.'
    };
  }

  // Stage 2: Product
  if (safeOutputs.product && safeApprovals.product?.status !== 'approved') {
    return {
      title: 'Review Product Architecture',
      description: 'Product Agent formulated scored packages, pricing tiers, and delivery checklists. Review and approve the core offer.',
      priority: 'HIGH',
      route: 'product',
      actionLabel: 'Review Product',
      reason: 'Leads Stage is gated until the Core Product Offer is signed off.'
    };
  }
  if (!safeOutputs.product && safeApprovals.research?.status === 'approved') {
    return {
      title: 'Run Product Agent',
      description: 'Generate high-margin packaging, pricing tiers, and delivery SLAs based on approved research.',
      priority: 'HIGH',
      route: 'product',
      actionLabel: 'Run Product',
      reason: 'Research is approved; product offer needs generation.'
    };
  }

  // Stage 3: Leads
  if (safeOutputs.leads && safeApprovals.leads?.status !== 'approved') {
    return {
      title: 'Review Lead Generation Strategy',
      description: 'Leads Agent defined Boolean search queries, qualification scoring criteria, and sourcing channels. Validate before prospect outreach.',
      priority: 'HIGH',
      route: 'leads',
      actionLabel: 'Review Leads Plan',
      reason: 'Downstream outreach and content stages require verified lead qualification criteria.'
    };
  }
  if (!safeOutputs.leads && safeApprovals.product?.status === 'approved') {
    return {
      title: 'Run Leads Agent',
      description: 'Synthesize ICP filters, search strings, and manual verification protocols.',
      priority: 'HIGH',
      route: 'leads',
      actionLabel: 'Run Leads Agent',
      reason: 'Product offer is approved; lead acquisition playbook needs synthesis.'
    };
  }

  // 3. Check Real CRM Leads
  const realLeads = safeLeads.filter(l => !l.isDemo);
  if (safeApprovals.leads?.status === 'approved' && realLeads.length === 0) {
    return {
      title: 'Add First Verified Prospect',
      description: 'Your Lead Generation strategy is approved, but there are zero real verified prospects in your CRM. Add an authentic decision-maker to begin 1-to-1 outreach.',
      priority: 'CRITICAL',
      route: 'leads-crm',
      actionLabel: 'Add First Lead',
      reason: 'Zero real prospects in CRM. Sales Agent strictly requires verified human targets.'
    };
  }

  // 4. Check Outreach Readiness on Real Leads
  const uncontactedRealLead = realLeads.find(l => {
    const status = (l.status || '').toUpperCase();
    return status === 'NEW' || status === 'QUALIFIED' || status === 'RANKED';
  });

  if (uncontactedRealLead) {
    // Check if outreach already drafted/approved
    const hasApprovedOutreach = uncontactedRealLead.generatedOutreach?.approved || Boolean(uncontactedRealLead.generatedOutreach?.initialMessage);
    if (hasApprovedOutreach && !uncontactedRealLead.generatedOutreach?.sent) {
      return {
        title: `Mark Contacted: ${uncontactedRealLead.name}`,
        description: `Approved 1-to-1 consultative message is staged for ${uncontactedRealLead.name} (${uncontactedRealLead.company || uncontactedRealLead.business}). Dispatch outreach and log contact status.`,
        priority: 'HIGH',
        route: 'sales-workspace',
        actionLabel: 'Review Outreach',
        reason: `Approved outreach message for ${uncontactedRealLead.name} is awaiting dispatch.`
      };
    }
    return {
      title: `Prepare Outreach for ${uncontactedRealLead.name}`,
      description: `Prospect ${uncontactedRealLead.name} at ${uncontactedRealLead.company || uncontactedRealLead.business} has not been contacted. Generate personalized 1-on-1 consultative messaging.`,
      priority: 'HIGH',
      route: 'sales-workspace',
      actionLabel: 'Prepare Outreach',
      reason: `Verified lead ${uncontactedRealLead.name} is awaiting personalized outreach generation.`
    };
  }

  // 5. Check Content Stage
  if (safeOutputs.content && safeApprovals.content?.status !== 'approved') {
    return {
      title: 'Review 7-Day Content Engine',
      description: 'Content Agent synthesized thought-leadership posts, carousel outlines, and video teardowns.',
      priority: 'MEDIUM',
      route: 'content-studio',
      actionLabel: 'Review Content',
      reason: 'Content deliverables require executive sign-off.'
    };
  }

  // 6. Check Ads Stage
  if (safeOutputs.ads && safeApprovals.ads?.status !== 'approved') {
    return {
      title: 'Review Low-Budget Ad Campaigns',
      description: 'Ads Agent produced micro-budget testing angles with explicit stop-loss kill metrics.',
      priority: 'MEDIUM',
      route: 'campaign-center',
      actionLabel: 'Review Campaigns',
      reason: 'Paid ad angles require operator review before launch.'
    };
  }

  // 7. Check Sales Stage
  if (safeOutputs.sales && safeApprovals.sales?.status !== 'approved') {
    return {
      title: 'Review Sales Strategy & Playbook',
      description: 'Sales Agent synthesized consultative discovery frameworks and objection handling responses.',
      priority: 'HIGH',
      route: 'sales',
      actionLabel: 'Review Sales Plan',
      reason: 'Consultative sales playbook requires approval.'
    };
  }

  // 8. Check Operations Stage
  if (safeOutputs.operations && safeApprovals.operations?.status !== 'approved') {
    return {
      title: 'Review Operations Sprint Roadmap',
      description: 'Operations Agent generated 30-day execution milestones and the One Metric That Matters (OMTM).',
      priority: 'MEDIUM',
      route: 'operations',
      actionLabel: 'Review Operations',
      reason: 'Operations roadmap requires executive sign-off.'
    };
  }

  // 9. Check Quality Auditor Stage
  if (safeOutputs.auditor && safeApprovals.auditor?.status !== 'approved') {
    return {
      title: 'Review Quality & Feasibility Audit',
      description: 'Auditor Agent performed contradiction analysis, workload feasibility scoring, and risk mitigation.',
      priority: 'HIGH',
      route: 'auditor',
      actionLabel: 'Review Audit',
      reason: 'Final audit report requires sign-off to complete commercial certification.'
    };
  }

  // 10. Check Open Pending Tasks
  const pendingTasks = safeTasks.filter(t => t.status === 'todo' || t.status === 'in_progress');
  if (pendingTasks.length > 0) {
    const highestPriorityTask = pendingTasks.find(t => t.priority === 'critical' || t.priority === 'high') || pendingTasks[0];
    return {
      title: `Execute Task: ${highestPriorityTask.title}`,
      description: highestPriorityTask.description || `You have ${pendingTasks.length} pending execution task(s) on your Task Board.`,
      priority: highestPriorityTask.priority === 'critical' ? 'CRITICAL' : 'MEDIUM',
      route: 'tasks',
      actionLabel: 'Open Task Board',
      reason: `${pendingTasks.length} active tasks awaiting completion.`
    };
  }

  // 11. Check if all stages are complete and approved
  const allStagesApproved = ['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'].every(
    stage => safeApprovals[stage as AgentId]?.status === 'approved'
  );

  if (allStagesApproved) {
    return {
      title: 'Review Master Business Dossier',
      description: 'All 8 strategic stages are fully validated and approved. Inspect the unified operational plan and export executive deliverables.',
      priority: 'LOW',
      route: 'dossier',
      actionLabel: 'Open Dossier',
      reason: 'Complete 8-agent commercial operating system is validated and operational.'
    };
  }

  // Fallback: Open Dashboard
  return {
    title: 'Review Operational Dashboard',
    description: 'Monitor live business readiness, pipeline health, and active agent execution.',
    priority: 'LOW',
    route: 'dashboard',
    actionLabel: 'Open Dashboard',
    reason: 'Application state is stable and awaiting user action.'
  };
}
