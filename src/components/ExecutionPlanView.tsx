import React, { useState } from 'react';
import { WeeklyExecutionWeek, CommandView } from '../types';
import { TrustBadge } from './TrustBadge';
import { 
  CalendarDays, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  Layers, 
  Sparkles, 
  Plus, 
  Edit3, 
  Check, 
  ShieldCheck,
  RotateCcw
} from 'lucide-react';

interface ExecutionPlanViewProps {
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

const DEFAULT_WEEKS: WeeklyExecutionWeek[] = [
  {
    weekNumber: 1,
    title: 'Week 1',
    theme: 'Foundation & Market Diagnostics',
    goals: [
      'Validate niche demand signals and identify underserved competitor gaps.',
      'Package core service offer with fixed pricing and 3 operational confirmations.',
      'Set up CRM infrastructure with initial verified prospective accounts.',
    ],
    tasks: [
      {
        id: 'w1-1',
        title: 'Complete and approve Market Research snapshot',
        description: 'Review competitor strengths/weaknesses and confirm market positioning gap.',
        responsibleAgent: 'Research Agent',
        status: 'done',
        approvalRequired: true,
      },
      {
        id: 'w1-2',
        title: 'Sign off on Core Recommended Offer & Pricing Range',
        description: 'Verify 3 confirmations required before selling to ensure delivery turnaround under 48h.',
        responsibleAgent: 'Product Agent',
        status: 'todo',
        approvalRequired: true,
      },
      {
        id: 'w1-3',
        title: 'Source first 5 verified decision-maker prospects',
        description: 'Extract verified LinkedIn profile URLs and observed operational friction points into CRM.',
        responsibleAgent: 'Leads Agent & Founder',
        status: 'todo',
        dependencies: 'Product stage approved',
      },
    ],
  },
  {
    weekNumber: 2,
    title: 'Week 2',
    theme: 'Offer Validation & Organic Authority',
    goals: [
      'Publish initial organic authority content (video teardown / case study framework).',
      'Begin consultative 1-to-1 outreach to 10 verified high-fit prospects.',
      'Gather direct customer feedback on proposed pricing and delivery scope.',
    ],
    tasks: [
      {
        id: 'w2-1',
        title: 'Publish Day 1 & Day 3 authority hooks from Content Studio',
        description: 'Post high-value process breakdowns on LinkedIn and tag relevant industry topics.',
        responsibleAgent: 'Content Agent',
        status: 'todo',
        approvalRequired: true,
      },
      {
        id: 'w2-2',
        title: 'Generate personalized 1-to-1 outreach for 3 CRM leads',
        description: 'Use consultative opening hooks that reference the prospect\'s actual public posts or tech stack.',
        responsibleAgent: 'Sales Agent',
        status: 'todo',
      },
      {
        id: 'w2-3',
        title: 'Stage 2 low-budget ad test angles in Campaign Center',
        description: 'Configure $10/day micro-testing angles with strict stop-loss kill metrics.',
        responsibleAgent: 'Ads Agent',
        status: 'todo',
        dependencies: 'Content approval',
      },
    ],
  },
  {
    weekNumber: 3,
    title: 'Week 3',
    theme: 'Direct Client Acquisition & Discovery Calls',
    goals: [
      'Execute multi-touch follow-up cadence for all contacted prospects.',
      'Conduct 2 discovery / audit diagnostic conversations.',
      'Refine objection handling based on live prospect reactions.',
    ],
    tasks: [
      {
        id: 'w3-1',
        title: 'Send Follow-up #1 (Value Asset / Case Teardown)',
        description: 'Follow up after 72 hours with zero pressure and a tailored resource asset.',
        responsibleAgent: 'Founder',
        status: 'todo',
        dependencies: 'Initial outreach sent',
      },
      {
        id: 'w3-2',
        title: 'Conduct discovery diagnostic call with prospect',
        description: 'Ask the 3 core diagnostic questions prepared by the Sales Agent.',
        responsibleAgent: 'Founder',
        status: 'todo',
      },
      {
        id: 'w3-3',
        title: 'Run Auditor cross-pipeline alignment check',
        description: 'Audit feasibility score based on initial customer objections.',
        responsibleAgent: 'Auditor Agent',
        status: 'todo',
      },
    ],
  },
  {
    weekNumber: 4,
    title: 'Week 4',
    theme: 'Pilot Onboarding & Sprint Optimization',
    goals: [
      'Close first paying pilot client ($2,500 setup + retainer).',
      'Deliver client onboarding package within 48-hour SLA.',
      'Document proof of delivery and extract testimonial for Week 5 expansion.',
    ],
    tasks: [
      {
        id: 'w4-1',
        title: 'Send client agreement and onboarding intake form',
        description: 'Use 48-hour onboarding workflow drafted in Operations roadmap.',
        responsibleAgent: 'Operations Agent',
        status: 'todo',
      },
      {
        id: 'w4-2',
        title: 'Track One Metric That Matters (OMTM)',
        description: 'Review trial conversion velocity and active pipeline leads.',
        responsibleAgent: 'Operations Agent',
        status: 'todo',
      },
      {
        id: 'w4-3',
        title: 'Export updated Master Business Dossier',
        description: 'Generate versioned executive commercial plan including live customer validation data.',
        responsibleAgent: 'Executive Team',
        status: 'todo',
      },
    ],
  },
];

export const ExecutionPlanView: React.FC<ExecutionPlanViewProps> = ({ onSelectView, onShowToast }) => {
  const [weeks, setWeeks] = useState<WeeklyExecutionWeek[]>(() => {
    try {
      const saved = localStorage.getItem('ai_money_making_team_execution_plan');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return DEFAULT_WEEKS;
  });

  const [activeWeek, setActiveWeek] = useState<number>(1);

  const handleToggleTask = (weekNum: number, taskId: string) => {
    setWeeks((prev) => {
      const updated = prev.map((w) => {
        if (w.weekNumber !== weekNum) return w;
        return {
          ...w,
          tasks: w.tasks.map((t) =>
            t.id === taskId ? { ...t, status: t.status === 'done' ? 'todo' : 'done' } : t
          ),
        };
      });
      try {
        localStorage.setItem('ai_money_making_team_execution_plan', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    onShowToast('Task Status Updated', 'Saved to 30-day execution roadmap.', 'info');
  };

  const handleResetPlan = () => {
    if (window.confirm('Reset execution roadmap to default structured sprints?')) {
      setWeeks(DEFAULT_WEEKS);
      localStorage.removeItem('ai_money_making_team_execution_plan');
      onShowToast('Roadmap Reset', 'Default 30-day sprint schedule restored.', 'info');
    }
  };

  const currentWeekData = weeks.find((w) => w.weekNumber === activeWeek) || weeks[0];
  const totalTasks = weeks.reduce((sum, w) => sum + w.tasks.length, 0);
  const doneTasks = weeks.reduce((sum, w) => sum + w.tasks.filter((t) => t.status === 'done').length, 0);
  const progressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-indigo-400" />
              30-Day Business Execution Plan
            </h1>
            <TrustBadge type="REAL CRM DATA" />
          </div>
          <p className="text-xs text-slate-400">
            A concrete four-week operating roadmap moving from market diagnostics to paying customer acquisition.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2 text-xs">
            <span className="text-slate-400">Execution Velocity:</span>
            <span className="font-mono font-bold text-indigo-400">{doneTasks}/{totalTasks} Tasks ({progressPct}%)</span>
          </div>
          <button
            onClick={handleResetPlan}
            className="p-2 text-slate-500 hover:text-slate-300 rounded-xl hover:bg-slate-900 transition-colors"
            title="Reset to default roadmap"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Week Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {weeks.map((w) => {
          const isSelected = w.weekNumber === activeWeek;
          const completedInWeek = w.tasks.filter((t) => t.status === 'done').length;

          return (
            <button
              key={w.weekNumber}
              onClick={() => setActiveWeek(w.weekNumber)}
              className={`p-4 rounded-xl text-left border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-indigo-950/40 border-indigo-500/40 shadow-lg'
                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-xs font-bold ${isSelected ? 'text-indigo-300' : 'text-slate-400'}`}>
                  {w.title}
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {completedInWeek}/{w.tasks.length}
                </span>
              </div>
              <h4 className="text-xs font-semibold text-slate-200 truncate">{w.theme}</h4>
            </button>
          );
        })}
      </div>

      {/* Active Week Content */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">
              {currentWeekData.title} Strategic Focus
            </span>
            <h2 className="text-base font-bold text-slate-100">{currentWeekData.theme}</h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {currentWeekData.tasks.filter((t) => t.status === 'done').length} of {currentWeekData.tasks.length} Completed
          </span>
        </div>

        {/* Goals Checklist */}
        <div className="p-4 rounded-xl bg-slate-850/60 border border-slate-800 space-y-2">
          <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            Core Objectives for this Sprint
          </h3>
          <ul className="space-y-1.5">
            {currentWeekData.goals.map((g, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                <span className="text-indigo-400 font-mono text-[10px] mt-0.5">0{idx + 1}.</span>
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Actionable Sprint Tasks */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Executable Sprint Tasks
          </h3>

          <div className="space-y-2.5">
            {currentWeekData.tasks.map((task) => {
              const isDone = task.status === 'done';

              return (
                <div
                  key={task.id}
                  className={`p-4 rounded-xl border flex items-start gap-3 transition-all ${
                    isDone
                      ? 'bg-slate-950/40 border-slate-850 opacity-75'
                      : 'bg-slate-850/80 border-slate-750 hover:border-slate-700'
                  }`}
                >
                  <button
                    onClick={() => handleToggleTask(currentWeekData.weekNumber, task.id)}
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors cursor-pointer ${
                      isDone
                        ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                        : 'border-slate-600 hover:border-indigo-400'
                    }`}
                  >
                    {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className={`text-xs font-semibold ${isDone ? 'line-through text-slate-400' : 'text-slate-100'}`}>
                        {task.title}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-slate-800 text-indigo-300 border border-slate-700">
                        {task.responsibleAgent}
                      </span>
                      {task.approvalRequired && (
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1">
                          <ShieldCheck className="w-2.5 h-2.5" />
                          Human Sign-off Required
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {task.description}
                    </p>
                    {task.dependencies && (
                      <span className="text-[11px] text-slate-500 block mt-1">
                        Prerequisite: {task.dependencies}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
