import React, { useState, useMemo } from 'react';
import {
  OperationsOutput,
  AgentOutputs,
  BusinessBrief,
  AgentId,
  StageApproval,
  OperationsProvenance,
  OperationsTaskState,
  OperationsPriorityLevel,
} from '../types';
import { ensureArray, ensureCleanStringArray } from '../utils/arrayUtils';
import {
  calculateOperationsMetrics,
  verifyOperationsApprovalGate,
  VALID_OPERATIONS_TASK_STATES,
  VALID_OPERATIONS_PRIORITIES,
} from '../utils/operationsEngine';
import {
  Activity,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  FileDown,
  ListChecks,
  Clock,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Lock,
  TrendingUp,
  Layers,
  Users,
  GitBranch,
  Calendar,
  Briefcase,
  Target,
  FileCheck,
  Info,
  ShieldAlert,
} from 'lucide-react';

interface OperationsViewProps {
  output?: OperationsOutput;
  allOutputs: AgentOutputs;
  brief: BusinessBrief;
  approvals?: Record<AgentId, StageApproval>;
  onRunAgent: () => void;
  onExportReport: () => void;
  onJumpToAgent: (agentName: string) => void;
  onUpdateOutput?: (updated: OperationsOutput) => void;
  isRunning: boolean;
}

const PROVENANCE_STYLES: Record<OperationsProvenance, string> = {
  'USER PROVIDED': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'REAL CRM DATA': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  VERIFIED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'AI GENERATED': 'bg-violet-50 text-violet-700 border-violet-200',
  ESTIMATE: 'bg-sky-50 text-sky-700 border-sky-200',
  'NEEDS VERIFICATION': 'bg-amber-50 text-amber-700 border-amber-200',
  'DEMO DATA': 'bg-amber-50 text-amber-800 border-amber-300',
  'DETERMINISTIC FALLBACK': 'bg-slate-100 text-slate-700 border-slate-300',
};

function ProvenancePill({ tag }: { tag?: OperationsProvenance }) {
  const resolved: OperationsProvenance = tag || 'NEEDS VERIFICATION';
  const style = PROVENANCE_STYLES[resolved] || PROVENANCE_STYLES['NEEDS VERIFICATION'];
  return (
    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${style}`}>
      {resolved}
    </span>
  );
}

const STATE_BADGE_STYLES: Record<OperationsTaskState, string> = {
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'IN PROGRESS': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  READY: 'bg-teal-50 text-teal-700 border-teal-200',
  BACKLOG: 'bg-slate-100 text-slate-700 border-slate-200',
  BLOCKED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-400 border-slate-200 line-through',
};

const PRIORITY_BADGE_STYLES: Record<OperationsPriorityLevel, string> = {
  CRITICAL: 'bg-rose-600 text-white border-rose-600',
  HIGH: 'bg-amber-50 text-amber-800 border-amber-300',
  MEDIUM: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const OperationsView: React.FC<OperationsViewProps> = ({
  output,
  allOutputs,
  brief,
  approvals,
  onRunAgent,
  onExportReport,
  onJumpToAgent,
  onUpdateOutput,
  isRunning,
}) => {
  const [includeDemoInMetrics, setIncludeDemoInMetrics] = useState<boolean>(false);

  const statusBoardList = ensureArray(output?.statusBoard);
  const contradictionsList = ensureCleanStringArray(output?.contradictionsDetected, true);
  const missingInfoList = ensureCleanStringArray(output?.missingInformation, true);
  const importantNowList = ensureCleanStringArray(output?.importantNow);
  const niceToHaveList = ensureCleanStringArray(output?.niceToHave);
  const topFiveTasksList = ensureCleanStringArray(output?.topFiveTasks);
  const weeklyActionPlanList = ensureArray(output?.weeklyActionPlan);

  const structuredTasks = ensureArray(output?.tasks);
  const structuredBlockers = ensureArray(output?.blockers);

  const gateCheck = useMemo(
    () => verifyOperationsApprovalGate(approvals || {}, output, brief),
    [approvals, output, brief]
  );

  const liveMetrics = useMemo(
    () =>
      calculateOperationsMetrics(structuredTasks, structuredBlockers, {
        includeDemo:
          includeDemoInMetrics ||
          output?.provenance === 'DEMO DATA' ||
          (structuredTasks.length > 0 && structuredTasks.every((t) => t.isDemo)),
      }),
    [structuredTasks, structuredBlockers, includeDemoInMetrics, output?.provenance]
  );

  const handleTaskStateChange = (taskId: string, nextState: OperationsTaskState) => {
    if (!output || !onUpdateOutput) return;
    const updatedTasks = structuredTasks.map((t) =>
      t.taskId === taskId
        ? {
            ...t,
            state: nextState,
            completedAt: nextState === 'COMPLETED' ? new Date().toISOString() : undefined,
            isDemo: false,
            provenance: 'USER PROVIDED' as OperationsProvenance,
          }
        : t
    );
    const recomputedMetrics = calculateOperationsMetrics(updatedTasks, structuredBlockers, {
      includeDemo: true,
    });
    onUpdateOutput({
      ...output,
      tasks: updatedTasks,
      deterministicMetrics: recomputedMetrics,
    });
  };

  const handleTaskPriorityChange = (taskId: string, nextPriority: OperationsPriorityLevel) => {
    if (!output || !onUpdateOutput) return;
    const updatedTasks = structuredTasks.map((t) =>
      t.taskId === taskId
        ? {
            ...t,
            priority: nextPriority,
            provenance: 'USER PROVIDED' as OperationsProvenance,
          }
        : t
    );
    onUpdateOutput({
      ...output,
      tasks: updatedTasks,
    });
  };

  return (
    <div className="space-y-6">
      {/* Mandatory Approval Gate Chain Lock Banner */}
      {approvals && !gateCheck.canRunOperations && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-1">
              <div className="font-bold text-sm">
                Approval Gate Locked: Upstream Stage Sign-Off Required
              </div>
              <p>
                {gateCheck.upstreamBlockedReason} The Operations Agent strictly requires approved{' '}
                <strong>Product → Leads → Content → Ads → Sales</strong> outputs before executing.
              </p>
            </div>
          </div>
          {gateCheck.unapprovedStages.length > 0 && (
            <button
              type="button"
              onClick={() => onJumpToAgent(gateCheck.unapprovedStages[0].toLowerCase())}
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <span>Review {gateCheck.unapprovedStages[0]} Stage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Zero-Fabrication & Provenance Mandate Banner */}
      <div className="bg-teal-50/80 border border-teal-200 rounded-xl p-4 text-xs text-teal-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold">Zero-Fabrication Operations Mandate:</strong>{' '}
            The Operations Agent never fabricates completed tasks, fictitious employees, unverified deadlines, meetings, revenue, or customer activity. Tasks are only marked <code>COMPLETED</code> when explicitly verified by the founder.
          </div>
        </div>
        {output?.provenance && <ProvenancePill tag={output.provenance} />}
      </div>

      {/* Header & Main Trigger */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-teal-600 text-white rounded-lg shadow-sm">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                Stage 7: AI Operations & Execution Agent
              </h3>
              <p className="text-xs text-slate-600">
                Synthesizes Product, Leads, Content, Ads, and Sales into deterministic task states, priorities, dependencies, blockers, and KPIs.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-export-dossier"
              onClick={onExportReport}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition border border-slate-200 cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-slate-600" />
              <span>Export Full Business Plan</span>
            </button>

            <button
              type="button"
              id="btn-run-operations"
              onClick={onRunAgent}
              disabled={isRunning || Boolean(approvals && !gateCheck.canRunOperations)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 transition shadow-sm disabled:bg-slate-300 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{output ? 'Re-Synthesize Operations' : 'Synthesize Operations & Execution Plan'}</span>
            </button>
          </div>
        </div>

        {/* Deterministic Operational Metrics Bar */}
        <div className="pt-1 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-teal-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                Deterministic Operational Metrics
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-600 flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDemoInMetrics}
                  onChange={(e) => setIncludeDemoInMetrics(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Include Demo Tasks</span>
              </label>
              <ProvenancePill tag={liveMetrics.provenance} />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {[
              { label: 'Total Tasks', value: liveMetrics.display.totalTasks },
              { label: 'Completed Tasks', value: liveMetrics.display.completedTasks },
              { label: 'Pending Tasks', value: liveMetrics.display.pendingTasks },
              { label: 'Blocked Tasks', value: liveMetrics.display.blockedTasks },
              { label: 'Completion Rate', value: liveMetrics.display.completionRate },
              { label: 'Overdue Tasks', value: liveMetrics.display.overdueTasks },
              { label: 'Critical Blockers', value: liveMetrics.display.criticalBlockers },
              { label: 'Exec Velocity', value: liveMetrics.display.executionVelocity },
            ].map((m) => (
              <div
                key={m.label}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col justify-between"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {m.label}
                </span>
                <span className="text-sm font-bold text-slate-900 mt-1 font-mono">
                  {m.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {!output && (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
            <Activity className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-slate-800 text-sm">
            AI Operations & Execution Synthesis Pending
          </h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Click "Synthesize Operations & Execution Plan" to generate the 14 structured operational execution sections, dependency graph, blocker analysis, and 12-section Final Business Plan.
          </p>
        </div>
      )}

      {output && (
        <div className="space-y-6">
          {/* Failure Recovery Banner if applicable */}
          {output.failureMetadata?.hadFailure && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Resilient Fallback Active ({output.failureMetadata.failureMode}):</strong>{' '}
                {output.failureMetadata.failureReason}. Recovered via deterministic Operations synthesis.
              </div>
            </div>
          )}

          {/* Top Crucial Decision Banner */}
          <div className="bg-gradient-to-r from-teal-900 to-slate-900 text-white p-5 rounded-2xl shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-teal-300 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                The One Single Critical Decision You Must Make Today
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-200 font-bold border border-teal-400/30">
                Owner: {brief.userName || 'Founder'} Decision
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
              {output.oneDecisionNeeded}
            </h3>
            <p className="text-xs text-teal-100/80">
              Current System Milestone: <span className="font-semibold text-white">{output.currentStatus}</span>
            </p>
          </div>

          {/* 1. Operational Plan Overview & 3. Verified Task Owners */}
          {output.operationalPlan && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-teal-600" />
                    1. Operational Plan Overview
                  </h4>
                  <ProvenancePill tag={output.operationalPlan.provenance} />
                </div>
                <p className="text-xs text-slate-800 font-medium leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {output.operationalPlan.missionStatement}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 bg-slate-50 rounded border border-slate-100">
                    <span className="text-[10px] text-slate-500 block uppercase font-semibold">Sprint Horizon</span>
                    <strong className="text-slate-900">{output.operationalPlan.sprintHorizon}</strong>
                  </div>
                  <div className="p-2 bg-slate-50 rounded border border-slate-100">
                    <span className="text-[10px] text-slate-500 block uppercase font-semibold">Weekly Capacity</span>
                    <strong className="text-slate-900">{output.operationalPlan.weeklyCapacityHours}</strong>
                  </div>
                  <div className="p-2 bg-slate-50 rounded border border-slate-100">
                    <span className="text-[10px] text-slate-500 block uppercase font-semibold">Budget Ceiling</span>
                    <strong className="text-slate-900">{output.operationalPlan.budgetConstraint}</strong>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-teal-600" />
                    3. Verified Task Owners
                  </h4>
                  <ProvenancePill tag={output.taskOwners?.[0]?.provenance || output.provenance} />
                </div>
                <div className="space-y-2 text-xs">
                  {(output.taskOwners || []).map((owner) => (
                    <div key={owner.ownerId} className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                      <div className="flex items-center justify-between">
                        <strong className="text-slate-900">{owner.name}</strong>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {owner.role}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        <strong>Allocated Bandwidth:</strong> {owner.allocatedHoursPerWeek}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Assigned Tasks: {owner.assignedTaskIds.length} tasks (Zero fabricated staff)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. Structured Tasks, 4. Priorities, 5. Dependencies & 6. Deadlines */}
          {structuredTasks.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <ListChecks className="w-4 h-4 text-teal-600" />
                    2, 4, 5 & 6. Structured Operational Tasks, States, Priorities, Dependencies & Deadlines
                  </h4>
                  <p className="text-[11px] text-slate-600">
                    Update task states interactively as you complete real execution milestones.
                  </p>
                </div>
                <ProvenancePill tag={output.fieldProvenance?.tasks || output.provenance} />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3">ID & Stage</th>
                      <th className="py-2.5 px-3">Task & Deliverable</th>
                      <th className="py-2.5 px-3">State</th>
                      <th className="py-2.5 px-3">Priority</th>
                      <th className="py-2.5 px-3">Depends On</th>
                      <th className="py-2.5 px-3">Deadline & Est</th>
                      <th className="py-2.5 px-3">Owner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {structuredTasks.map((t) => (
                      <tr key={t.taskId} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900">{t.taskId}</div>
                          <span className="text-[10px] font-semibold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                            {t.sourceStage}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 max-w-[300px]">
                          <div className="font-bold text-slate-900">{t.title}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5">{t.description}</div>
                          {t.blockerReason && (
                            <div className="text-[11px] text-rose-700 bg-rose-50 px-2 py-1 rounded border border-rose-200 mt-1">
                              <strong>Blocker:</strong> {t.blockerReason}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {onUpdateOutput ? (
                            <select
                              value={t.state}
                              onChange={(e) =>
                                handleTaskStateChange(t.taskId, e.target.value as OperationsTaskState)
                              }
                              className={`text-[11px] font-bold px-2 py-1 rounded border ${
                                STATE_BADGE_STYLES[t.state] || STATE_BADGE_STYLES.READY
                              }`}
                            >
                              {VALID_OPERATIONS_TASK_STATES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                                STATE_BADGE_STYLES[t.state] || STATE_BADGE_STYLES.READY
                              }`}
                            >
                              {t.state}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {onUpdateOutput ? (
                            <select
                              value={t.priority}
                              onChange={(e) =>
                                handleTaskPriorityChange(
                                  t.taskId,
                                  e.target.value as OperationsPriorityLevel
                                )
                              }
                              className={`text-[11px] font-bold px-2 py-1 rounded border ${
                                PRIORITY_BADGE_STYLES[t.priority] || PRIORITY_BADGE_STYLES.MEDIUM
                              }`}
                            >
                              {VALID_OPERATIONS_PRIORITIES.map((pr) => (
                                <option key={pr} value={pr}>
                                  {pr}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                                PRIORITY_BADGE_STYLES[t.priority] || PRIORITY_BADGE_STYLES.MEDIUM
                              }`}
                            >
                              {t.priority}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {t.dependsOn && t.dependsOn.length > 0 ? t.dependsOn.join(', ') : 'None'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{t.deadline}</div>
                          <div className="text-[10px] text-slate-500">{t.estimatedMinutes} mins</div>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                          {t.owner}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 10. Deterministic Blockers Detection & 14. Next Actions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  10. Deterministic Blocker Detection
                </h4>
                <ProvenancePill tag={output.fieldProvenance?.blockers || output.provenance} />
              </div>
              <div className="space-y-2 text-xs">
                {structuredBlockers.map((blk) => (
                  <div
                    key={blk.blockerId}
                    className={`p-3 rounded-lg border space-y-1 ${
                      blk.isCritical
                        ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[11px]">
                        {blk.blockerId} ({blk.blockerType})
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                          PRIORITY_BADGE_STYLES[blk.severity] || PRIORITY_BADGE_STYLES.MEDIUM
                        }`}
                      >
                        {blk.severity}
                      </span>
                    </div>
                    <p>{blk.description}</p>
                    <p className="text-[11px] font-semibold text-teal-900">
                      Resolution: {blk.resolutionAction}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                  14. Prioritized Next Actions
                </h4>
                <ProvenancePill tag={output.fieldProvenance?.nextActions || output.provenance} />
              </div>
              <div className="space-y-2 text-xs">
                {(output.nextActions || []).map((act) => (
                  <div
                    key={act.actionId}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{act.timing}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                          PRIORITY_BADGE_STYLES[act.priority] || PRIORITY_BADGE_STYLES.HIGH
                        }`}
                      >
                        {act.priority}
                      </span>
                    </div>
                    <p className="text-slate-800 font-medium">{act.action}</p>
                    <div className="text-[11px] text-slate-500 flex items-center justify-between">
                      <span>Prerequisite: {act.prerequisite}</span>
                      <span>Owner: {act.owner}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 7. Required Resources, 8. Process Steps & 13. Operational KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2">
                7. Required Resources
              </h4>
              <div className="space-y-2 text-xs">
                {(output.requiredResources || []).map((res) => (
                  <div key={res.resourceId} className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <strong className="text-slate-900">{res.name}</strong>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-teal-700">
                        {res.category}
                      </span>
                    </div>
                    <div className="text-slate-700">{res.allocation}</div>
                    <div className="text-[10px] text-slate-500">Status: {res.availabilityStatus}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2">
                8. Process Steps & Quality Gates
              </h4>
              <div className="space-y-2 text-xs">
                {(output.processSteps || []).map((st) => (
                  <div key={st.stepNumber} className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-0.5">
                    <div className="font-bold text-slate-900">
                      Step {st.stepNumber}: {st.title}
                    </div>
                    <div className="text-slate-700 text-[11px]">{st.executionAction}</div>
                    <div className="text-[10px] text-teal-800 font-semibold">
                      Gate: {st.qualityGate}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-teal-600" />
                13. Operational KPIs
              </h4>
              <div className="space-y-2 text-xs">
                {(output.kpis || []).map((kpi) => (
                  <div key={kpi.kpiId} className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <strong className="text-slate-900">{kpi.name}</strong>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                        {kpi.category}
                      </span>
                    </div>
                    <div className="text-slate-700">
                      <strong>Target:</strong> {kpi.targetValue}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      <strong>Current Actual:</strong> {kpi.currentActual}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 9. Risks, 11. Assumptions & 12. Grounded Evidence */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                9. Operational Risks & Mitigations
              </h4>
              <div className="space-y-2 text-xs">
                {(output.risks || []).map((r) => (
                  <div key={r.riskId} className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <strong className="text-slate-900">{r.category}</strong>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700">
                        {r.severity}
                      </span>
                    </div>
                    <p className="text-slate-700">{r.description}</p>
                    <p className="text-[11px] text-teal-800">
                      <strong>Mitigation:</strong> {r.mitigation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-amber-600" />
                11. Operational Assumptions
              </h4>
              <div className="space-y-2 text-xs">
                {(output.assumptions || []).map((asmp) => (
                  <div key={asmp.assumptionId} className="p-2.5 rounded bg-amber-50/50 border border-amber-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-900 text-[10px]">{asmp.status}</span>
                      <ProvenancePill tag={asmp.provenance} />
                    </div>
                    <p className="text-slate-800">{asmp.statement}</p>
                    <p className="text-[11px] text-slate-600">
                      <strong>Verify via:</strong> {asmp.verificationMethod}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                12. Cross-Agent Evidence Log
              </h4>
              <div className="space-y-2 text-xs">
                {(output.evidence || []).map((ev) => (
                  <div key={ev.evidenceId} className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-[10px]">
                        Source: {ev.sourceAgent} Agent
                      </span>
                      <ProvenancePill tag={ev.provenance} />
                    </div>
                    <p className="text-slate-700">{ev.claim}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cross-Agent Handoffs: Product / Leads / Content / Ads / Sales -> Operations -> Auditor */}
          {output.upstreamLineOfSight && output.downstreamHandoff && (
            <div className="bg-slate-900 text-slate-100 rounded-xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-teal-400" />
                  Cross-Agent Handoff Line of Sight (Product / Leads / Content / Ads / Sales → Operations → Auditor)
                </h4>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-teal-500/20 text-teal-300">
                  {output.downstreamHandoff.forAuditor.executionReadiness}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-indigo-400">From Product</span>
                  <div className="font-semibold text-white truncate">
                    {output.upstreamLineOfSight.fromProduct.offerName}
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    {output.upstreamLineOfSight.fromProduct.pricingStructure}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-emerald-400">From Leads</span>
                  <div className="font-semibold text-white">
                    {output.upstreamLineOfSight.fromLeads.verifiedLeadsCount} Leads
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    {output.upstreamLineOfSight.fromLeads.outreachReadyCount} Outreach-Ready
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-sky-400">From Content</span>
                  <div className="font-semibold text-white truncate">
                    {output.upstreamLineOfSight.fromContent.leadMagnetAsset}
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    {output.upstreamLineOfSight.fromContent.scheduledAssetsCount} Assets Planned
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-amber-400">From Ads</span>
                  <div className="font-semibold text-white truncate">
                    {output.upstreamLineOfSight.fromAds.activePlatforms.join(', ')}
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    {output.upstreamLineOfSight.fromAds.dailyBudgetCeiling}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-violet-400">From Sales</span>
                  <div className="font-semibold text-white truncate">
                    Stage: {output.upstreamLineOfSight.fromSales.activeDealStage}
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Readiness: {output.upstreamLineOfSight.fromSales.salesReadiness}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-teal-950/60 border border-teal-500/30 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-teal-300">To Auditor</span>
                  <div className="font-semibold text-white">
                    {output.downstreamHandoff.forAuditor.totalPlannedTasks} Tasks Sequenced
                  </div>
                  <div className="text-teal-200 text-[11px]">
                    {output.downstreamHandoff.forAuditor.criticalBlockersCount} Critical Blockers
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Master Status Board (7 Agents) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-teal-600" />
                  Master Status Board (7 Operational Agents)
                </h4>
                <p className="text-[11px] text-slate-600">
                  Tracking completed work, next actions, and operational accountability
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">Agent</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Output Summary</th>
                    <th className="py-2.5 px-3">Next Required Action</th>
                    <th className="py-2.5 px-3">Owner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statusBoardList.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                        {row.agent}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                            row.status && row.status.toLowerCase().includes('approved')
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : row.status && row.status.toLowerCase().includes('pending')
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {row.status || 'Pending'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 max-w-[280px]">
                        {row.outputSummary}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-medium max-w-[220px]">
                        {row.nextAction}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {row.owner}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cross-Audit: Contradictions & Missing Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Cross-Agent Contradiction Check
              </h4>
              {contradictionsList.length > 0 ? (
                <ul className="space-y-1.5">
                  {contradictionsList.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-slate-700 flex items-start gap-2 bg-amber-50/50 p-2 rounded border border-amber-100"
                    >
                      <span className="text-amber-600 font-bold">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-emerald-700 bg-emerald-50 p-3 rounded-lg border border-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>No contradictions detected between agents. Pipeline is coherent.</span>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                Missing Information Audit ([NEEDS INPUT])
              </h4>
              {missingInfoList.length > 0 ? (
                <ul className="space-y-1.5">
                  {missingInfoList.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-slate-700 flex items-start gap-2 bg-rose-50/50 p-2 rounded border border-rose-100"
                    >
                      <span className="text-rose-600 font-bold">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  All critical fields accounted for.
                </div>
              )}
            </div>
          </div>

          {/* Important Now vs. Nice to Have */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-900 pb-2 border-b border-slate-100 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                IMPORTANT NOW (Prerequisite & High Leverage)
              </h4>
              <ul className="space-y-1.5">
                {importantNowList.map((task, idx) => (
                  <li key={idx} className="text-xs text-slate-800 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                    <span className="font-medium">{task}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-600 pb-2 border-b border-slate-100 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                NICE TO HAVE (Secondary Polish for Later)
              </h4>
              <ul className="space-y-1.5">
                {niceToHaveList.map((task, idx) => (
                  <li key={idx} className="text-xs text-slate-600 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5 shrink-0" />
                    <span>{task}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Top 5 Immediate Tasks */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 pb-2 border-b border-slate-100">
              Top 5 Immediate Tasks for the Founder
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {topFiveTasksList.map((task, idx) => (
                <div key={idx} className="bg-slate-50 border border-slate-200 p-2.5 rounded-lg space-y-1">
                  <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
                    Step {idx + 1}
                  </span>
                  <p className="text-xs text-slate-800 font-medium leading-tight">{task}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Action Plan Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-100">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">
                7-Day Operational Sprint Schedule
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">Sprint Day</th>
                    <th className="py-2.5 px-3">Focus Task</th>
                    <th className="py-2.5 px-3">Lead Agent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {weeklyActionPlanList.map((plan, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                        {plan.day}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">{plan.task}</td>
                      <td className="py-2.5 px-3 font-semibold text-teal-700 whitespace-nowrap">
                        {plan.agent}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 12-Section Final Business Plan */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <span>Final Business Plan (12 Core Sections)</span>
                </h4>
                <p className="text-xs text-slate-600">
                  Synthesized from validated inputs across all 7 operational agents.
                </p>
              </div>
              <button
                type="button"
                onClick={onExportReport}
                className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-lg text-xs font-semibold transition border border-teal-200 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Report</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  1. Business Opportunity
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.businessOpportunity ||
                    brief.whatISell ||
                    'Identified market gap solving high-friction business operations.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  2. Target Customer
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.targetCustomer ||
                    brief.whoItIsFor ||
                    'Ideal target buyer segment with demonstrable willingness to pay.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  3. Market Research
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.marketResearch ||
                    allOutputs.research?.marketVerdict ||
                    'Market trends and competitor landscape verified.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  4. Recommended Product
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.recommendedProduct ||
                    allOutputs.product?.recommendedOffer?.name ||
                    'Packaged service sprint with defined deliverable scope.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  5. Pricing
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.pricing ||
                    allOutputs.product?.recommendedOffer?.targetPriceRange ||
                    'Tiered introductory pilot pricing + ongoing maintenance.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  6. Lead Generation Strategy
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.leadGenerationStrategy ||
                    'Targeted prospect search across vertical platforms with verified buying signals.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  7. Content Strategy
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.contentStrategy ||
                    'Value-first problem teardowns, demo video scripts, and educational content.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  8. Advertising Strategy
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.advertisingStrategy ||
                    'Lean 7-day multi-concept test with strict pause and scale rules.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1 md:col-span-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  9. Sales Strategy
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {output.finalBusinessPlan?.salesStrategy ||
                    'Consultative 1-to-1 outreach offering zero-friction demo video, discovery call qualification, and objection handling.'}
                </p>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1.5 md:col-span-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  10. 30-Day Action Plan
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(output.finalBusinessPlan?.thirtyDayActionPlan &&
                  output.finalBusinessPlan.thirtyDayActionPlan.length > 0
                    ? output.finalBusinessPlan.thirtyDayActionPlan
                    : [
                        'Week 1: Build lead list of 20 verified prospects & launch first 10 outreaches.',
                        'Week 2: Launch lean 7-day ad test & post daily problem teardowns.',
                        'Week 3: Conduct discovery calls with warm replies & secure first 2 pilot clients.',
                        'Week 4: Onboard clients, deliver integration sprint, and collect founder case study.',
                      ]
                  ).map((step, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-800 bg-white p-2 rounded border border-slate-200"
                    >
                      <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 font-bold flex items-center justify-center shrink-0 text-[10px]">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  11. Risks & Mitigations
                </span>
                <ul className="space-y-1 text-xs text-slate-800">
                  {(output.finalBusinessPlan?.risks && output.finalBusinessPlan.risks.length > 0
                    ? output.finalBusinessPlan.risks
                    : [
                        'Tech stack mismatch: Pre-qualify CRM/helpdesk before quoting.',
                        'Outreach latency: Follow up within 48h with zero-pressure value-add asset.',
                        'Scope creep: Enforce fixed 14-day boundaries for introductory pilot.',
                      ]
                  ).map((risk, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-rose-500 font-bold">•</span>
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-slate-50/70 border border-slate-200 p-3.5 rounded-lg space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  12. Next Steps
                </span>
                <ul className="space-y-1 text-xs text-slate-800">
                  {(output.finalBusinessPlan?.nextSteps &&
                  output.finalBusinessPlan.nextSteps.length > 0
                    ? output.finalBusinessPlan.nextSteps
                    : [
                        'Step 1: Open the Leads sheet and identify first 5 real prospects.',
                        'Step 2: Send first personalized message using Sales Agent template.',
                        'Step 3: Book discovery chats and onboard first pilot client.',
                      ]
                  ).map((step, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-teal-600 font-bold">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
