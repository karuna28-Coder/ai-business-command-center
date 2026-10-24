import { AgentContract, AgentId } from '../types';

export const AGENT_CONTRACTS: Record<AgentId, AgentContract> = {
  research: {
    agentId: 'research',
    name: '1. Market Research Agent',
    role: 'Market Analyst & Intelligence',
    inputs: [
      { name: 'whatISell', type: 'string', required: true, description: 'Core product/service offering definition', source: 'Business Brief' },
      { name: 'whoItIsFor', type: 'string', required: true, description: 'Target market / ICP segment', source: 'Business Brief' },
      { name: 'competitorWebsites', type: 'string', required: false, description: 'Optional benchmark URLs', source: 'Research Inputs' },
      { name: 'useWebSearch', type: 'boolean', required: false, description: 'Grounding via live market search signals', source: 'Research Inputs' }
    ],
    outputs: [
      { name: 'competitors', type: 'CompetitorData[]', description: 'Benchmarked direct and indirect competitors', destination: 'Product Agent' },
      { name: 'customerProblems', type: 'string[]', description: 'Top validated customer pain points', destination: 'Product Agent, Content Agent' },
      { name: 'marketGap', type: 'string', description: 'Strategic whitespace differentiation wedge', destination: 'Product Agent, Sales Agent' },
      { name: 'demandSignals', type: 'string[]', description: 'Observable signals of purchase intent', destination: 'Leads Agent, Ads Agent' }
    ],
    requiredFields: ['whatISell', 'whoItIsFor'],
    provenance: 'Business Brief + Market Signal Synthesis (FACT & REAL ICP)',
    approvalRequirement: 'MANDATORY',
    downstreamConsumers: ['product', 'leads', 'content', 'command-center']
  },
  product: {
    agentId: 'product',
    name: '2. Product Agent',
    role: 'CPO & Packaging Strategist',
    inputs: [
      { name: 'research.competitors', type: 'CompetitorData[]', required: true, description: 'Competitor models and price points', source: 'Research Agent (Approved)' },
      { name: 'research.customerProblems', type: 'string[]', required: true, description: 'Validated acute pain points', source: 'Research Agent (Approved)' },
      { name: 'research.marketGap', type: 'string', required: true, description: 'Strategic differentiation wedge', source: 'Research Agent (Approved)' },
      { name: 'deliveryLimits', type: 'string', required: false, description: 'Founder weekly bandwidth constraints', source: 'Product Inputs' }
    ],
    outputs: [
      { name: 'primaryOffer', type: 'ProductIdea', description: 'Packaging, pricing tiers, deliverables scope', destination: 'Leads Agent, Sales Agent' },
      { name: 'productTiers', type: 'ProductTier[]', description: 'MVP, Core, and Scale tiered architecture with margin targets', destination: 'Sales Agent, Operations Agent' },
      { name: 'validationScorecard', type: 'ValidationScorecardItem[]', description: 'Empirical hypothesis validation criteria and decision rules', destination: 'Quality Auditor, Command Center' },
      { name: 'handoffPackages', type: 'DownstreamHandoffs', description: 'Actionable targeting specs, hooks, scripts, and checklists', destination: 'Leads, Content, Ads, Sales, Operations' }
    ],
    requiredFields: ['research.marketGap', 'research.customerProblems'],
    provenance: 'Approved Research Stage + Pricing Economics Model',
    approvalRequirement: 'MANDATORY',
    downstreamConsumers: ['leads', 'sales', 'operations', 'auditor', 'command-center']
  },
  leads: {
    agentId: 'leads',
    name: '3. Leads Agent',
    role: 'Growth Strategist & Prospect Sourcing',
    inputs: [
      { name: 'product.primaryOffer', type: 'ProductIdea', required: true, description: 'Target offer and buyer persona criteria', source: 'Product Agent (Approved)' },
      { name: 'brief.whoItIsFor', type: 'string', required: true, description: 'Job titles, company size, and verticals', source: 'Business Brief' }
    ],
    outputs: [
      { name: 'leads', type: 'LeadProspect[]', description: 'Qualified target accounts with title and pain point', destination: 'Leads CRM, Sales Agent' },
      { name: 'searchQueries', type: 'string[]', description: 'Boolean search queries for LinkedIn & Sales Navigator', destination: 'Leads CRM Workspace' },
      { name: 'qualificationChecklist', type: 'string[]', description: 'BANT qualification criteria', destination: 'Sales Agent' }
    ],
    requiredFields: ['product.primaryOffer'],
    provenance: 'Approved Offer Architecture + Deterministic Boolean Parsing',
    approvalRequirement: 'REVIEW',
    downstreamConsumers: ['content', 'ads', 'sales', 'command-center']
  },
  content: {
    agentId: 'content',
    name: '4. Content Agent',
    role: 'Editorial Lead & Authority Engine',
    inputs: [
      { name: 'research.customerProblems', type: 'string[]', required: true, description: 'Buyer pain points to address in posts', source: 'Research Agent (Approved)' },
      { name: 'leads.qualificationChecklist', type: 'string[]', required: false, description: 'Themes that attract qualified buyers', source: 'Leads Agent' }
    ],
    outputs: [
      { name: 'weeklyPlan', type: 'ContentDay[]', description: '7-day organic authority editorial calendar', destination: 'Content Studio Workspace' },
      { name: 'hooks', type: 'string[]', description: 'High-converting headline hooks', destination: 'Ads Agent' },
      { name: 'callToAction', type: 'string', description: 'Consultative audit CTA mechanism', destination: 'Sales Agent' }
    ],
    requiredFields: ['research.customerProblems'],
    provenance: 'Empirical Buyer Pains + Editorial Framework',
    approvalRequirement: 'REVIEW',
    downstreamConsumers: ['ads', 'sales', 'command-center']
  },
  ads: {
    agentId: 'ads',
    name: '5. Ads Agent',
    role: 'Paid Performance & Micro-Testing',
    inputs: [
      { name: 'product.primaryOffer', type: 'ProductIdea', required: true, description: 'Core value proposition and hook', source: 'Product Agent (Approved)' },
      { name: 'content.hooks', type: 'string[]', required: false, description: 'Validated organic headline hooks', source: 'Content Agent' }
    ],
    outputs: [
      { name: 'adVariants', type: 'AdVariant[]', description: 'Direct response copy, headlines, visual direction', destination: 'Campaign Center Workspace' },
      { name: 'dailyMicroBudget', type: 'number', description: 'Micro-testing cap ($10-$15/day stop loss)', destination: 'Operations Agent, Auditor Agent' },
      { name: 'killCriteria', type: 'string', description: 'Rules for pausing ineffective ads', destination: 'Auditor Agent' }
    ],
    requiredFields: ['product.primaryOffer'],
    provenance: 'Direct Response Principles + Micro-Budget Risk Guardrails',
    approvalRequirement: 'REVIEW',
    downstreamConsumers: ['operations', 'auditor', 'command-center']
  },
  sales: {
    agentId: 'sales',
    name: '6. Sales Agent',
    role: 'Consultative CRM & 1-to-1 Closer',
    inputs: [
      { name: 'leads.leads', type: 'LeadProspect[]', required: true, description: 'Specific target account and contact context', source: 'Leads Agent / CRM' },
      { name: 'product.primaryOffer', type: 'ProductIdea', required: true, description: 'Offer deliverables and scope', source: 'Product Agent (Approved)' }
    ],
    outputs: [
      { name: 'outreachSequence', type: 'string[]', description: 'Multi-touch diagnostic outreach sequence', destination: 'Sales Workspace CRM' },
      { name: 'objectionPlaybook', type: 'Record<string, string>', description: 'Responses to price, timing, authority pushback', destination: 'Sales Workspace CRM' },
      { name: 'consultativeQuestions', type: 'string[]', description: 'Discovery questions to uncover true budget', destination: 'Sales Workspace CRM' }
    ],
    requiredFields: ['leads.leads', 'product.primaryOffer'],
    provenance: 'Consultative Diagnosis Framework (Zero spam/hyperbole)',
    approvalRequirement: 'REVIEW',
    downstreamConsumers: ['operations', 'command-center']
  },
  operations: {
    agentId: 'operations',
    name: '7. Operations Agent',
    role: 'COO & Execution Engine',
    inputs: [
      { name: 'brief.budgetAndTime', type: 'string', required: true, description: 'Available hours and financial runway', source: 'Business Brief' },
      { name: 'product.preSaleChecklist', type: 'string[]', required: false, description: 'Pre-sale verification gates', source: 'Product Agent' },
      { name: 'allStages', type: 'AgentOutputs', required: true, description: 'Consolidated deliverables across stages', source: 'Pipeline Context' }
    ],
    outputs: [
      { name: 'dailyTopFive', type: 'CommandTask[]', description: 'Top 5 high-leverage daily sprint tasks', destination: 'Task Board (Kanban)' },
      { name: 'thirtyDayRoadmap', type: 'RoadmapWeek[]', description: '4-week sequenced execution roadmap', destination: '30-Day Plan' },
      { name: 'bottlenecks', type: 'string[]', description: 'Identified delivery and bandwidth constraints', destination: 'Auditor Agent' }
    ],
    requiredFields: ['brief.budgetAndTime'],
    provenance: 'Operational Capacity Matching + Kanban Prioritization',
    approvalRequirement: 'REVIEW',
    downstreamConsumers: ['auditor', 'command-center']
  },
  auditor: {
    agentId: 'auditor',
    name: '8. Adversarial Quality Auditor',
    role: 'Pipeline Coherence & Feasibility Guardrail',
    inputs: [
      { name: 'allOutputs', type: 'AgentOutputs', required: true, description: 'Complete deliverables from all 7 upstream agents', source: 'Full Pipeline State' },
      { name: 'brief', type: 'BusinessBrief', required: true, description: 'Initial founder goals, budget, and constraints', source: 'Business Brief' }
    ],
    outputs: [
      { name: 'feasibilityScore', type: 'number', description: 'Comprehensive feasibility score (0-100)', destination: 'Executive Snapshot, Readiness System' },
      { name: 'contradictions', type: 'string[]', description: 'Cross-agent contradictions flagged across price, ICP, promises', destination: 'Executive Decision Center' },
      { name: 'dimensionScorecard', type: 'AuditDimension[]', description: '8-dimension verification results', destination: 'Auditor View, Snapshot' }
    ],
    requiredFields: ['brief', 'allOutputs'],
    provenance: 'Adversarial Coherence & Grounding Engine (VERIFIED)',
    approvalRequirement: 'MANDATORY',
    downstreamConsumers: ['command-center', 'business-intelligence']
  }
};
