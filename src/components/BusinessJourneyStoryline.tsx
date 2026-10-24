import React from 'react';
import { CommandView, AgentId, StageApproval, AgentOutputs, LeadItem, CommandTask, BusinessBrief } from '../types';
import { 
  Lightbulb, 
  Search, 
  Package, 
  Users, 
  Share2, 
  Send, 
  Activity, 
  BarChart3, 
  FlaskConical, 
  BrainCircuit, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  ShieldAlert,
  Sparkles
} from 'lucide-react';

interface BusinessJourneyStorylineProps {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  approvals: Record<AgentId, StageApproval>;
  leadsList?: LeadItem[];
  tasks?: CommandTask[];
  onSelectView: (view: CommandView) => void;
  compact?: boolean;
}

interface JourneyStepDef {
  number: number;
  label: string;
  sublabel: string;
  moduleName: string;
  targetView: CommandView;
  icon: React.ElementType;
  description: string;
  getStatus: (
    brief: BusinessBrief, 
    outputs: AgentOutputs, 
    approvals: Record<AgentId, StageApproval>,
    leadsList?: LeadItem[],
    tasks?: CommandTask[]
  ) => { status: 'completed' | 'active' | 'pending' | 'warning'; text: string };
}

const JOURNEY_STEPS: JourneyStepDef[] = [
  {
    number: 1,
    label: 'Problem',
    sublabel: 'Founder Constraints',
    moduleName: 'Business Brief',
    targetView: 'brief',
    icon: Lightbulb,
    description: 'Pinpoint customer friction, ICP boundaries, and unfair founder advantages.',
    getStatus: (brief) => {
      const filled = Boolean(brief?.whatISell && brief?.whoItIsFor);
      return filled 
        ? { status: 'completed', text: 'Defined & Grounded' }
        : { status: 'active', text: 'Needs Brief Input' };
    }
  },
  {
    number: 2,
    label: 'Market Research',
    sublabel: 'Audited Landscape',
    moduleName: 'Research Agent',
    targetView: 'research',
    icon: Search,
    description: 'Teardown real competitors, map pricing friction, and locate the wedge.',
    getStatus: (_, outputs, approvals) => {
      if (approvals?.research?.status === 'approved') return { status: 'completed', text: 'Market Wedge Validated' };
      if (outputs.research) return { status: 'active', text: 'Review & Approve' };
      return { status: 'pending', text: 'Stage 1 Pipeline' };
    }
  },
  {
    number: 3,
    label: 'Offer Creation',
    sublabel: 'Pricing & Deliverables',
    moduleName: 'Product Agent',
    targetView: 'product',
    icon: Package,
    description: 'Transform market gaps into high-margin offers with pre-sale guarantees.',
    getStatus: (_, outputs, approvals) => {
      if (approvals?.product?.status === 'approved') return { status: 'completed', text: 'Packaged & Priced' };
      if (outputs.product) return { status: 'active', text: 'Review & Approve' };
      return { status: 'pending', text: 'Requires Stage 1' };
    }
  },
  {
    number: 4,
    label: 'Lead Discovery',
    sublabel: 'ICP Sourcing & CRM',
    moduleName: 'Lead CRM',
    targetView: 'leads-crm',
    icon: Users,
    description: 'Generate Boolean sourcing strategies and curate verified target accounts.',
    getStatus: (_, outputs, approvals, leadsList) => {
      if (approvals?.leads?.status === 'approved' || (leadsList && leadsList.length > 0)) {
        return { status: 'completed', text: `${leadsList?.length || 0} Verified Leads` };
      }
      if (outputs.leads) return { status: 'active', text: 'Review Sourced Queries' };
      return { status: 'pending', text: 'Requires Stage 2' };
    }
  },
  {
    number: 5,
    label: 'Marketing',
    sublabel: 'Content & Micro-Ads',
    moduleName: 'Content & Campaign',
    targetView: 'content-studio',
    icon: Share2,
    description: '7-day organic authority calendar + micro-budget stop-loss ad angles.',
    getStatus: (_, outputs, approvals) => {
      const contentOk = approvals?.content?.status === 'approved' || Boolean(outputs.content);
      const adsOk = approvals?.ads?.status === 'approved' || Boolean(outputs.ads);
      if (contentOk && adsOk) return { status: 'completed', text: 'Angles & Calendar Live' };
      if (contentOk || adsOk) return { status: 'active', text: 'Drafts Ready' };
      return { status: 'pending', text: 'Requires Stage 3' };
    }
  },
  {
    number: 6,
    label: 'Sales',
    sublabel: '1-to-1 Consultative',
    moduleName: 'Sales Workspace',
    targetView: 'sales-crm',
    icon: Send,
    description: 'Diagnostic direct messages, discovery scripts, and objection defense.',
    getStatus: (_, outputs, approvals) => {
      if (approvals?.sales?.status === 'approved') return { status: 'completed', text: 'Outreach Deployed' };
      if (outputs.sales) return { status: 'active', text: 'Scripts Prepared' };
      return { status: 'pending', text: 'Awaiting Pipeline' };
    }
  },
  {
    number: 7,
    label: 'Delivery',
    sublabel: 'Sprint Operations',
    moduleName: 'Task Board',
    targetView: 'task-board',
    icon: Activity,
    description: 'Prioritized top-5 daily tasks, resource tracking, and delivery limits.',
    getStatus: (_, outputs, approvals, __, tasks) => {
      if (approvals?.operations?.status === 'approved' || (tasks && tasks.length > 0)) {
        const open = tasks?.filter(t => t.status !== 'done').length || 0;
        return { status: 'completed', text: `${open} Active Tasks` };
      }
      if (outputs.operations) return { status: 'active', text: 'Roadmap Generated' };
      return { status: 'pending', text: 'Stage 7 Pipeline' };
    }
  },
  {
    number: 8,
    label: 'Measurement',
    sublabel: 'Unit Economics',
    moduleName: 'Business Metrics',
    targetView: 'business-metrics',
    icon: BarChart3,
    description: 'Deterministic CAC, LTV, conversion velocity, and zero-denominator hygiene.',
    getStatus: (_, outputs) => {
      if (outputs.auditor || outputs.operations) return { status: 'completed', text: 'Verified Tracking' };
      return { status: 'active', text: 'Operational Logging' };
    }
  },
  {
    number: 9,
    label: 'Learning',
    sublabel: 'Empirical Evidence',
    moduleName: 'Experiment Lab',
    targetView: 'experiments',
    icon: FlaskConical,
    description: 'Controlled A/B trials, assumption validation, and empirical proof.',
    getStatus: () => ({ status: 'completed', text: 'Controlled Trials' })
  },
  {
    number: 10,
    label: 'Decision',
    sublabel: 'Executive Copilot',
    moduleName: 'Intelligence Center',
    targetView: 'business-intelligence',
    icon: BrainCircuit,
    description: 'Synthesized next best actions, adversarial audit score, and CEO verdict.',
    getStatus: (_, outputs) => {
      if (outputs.auditor?.feasibilityScore) return { status: 'completed', text: `${outputs.auditor.feasibilityScore}/100 Readiness` };
      return { status: 'active', text: 'Real-Time Synthesis' };
    }
  }
];

export const BusinessJourneyStoryline: React.FC<BusinessJourneyStorylineProps> = ({
  brief,
  outputs,
  approvals,
  leadsList = [],
  tasks = [],
  onSelectView,
  compact = false
}) => {
  return (
    <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 shadow-xl space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                End-to-End Operating Cycle
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                10 Stages
              </span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              The 10-Step Business Journey
            </h3>
          </div>
        </div>

        <p className="text-xs text-slate-400 max-w-md">
          How every step in business creation connects directly to autonomous AI agent modules and human governance.
        </p>
      </div>

      {/* 10-Step Flow Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {JOURNEY_STEPS.map((step) => {
          const Icon = step.icon;
          const { status, text } = step.getStatus(brief, outputs, approvals, leadsList, tasks);

          let badgeClass = 'bg-slate-800 text-slate-400 border-slate-700';
          let iconClass = 'text-slate-400 bg-slate-800';

          if (status === 'completed') {
            badgeClass = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
            iconClass = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
          } else if (status === 'active') {
            badgeClass = 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
            iconClass = 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30';
          } else if (status === 'warning') {
            badgeClass = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
            iconClass = 'text-amber-400 bg-amber-500/15 border-amber-500/30';
          }

          return (
            <div
              key={step.number}
              onClick={() => onSelectView(step.targetView)}
              className="group relative p-4 rounded-xl bg-slate-850/80 hover:bg-slate-800 border border-slate-750/80 hover:border-indigo-500/40 transition-all duration-150 flex flex-col justify-between space-y-3 cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold text-slate-500 group-hover:text-indigo-400 transition-colors">
                    0{step.number}
                  </span>
                  <div className={`p-1.5 rounded-lg border ${iconClass}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                </div>

                <h4 className="text-xs font-bold text-white mt-2 group-hover:text-indigo-300 transition-colors">
                  {step.label}
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                  {step.description}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md border truncate ${badgeClass}`}>
                  {text}
                </span>
                <span className="text-[10px] text-slate-500 group-hover:text-indigo-400 flex items-center gap-0.5 shrink-0">
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
