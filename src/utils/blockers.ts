import { 
  BusinessBrief, 
  AgentOutputs, 
  StageApproval, 
  LeadItem, 
  AgentId,
  BlockerItem,
  CommandTask,
  CommandView
} from '../types';

export function detectActiveBlockers(
  brief?: BusinessBrief,
  outputs?: AgentOutputs,
  approvals?: Record<AgentId, StageApproval>,
  leadsList?: LeadItem[],
  tasks?: CommandTask[]
): BlockerItem[] {
  const blockers: BlockerItem[] = [];

  const safeBrief = brief || { whatISell: '', whoItIsFor: '', whereCustomersAre: '', budgetAndTime: '', unfairAdvantage: '', thirtyDayGoal: '' };
  const safeOutputs = outputs || {};
  const safeApprovals = approvals || ({} as Record<AgentId, StageApproval>);
  const safeLeads = leadsList || [];
  const safeTasks = tasks || [];

  // 1. Missing Business Brief (CRITICAL)
  if (!safeBrief.whatISell?.trim() || !safeBrief.whoItIsFor?.trim()) {
    blockers.push({
      id: 'blocker-brief',
      title: 'Business Brief is incomplete',
      description: 'Foundational business positioning, product concept, and target audience must be established before running AI agents.',
      severity: 'CRITICAL',
      source: 'Business Brief',
      resolution: 'Complete the core fields in your Business Brief.',
      actionLabel: 'Complete Brief',
      route: 'brief',
      // backward compatibility
      category: 'Foundation',
      whyItMatters: 'All 8 autonomous agents require baseline context on your offering, audience, and unfair advantage.',
      howToResolve: 'Complete the Business Brief form with your core product concept.',
      resolveView: 'brief',
    });
  }

  // 2. Research awaiting approval (WARNING)
  if (safeOutputs.research && safeApprovals.research?.status !== 'approved') {
    blockers.push({
      id: 'blocker-research-approval',
      title: 'Research Agent requires approval',
      description: 'Market research snapshot and competitor analysis have been synthesized but require human review.',
      severity: 'WARNING',
      source: 'Market Research',
      resolution: 'Review competitor analysis, market gap, and approve Research output.',
      actionLabel: 'Review Research',
      route: 'research',
      category: 'Research',
      whyItMatters: 'Product Agent is locked until you review and approve the market snapshot findings.',
      howToResolve: 'Review competitor analysis and click "Approve Market Research".',
      resolveView: 'research',
      resolveAgent: 'research',
    });
  }

  // 3. Product awaiting approval (WARNING)
  if (safeOutputs.product && safeApprovals.product?.status !== 'approved') {
    blockers.push({
      id: 'blocker-product-approval',
      title: 'Product Agent requires approval',
      description: 'Scored product packaging and pricing architecture are awaiting executive sign-off.',
      severity: 'WARNING',
      source: 'Product Strategy',
      resolution: 'Validate product deliverables, pricing tiers, and confirm approval.',
      actionLabel: 'Review Product',
      route: 'product',
      category: 'Product',
      whyItMatters: 'Leads Agent cannot execute without an approved offer positioning and target price range.',
      howToResolve: 'Review the scored product offer and confirm the 3 pre-sale checks.',
      resolveView: 'product',
      resolveAgent: 'product',
    });
  }

  // 4. No verified leads in CRM (WARNING / CRITICAL if product is approved)
  const realLeads = safeLeads.filter(l => !l.isDemo);
  if (safeApprovals.product?.status === 'approved' && realLeads.length === 0) {
    blockers.push({
      id: 'blocker-no-leads',
      title: 'No verified leads have been added',
      description: 'Sales Agent cannot fabricate fake leads. 1-to-1 outreach generation requires at least 1 real verified prospect.',
      severity: 'WARNING',
      source: 'Lead CRM',
      resolution: 'Add at least one real verified prospect to your CRM or import target accounts.',
      actionLabel: 'Add Prospect',
      route: 'leads-crm',
      category: 'Lead Generation',
      whyItMatters: 'Sales Agent cannot fabricate fake leads. 1-to-1 outreach generation requires at least 1 real verified prospect.',
      howToResolve: 'Add a verified prospect to the CRM or import real target accounts.',
      resolveView: 'leads-crm',
      resolveAgent: 'leads',
    });
  }

  // 5. Leads awaiting approval (WARNING)
  if (safeOutputs.leads && safeApprovals.leads?.status !== 'approved') {
    blockers.push({
      id: 'blocker-leads-approval',
      title: 'Leads Agent requires approval',
      description: 'ICP criteria, Boolean queries, and sourcing channels are pending sign-off.',
      severity: 'WARNING',
      source: 'Lead Generation',
      resolution: 'Inspect Boolean search queries and approve the Leads stage.',
      actionLabel: 'Review Leads',
      route: 'leads',
      category: 'Leads',
      whyItMatters: 'Content and Advertising engines require sign-off on lead qualification criteria.',
      howToResolve: 'Inspect Boolean search queries and approve the Leads stage.',
      resolveView: 'leads',
      resolveAgent: 'leads',
    });
  }

  // 6. Content awaiting approval (INFO)
  if (safeOutputs.content && safeApprovals.content?.status !== 'approved') {
    blockers.push({
      id: 'blocker-content-approval',
      title: 'Content Engine requires approval',
      description: 'Organic authority calendar is pending editorial sign-off.',
      severity: 'INFO',
      source: 'Content Studio',
      resolution: 'Review 7-day content hooks and approve Content stage.',
      actionLabel: 'Review Content',
      route: 'content-studio',
      category: 'Content',
      whyItMatters: 'Organic authority calendar is pending human editorial review.',
      howToResolve: 'Review the 7-day content hooks and approve the Content stage.',
      resolveView: 'content-studio',
      resolveAgent: 'content',
    });
  }

  // 7. Ads awaiting approval (INFO)
  if (safeOutputs.ads && safeApprovals.ads?.status !== 'approved') {
    blockers.push({
      id: 'blocker-ads-approval',
      title: 'Campaign Center requires approval',
      description: 'Micro-budget testing copy and stop-loss kill metrics require operator sign-off.',
      severity: 'INFO',
      source: 'Campaign Center',
      resolution: 'Inspect test angles, daily budget caps, and approve Ads stage.',
      actionLabel: 'Review Ads',
      route: 'campaign-center',
      category: 'Advertising',
      whyItMatters: 'Ad copy and stop-loss kill metrics must be vetted by a human before launch.',
      howToResolve: 'Verify $10-$20/day testing caps and approve ad copy.',
      resolveView: 'campaign-center',
      resolveAgent: 'ads',
    });
  }

  // 8. Sales awaiting approval (WARNING)
  if (safeOutputs.sales && safeApprovals.sales?.status !== 'approved') {
    blockers.push({
      id: 'blocker-sales-approval',
      title: 'Sales Strategy requires sign-off',
      description: 'Consultative 1-to-1 outreach playbooks and objection handling scripts need approval.',
      severity: 'WARNING',
      source: 'Sales Workspace',
      resolution: 'Review outreach templates and sign off on Sales stage.',
      actionLabel: 'Review Sales',
      route: 'sales-workspace',
      category: 'Sales',
      whyItMatters: 'Personalized consultative messages must be inspected before manual sending.',
      howToResolve: 'Review the outreach message and approve Sales stage.',
      resolveView: 'sales-workspace',
      resolveAgent: 'sales',
    });
  }

  // 9. Operations awaiting approval (INFO)
  if (safeOutputs.operations && safeApprovals.operations?.status !== 'approved') {
    blockers.push({
      id: 'blocker-ops-approval',
      title: 'Operations Roadmap requires approval',
      description: 'Daily top-5 tasks, 30-day milestones, and OMTM require founder confirmation.',
      severity: 'INFO',
      source: 'Operations Manager',
      resolution: 'Approve Operations sprint tasks to unlock the Quality & Feasibility Auditor.',
      actionLabel: 'Review Ops',
      route: 'operations',
      category: 'Operations',
      whyItMatters: 'Sprint priorities and OMTM (One Metric That Matters) require human confirmation.',
      howToResolve: 'Approve Operations sprint tasks to unlock the Quality & Feasibility Auditor.',
      resolveView: 'operations',
      resolveAgent: 'operations',
    });
  }

  // 10. Auditor Contradictions (CRITICAL if score < 60, WARNING otherwise)
  if (safeOutputs.auditor?.hasContradictions && safeOutputs.auditor.contradictions?.length > 0) {
    const isCritical = (safeOutputs.auditor.feasibilityScore || 100) < 65;
    blockers.push({
      id: 'blocker-auditor-contradictions',
      title: 'Auditor detected cross-stage contradictions',
      description: `Auditor identified ${safeOutputs.auditor.contradictions.length} logical contradiction(s) across pipeline stages.`,
      severity: isCritical ? 'CRITICAL' : 'WARNING',
      source: 'Quality Auditor',
      resolution: 'Open Auditor workspace and apply recommended revisions.',
      actionLabel: 'Review Auditor',
      route: 'auditor',
      category: 'Quality Audit',
      whyItMatters: `Auditor identified ${safeOutputs.auditor.contradictions.length} logical misalignment(s) between pricing, audience budget, or delivery capacity.`,
      howToResolve: 'Open Auditor view and review recommendations to resolve discrepancies.',
      resolveView: 'auditor',
      resolveAgent: 'auditor',
    });
  }

  // 11. Critical Tasks on Task Board (WARNING)
  const criticalTasks = safeTasks.filter(t => (t.priority === 'critical' || t.priority === 'high') && t.status === 'todo');
  if (criticalTasks.length > 0) {
    blockers.push({
      id: 'blocker-critical-tasks',
      title: `${criticalTasks.length} high-priority task(s) uncompleted`,
      description: `Key execution tasks such as "${criticalTasks[0].title}" are waiting on your Kanban board.`,
      severity: 'WARNING',
      source: 'Task Board',
      resolution: 'Complete high-priority execution items on your Task Board.',
      actionLabel: 'Open Tasks',
      route: 'tasks',
      category: 'Operations',
      whyItMatters: 'High-priority tasks directly impede commercial sprint velocity.',
      howToResolve: 'Move tasks through In Progress to Done.',
      resolveView: 'tasks',
    });
  }

  return blockers;
}

export const detectPipelineBlockers = detectActiveBlockers;
