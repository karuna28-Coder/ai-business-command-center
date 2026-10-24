import React from 'react';
import { 
  CommandView, 
  AgentId, 
  BusinessBrief, 
  AgentOutputs, 
  StageApproval 
} from '../types';
import { ProjectCredibilityPanel } from './ProjectCredibilityPanel';
import { ORDERED_AGENTS, AGENT_DISPLAY_NAMES, getUnifiedAgentStatus } from '../utils/agentStatusEngine';
import { 
  ShieldCheck, 
  Layers, 
  ArrowRight, 
  ArrowDown,
  CheckCircle2, 
  Zap, 
  Cpu, 
  Users, 
  FileText, 
  Sliders, 
  Database, 
  Compass, 
  Lock, 
  Award, 
  Clock,
  Sparkles,
  BrainCircuit,
  BarChart3,
  TrendingUp,
  Activity
} from 'lucide-react';

interface ExpoPresentationViewProps {
  onSelectView: (view: CommandView) => void;
  onLaunchDemo: () => void;
  isDemoMode: boolean;
  activeStage?: AgentId;
  approvals?: Record<AgentId, StageApproval>;
  outputs?: AgentOutputs;
  brief?: BusinessBrief;
  isRunning?: boolean;
  runningAgent?: AgentId | null;
  failedAgents?: Set<AgentId>;
}

export const ExpoPresentationView: React.FC<ExpoPresentationViewProps> = ({
  onSelectView,
  onLaunchDemo,
  isDemoMode,
  activeStage = 'research',
  approvals = {} as Record<AgentId, StageApproval>,
  outputs = {} as AgentOutputs,
  brief = {} as BusinessBrief,
  isRunning = false,
  runningAgent = null,
  failedAgents = new Set<AgentId>()
}) => {
  const architecturalCascade = [
    {
      level: 1,
      title: '8 AI Agents',
      subtitle: 'Specialized Sequential Synthesis',
      description: 'Research → Product → Leads → Content → Ads → Sales → Operations → Auditor. Each agent is strictly grounded in the approved upstream deliverables.',
      view: 'agent-network' as CommandView,
      icon: <Cpu className="w-4 h-4 text-indigo-400" />
    },
    {
      level: 2,
      title: 'Human Approval',
      subtitle: 'Executive Review & Sign-Off Gate',
      description: 'Zero autonomous propagation without human authorization. Every deliverable can be approved or rejected with required corrective feedback.',
      view: 'approval-gates' as CommandView,
      icon: <ShieldCheck className="w-4 h-4 text-amber-400" />
    },
    {
      level: 3,
      title: 'Execution',
      subtitle: 'Controlled Operational Rollout',
      description: 'Deterministic action dispatching: micro-budget ad testing with hard stop-loss limits, verified real leads, and sprint task management.',
      view: 'execution-plan' as CommandView,
      icon: <Activity className="w-4 h-4 text-emerald-400" />
    },
    {
      level: 4,
      title: 'Real Data',
      subtitle: 'Empirical Telemetry & Data Provenance',
      description: 'Real leads, actual outreach responses, conversion events, and customer receipts. Tagged with lineage (REAL vs DEMO vs IMPORTED).',
      view: 'business-metrics' as CommandView,
      icon: <Database className="w-4 h-4 text-teal-400" />
    },
    {
      level: 5,
      title: 'Intelligence',
      subtitle: 'Closed-Loop Cross-Agent Analysis',
      description: 'Cross-agent insight synthesis, validated market assumptions, and architectural memory preserving context across sessions.',
      view: 'business-intelligence' as CommandView,
      icon: <BrainCircuit className="w-4 h-4 text-sky-400" />
    },
    {
      level: 6,
      title: 'Learning',
      subtitle: 'Hypothesis Experimentation Engine',
      description: 'Scientific growth experiments measuring empirical conversion lift, message effectiveness, and offer positioning before scaling.',
      view: 'experiment-lab' as CommandView,
      icon: <TrendingUp className="w-4 h-4 text-purple-400" />
    },
    {
      level: 7,
      title: 'Next Best Action',
      subtitle: 'Dynamic Prioritized Focus',
      description: 'Deterministic Priority Engine ranks immediate revenue-generating actions based on active pipeline blockers and stage readiness.',
      view: 'dashboard' as CommandView,
      icon: <Zap className="w-4 h-4 text-amber-400" />
    }
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">COMPLETED</span>;
      case 'RUNNING':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 animate-pulse">RUNNING</span>;
      case 'WAITING_FOR_APPROVAL':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">APPROVAL REQ</span>;
      case 'WAITING_FOR_INPUT':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">INPUT REQ</span>;
      case 'FAILED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">FAILED</span>;
      case 'BLOCKED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200">BLOCKED</span>;
      case 'IDLE':
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">IDLE</span>;
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto py-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-8 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold bg-blue-500/20 text-blue-300 border border-blue-500/30 mb-3 uppercase tracking-wider">
            <Award className="w-3.5 h-3.5" />
            Agentic AI Expo 2026 Showcase
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            Autonomous Multi-Agent Business Command Center
          </h1>
          <p className="mt-3 text-slate-300 text-sm leading-relaxed">
            A production-hardened multi-agent system where 8 specialized AI agents collaborate to formulate, validate, and execute commercial strategy under strict human governance.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onLaunchDemo}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-lg cursor-pointer flex items-center gap-2"
            >
              <Compass className="w-4 h-4" />
              {isDemoMode ? 'Resume 13-Step Expo Demo' : 'Launch Expo Demo Scenario'}
            </button>
            <button
              type="button"
              onClick={() => onSelectView('execution-timeline')}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 cursor-pointer flex items-center gap-2"
            >
              <Clock className="w-4 h-4 text-blue-400" />
              View Execution Timeline
            </button>
            <button
              type="button"
              onClick={() => onSelectView('dashboard')}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-slate-800/80 text-slate-200 hover:bg-slate-700 border border-slate-700 cursor-pointer flex items-center gap-2"
            >
              <Zap className="w-4 h-4 text-amber-400" />
              Command Dashboard
            </button>
          </div>
        </div>

        {/* Ambient decoration */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 bg-radial from-blue-400 to-transparent pointer-events-none" />
      </div>

      {/* Visual Agent Network & Live Workflow Status */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">8 AI Agents Network & Workflow Stage</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Current Active Stage: <span className="font-bold text-indigo-600 uppercase">{activeStage}</span> • Live Unified Status across all agents
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectView('agent-network')}
            className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            Interactive Graph View <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ORDERED_AGENTS.map((agentId, idx) => {
            const isFailed = failedAgents.has(agentId);
            const status = getUnifiedAgentStatus(agentId, brief, approvals, outputs, isRunning, runningAgent, isFailed);
            const isCurrent = activeStage === agentId;
            const hasOutput = Boolean(outputs?.[agentId]);

            return (
              <div 
                key={agentId}
                onClick={() => onSelectView(agentId)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                  isCurrent 
                    ? 'border-indigo-500 bg-indigo-50/40 shadow-xs ring-2 ring-indigo-500/20' 
                    : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-slate-500">
                      Step {idx + 1}
                    </span>
                    {getStatusBadge(status)}
                  </div>
                  <h3 className="text-xs font-bold text-slate-900">
                    {AGENT_DISPLAY_NAMES[agentId]}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    {hasOutput ? 'Deliverable synthesized and grounded.' : 'Awaiting upstream pipeline execution.'}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                  <span className={`font-semibold ${isCurrent ? 'text-indigo-600' : 'text-slate-500'}`}>
                    {isCurrent ? '● Active Focus' : 'Inspect Agent'}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-400" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Vertical 7-Stage Architectural Cascade */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">End-to-End Architectural Cascade</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              The full loop: from autonomous agent generation to human verification, real telemetry, and intelligent adaptation
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            Closed-Loop System
          </span>
        </div>

        <div className="space-y-3 relative">
          {architecturalCascade.map((step, idx) => (
            <React.Fragment key={step.level}>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-xs">
                    {step.level}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 text-sm">{step.title}</h3>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs font-semibold text-slate-600">{step.subtitle}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 max-w-3xl leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectView(step.view)}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 shadow-2xs flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  Inspect <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>

              {/* Vertical connector arrow except after last step */}
              {idx < architecturalCascade.length - 1 && (
                <div className="flex justify-center py-0.5">
                  <div className="w-5 h-5 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shadow-2xs">
                    <ArrowDown className="w-3 h-3 text-slate-500" />
                  </div>
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 10 Production System Commitments */}
      <ProjectCredibilityPanel onSelectView={onSelectView} />
    </div>
  );
};
