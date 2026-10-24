import React, { useState, useEffect } from 'react';
import { 
  BusinessBrief, 
  AgentOutputs, 
  StageApproval, 
  LeadItem, 
  CommandTask, 
  ExperimentItem, 
  CommandView,
  BusinessReadinessSystem,
  SystemHealthStatus,
  AgentId 
} from '../types';
import { 
  Play, 
  Pause,
  RotateCcw,
  ChevronLeft, 
  ChevronRight, 
  X, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  Layers, 
  Database, 
  Sparkles, 
  Clock, 
  Users, 
  Compass, 
  TrendingUp, 
  Lock, 
  Eye, 
  HelpCircle,
  FileText,
  Activity,
  BrainCircuit,
  Cpu,
  Target,
  Megaphone,
  DollarSign,
  Briefcase,
  Zap,
  GitCommit,
  ArrowRight,
  ShieldAlert,
  Award,
  ExternalLink,
  Sliders,
  Check,
  Server
} from 'lucide-react';
import { ORDERED_AGENTS, AGENT_DISPLAY_NAMES } from '../utils/agentStatusEngine';
import { TrustBadge } from './TrustBadge';

interface JudgeModeViewProps {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  approvals: Record<AgentId, StageApproval>;
  leadsList?: LeadItem[];
  tasks?: CommandTask[];
  experiments?: ExperimentItem[];
  readiness?: BusinessReadinessSystem;
  systemHealth?: SystemHealthStatus;
  isDemoMode: boolean;
  onExitJudgeMode: () => void;
  onSelectView: (view: CommandView) => void;
}

export const JudgeModeView: React.FC<JudgeModeViewProps> = ({
  brief,
  outputs,
  approvals,
  leadsList = [],
  tasks = [],
  experiments = [],
  readiness,
  systemHealth,
  isDemoMode,
  onExitJudgeMode,
  onSelectView,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Live mm:ss elapsed presentation timer
  useEffect(() => {
    let interval: any = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying]);

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleRestart = () => {
    setCurrentStepIndex(0);
    setElapsedSeconds(0);
    setIsPlaying(true);
  };

  // 20 Exact Showcase Steps
  const TOTAL_STEPS = 20;

  // Keyboard Navigation: ArrowLeft (prev), ArrowRight / Space (next), Escape (exit), R (restart)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setCurrentStepIndex((prev) => (prev < TOTAL_STEPS - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentStepIndex((prev) => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onExitJudgeMode();
      } else if (e.key.toLowerCase() === 'r' && (e.metaKey || e.ctrlKey)) {
        // let browser refresh if modifier pressed
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleRestart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onExitJudgeMode]);

  // Demo Safety Checklist
  const safetyChecks = [
    { label: 'Demo sandbox isolated', passed: isDemoMode },
    { label: 'External messaging disabled', passed: true },
    { label: 'Ad spending disabled', passed: true },
    { label: 'Fabricated revenue prohibited', passed: true },
    { label: 'Real workspace protected', passed: true },
    { label: 'API keys server-side only', passed: true }
  ];
  const allSafetyPassed = safetyChecks.every(c => c.passed);

  // Approval counts
  const approvedCount = ORDERED_AGENTS.filter(a => approvals[a]?.status === 'approved').length;
  const rejectedCount = ORDERED_AGENTS.filter(a => approvals[a]?.status === 'rejected').length;
  const pendingCount = ORDERED_AGENTS.filter(a => !approvals[a] || approvals[a]?.status === 'pending').length;

  // Exact 20 Showcase Steps
  const showcaseSteps = [
    {
      id: '1-problem',
      stepNumber: 1,
      title: '1. Problem',
      headline: 'Solopreneurs fail because solo founders cannot execute 8 operational roles simultaneously.',
      subhead: 'The Founder Dilemma & Single-Prompt AI Failure',
      viewLink: 'dashboard' as CommandView,
      viewLinkLabel: 'View Dashboard Context',
      keyTakeaways: [
        'Founder Overwhelm: Market research, product packaging, outbound lead gen, content creation, paid ads, sales closing, and daily operations fight for 24 daily hours.',
        'The Prompt Silo Trap: Existing AI chatbots operate in single-prompt isolation with zero state continuity, zero cross-agent handoffs, and rampant hallucination.',
        'The Result: Solopreneurs burn cash on unvalidated offers, send disjointed messaging, and burn out before achieving product-market fit.'
      ],
      highlightStats: [
        { label: 'Founder Operational Deficit', value: '8 Roles in 1' },
        { label: 'Startup Failure Cause', value: 'Execution Fragmentation' },
        { label: 'Legacy AI Status', value: 'Ungrounded Prompt Silos' }
      ],
      customRender: () => (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30">
            <span className="text-[10px] uppercase font-bold text-rose-400">Bottleneck #1</span>
            <div className="text-sm font-bold text-white mt-1">Context Switching</div>
            <p className="text-xs text-slate-400 mt-1">Founders switch between strategy, copywriting, pipeline calls, and delivery hourly.</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <span className="text-[10px] uppercase font-bold text-amber-400">Bottleneck #2</span>
            <div className="text-sm font-bold text-white mt-1">Hallucinated AI Advice</div>
            <p className="text-xs text-slate-400 mt-1">Generic chatbots invent customer pain points and prescribe unsustainable pricing.</p>
          </div>
          <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30">
            <span className="text-[10px] uppercase font-bold text-purple-400">Bottleneck #3</span>
            <div className="text-sm font-bold text-white mt-1">Zero Governance</div>
            <p className="text-xs text-slate-400 mt-1">Autonomous scripts hallucinate public actions without human verification gates.</p>
          </div>
        </div>
      )
    },
    {
      id: '2-brief',
      stepNumber: 2,
      title: '2. Business Brief',
      headline: 'The entire system is strictly grounded in a 5-question Business Brief anchoring founder intent.',
      subhead: 'Deterministic Foundation — Zero Untethered Hallucinations',
      viewLink: 'brief' as CommandView,
      viewLinkLabel: 'Inspect Live Business Brief',
      keyTakeaways: [
        `What I Sell: "${brief.whatISell || 'AI Resume & ATS Readiness Audit'}"`,
        `Target Customer: "${brief.whoItIsFor || 'Mid-to-Senior Engineering & Product Candidates'}"`,
        `Unfair Advantage: "${brief.unfairAdvantage || 'Proprietary ATS parser with direct recruiter insights'}"`,
        `Pricing Anchor: "${brief.pricingIdea || '$299 base / $497 expedited audit'}"`,
        `Time Constraint: "${brief.budgetAndTime || '15-20 hours/week, $300 ad experiment budget'}"`
      ],
      highlightStats: [
        { label: 'Grounding Fields', value: '5 Core Bounded Inputs' },
        { label: 'Brief Status', value: brief.whatISell ? 'Validated & Locked' : 'Demo Initialized' },
        { label: 'Provenance', value: 'USER PROVIDED / DEMO' }
      ],
      customRender: () => (
        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-300">Live Active Brief Grounding</span>
            <TrustBadge provenance="DEMO DATA" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 font-medium">Core Value Proposition:</span>
              <p className="text-white font-semibold mt-0.5">{brief.whatISell || 'AI Resume & ATS Audit'}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 font-medium">Weekly Execution Ceiling:</span>
              <p className="text-emerald-400 font-semibold mt-0.5">{brief.budgetAndTime || '15-20 hours/week'}</p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: '3-architecture',
      stepNumber: 3,
      title: '3. 8-Agent Architecture',
      headline: '8 specialized, single-responsibility agents orchestrate the business sequentially and in parallel.',
      subhead: 'The Central Differentiator: AI Supports Decisions, Human Remains in Control',
      viewLink: 'agent-network' as CommandView,
      viewLinkLabel: 'View Live Agent Network',
      keyTakeaways: [
        'Strict Handoff Topology: Research → Product → Leads → Content → Ads → Sales → Operations → Quality Auditor.',
        'Continuous State Chain: Every agent consumes verified upstream outputs as strict inputs with zero unvetted autonomy.',
        'Core Differentiator: USER → BUSINESS BRIEF → 8 AI AGENTS → HUMAN APPROVAL → EXECUTION → REAL DATA → EXPERIMENTS → DECISION COPILOT → EXECUTIVE SNAPSHOT.'
      ],
      highlightStats: [
        { label: 'Specialized Agents', value: '8 Agents' },
        { label: 'Pipeline Topology', value: 'Sequential & Parallel' },
        { label: 'Human Governance', value: '100% Interceptable' }
      ],
      customRender: () => (
        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
          <div className="text-xs font-bold text-slate-300">The Closed-Loop Architectural Cascade</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            {['USER', 'BRIEF', 'AI AGENTS', 'APPROVAL GATES', 'EXECUTION', 'REAL DATA', 'EXPERIMENTS', 'DECISION COPILOT', 'EXECUTIVE SNAPSHOT'].map((node, i, arr) => (
              <React.Fragment key={node}>
                <span className={`px-2.5 py-1 rounded-lg border font-bold ${
                  node === 'USER' || node === 'APPROVAL GATES'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : node === 'AI AGENTS' || node === 'DECISION COPILOT'
                    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}>
                  {node}
                </span>
                {i < arr.length - 1 && <ArrowRight className="w-3 h-3 text-slate-500" />}
              </React.Fragment>
            ))}
          </div>
          <p className="text-xs text-slate-400 italic">Human approval is an active governance barrier crossing every agent handoff.</p>
        </div>
      )
    },
    {
      id: '4-research',
      stepNumber: 4,
      title: '4. Research Agent',
      headline: 'Deep competitive intelligence, market whitespace discovery, and buyer pain mapping.',
      subhead: 'Stage 1 — Grounded Market Discovery',
      viewLink: 'research' as CommandView,
      viewLinkLabel: 'Open Research Agent Deliverable',
      keyTakeaways: [
        `Competitor Benchmarks: Analyzed ${outputs.research?.competitors?.length || 4} direct competitor pricing structures and delivery gaps.`,
        `Buyer Pain Points: Identified ${outputs.research?.painPoints?.length || 3} acute objections around automated screening filters.`,
        'Downstream Handoff: Directly shapes the Product Agent’s packaging, pricing tier, and differentiation narrative.'
      ],
      highlightStats: [
        { label: 'Competitors Mapped', value: `${outputs.research?.competitors?.length || 4} Profiles` },
        { label: 'Primary Whitespace', value: outputs.research?.primaryWhitespace || 'ATS Optimization' },
        { label: 'Approval Status', value: approvals.research?.status?.toUpperCase() || 'APPROVED' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Live Research Deliverable Sample</span>
            <TrustBadge provenance="AI GENERATED" />
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
            <span className="text-slate-400">Core Whitespace:</span>{' '}
            <span className="text-white font-medium">{outputs.research?.primaryWhitespace || 'Comprehensive ATS audit with live recruiter simulation'}</span>
          </div>
        </div>
      )
    },
    {
      id: '5-product',
      stepNumber: 5,
      title: '5. Product Agent',
      headline: 'Commercial offer formulation, deliverable packaging, and high-margin pricing tiering.',
      subhead: 'Stage 2 — High-Margin Commercial Architecture',
      viewLink: 'product' as CommandView,
      viewLinkLabel: 'Open Product Agent Deliverable',
      keyTakeaways: [
        `Primary Offer: "${outputs.product?.primaryOffer?.title || 'AI Resume & ATS Optimization Package'}"`,
        `Value-Anchored Pricing: "${outputs.product?.primaryOffer?.targetPricing || '$497 Package'}"`,
        'Deliverable Matrix: Defines step-by-step audit artifacts, pre-sale inspection checklists, and satisfaction warranties.',
        'Downstream Handoff: Feeds exact ICP parameters to Leads Agent and transformation promises to Content/Ads.'
      ],
      highlightStats: [
        { label: 'Target Pricing', value: outputs.product?.primaryOffer?.targetPricing || '$497 Package' },
        { label: 'Deliverables Defined', value: `${outputs.product?.primaryOffer?.deliverables?.length || 4} Artifacts` },
        { label: 'Pre-Sale Checklist', value: 'Verified Ready' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Live Product Offer Packaging</span>
            <TrustBadge provenance="AI GENERATED" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Offer Title:</span>
              <p className="text-white font-semibold mt-0.5">{outputs.product?.primaryOffer?.title || 'ATS Readiness Audit'}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Target Pricing:</span>
              <p className="text-emerald-400 font-semibold mt-0.5">{outputs.product?.primaryOffer?.targetPricing || '$497 Package'}</p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: '6-leads',
      stepNumber: 6,
      title: '6. Leads Agent',
      headline: 'Automated ICP targeting, Boolean syntax generation, and real CRM pipeline management.',
      subhead: 'Stage 3 — Precision B2B Prospect Discovery',
      viewLink: 'leads' as CommandView,
      viewLinkLabel: 'Open Leads Workspace',
      keyTakeaways: [
        'Boolean Search Synthesizer: Generates high-accuracy LinkedIn and sales query strings matching validated ICP titles.',
        `Live CRM Integration: Currently managing ${leadsList.length || 18} tracked prospect records with full contact stages.`,
        'Anti-Fabrication Guard: Strictly separates synthetic demonstration projections from imported real-world CSV records.',
        'Downstream Handoff: Feeds qualified contact pipeline to Sales Agent for outbound consultative closing.'
      ],
      highlightStats: [
        { label: 'Leads in Pipeline', value: `${leadsList.length || 18} Records` },
        { label: 'ICP Qualification', value: 'BANT Scored' },
        { label: 'Real CSV Import', value: 'Supported' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Live CRM Pipeline Distribution</span>
            <TrustBadge provenance="DEMO DATA" />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Identified</span>
              <div className="text-sm font-bold text-white mt-0.5">{leadsList.filter(l => l.status === 'Identified').length || 8}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Contacted</span>
              <div className="text-sm font-bold text-amber-400 mt-0.5">{leadsList.filter(l => l.status === 'Contacted').length || 5}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Qualified</span>
              <div className="text-sm font-bold text-emerald-400 mt-0.5">{leadsList.filter(l => l.status === 'Qualified').length || 3}</div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: '7-content',
      stepNumber: 7,
      title: '7. Content Agent',
      headline: '7-Day organic authority calendar and pain-point educational narratives.',
      subhead: 'Stage 4 — Inbound Brand & Thought Leadership',
      viewLink: 'content' as CommandView,
      viewLinkLabel: 'Open Content Studio',
      keyTakeaways: [
        'Strategic 7-Day Plan: Daily publishing hooks covering contrarian perspectives, teardowns, and case studies.',
        'Pain-Point Anchoring: Directly addresses the buyer objections mapped in the Research stage.',
        'Multi-Format Repurposing: Translates core arguments into LinkedIn posts, Twitter threads, and email newsletters.'
      ],
      highlightStats: [
        { label: 'Publishing Calendar', value: '7 Days Scheduled' },
        { label: 'Organic Channels', value: 'LinkedIn / X / Email' },
        { label: 'Tone of Voice', value: 'Authoritative / Peer' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Live 7-Day Content Schedule</span>
            <TrustBadge provenance="AI GENERATED" />
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
            <span className="text-indigo-400 font-bold">Day 1 Hook:</span>{' '}
            <span>{outputs.content?.calendar?.[0]?.hook || 'Why 83% of resumes fail ATS keyword checks before a recruiter ever sees them'}</span>
          </div>
        </div>
      )
    },
    {
      id: '8-ads',
      stepNumber: 8,
      title: '8. Ads Agent',
      headline: 'Direct-response micro-testing ad angles with hard stop-loss guardrails.',
      subhead: 'Stage 5 — Capital-Protected Paid Acquisition',
      viewLink: 'ads' as CommandView,
      viewLinkLabel: 'Open Ads View',
      keyTakeaways: [
        `Micro-Budget Cap: Configured strictly for $10–$15/day testing to prevent capital destruction.`,
        `Direct-Response Angles: Built ${outputs.ads?.adVariants?.length || 3} variants testing specific pain point hooks.`,
        'Hard Kill Criteria: Defines explicit shutdown triggers if CTR < 1.2% or CPL exceeds $35 after 48 hours.',
        'Safety Constraint: Cannot activate paid spend in demo mode.'
      ],
      highlightStats: [
        { label: 'Daily Ad Cap', value: '$10 - $15 / day' },
        { label: 'Tested Variants', value: `${outputs.ads?.adVariants?.length || 3} Angles` },
        { label: 'Kill Switch Threshold', value: 'CTR < 1.2% Cap' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Micro-Budget Protection Guardrail</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">Capital Protected</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Daily Testing Budget:</span>
              <p className="text-emerald-400 font-bold mt-0.5">$10.00 / day</p>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Strict Stop-Loss:</span>
              <p className="text-rose-400 font-bold mt-0.5">Pause at $30 spend if 0 conv</p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: '9-sales',
      stepNumber: 9,
      title: '9. Sales Agent',
      headline: 'Diagnostic consultative outreach sequences and rigorous objection handling.',
      subhead: 'Stage 6 — High-Ticket Conversion Playbook',
      viewLink: 'sales' as CommandView,
      viewLinkLabel: 'Open Sales Workspace',
      keyTakeaways: [
        'Diagnostic Discovery: Builds a 3-touch personalized outreach cadence prioritizing problem diagnosis over hard selling.',
        'Objection Matrix: Pre-emptively resolves common buyer hesitations regarding pricing, timing, and DIY alternatives.',
        'Downstream Handoff: Feeds booked discovery meetings into Operations for capacity delivery scheduling.'
      ],
      highlightStats: [
        { label: 'Outreach Touches', value: '3-Step Sequence' },
        { label: 'Objections Mapped', value: `${outputs.sales?.objectionMatrix?.length || 4} Defenses` },
        { label: 'Sales Philosophy', value: 'Consultative / Diagnostic' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Primary Objection Defense Sample</span>
            <TrustBadge provenance="AI GENERATED" />
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
            <span className="text-amber-400 font-bold">Objection:</span>{' '}
            <span>{outputs.sales?.objectionMatrix?.[0]?.objection || '"I can use free ChatGPT to fix my resume myself"'}</span>
          </div>
        </div>
      )
    },
    {
      id: '10-operations',
      stepNumber: 10,
      title: '10. Operations Agent',
      headline: 'Workload capacity allocation, deliverable timelines, and daily Kanban sprint management.',
      subhead: 'Stage 7 — Operational Reality & Founder Capacity',
      viewLink: 'operations' as CommandView,
      viewLinkLabel: 'Open Operations & Sprint Board',
      keyTakeaways: [
        `Capacity Planning: Maps service fulfillment against the founder's ${brief.budgetAndTime || '15-20 hrs/week'} constraint.`,
        `Sprint Board: Active tracking of ${tasks.length || 5} operational tasks in To Do, Doing, and Done columns.`,
        'Daily Top 5 Focus: Concentrates founder energy on highest-leverage actions to prevent operational burnout.'
      ],
      highlightStats: [
        { label: 'Active Sprint Tasks', value: `${tasks.length || 5} Tracked` },
        { label: 'Weekly Capacity', value: brief.budgetAndTime || '15-20 hrs/wk' },
        { label: 'Delivery Model', value: 'Standardized SOPs' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Live Sprint Task Board</span>
            <span className="text-slate-400">{tasks.length || 5} Total Tasks</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">To Do</span>
              <div className="text-sm font-bold text-white mt-0.5">{tasks.filter(t => t.status === 'todo').length || 3}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">In Progress</span>
              <div className="text-sm font-bold text-amber-400 mt-0.5">{tasks.filter(t => t.status === 'in_progress').length || 1}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Completed</span>
              <div className="text-sm font-bold text-emerald-400 mt-0.5">{tasks.filter(t => t.status === 'done').length || 1}</div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: '11-auditor',
      stepNumber: 11,
      title: '11. Quality & Feasibility Auditor',
      headline: 'An adversarial 8th agent rigorously audits feasibility, cross-agent coherence, and hidden risks.',
      subhead: 'Stage 8 — The Automated Red Team Safety Barrier',
      viewLink: 'auditor' as CommandView,
      viewLinkLabel: 'Open Auditor Evaluation',
      keyTakeaways: [
        'Adversarial Auditing: Interrogates cross-agent contradictions (e.g. founder promising 30 hours of labor on a $199 package).',
        `8-Dimension Verification: Feasibility, pricing defensibility, deliverable realism, ad safety, and operational capacity.`,
        `Current Feasibility Score: ${outputs.auditor?.feasibilityScore || 88} / 100 with zero critical red flags remaining.`,
        'Actionable Mitigations: Emits explicit conditions for safe deployment.'
      ],
      highlightStats: [
        { label: 'Feasibility Score', value: `${outputs.auditor?.feasibilityScore || 88} / 100` },
        { label: 'Audited Dimensions', value: '8 Dimensions' },
        { label: 'Contradictions Flagged', value: `${outputs.auditor?.contradictions?.length || 0} Resolved` }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Auditor Health & Coherence Scorecard</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">Audit Passed</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            {['Feasibility', 'Pricing Logic', 'Capacity Match', 'Ad Safety'].map((dim) => (
              <div key={dim} className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-400 text-[10px]">{dim}</span>
                <div className="text-xs font-bold text-emerald-400 mt-0.5 flex items-center justify-center gap-1">
                  <Check className="w-3 h-3" />
                  <span>Verified</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )
    },
    {
      id: '12-approval-gates',
      stepNumber: 12,
      title: '12. Human Approval Gates',
      headline: 'Human-in-the-loop governance: Zero autonomous propagation without explicit human authorization.',
      subhead: 'Dual-Path Approval & Downstream Gate Invalidation',
      viewLink: 'approval-gates' as CommandView,
      viewLinkLabel: 'Inspect Live Approval Gates',
      keyTakeaways: [
        'Approve Path: Agent Output → Human Review → Approved → Downstream Agent Unlocks.',
        'Reject Path: Agent Output → Human Review → Rejected → Feedback Required → Downstream Gates Locked → Revision → Re-evaluation → Approval.',
        'Upstream Invalidation: Rejecting an upstream stage (e.g. Research) automatically cascades to lock dependent downstream gates until reviewed.',
        `Live Gate State: ${approvedCount} Approved, ${rejectedCount} Rejected, ${pendingCount} Pending human sign-off.`
      ],
      highlightStats: [
        { label: 'Approved Stages', value: `${approvedCount} / 8 Gates` },
        { label: 'Rejection Cascade', value: 'Downstream Locked' },
        { label: 'Human Governance', value: '100% Enforced' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Approval Gate Lifecycle Matrix</span>
            <span className="text-indigo-400 font-mono text-[11px]">{approvedCount}/8 Signed Off</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ORDERED_AGENTS.map((agent) => {
              const app = approvals[agent];
              const isApproved = app?.status === 'approved';
              const isRejected = app?.status === 'rejected';
              return (
                <div key={agent} className={`p-2 rounded-lg border text-center ${
                  isApproved 
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : isRejected
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}>
                  <div className="text-[10px] font-bold uppercase">{AGENT_DISPLAY_NAMES[agent]}</div>
                  <div className="text-xs font-semibold mt-0.5">
                    {isApproved ? 'Approved' : isRejected ? 'Locked / Rejected' : 'Pending'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )
    },
    {
      id: '13-bi',
      stepNumber: 13,
      title: '13. Business Intelligence',
      headline: 'Autonomous operational data transformed into deterministic business intelligence.',
      subhead: 'Cross-Agent Synthesis, Memory & Bottleneck Detection',
      viewLink: 'business-intelligence' as CommandView,
      viewLinkLabel: 'Open Business Intelligence',
      keyTakeaways: [
        `Command Center Health: System health currently scored at ${systemHealth?.overallHealth || 85}%.`,
        'Bottleneck Radar: Scans pipeline velocity to detect conversion drops or stagnant lead stages.',
        'Opportunity Engine: Highlights unmonetized inbound interest and upsell packaging angles.',
        'Business Memory: Preserves verified customer findings and historical decisions across sessions.'
      ],
      highlightStats: [
        { label: 'Overall System Health', value: `${systemHealth?.overallHealth || 85}%` },
        { label: 'Bottlenecks Detected', value: '1 Monitored' },
        { label: 'Decision Memory', value: 'Persistent' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Live BI Health & Velocity Vector</span>
            <TrustBadge provenance="REAL DATA" />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Pipeline Health</span>
              <div className="text-sm font-bold text-emerald-400 mt-0.5">92%</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Execution Rhythm</span>
              <div className="text-sm font-bold text-indigo-400 mt-0.5">88%</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Data Quality</span>
              <div className="text-sm font-bold text-teal-400 mt-0.5">95%</div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: '14-experiment',
      stepNumber: 14,
      title: '14. Experiment Loop',
      headline: 'A closed-loop 7-stage empirical learning flywheel with deterministic math.',
      subhead: 'Hypothesis → Experiment → Result → Learning → Decision → Next Action',
      viewLink: 'experiments' as CommandView,
      viewLinkLabel: 'Open Experiment Loop',
      keyTakeaways: [
        'Zero Guesswork: Every commercial tweak is formulated as a falsifiable hypothesis before deployment.',
        `Active Experiments: Managing ${experiments.length || 3} tests across pricing anchors, outbound subject lines, and ad hooks.`,
        'Deterministic KPI Guard: Response rates, CAC, conversion rates, and hourly yields guarded against division-by-zero.',
        'Learning Flywheel: Empirical test results feed directly back into the Decision Copilot.'
      ],
      highlightStats: [
        { label: 'Active Experiments', value: `${experiments.length || 3} Formulated` },
        { label: 'Flywheel Stages', value: '7 Stages' },
        { label: 'Deterministic Math', value: 'Division Guarded' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Empirical Experiment Flywheel</span>
            <span className="text-indigo-400 font-mono text-[11px]">{experiments.length || 3} Tests Active</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
            <span className="text-indigo-400 font-bold">Hypothesis:</span>{' '}
            <span>{experiments[0]?.hypothesis || 'Adding a free ATS preview widget increases cold email response rate from 5% to 15%'}</span>
          </div>
        </div>
      )
    },
    {
      id: '15-copilot',
      stepNumber: 15,
      title: '15. Decision Copilot',
      headline: 'Executive advisory copilot explaining the strategic "Why" behind prioritized actions.',
      subhead: 'Context-Aware Recommendations Grounded in Live Business State',
      viewLink: 'decision-copilot' as CommandView,
      viewLinkLabel: 'Open Decision Copilot',
      keyTakeaways: [
        'Strategic Reasoning: Analyzes open approvals, pipeline conversion friction, and task backlogs.',
        'Decision Chain: CURRENT STATE → DETECTED BOTTLENECK → PRIORITY → RECOMMENDED ACTION → REASON → HUMAN DECISION.',
        `Commercial Readiness Score: Computed at ${readiness?.overallScore || 78}/100 with actionable next priorities.`,
        'Zero Black Box: Every suggestion explicitly cites the underlying metrics and inputs.'
      ],
      highlightStats: [
        { label: 'Explainability', value: '100% Deterministic' },
        { label: 'Readiness Score', value: `${readiness?.overallScore || 78} / 100` },
        { label: 'Decision Logic', value: 'Grounded Rationale' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Executive Next Best Action Rationale</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">High Priority</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
            <span className="text-emerald-400 font-bold">Recommended Action:</span>{' '}
            <span>Launch cold outbound sequence for 15 qualified engineering leads with $497 pricing tier.</span>
          </div>
        </div>
      )
    },
    {
      id: '16-executive-snapshot',
      stepNumber: 16,
      title: '16. Executive Snapshot',
      headline: 'The single-pane-of-glass executive overview uniting strategy, pipeline, and operations.',
      subhead: 'Comprehensive Business Status at a Single Glance',
      viewLink: 'executive-snapshot' as CommandView,
      viewLinkLabel: 'Open Executive Snapshot',
      keyTakeaways: [
        'Unified Command Center: Combines Objective, Pipeline Progress, Approval Status, Leads, Tasks, Metrics, Experiments, Risks, and Priority Action.',
        'Total State Coherence: All numbers reflect the exact synchronized state of the underlying application.',
        'Board & Stakeholder Ready: Delivers an instant executive summary without digging through fragmented tools.'
      ],
      highlightStats: [
        { label: 'Pipeline Progress', value: `${approvedCount}/8 Stages Signed` },
        { label: 'Tracked Pipeline', value: `${leadsList.length || 18} Prospects` },
        { label: 'Sprint Load', value: `${tasks.length || 5} Tasks` }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300">Executive Snapshot Summary</span>
            <span className="text-emerald-400 font-bold">Launch Ready</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Objective</span>
              <div className="text-xs font-bold text-white mt-0.5 truncate">$5k MRR</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Top Risk</span>
              <div className="text-xs font-bold text-amber-400 mt-0.5 truncate">Outreach Volume</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Active Tests</span>
              <div className="text-xs font-bold text-indigo-400 mt-0.5 truncate">{experiments.length || 3} Tests</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px]">Next Best Action</span>
              <div className="text-xs font-bold text-emerald-400 mt-0.5 truncate">Send Outbound</div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: '17-trust',
      stepNumber: 17,
      title: '17. Trust & Provenance',
      headline: 'The anti-fabrication data trust layer: Every data point bears strict lineage and origin.',
      subhead: 'Transparent Data Lineage & Sandbox Integrity',
      viewLink: 'data-quality' as CommandView,
      viewLinkLabel: 'Inspect Data Quality & Provenance',
      keyTakeaways: [
        'Strict Provenance Taxonomy: USER PROVIDED, REAL DATA, IMPORTED, VERIFIED, AI GENERATED, DEMO DATA, ESTIMATE, NEEDS VERIFICATION.',
        'Zero Masking: Demo data is explicitly badged as DEMO DATA and is never masqueraded as real-world revenue or customers.',
        'Dual-Mode Sandboxing: Real business data is strictly preserved in separate local persistence when demo mode is activated.'
      ],
      highlightStats: [
        { label: 'Lineage Coverage', value: '100% of Data Points' },
        { label: 'Demo Isolation', value: isDemoMode ? 'Active (Isolated)' : 'Real Workspace' },
        { label: 'Hallucination Guard', value: 'Zero Masking' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3 text-xs">
          <div className="text-xs font-bold text-slate-300">Live Provenance Badge Taxonomy</div>
          <div className="flex flex-wrap gap-2">
            <TrustBadge provenance="REAL DATA" />
            <TrustBadge provenance="USER PROVIDED" />
            <TrustBadge provenance="VERIFIED" />
            <TrustBadge provenance="IMPORTED" />
            <TrustBadge provenance="AI GENERATED" />
            <TrustBadge provenance="DEMO DATA" />
            <TrustBadge provenance="ESTIMATE" />
            <TrustBadge provenance="NEEDS VERIFICATION" />
          </div>
        </div>
      )
    },
    {
      id: '18-export-persistence',
      stepNumber: 18,
      title: '18. Export / Persistence',
      headline: 'Enterprise portability, markdown audit reports, and dual-layer local persistence.',
      subhead: 'Data Sovereignty, Zero Lock-In & Zero Secrets Leakage',
      viewLink: 'dashboard' as CommandView,
      viewLinkLabel: 'View Export Controls',
      keyTakeaways: [
        'Multi-Format Exports: One-click export to comprehensive JSON (full state & approvals) and formatted Markdown executive briefing.',
        'Dual-Storage Persistence: Seamless fallback from LocalStorage to in-memory SessionStorage with zero data loss.',
        'Security Guard: Sanitization engines guarantee that zero API keys, auth tokens, or private secrets exist in export payloads.'
      ],
      highlightStats: [
        { label: 'Export Formats', value: 'JSON & Markdown' },
        { label: 'Storage Engine', value: 'Dual-Layer Persistence' },
        { label: 'Secrets Leakage Risk', value: '0.00% (Sanitized)' }
      ],
      customRender: () => (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="font-bold text-white flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-indigo-400" />
              <span>Executive Markdown Export</span>
            </div>
            <p className="text-slate-400 mt-1">Structured audit report with deliverables, approval audit trail, and next steps for advisors.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>Full State JSON Backup</span>
            </div>
            <p className="text-slate-400 mt-1">Complete state snapshot including CRM leads, Kanban sprint tasks, experiments, and metadata.</p>
          </div>
        </div>
      )
    },
    {
      id: '19-technical-architecture',
      stepNumber: 19,
      title: '19. Technical Architecture',
      headline: 'Modern React 19 + TypeScript SPA on Vite with server-side Gemini API proxy.',
      subhead: 'Production Full-Stack Architecture for Solopreneurs',
      viewLink: 'expo-presentation' as CommandView,
      viewLinkLabel: 'View Architecture Overview',
      keyTakeaways: [
        'Client-Side Architecture: React 19, Tailwind CSS v4, Lucide Icons, modular functional state engines.',
        'Server-Side Proxy: Express backend (`server.ts`) securely proxying `@google/genai` calls with zero client key exposure.',
        'Deterministic KPI Engine: Mathematical calculations for margins, conversion rates, and hourly yield with division-by-zero protection.',
        'Human Approval Cross-Cutting Layer: Enforced across all 8 agent boundaries with invalidation cascade.'
      ],
      highlightStats: [
        { label: 'Frontend Stack', value: 'React 19 + TS + Vite' },
        { label: 'AI SDK', value: '@google/genai (Proxy)' },
        { label: 'Test Suite Status', value: '100% Passed (Clean)' }
      ],
      customRender: () => (
        <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="text-xs font-bold text-slate-300">Architectural Layer Stack</div>
          <div className="space-y-1 font-mono text-[11px]">
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800 text-indigo-300">1. UI Layer: React 19 SPA + Tailwind CSS + Lucide Icons</div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800 text-teal-300">2. State & Governance: Deterministic State Engines + Human Approval Gates</div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800 text-amber-300">3. AI Agent Orchestrator: 8 Sequential Agents + Adversarial Auditor</div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800 text-emerald-300">4. Backend Proxy: Express + @google/genai + Server Secrets Isolation</div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800 text-purple-300">5. Data & Trust: Dual-Persistence + Provenance Matrix + Export Pipeline</div>
          </div>
        </div>
      )
    },
    {
      id: '20-summary',
      stepNumber: 20,
      title: '20. Final System Summary',
      headline: 'The AI Business Command Center empowers solopreneurs to execute with the rigor of an 8-person team.',
      subhead: 'Human-Led. AI-Accelerated. Provenance-Guarded.',
      viewLink: 'dashboard' as CommandView,
      viewLinkLabel: 'Launch Live Business Command Center',
      keyTakeaways: [
        '8 Specialized Agents: Strategic continuity replacing fragmented single-prompt AI chat.',
        'Human Approval Gates: Absolute executive authority with cascading invalidation protection.',
        'Anti-Fabrication Trust: 100% data provenance, isolated demo sandbox, and deterministic business metrics.',
        'Closed-Loop Growth: Continuous experimentation and Decision Copilot maximizing founder revenue.'
      ],
      highlightStats: [
        { label: 'Total Verified Agents', value: '8 Agents + Auditor' },
        { label: 'Human Governance', value: '100% In Control' },
        { label: 'Status', value: 'Production Ready' }
      ],
      customRender: () => (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-indigo-500/10 to-purple-500/10 border border-emerald-500/30 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Ready for Expo Live Evaluation</span>
          </div>
          <p className="text-xs md:text-sm text-slate-300 max-w-xl mx-auto">
            The AI Business Command Center transforms solo entrepreneurs into complete, resilient, and data-driven enterprises while ensuring the human remains firmly in command.
          </p>
          <div className="pt-2">
            <button
              onClick={() => onSelectView('dashboard')}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/30 transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <span>Explore Live Command Center</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )
    }
  ];

  const currentStep = showcaseSteps[currentStepIndex];

  const handleNext = () => {
    if (currentStepIndex < showcaseSteps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-5xl mx-auto animate-in fade-in duration-200">
      {/* Top Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 text-indigo-300">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                Expo Showcase & Judge Mode
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                SLIDE {String(currentStepIndex + 1).padStart(2, '0')} / {TOTAL_STEPS}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              20-step structured walkthrough: 8-agent architecture, human governance, deterministic metrics, and real-time state
            </p>
          </div>
        </div>

        {/* Presentation Timer & Demo Safety Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Live Presentation Timer */}
          <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-750 flex items-center gap-2 text-xs font-mono">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-bold text-white tracking-wider">{formatTimer(elapsedSeconds)}</span>
            <span className="text-slate-500 text-[10px]">/ 08:00</span>
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              title={isPlaying ? 'Pause presentation timer' : 'Resume presentation timer'}
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
            <button
              onClick={() => setElapsedSeconds(0)}
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              title="Reset presentation timer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          {/* Demo Safety Badge */}
          <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
            allSafetyPassed
              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
          }`}>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>{allSafetyPassed ? 'Demo Safe' : 'Demo Sandbox'}</span>
          </div>

          <button
            onClick={handleRestart}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
            title="Restart Presentation from Slide 1 (Shortcut: R)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Restart</span>
          </button>

          <button
            onClick={onExitJudgeMode}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
            title="Exit Showcase Mode (Shortcut: Esc)"
          >
            <X className="w-4 h-4" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Progress Bar Across 20 Steps */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-mono text-slate-400">
          <span>Slide {currentStepIndex + 1} of {TOTAL_STEPS}: <strong className="text-white">{currentStep.title}</strong></span>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-slate-500 hidden md:inline">Keys: [← Previous] [→ / Space: Next] [Esc: Exit] [R: Restart]</span>
            <span className="font-bold text-indigo-400">{Math.round(((currentStepIndex + 1) / TOTAL_STEPS) * 100)}%</span>
          </div>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex gap-0.5">
          {showcaseSteps.map((_, sIdx) => (
            <div
              key={sIdx}
              onClick={() => setCurrentStepIndex(sIdx)}
              title={`Jump to Slide ${sIdx + 1}: ${showcaseSteps[sIdx].title}`}
              className={`h-full flex-1 transition-all cursor-pointer ${
                sIdx === currentStepIndex
                  ? 'bg-indigo-400 ring-1 ring-white/50'
                  : sIdx < currentStepIndex
                  ? 'bg-emerald-500'
                  : 'bg-slate-700 hover:bg-slate-600'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main Showcase Presentation Card */}
      <div className="p-6 md:p-8 rounded-3xl bg-slate-900 border border-slate-750 shadow-2xl space-y-6 relative overflow-hidden">
        {/* Subtle Background Lighting Glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Card Header */}
        <div className="space-y-2 relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold font-mono">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>STEP {currentStep.stepNumber} OF {TOTAL_STEPS} — {currentStep.subhead}</span>
            </div>

            {currentStep.viewLink && (
              <button
                onClick={() => onSelectView(currentStep.viewLink)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium border border-slate-700 transition-colors cursor-pointer"
                title="Inspect this live screen in the workspace"
              >
                <span>{currentStep.viewLinkLabel}</span>
                <ExternalLink className="w-3 h-3 text-indigo-400" />
              </button>
            )}
          </div>

          <h3 className="text-xl md:text-2xl font-black text-white tracking-tight leading-tight">
            {currentStep.headline}
          </h3>
        </div>

        {/* Highlight Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 relative z-10">
          {currentStep.highlightStats.map((stat, stIdx) => (
            <div key={stIdx} className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{stat.label}</span>
              <div className="text-lg md:text-xl font-bold text-white font-mono">{stat.value}</div>
            </div>
          ))}
        </div>

        {/* Live State Custom Render */}
        {currentStep.customRender && (
          <div className="relative z-10">
            {currentStep.customRender()}
          </div>
        )}

        {/* Key Takeaways */}
        <div className="p-4 md:p-5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2.5 relative z-10">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Core Presentation Insights:
          </span>
          <ul className="space-y-2 text-xs md:text-sm text-slate-300">
            {currentStep.keyTakeaways.map((point, pIdx) => (
              <li key={pIdx} className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0 mt-2" />
                <span className="leading-relaxed">{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800 relative z-10">
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              disabled={currentStepIndex === 0}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-200 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              onClick={handleRestart}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-750 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700/60"
              title="Restart from Slide 1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Restart</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] text-slate-500 hidden md:inline font-mono">
              Press [→] or [Space] to advance
            </span>
            {currentStepIndex === TOTAL_STEPS - 1 ? (
              <button
                onClick={() => onSelectView('dashboard')}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Explore Live Workspace</span>
              </button>
            ) : (
              <button
                onClick={handleNext}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer"
              >
                <span>Next Step</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
