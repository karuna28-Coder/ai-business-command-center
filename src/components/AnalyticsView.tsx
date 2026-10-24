import React from 'react';
import { 
  AgentOutputs, 
  LeadItem, 
  CommandTask, 
  StageApproval, 
  AgentId,
  CommandView 
} from '../types';
import { 
  BarChart3, 
  PieChart, 
  CheckCircle2, 
  Users, 
  PenTool, 
  Megaphone, 
  CheckSquare, 
  Target, 
  ShieldCheck,
  TrendingUp,
  AlertCircle
} from 'lucide-react';

interface AnalyticsViewProps {
  outputs: AgentOutputs;
  leadsList: LeadItem[];
  tasks: CommandTask[];
  approvals: Record<AgentId, StageApproval>;
  onSelectView: (view: CommandView) => void;
}

const STAGES: AgentId[] = ['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  outputs,
  leadsList,
  tasks,
  approvals,
  onSelectView,
}) => {
  // Real data calculations
  const approvedStagesCount = STAGES.filter(s => approvals[s]?.status === 'approved').length;
  const pipelinePercent = Math.round((approvedStagesCount / STAGES.length) * 100);

  // Leads breakdown
  const leadsByStatus: Record<string, number> = {};
  leadsList.forEach(l => {
    leadsByStatus[l.status] = (leadsByStatus[l.status] || 0) + 1;
  });

  // Tasks breakdown
  const doneTasks = tasks.filter(t => t.status === 'done').length;
  const totalTasks = tasks.length;
  const taskCompletionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // Content breakdown
  const contentPlan = outputs.content?.sevenDayPlan || [];
  const contentByPlatform: Record<string, number> = {};
  contentPlan.forEach(c => {
    const plat = c.platform || 'General';
    contentByPlatform[plat] = (contentByPlatform[plat] || 0) + 1;
  });

  // One Metric That Matters
  const omtm = outputs.operations?.oneMetricThatMatters;

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Real Data Integrity Notice */}
      <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-start gap-3 text-xs text-indigo-200">
        <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-indigo-300">
            Real Analytics Policy: Zero Simulated Vanity Charts
          </p>
          <p className="leading-relaxed text-indigo-200/90">
            All analytics shown here are derived strictly from your verified leads, actual tasks, approved stages, and generated assets. We do not invent fake revenue charts or imaginary traffic curves.
          </p>
        </div>
      </div>

      {/* Header */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-indigo-400" />
          Pipeline Performance & Real Metrics
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Live visibility into your 8-stage readiness, prospect pipeline, and task velocity.
        </p>
      </div>

      {/* One Metric That Matters Banner */}
      {omtm && typeof omtm === 'object' && omtm.metricName && (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900 border border-indigo-500/30 shadow-xl space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/30">
              Operations Focus (OMTM)
            </span>
            <span className="text-xs text-slate-400">The 1 Metric That Matters</span>
          </div>
          <h3 className="text-xl font-bold text-white">{omtm.metricName}</h3>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 pt-1">
            <span><strong>30-Day Target:</strong> {omtm.target30DayGoal}</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400 italic">"{omtm.whyThisMetric}"</span>
          </div>
        </div>
      )}

      {/* 4 Metric Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <span className="text-xs font-semibold text-slate-400">Pipeline Stage Completion</span>
          <div className="text-3xl font-bold text-white font-mono">{pipelinePercent}%</div>
          <p className="text-xs text-emerald-400 font-medium">{approvedStagesCount} of 8 stages approved</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <span className="text-xs font-semibold text-slate-400">Verified Leads in CRM</span>
          <div className="text-3xl font-bold text-white font-mono">{leadsList.length}</div>
          <p className="text-xs text-slate-400">
            {leadsList.filter(l => l.status === 'CONTACTED').length} currently contacted
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <span className="text-xs font-semibold text-slate-400">Task Completion Rate</span>
          <div className="text-3xl font-bold text-white font-mono">{taskCompletionRate}%</div>
          <p className="text-xs text-slate-400">{doneTasks} done / {totalTasks} total tasks</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <span className="text-xs font-semibold text-slate-400">Auditor Feasibility</span>
          <div className="text-3xl font-bold text-emerald-400 font-mono">
            {outputs.auditor?.feasibilityScore ? `${outputs.auditor.feasibilityScore}/100` : 'Pending'}
          </div>
          <p className="text-xs text-slate-400">Operations & Quality audit</p>
        </div>
      </div>

      {/* Real Breakdowns Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Leads By Status */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              Prospects by CRM Status
            </h4>
            <span className="text-[11px] font-mono text-slate-400">{leadsList.length} Total Leads</span>
          </div>

          {leadsList.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs italic">
              No verified leads recorded yet. Add leads in the Lead Workspace.
            </div>
          ) : (
            <div className="space-y-2.5">
              {Object.entries(leadsByStatus).map(([status, count]) => {
                const percent = Math.round((count / leadsList.length) * 100);
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span className="font-medium">{status}</span>
                      <span className="font-mono text-slate-400">{count} ({percent}%)</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Content By Platform */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <PenTool className="w-4 h-4 text-sky-400" />
              Content Schedule Distribution
            </h4>
            <span className="text-[11px] font-mono text-slate-400">{contentPlan.length} Posts</span>
          </div>

          {contentPlan.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs italic">
              No 7-day content schedule generated yet. Execute the Content Agent.
            </div>
          ) : (
            <div className="space-y-2.5">
              {Object.entries(contentByPlatform).map(([plat, count]) => {
                const percent = Math.round((count / contentPlan.length) * 100);
                return (
                  <div key={plat} className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span className="font-medium">{plat}</span>
                      <span className="font-mono text-slate-400">{count} ({percent}%)</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-sky-500 rounded-full"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
