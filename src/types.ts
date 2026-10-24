/**
 * CORE DOMAIN & AGENT TYPES (STAGES 2.2 - 2.16)
 * Browser-safe and server-safe pure TypeScript definitions and initial state factory.
 */

export type AgentId =
  | 'research'
  | 'product'
  | 'leads'
  | 'content'
  | 'ads'
  | 'sales'
  | 'operations'
  | 'auditor';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'invalidated';

export interface BusinessBrief {
  name: string;
  businessName?: string;
  industry: string;
  targetAudience: string;
  coreProblem: string;
  productOffer: string;
  pricePoint: string;
  budget: string;
  monthlyGoal: string;
  uniqueValueProposition: string;
  geography: string;
  competitors?: string[];
  constraints?: string[];
}

export interface StageApproval {
  agentId?: AgentId;
  status: ApprovalStatus;
  updatedAt: string;
  approvedBy?: string;
  rejectedBy?: string;
  notes?: string;
  feedback?: string;
  version?: number;
}

export interface Lead {
  id: string;
  companyName: string;
  contactName: string;
  role: string;
  email: string;
  score: number;
  status: 'new' | 'contacted' | 'qualified' | 'proposal' | 'closed_won' | 'closed_lost';
  estimatedValue: number;
  painPoints: string[];
  nextAction: string;
  updatedAt?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  owner: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  status: 'todo' | 'in_progress' | 'blocked' | 'completed';
  category: string;
  dueInDays: number;
  kpiImpact: string;
}

export interface ExperimentItem {
  id: string;
  name: string;
  hypothesis: string;
  channel: string;
  metric: string;
  status: 'planned' | 'running' | 'completed' | 'paused';
  confidenceScore: number;
  expectedLift: string;
}

export interface DecisionLogItem {
  id: string;
  timestamp: string;
  stage: AgentId | 'system';
  decision: string;
  rationale: string;
  actor: string;
  impactLevel: 'high' | 'medium' | 'low';
}

export interface BusinessPersistentState {
  workspaceId?: string;
  brief: BusinessBrief;
  outputs: Partial<Record<AgentId, any>>;
  approvals: Partial<Record<AgentId, StageApproval>>;
  leads: Lead[];
  tasks: TaskItem[];
  experiments: ExperimentItem[];
  decisions: DecisionLogItem[];
  version?: number;
  updatedAt?: string;
}

export const DEFAULT_DEMO_BRIEF: BusinessBrief = {
  name: 'Veloce Cloud AI',
  businessName: 'Veloce Cloud AI',
  industry: 'B2B Enterprise SaaS & FinOps Automation',
  targetAudience: 'VP of Infrastructure & Cloud FinOps Directors at Series B-D SaaS companies',
  coreProblem: 'Unpredictable Kubernetes & multi-cloud GPU spend causing 28-40% wasted cloud budget',
  productOffer:
    'Autonomous real-time Kubernetes & GPU right-sizing engine with zero-downtime commitment orchestration',
  pricePoint: '$2,500/month platform fee + 12% of verified net cloud savings',
  budget: '$45,000/month',
  monthlyGoal: '$125,000 ARR added per month within 90 days',
  uniqueValueProposition:
    'Deploys in 15 minutes via read/write IAM controller with guaranteed 22%+ cloud bill reduction in 14 days',
  geography: 'North America & Western Europe',
  competitors: ['Cast AI', 'Vantage', 'CloudHealth'],
  constraints: ['SOC2 Type II strict compliance', 'Zero workload restarts during business hours'],
};

export function createInitialBusinessState(
  workspaceId: string = 'real',
  brief: BusinessBrief = DEFAULT_DEMO_BRIEF
): BusinessPersistentState {
  return {
    workspaceId,
    brief: { ...brief, businessName: brief.businessName || brief.name },
    outputs: {},
    approvals: {},
    leads: [
      {
        id: 'lead-1',
        companyName: 'AetherScale Systems',
        contactName: 'Elena Rostova',
        role: 'VP of Cloud Engineering',
        email: 'elena.rostova@aetherscale.io',
        score: 92,
        status: 'qualified',
        estimatedValue: 48000,
        painPoints: ['GPU cluster idle waste', 'EKS cross-AZ data transfer spikes'],
        nextAction: 'Deliver 14-day telemetry savings audit',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'lead-2',
        companyName: 'Kinetix BioCompute',
        contactName: 'Marcus Vance',
        role: 'Head of Platform & SRE',
        email: 'mvance@kinetixbio.com',
        score: 86,
        status: 'contacted',
        estimatedValue: 36000,
        painPoints: ['Unscheduled spot instance evictions', 'Lack of per-tenant cost attribution'],
        nextAction: 'Schedule technical architecture review',
        updatedAt: new Date().toISOString(),
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Launch interactive Kubernetes waste calculator on landing page',
        owner: 'Growth Engineering',
        priority: 'high',
        status: 'in_progress',
        category: 'Acquisition',
        dueInDays: 5,
        kpiImpact: '+18% MQL conversion rate',
      },
      {
        id: 'task-2',
        title: 'Publish SOC2 Type II zero-downtime controller whitepaper',
        owner: 'Product Marketing',
        priority: 'critical',
        status: 'todo',
        category: 'Enablement',
        dueInDays: 7,
        kpiImpact: 'Reduces enterprise security review cycle by 11 days',
      },
    ],
    experiments: [
      {
        id: 'exp-1',
        name: '14-Day Telemetry Shadow Audit Offer vs Standard Demo CTA',
        hypothesis:
          'Offering an automated read-only AWS CUR + EKS waste report increases VP bookings by 35%',
        channel: 'LinkedIn Executive Outbound',
        metric: 'Qualified Pipeline Generated ($)',
        status: 'running',
        confidenceScore: 84,
        expectedLift: '+35% SQL booking rate',
      },
    ],
    decisions: [
      {
        id: 'dec-1',
        timestamp: new Date().toISOString(),
        stage: 'system',
        decision: 'Initialized workspace durable state with approval gates enabled',
        rationale:
          'Ensure all downstream GTM & operational stages require explicit human verification',
        actor: 'system',
        impactLevel: 'high',
      },
    ],
    version: 1,
    updatedAt: new Date().toISOString(),
  };
}
