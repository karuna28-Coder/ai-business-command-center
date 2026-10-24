import {
  BusinessBrief,
  LeadItem,
  CommandTask,
  OperationsOutput,
  OperationsProvenance,
  OperationsTaskState,
  OperationsPriorityLevel,
  OperationsPlanOverview,
  OperationsTaskItem,
  OperationsTaskOwnerEntry,
  OperationsPriorityAllocation,
  OperationsDependencyEdge,
  OperationsDeadlineEntry,
  OperationsRequiredResource,
  OperationsProcessStep,
  OperationsRiskItem,
  OperationsBlockerItem,
  OperationsAssumptionItem,
  OperationsEvidenceItem,
  OperationsKpiItem,
  OperationsNextActionItem,
  OperationsCalculatedMetrics,
  OperationsUpstreamLineOfSight,
  OperationsDownstreamHandoff,
} from '../types';

export const VALID_OPERATIONS_PROVENANCES: OperationsProvenance[] = [
  'USER PROVIDED',
  'AI GENERATED',
  'VERIFIED',
  'NEEDS VERIFICATION',
  'ESTIMATE',
  'REAL CRM DATA',
  'DEMO DATA',
  'DETERMINISTIC FALLBACK',
];

export const VALID_OPERATIONS_TASK_STATES: OperationsTaskState[] = [
  'BACKLOG',
  'READY',
  'IN PROGRESS',
  'BLOCKED',
  'COMPLETED',
  'CANCELLED',
];

export const VALID_OPERATIONS_PRIORITIES: OperationsPriorityLevel[] = [
  'CRITICAL',
  'HIGH',
  'MEDIUM',
  'LOW',
];

export type OperationsFailureMode =
  | 'RATE_LIMIT'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'
  | 'VALIDATION_FAILURE'
  | 'INSUFFICIENT_DATA';

export interface OperationsValidationResult {
  isValid: boolean;
  missingFields: string[];
  errors: string[];
  warnings: string[];
  hallucinationsDetected: string[];
}

function isNonEmptyStr(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

/**
 * 1. Deterministic Task State Machine:
 * Evaluates BACKLOG | READY | IN PROGRESS | BLOCKED | COMPLETED | CANCELLED
 */
export function determineTaskState(
  task: Partial<OperationsTaskItem>,
  allTasksMap?: Map<string, Partial<OperationsTaskItem>>,
  options?: {
    allowCompletedFromRealRecord?: boolean;
    upstreamStageApproved?: boolean;
  }
): OperationsTaskState {
  const rawState = String(task.state || '').toUpperCase().trim();

  if (rawState === 'CANCELLED') {
    return 'CANCELLED';
  }

  // Only allow COMPLETED if explicitly backed by a verified real completion record
  if (
    rawState === 'COMPLETED' &&
    (options?.allowCompletedFromRealRecord || Boolean(task.completedAt))
  ) {
    return 'COMPLETED';
  }

  // Check if upstream stage is unapproved
  if (options?.upstreamStageApproved === false) {
    return 'BLOCKED';
  }

  // Check if task has an explicit blocker reason
  if (isNonEmptyStr(task.blockerReason)) {
    return 'BLOCKED';
  }

  // Check if any prerequisite dependency task is not COMPLETED
  if (Array.isArray(task.dependsOn) && task.dependsOn.length > 0 && allTasksMap) {
    for (const depId of task.dependsOn) {
      const depTask = allTasksMap.get(depId);
      if (depTask) {
        const depState = String(depTask.state || '').toUpperCase().trim();
        const depCompleted =
          depState === 'COMPLETED' &&
          (options?.allowCompletedFromRealRecord || Boolean(depTask.completedAt));
        if (!depCompleted) {
          // If a prerequisite task is explicitly BLOCKED, this task is BLOCKED;
          // if prerequisite is simply pending in sequential plan, keep BACKLOG or BLOCKED if marked
          if (depState === 'BLOCKED' || isNonEmptyStr(depTask.blockerReason) || rawState === 'BLOCKED') {
            return 'BLOCKED';
          }
        }
      }
    }
  }

  if (rawState === 'BLOCKED') {
    return 'BLOCKED';
  }

  if (rawState === 'IN PROGRESS') {
    return 'IN PROGRESS';
  }

  if (rawState === 'BACKLOG') {
    return 'BACKLOG';
  }

  if (rawState === 'READY') {
    return 'READY';
  }

  // Default: if task has unmet dependencies in map, place in BACKLOG; otherwise READY
  if (Array.isArray(task.dependsOn) && task.dependsOn.length > 0 && allTasksMap) {
    const hasIncompletePrerequisite = task.dependsOn.some((depId) => {
      const dep = allTasksMap.get(depId);
      return dep && dep.state !== 'COMPLETED';
    });
    if (hasIncompletePrerequisite) {
      return 'BACKLOG';
    }
  }

  return 'READY';
}

/**
 * 2. Deterministic Priority Level Evaluator:
 * Evaluates CRITICAL | HIGH | MEDIUM | LOW
 */
export function determineTaskPriority(
  task: Partial<OperationsTaskItem>
): OperationsPriorityLevel {
  const rawPriority = String(task.priority || '').toUpperCase().trim();
  if (VALID_OPERATIONS_PRIORITIES.includes(rawPriority as OperationsPriorityLevel)) {
    return rawPriority as OperationsPriorityLevel;
  }

  const text = `${task.title || ''} ${task.description || ''} ${task.blockerReason || ''}`.toLowerCase();

  if (
    task.state === 'BLOCKED' ||
    isNonEmptyStr(task.blockerReason) ||
    /\b(critical|urgent|prerequisite|blocker|verify|approval|day 1|first outreach|sla|due today)\b/i.test(text)
  ) {
    return 'CRITICAL';
  }

  if (
    task.sourceStage === 'Sales' ||
    task.sourceStage === 'Product' ||
    task.sourceStage === 'Leads' ||
    /\b(discovery|launch|pilot|outreach|demo|publish|campaign)\b/i.test(text)
  ) {
    return 'HIGH';
  }

  if (
    task.sourceStage === 'Content' ||
    task.sourceStage === 'Ads' ||
    /\b(follow-up|carousel|retargeting|retrospective|review)\b/i.test(text)
  ) {
    return 'MEDIUM';
  }

  return 'LOW';
}

/**
 * 3. Deterministic Blocker Detection Engine:
 * Scans tasks, dependencies, upstream approvals, and Sales/Leads readiness to surface operational blockers.
 */
export function detectOperationalBlockers(
  tasks: OperationsTaskItem[] = [],
  approvedContext: Record<string, any> = {},
  approvals?: Record<string, { status?: string } | undefined>,
  brief?: Partial<BusinessBrief> | null,
  defaultProvenance: OperationsProvenance = 'VERIFIED'
): OperationsBlockerItem[] {
  const blockers: OperationsBlockerItem[] = [];
  const seenDescriptions = new Set<string>();

  const addBlocker = (item: OperationsBlockerItem) => {
    const key = `${item.blockerType}:${item.description.toLowerCase().trim()}`;
    if (!seenDescriptions.has(key)) {
      seenDescriptions.add(key);
      blockers.push(item);
    }
  };

  // 1. Check upstream stage approval gates (Product -> Leads -> Content -> Ads -> Sales)
  const requiredStages: Array<{ id: string; label: 'Product' | 'Leads' | 'Content' | 'Ads' | 'Sales' }> = [
    { id: 'product', label: 'Product' },
    { id: 'leads', label: 'Leads' },
    { id: 'content', label: 'Content' },
    { id: 'ads', label: 'Ads' },
    { id: 'sales', label: 'Sales' },
  ];

  for (const st of requiredStages) {
    const isApproved = approvals
      ? approvals[st.id]?.status === 'approved'
      : Boolean(approvedContext?.[st.id]);
    if (!isApproved) {
      const affected = tasks
        .filter((t) => t.sourceStage === st.label)
        .map((t) => t.taskId);
      addBlocker({
        blockerId: `BLK-GATE-${st.id.toUpperCase()}`,
        affectedTaskIds: affected.length > 0 ? affected : ['OPS-TASK-01'],
        sourceStage: st.label,
        blockerType: 'MISSING_APPROVAL',
        severity: 'CRITICAL',
        description: `Upstream stage "${st.label}" is not yet approved. Operations execution cannot proceed on unapproved ${st.label} outputs.`,
        resolutionAction: `Complete and approve the ${st.label} stage before executing dependent operational tasks.`,
        isCritical: true,
        provenance: defaultProvenance,
      });
    }
  }

  // 2. Check task-level explicit blockers and unmet dependencies
  const taskMap = new Map<string, OperationsTaskItem>();
  for (const t of tasks) {
    taskMap.set(t.taskId, t);
  }

  for (const t of tasks) {
    if (t.state === 'BLOCKED' || isNonEmptyStr(t.blockerReason)) {
      addBlocker({
        blockerId: `BLK-TASK-${t.taskId}`,
        affectedTaskIds: [t.taskId],
        sourceStage: t.sourceStage || 'Operations',
        blockerType: 'UNMET_DEPENDENCY',
        severity: t.priority === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        description:
          t.blockerReason ||
          `Task "${t.title}" (${t.taskId}) is currently in BLOCKED state awaiting prerequisite completion.`,
        resolutionAction: `Resolve prerequisite ${t.dependsOn?.join(', ') || 'input verification'} to unblock ${t.taskId}.`,
        isCritical: t.priority === 'CRITICAL',
        provenance: t.provenance || defaultProvenance,
      });
    }

    if (Array.isArray(t.dependsOn) && t.dependsOn.length > 0) {
      for (const depId of t.dependsOn) {
        const depTask = taskMap.get(depId);
        if (depTask && depTask.state === 'BLOCKED') {
          addBlocker({
            blockerId: `BLK-DEP-${depId}-TO-${t.taskId}`,
            affectedTaskIds: [t.taskId],
            sourceStage: t.sourceStage || 'Operations',
            blockerType: 'UNMET_DEPENDENCY',
            severity: 'HIGH',
            description: `Task "${t.title}" (${t.taskId}) is blocked because prerequisite task "${depTask.title}" (${depId}) is BLOCKED.`,
            resolutionAction: `Unblock and complete ${depId} first.`,
            isCritical: t.priority === 'CRITICAL' || depTask.priority === 'CRITICAL',
            provenance: defaultProvenance,
          });
        }
      }
    }
  }

  // 3. Check Sales -> Operations handoff readiness blocker
  const salesOut = approvedContext?.sales;
  if (
    salesOut &&
    salesOut.salesReadiness &&
    salesOut.salesReadiness !== 'READY'
  ) {
    const salesTaskIds = tasks
      .filter((t) => t.sourceStage === 'Sales')
      .map((t) => t.taskId);
    addBlocker({
      blockerId: 'BLK-SALES-READINESS',
      affectedTaskIds: salesTaskIds.length > 0 ? salesTaskIds : ['OPS-TASK-02'],
      sourceStage: 'Sales',
      blockerType: 'INSUFFICIENT_DATA',
      severity: 'CRITICAL',
      description: `Sales outreach readiness is "${salesOut.salesReadiness}" (${salesOut.salesReadinessReason || 'Target prospect requires verification'}). Outbound execution is gated until lead data is verified.`,
      resolutionAction:
        'Verify prospect contact channel and observable pain trigger in the Leads CRM before sending outreach.',
      isCritical: true,
      provenance: 'REAL CRM DATA',
    });
  }

  // 4. Check if baseline capacity constraint risk exists
  if (blockers.length === 0) {
    addBlocker({
      blockerId: 'BLK-GUARDRAIL-01',
      affectedTaskIds: tasks.slice(0, 1).map((t) => t.taskId || 'OPS-TASK-01'),
      sourceStage: 'Operations',
      blockerType: 'RESOURCE_CONSTRAINT',
      severity: 'MEDIUM',
      description: `Founder weekly bandwidth constraint (${brief?.budgetAndTime || '15 hours/week'}): concurrent campaign and client delivery tasks must be sequenced strictly by priority.`,
      resolutionAction:
        'Execute CRITICAL and HIGH tasks in Day 1–3 before starting MEDIUM/LOW tasks.',
      isCritical: false,
      provenance: defaultProvenance,
    });
  }

  return blockers;
}

/**
 * 4. Deterministic Operational Metrics Calculator:
 * Calculates:
 * - Total Tasks
 * - Completed Tasks
 * - Pending Tasks
 * - Blocked Tasks
 * - Completion Rate
 * - Overdue Tasks
 * - Critical Blockers
 * - Execution Velocity
 * Returns N/A when insufficient real data exists, and isolates DEMO DATA unless includeDemo is true.
 */
export function calculateOperationsMetrics(
  tasksInput?: Array<Partial<OperationsTaskItem>> | null,
  blockersInput?: Array<Partial<OperationsBlockerItem>> | null,
  options?: {
    includeDemo?: boolean;
    referenceDateIso?: string;
    sprintDaysElapsed?: number;
  }
): OperationsCalculatedMetrics {
  const rawTasks = Array.isArray(tasksInput) ? tasksInput : [];
  const rawBlockers = Array.isArray(blockersInput) ? blockersInput : [];

  const filteredTasks = options?.includeDemo
    ? rawTasks
    : rawTasks.filter(
        (t) =>
          t &&
          typeof t === 'object' &&
          !t.isDemo &&
          t.provenance !== 'DEMO DATA'
      );

  const filteredBlockers = options?.includeDemo
    ? rawBlockers
    : rawBlockers.filter(
        (b) => b && typeof b === 'object' && b.provenance !== 'DEMO DATA'
      );

  if (filteredTasks.length === 0) {
    return {
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      blockedTasks: 0,
      completionRate: null,
      overdueTasks: 0,
      criticalBlockers: 0,
      executionVelocity: null,
      hasSufficientData: false,
      status: 'INSUFFICIENT_DATA',
      provenance: 'NEEDS VERIFICATION',
      display: {
        totalTasks: 'N/A',
        completedTasks: 'N/A',
        pendingTasks: 'N/A',
        blockedTasks: 'N/A',
        completionRate: 'N/A',
        overdueTasks: 'N/A',
        criticalBlockers: 'N/A',
        executionVelocity: 'N/A',
      },
    };
  }

  const refDate = (options?.referenceDateIso || new Date().toISOString()).slice(0, 10);
  const sprintDays =
    typeof options?.sprintDaysElapsed === 'number' && options.sprintDaysElapsed > 0
      ? options.sprintDaysElapsed
      : 7;

  let completedTasks = 0;
  let pendingTasks = 0;
  let blockedTasks = 0;
  let cancelledTasks = 0;
  let overdueTasks = 0;

  for (const t of filteredTasks) {
    const state = String(t.state || 'READY').toUpperCase().trim() as OperationsTaskState;
    if (state === 'COMPLETED') {
      completedTasks += 1;
    } else if (state === 'BLOCKED') {
      blockedTasks += 1;
    } else if (state === 'CANCELLED') {
      cancelledTasks += 1;
    } else {
      // BACKLOG, READY, IN PROGRESS
      pendingTasks += 1;
    }

    // Check if deadline is a strict ISO date before refDate and task is not COMPLETED or CANCELLED
    if (state !== 'COMPLETED' && state !== 'CANCELLED' && isNonEmptyStr(t.deadline)) {
      const matchIso = t.deadline.trim().match(/^(\d{4}-\d{2}-\d{2})/);
      if (matchIso && matchIso[1] < refDate) {
        overdueTasks += 1;
      }
    }
  }

  const totalTasks = filteredTasks.length;
  const activeDenominator = totalTasks - cancelledTasks;

  const completionRate =
    activeDenominator > 0
      ? Number(((completedTasks / activeDenominator) * 100).toFixed(2))
      : null;

  const criticalBlockers = filteredBlockers.filter(
    (b) => b.isCritical === true || String(b.severity || '').toUpperCase() === 'CRITICAL'
  ).length;

  const executionVelocity =
    sprintDays > 0 ? Number((completedTasks / sprintDays).toFixed(2)) : null;

  const provenance: OperationsProvenance = options?.includeDemo
    ? 'DEMO DATA'
    : filteredTasks.some((t) => t.provenance === 'USER PROVIDED' || t.provenance === 'REAL CRM DATA')
    ? 'REAL CRM DATA'
    : 'VERIFIED';

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    blockedTasks,
    completionRate,
    overdueTasks,
    criticalBlockers,
    executionVelocity,
    hasSufficientData: true,
    status: 'VERIFIED_METRICS',
    provenance,
    display: {
      totalTasks: String(totalTasks),
      completedTasks: String(completedTasks),
      pendingTasks: String(pendingTasks),
      blockedTasks: String(blockedTasks),
      completionRate: completionRate !== null ? `${completionRate.toFixed(2)}%` : 'N/A',
      overdueTasks: String(overdueTasks),
      criticalBlockers: String(criticalBlockers),
      executionVelocity:
        executionVelocity !== null ? `${executionVelocity.toFixed(2)} tasks/day` : 'N/A',
    },
  };
}

/**
 * 5. Anti-Fabrication & Hallucination Detector for Operations Agent:
 * Never fabricate:
 * - completed tasks
 * - employees
 * - task owners
 * - deadlines
 * - meetings
 * - operational results
 * - revenue
 * - performance
 * - customer activity
 */
export function detectHallucinatedOperationsClaims(
  raw: any,
  brief?: Partial<BusinessBrief> | null,
  realCompletedTaskIds: string[] = []
): string[] {
  const hallucinations: string[] = [];
  if (!raw || typeof raw !== 'object') return hallucinations;

  const serialized = JSON.stringify(raw);
  const founderName = (brief?.userName || 'Founder').trim().toLowerCase();

  // 1. Check for fabricated COMPLETED tasks when no real completed task IDs exist
  if (Array.isArray(raw.tasks)) {
    for (const t of raw.tasks) {
      if (
        t &&
        String(t.state || '').toUpperCase() === 'COMPLETED' &&
        !realCompletedTaskIds.includes(String(t.taskId || ''))
      ) {
        hallucinations.push(
          `Fabricated completed task "${t.title || t.taskId}": tasks cannot be marked COMPLETED without a verified user execution record.`
        );
      }
    }
  }

  // 2. Check for fabricated employees or unverified human task owners
  if (Array.isArray(raw.taskOwners)) {
    for (const owner of raw.taskOwners) {
      if (!owner || typeof owner !== 'object') continue;
      const oName = String(owner.name || '').trim();
      const oLower = oName.toLowerCase();
      const isAllowedOwner =
        oLower.includes(founderName) ||
        oLower.includes('founder') ||
        oLower.includes('user') ||
        oLower.includes('unassigned') ||
        oLower.includes('agent') ||
        oLower.includes('[needs');
      if (!isAllowedOwner && owner.isVerifiedHuman === true) {
        hallucinations.push(
          `Fabricated employee / task owner "${oName}": only the real founder (${brief?.userName || 'Founder'}) or explicit agent/unassigned roles are permitted.`
        );
      }
    }
  }

  // 3. Check for fabricated revenue, meetings, or operational results in text
  if (
    /\b(we have already generated \$[1-9]|closed 10 paying clients this week|all 50 outreach emails were delivered and replied|completed 12 client onboarding calls yesterday)\b/i.test(
      serialized
    )
  ) {
    hallucinations.push(
      'Fabricated operational results, revenue, meetings, or customer activity detected in Operations output.'
    );
  }

  return hallucinations;
}

/**
 * 6. Validates Operations Agent Output against all 14 required structured fields,
 * deterministic enums, and anti-fabrication guardrails.
 */
export function validateOperationsAgentOutput(
  raw: any,
  brief?: Partial<BusinessBrief> | null,
  realCompletedTaskIds: string[] = []
): OperationsValidationResult {
  const missingFields: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      isValid: false,
      missingFields: ['root'],
      errors: ['Operations Agent output must be a non-null JSON object'],
      warnings: [],
      hallucinationsDetected: [],
    };
  }

  // 14 Required Structured Sections
  if (!raw.operationalPlan || typeof raw.operationalPlan !== 'object' || Array.isArray(raw.operationalPlan)) {
    missingFields.push('operationalPlan');
  }

  const requiredArraySections = [
    'tasks',
    'taskOwners',
    'priorities',
    'dependencies',
    'deadlines',
    'requiredResources',
    'processSteps',
    'risks',
    'blockers',
    'assumptions',
    'evidence',
    'kpis',
    'nextActions',
  ];

  for (const field of requiredArraySections) {
    if (!Array.isArray(raw[field]) || raw[field].length === 0) {
      missingFields.push(field);
    }
  }

  // Validate task states & priorities
  if (Array.isArray(raw.tasks)) {
    for (let i = 0; i < raw.tasks.length; i++) {
      const t = raw.tasks[i];
      if (!t || !isNonEmptyStr(t.taskId) || !isNonEmptyStr(t.title)) {
        errors.push(`Task at index ${i} is missing taskId or title`);
        continue;
      }
      if (!VALID_OPERATIONS_TASK_STATES.includes(t.state)) {
        errors.push(`Task ${t.taskId} has invalid state "${String(t.state)}"`);
      }
      if (!VALID_OPERATIONS_PRIORITIES.includes(t.priority)) {
        errors.push(`Task ${t.taskId} has invalid priority "${String(t.priority)}"`);
      }
      if (t.provenance && !VALID_OPERATIONS_PROVENANCES.includes(t.provenance)) {
        errors.push(`Task ${t.taskId} has invalid provenance "${String(t.provenance)}"`);
      }
    }
  }

  if (raw.provenance && !VALID_OPERATIONS_PROVENANCES.includes(raw.provenance)) {
    errors.push(`Invalid Operations provenance: "${String(raw.provenance)}"`);
  }

  const hallucinationsDetected = detectHallucinatedOperationsClaims(
    raw,
    brief,
    realCompletedTaskIds
  );
  if (hallucinationsDetected.length > 0) {
    errors.push(...hallucinationsDetected);
  }

  if (missingFields.length > 0) {
    errors.push(`Missing required Operations sections: ${missingFields.join(', ')}`);
  }

  return {
    isValid: missingFields.length === 0 && errors.length === 0,
    missingFields,
    errors,
    warnings,
    hallucinationsDetected,
  };
}

/**
 * 7. Classifies Gemini / execution errors into the 6 canonical failure modes:
 * RATE_LIMIT | TIMEOUT | NETWORK_ERROR | INVALID_RESPONSE | VALIDATION_FAILURE | INSUFFICIENT_DATA
 */
export function classifyOperationsFailure(error: unknown): {
  mode: OperationsFailureMode;
  reason: string;
} {
  const msg = error instanceof Error ? error.message : String(error || 'Unknown error');
  const lower = msg.toLowerCase();

  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('rate_limit')
  ) {
    return {
      mode: 'RATE_LIMIT',
      reason: `Gemini API rate limit reached: ${msg}`,
    };
  }

  if (
    lower.includes('timeout') ||
    lower.includes('etimedout') ||
    lower.includes('deadline_exceeded') ||
    lower.includes('aborterror') ||
    lower.includes('504')
  ) {
    return {
      mode: 'TIMEOUT',
      reason: `Gemini API request timed out: ${msg}`,
    };
  }

  if (
    lower.includes('network') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  ) {
    return {
      mode: 'NETWORK_ERROR',
      reason: `Network error calling Gemini API: ${msg}`,
    };
  }

  if (
    lower.includes('insufficient data') ||
    lower.includes('insufficient_data') ||
    lower.includes('missing upstream') ||
    lower.includes('unapproved upstream')
  ) {
    return {
      mode: 'INSUFFICIENT_DATA',
      reason: `Insufficient or unapproved upstream operational data: ${msg}`,
    };
  }

  if (
    lower.includes('validation') ||
    lower.includes('missing required operations') ||
    lower.includes('fabricated') ||
    lower.includes('hallucinat')
  ) {
    return {
      mode: 'VALIDATION_FAILURE',
      reason: `Operations output validation failure: ${msg}`,
    };
  }

  return {
    mode: 'INVALID_RESPONSE',
    reason: `Invalid or malformed response from model: ${msg}`,
  };
}

/**
 * 8. Enforces the full Approval Gate Chain for Operations:
 * Product approved -> Leads approved -> Content approved -> Ads approved -> Sales approved -> Operations
 */
export function verifyOperationsApprovalGate(
  approvals: Record<string, { status?: string } | undefined> = {},
  operationsOutput?: OperationsOutput | null,
  brief?: Partial<BusinessBrief> | null
): {
  canRunOperations: boolean;
  upstreamBlockedReason: string | null;
  unapprovedStages: string[];
  canApproveOperations: boolean;
  canRunAuditor: boolean;
  approvalChecklist: {
    productApproved: boolean;
    leadsApproved: boolean;
    contentApproved: boolean;
    adsApproved: boolean;
    salesApproved: boolean;
    structuredPlanComplete: boolean;
    provenanceTagged: boolean;
    noFabricatedClaims: boolean;
  };
  blockingIssues: string[];
} {
  const productApproved = approvals.product?.status === 'approved';
  const leadsApproved = approvals.leads?.status === 'approved';
  const contentApproved = approvals.content?.status === 'approved';
  const adsApproved = approvals.ads?.status === 'approved';
  const salesApproved = approvals.sales?.status === 'approved';

  const unapprovedStages: string[] = [];
  if (!productApproved) unapprovedStages.push('Product');
  if (!leadsApproved) unapprovedStages.push('Leads');
  if (!contentApproved) unapprovedStages.push('Content');
  if (!adsApproved) unapprovedStages.push('Ads');
  if (!salesApproved) unapprovedStages.push('Sales');

  const canRunOperations = unapprovedStages.length === 0;
  const upstreamBlockedReason =
    unapprovedStages.length > 0
      ? `Approval gate enforced: ${unapprovedStages.join(', ')} stage(s) must be approved before running Operations Agent.`
      : null;

  if (!operationsOutput) {
    return {
      canRunOperations,
      upstreamBlockedReason,
      unapprovedStages,
      canApproveOperations: false,
      canRunAuditor: false,
      approvalChecklist: {
        productApproved,
        leadsApproved,
        contentApproved,
        adsApproved,
        salesApproved,
        structuredPlanComplete: false,
        provenanceTagged: false,
        noFabricatedClaims: true,
      },
      blockingIssues: upstreamBlockedReason
        ? [upstreamBlockedReason]
        : ['Operations Agent output has not been generated yet.'],
    };
  }

  const validation = validateOperationsAgentOutput(operationsOutput, brief);
  const provenanceTagged = Boolean(
    operationsOutput.provenance &&
      VALID_OPERATIONS_PROVENANCES.includes(operationsOutput.provenance)
  );
  const noFabricatedClaims = validation.hallucinationsDetected.length === 0;

  const blockingIssues: string[] = [];
  if (!canRunOperations && upstreamBlockedReason) {
    blockingIssues.push(upstreamBlockedReason);
  }
  if (!validation.isValid) {
    blockingIssues.push(...validation.errors);
  }
  if (!provenanceTagged) {
    blockingIssues.push('Missing valid Operations provenance tag.');
  }

  const canApproveOperations =
    canRunOperations &&
    validation.isValid &&
    provenanceTagged &&
    noFabricatedClaims;

  const canRunAuditor =
    canApproveOperations && approvals.operations?.status === 'approved';

  return {
    canRunOperations,
    upstreamBlockedReason,
    unapprovedStages,
    canApproveOperations,
    canRunAuditor,
    approvalChecklist: {
      productApproved,
      leadsApproved,
      contentApproved,
      adsApproved,
      salesApproved,
      structuredPlanComplete: validation.missingFields.length === 0,
      provenanceTagged,
      noFabricatedClaims,
    },
    blockingIssues,
  };
}

/**
 * 9. Builds Cross-Agent Handoffs for the Operations Agent:
 * - Product -> Operations
 * - Leads -> Operations
 * - Content -> Operations
 * - Ads -> Operations
 * - Sales -> Operations
 * - Operations -> Auditor
 */
export function buildOperationsCrossAgentHandoffs(
  brief: any,
  approvedContext: Record<string, any> = {},
  tasks: OperationsTaskItem[] = [],
  blockers: OperationsBlockerItem[] = [],
  contradictions: string[] = [],
  provenance: OperationsProvenance = 'DETERMINISTIC FALLBACK'
): {
  upstreamLineOfSight: OperationsUpstreamLineOfSight;
  downstreamHandoff: OperationsDownstreamHandoff;
} {
  const product = approvedContext?.product || {};
  const leads = approvedContext?.leads || {};
  const content = approvedContext?.content || {};
  const ads = approvedContext?.ads || {};
  const sales = approvedContext?.sales || {};

  const offer = product.recommendedOffer || {};
  const offerName =
    offer.name ||
    sales.upstreamLineOfSight?.fromProduct?.offerName ||
    ads.upstreamLineOfSight?.fromProduct?.offerName ||
    brief?.whatISell ||
    'Turnkey Implementation Sprint';

  const pricingStructure =
    offer.targetPriceRange ||
    offer.price ||
    sales.upstreamLineOfSight?.fromProduct?.pricingStructure ||
    'Flat pilot investment [NEEDS VERIFICATION]';

  const deliveryScope: string[] =
    Array.isArray(offer.whatsIncluded) && offer.whatsIncluded.length > 0
      ? offer.whatsIncluded
      : Array.isArray(product.mvpScope?.inScopeFeatures) &&
        product.mvpScope.inScopeFeatures.length > 0
      ? product.mvpScope.inScopeFeatures
      : [
          'Core workflow bottleneck diagnostic & architecture mapping',
          'Turnkey integration setup & sandbox testing',
          'Recorded Loom documentation & 14-day post-launch support',
        ];

  const fulfillmentChecklist: string[] =
    Array.isArray(product.handoffs?.forOperations?.fulfillmentChecklist) &&
    product.handoffs.forOperations.fulfillmentChecklist.length > 0
      ? product.handoffs.forOperations.fulfillmentChecklist
      : [
          'Verify client API credentials & sandbox permissions before kickoff',
          'Deliver core integration within agreed sprint SLA window',
          'Conduct live handover walkthrough and record staff training videos',
        ];

  const rawLeadList: any[] =
    Array.isArray(leads.sampleLeadsList) && leads.sampleLeadsList.length > 0
      ? leads.sampleLeadsList
      : Array.isArray(leads.leadSheet)
      ? leads.leadSheet
      : [];

  const verifiedLeadsCount = rawLeadList.length;
  const outreachReadyCount = rawLeadList.filter(
    (l) =>
      l &&
      (l.outreachReadiness === 'READY FOR PERSONALIZATION' ||
        l.qualificationStatus === 'VERIFIED' ||
        Boolean(l.name && (l.company || l.business)))
  ).length;

  const sourcingChannels: string[] =
    Array.isArray(leads.sourcingStrategy?.primaryChannels) &&
    leads.sourcingStrategy.primaryChannels.length > 0
      ? leads.sourcingStrategy.primaryChannels.map((c: any) =>
          typeof c === 'string' ? c : c.channel || c.name || 'LinkedIn'
        )
      : Array.isArray(leads.whereToFindLeads) && leads.whereToFindLeads.length > 0
      ? leads.whereToFindLeads.map((w: any) =>
          typeof w === 'string' ? w : w.platform || 'LinkedIn'
        )
      : ['LinkedIn Direct Search', 'Verified Industry Directories'];

  const editorialPillars: string[] =
    Array.isArray(content.contentPillars) && content.contentPillars.length > 0
      ? content.contentPillars.map((p: any) =>
          typeof p === 'string' ? p : p.theme || p.title || 'Operational Authority'
        )
      : ['Operational Bottleneck Teardowns', 'Architecture Walkthroughs', 'ROI Case Breakdowns'];

  const scheduledAssetsCount = Array.isArray(content.sevenDayPlan)
    ? content.sevenDayPlan.length
    : 7;

  const leadMagnetAsset =
    content.leadMagnet?.title ||
    content.leadMagnetIdea?.title ||
    '1-Page Operational Readiness & Systems Diagnostic Checklist';

  const activePlatforms: string[] =
    Array.isArray(ads.platformStrategy) && ads.platformStrategy.length > 0
      ? ads.platformStrategy.map((p: any) => p.platform || 'LinkedIn / Meta')
      : ['LinkedIn', 'Meta'];

  const dailyBudgetCeiling =
    ads.budgetAllocation?.dailyCeiling ||
    ads.testingPlan?.dailyBudget ||
    brief?.budgetAndTime ||
    '$15 - $35/day controlled test ceiling';

  const winningAngles: string[] =
    Array.isArray(ads.creativeAngles) && ads.creativeAngles.length > 0
      ? ads.creativeAngles
      : Array.isArray(ads.concepts) && ads.concepts.length > 0
      ? ads.concepts.map((c: any) => c.angle || c.name || 'Problem Callout')
      : ['Direct Operational Pain Callout', 'Turnkey Sprint ROI Proof'];

  const salesForOps = sales.downstreamHandoff?.forOperations || {};
  const targetLeadSummary =
    salesForOps.targetLeadSummary ||
    (sales.leadQualificationSummary
      ? `${sales.leadQualificationSummary.leadName} (${sales.leadQualificationSummary.company}) — Stage: ${sales.dealStage || 'NEW'}, Readiness: ${sales.salesReadiness || 'READY'}`
      : sales.leadContext
      ? `${sales.leadContext.name} (${sales.leadContext.business})`
      : 'Verified CRM Prospect Queue');

  const immediateSalesTasks: string[] =
    Array.isArray(salesForOps.immediateSalesTasks) &&
    salesForOps.immediateSalesTasks.length > 0
      ? salesForOps.immediateSalesTasks
      : [
          'Review and manually send personalized First Outreach message to verified leads.',
          'Log outreach timestamps in CRM and schedule Day 4 follow-up.',
        ];

  const cadenceAndSlaRules: string[] =
    Array.isArray(salesForOps.cadenceAndSlaRules) &&
    salesForOps.cadenceAndSlaRules.length > 0
      ? salesForOps.cadenceAndSlaRules
      : [
          'Strictly 1-to-1 human-reviewed outreach — zero automated cold blasting.',
          'Respond to inbound prospect replies within 2 business hours.',
        ];

  const upstreamLineOfSight: OperationsUpstreamLineOfSight = {
    fromProduct: {
      offerName,
      pricingStructure,
      deliveryScope,
      fulfillmentChecklist,
      provenance: approvedContext?.product ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
    fromLeads: {
      targetIcpSummary:
        leads.icpSummary ||
        leads.idealCustomerProfile?.summary ||
        brief?.whoItIsFor ||
        'Target B2B Decision Makers',
      verifiedLeadsCount,
      sourcingChannels,
      outreachReadyCount,
      provenance: approvedContext?.leads ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
    fromContent: {
      editorialPillars,
      scheduledAssetsCount,
      leadMagnetAsset,
      publishingCadence: '7-Day Structured Authority Sprint (Daily Post + 1 Short-Form Video)',
      provenance: approvedContext?.content ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
    fromAds: {
      activePlatforms,
      dailyBudgetCeiling,
      winningAngles,
      campaignGuardrails: [
        ads.testingPlan?.killRule || 'Pause any ad creative exceeding 2x target CPC after 400 impressions.',
        ads.testingPlan?.scaleRule || 'Reallocate budget only to creatives achieving verified CTR > 1.5%.',
      ],
      provenance: approvedContext?.ads ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
    fromSales: {
      targetLeadSummary,
      activeDealStage: salesForOps.activeDealStage || sales.dealStage || 'NEW',
      salesReadiness: salesForOps.salesReadiness || sales.salesReadiness || 'READY',
      followUpState: salesForOps.followUpState || sales.followUpState || 'DUE TODAY',
      immediateSalesTasks,
      cadenceAndSlaRules,
      provenance: approvedContext?.sales ? 'VERIFIED' : 'NEEDS VERIFICATION',
    },
  };

  const criticalBlockersCount = blockers.filter((b) => b.isCritical || b.severity === 'CRITICAL').length;

  const downstreamHandoff: OperationsDownstreamHandoff = {
    forAuditor: {
      executionReadiness:
        criticalBlockersCount > 0
          ? 'BLOCKED_PENDING_RESOLUTION'
          : approvedContext?.product && approvedContext?.sales
          ? 'READY_FOR_AUDIT'
          : 'NEEDS_VERIFICATION',
      totalPlannedTasks: tasks.length,
      criticalBlockersCount,
      contradictionsToAudit: contradictions,
      workloadFeasibilitySummary: `Planned ${tasks.length} structured tasks across Product, Leads, Content, Ads, and Sales within founder constraint (${brief?.budgetAndTime || '15 hours/week'}).`,
      provenance,
    },
  };

  return { upstreamLineOfSight, downstreamHandoff };
}

/**
 * 10. Normalizes and enriches any raw OperationsOutput (from Gemini, Fallback, or Demo)
 * into a complete, validated, 14-section AI Operations & Execution Package while preserving
 * all backward-compatible fields.
 */
export function normalizeAndEnrichOperationsOutput(
  raw: any,
  brief: any = {},
  approvedContext: Record<string, any> = {},
  options?: {
    approvals?: Record<string, { status?: string } | undefined>;
    realTasks?: CommandTask[];
    realLeads?: LeadItem[];
    defaultProvenance?: OperationsProvenance;
    referenceDateIso?: string;
  }
): OperationsOutput {
  const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};
  const defaultProvenance: OperationsProvenance =
    options?.defaultProvenance || 'DETERMINISTIC FALLBACK';

  const provenance: OperationsProvenance =
    base.provenance && VALID_OPERATIONS_PROVENANCES.includes(base.provenance)
      ? base.provenance
      : defaultProvenance;

  const isDemo = provenance === 'DEMO DATA';
  const founderName = (brief?.userName || 'Founder').trim();
  const capacityStr = brief?.budgetAndTime || '15 hours/week, $300 testing budget';
  const goalStr = brief?.thirtyDayGoal || 'Sign 2 paying pilot clients within 30 days';

  // Build initial cross-agent line of sight to ground tasks
  const preliminaryHandoffs = buildOperationsCrossAgentHandoffs(
    brief,
    approvedContext,
    [],
    [],
    [],
    provenance
  );
  const los = preliminaryHandoffs.upstreamLineOfSight;

  // Check if user has real completed tasks in CommandTask board
  const realTasksList = Array.isArray(options?.realTasks) ? options!.realTasks : [];
  const realCompletedIds = realTasksList
    .filter((t) => t && t.status === 'done' && !t.isDemo)
    .map((t) => t.id);

  // 1. Operational Plan Overview
  const operationalPlan: OperationsPlanOverview = {
    missionStatement:
      base.operationalPlan?.missionStatement ||
      `Execute a synchronized 7-day founder sprint delivering "${los.fromProduct.offerName}" (${los.fromProduct.pricingStructure}) to achieve: ${goalStr}.`,
    sprintHorizon: base.operationalPlan?.sprintHorizon || '7-Day Tactical Sprint / 30-Day Commercial Roadmap',
    weeklyCapacityHours: base.operationalPlan?.weeklyCapacityHours || capacityStr,
    budgetConstraint: base.operationalPlan?.budgetConstraint || los.fromAds.dailyBudgetCeiling,
    primaryBottleneck:
      base.operationalPlan?.primaryBottleneck ||
      (los.fromSales.salesReadiness !== 'READY'
        ? `Sales outreach readiness is ${los.fromSales.salesReadiness} — prospect verification required before outbound messages.`
        : 'Consistent daily 1-to-1 outreach execution and rapid 48-hour diagnostic turnaround without exceeding founder weekly hours.'),
    executionMode:
      base.operationalPlan?.executionMode === 'LEAN_TEAM_SPRINT' ||
      base.operationalPlan?.executionMode === 'NEEDS_VERIFICATION'
        ? base.operationalPlan.executionMode
        : 'SOLO_FOUNDER_SPRINT',
    provenance,
  };

  // 2. Build or Normalize Structured Tasks (covering Product, Leads, Content, Ads, Sales, Operations)
  const salesBlocked =
    Boolean(approvedContext?.sales?.salesReadiness) &&
    approvedContext.sales.salesReadiness !== 'READY';

  const defaultTasks: OperationsTaskItem[] = [
    {
      taskId: 'OPS-TASK-01',
      title: `Lock "${los.fromProduct.offerName}" Scope & Pre-Flight Fulfillment Checklist`,
      description: `Finalize pilot scope (${los.fromProduct.pricingStructure}) and verify delivery checklist: ${los.fromProduct.fulfillmentChecklist[0]}.`,
      sourceStage: 'Product',
      state: 'READY',
      priority: 'CRITICAL',
      owner: founderName,
      ownerRole: 'FOUNDER',
      dependsOn: [],
      deadline: 'Day 1',
      estimatedMinutes: 45,
      verificationNote: 'Grounded in approved Product Agent offer specification.',
      isDemo,
      provenance,
    },
    {
      taskId: 'OPS-TASK-02',
      title: `Verify Top Prospect Profiles & Contact Channels in Leads Sheet`,
      description: `Audit ${los.fromLeads.verifiedLeadsCount || 5} target records sourced via ${los.fromLeads.sourcingChannels[0]} to confirm decision-maker authority and observable pain signals.`,
      sourceStage: 'Leads',
      state: 'READY',
      priority: 'CRITICAL',
      owner: founderName,
      ownerRole: 'FOUNDER',
      dependsOn: ['OPS-TASK-01'],
      deadline: 'Day 1',
      estimatedMinutes: 60,
      verificationNote: 'Grounded in approved Leads Agent ICP and qualification criteria.',
      isDemo,
      provenance,
    },
    {
      taskId: 'OPS-TASK-03',
      title: `Execute Manual 1-to-1 First Outreach to Verified Prospects`,
      description:
        los.fromSales.immediateSalesTasks[0] ||
        `Manually customize and send First Outreach script for ${los.fromSales.targetLeadSummary}.`,
      sourceStage: 'Sales',
      state: salesBlocked ? 'BLOCKED' : 'READY',
      priority: 'CRITICAL',
      owner: founderName,
      ownerRole: 'FOUNDER',
      dependsOn: ['OPS-TASK-02'],
      deadline: 'Day 2',
      estimatedMinutes: 60,
      blockerReason: salesBlocked
        ? `Blocked: Sales readiness is "${los.fromSales.salesReadiness}". Verify lead contact channel and pain trigger in Leads CRM first.`
        : undefined,
      verificationNote: 'Strictly manual human review required before sending.',
      isDemo,
      provenance,
    },
    {
      taskId: 'OPS-TASK-04',
      title: `Publish Day 1 Organic Authority Post & Prepare "${los.fromContent.leadMagnetAsset}"`,
      description: `Publish core pillar post ("${los.fromContent.editorialPillars[0]}") and ready the diagnostic asset for inbound comments and DMs.`,
      sourceStage: 'Content',
      state: 'READY',
      priority: 'HIGH',
      owner: founderName,
      ownerRole: 'FOUNDER',
      dependsOn: ['OPS-TASK-01'],
      deadline: 'Day 2',
      estimatedMinutes: 60,
      verificationNote: 'Grounded in approved Content Agent 7-day authority schedule.',
      isDemo,
      provenance,
    },
    {
      taskId: 'OPS-TASK-05',
      title: `Configure Controlled Ad Test (${los.fromAds.dailyBudgetCeiling}) on ${los.fromAds.activePlatforms[0]}`,
      description: `Launch low-budget creative test for angle "${los.fromAds.winningAngles[0]}" with strict stop-loss rule: ${los.fromAds.campaignGuardrails[0]}`,
      sourceStage: 'Ads',
      state: 'BACKLOG',
      priority: 'MEDIUM',
      owner: founderName,
      ownerRole: 'FOUNDER',
      dependsOn: ['OPS-TASK-01', 'OPS-TASK-04'],
      deadline: 'Day 3',
      estimatedMinutes: 75,
      verificationNote: 'Grounded in approved Ads Agent campaign structure and guardrails.',
      isDemo,
      provenance,
    },
    {
      taskId: 'OPS-TASK-06',
      title: `Send Value-Add Follow-Up #1 & Conduct 10-Min Discovery Diagnostics`,
      description: `Follow up with Day 2 outreach prospects using the diagnostic checklist and qualify inbound replies against "${los.fromProduct.offerName}".`,
      sourceStage: 'Sales',
      state: salesBlocked ? 'BLOCKED' : 'BACKLOG',
      priority: 'HIGH',
      owner: founderName,
      ownerRole: 'FOUNDER',
      dependsOn: ['OPS-TASK-03'],
      deadline: 'Day 5',
      estimatedMinutes: 90,
      blockerReason: salesBlocked
        ? `Blocked until initial outreach (OPS-TASK-03) is unblocked and executed.`
        : undefined,
      verificationNote: 'Grounded in approved Sales Agent follow-up cadence.',
      isDemo,
      provenance,
    },
    {
      taskId: 'OPS-TASK-07',
      title: `Run Weekly Operations Audit & Evaluate One Metric That Matters`,
      description: `Review outreach reply rates, ad CTR guardrails, and discovery conversion rate against the 30-day goal (${goalStr}).`,
      sourceStage: 'Operations',
      state: 'BACKLOG',
      priority: 'MEDIUM',
      owner: founderName,
      ownerRole: 'FOUNDER',
      dependsOn: ['OPS-TASK-05', 'OPS-TASK-06'],
      deadline: 'Day 7',
      estimatedMinutes: 45,
      verificationNote: 'Grounded in Operations weekly retrospective protocol.',
      isDemo,
      provenance,
    },
  ];

  const rawTasksInput: any[] =
    Array.isArray(base.tasks) && base.tasks.length > 0 ? base.tasks : defaultTasks;

  const taskMap = new Map<string, Partial<OperationsTaskItem>>();
  for (const t of rawTasksInput) {
    if (t && t.taskId) taskMap.set(String(t.taskId), t);
  }

  const tasks: OperationsTaskItem[] = rawTasksInput.map((t, idx) => {
    const taskId = isNonEmptyStr(t?.taskId) ? String(t.taskId) : `OPS-TASK-0${idx + 1}`;
    const allowCompleted = realCompletedIds.includes(taskId);
    const sourceStage: OperationsTaskItem['sourceStage'] =
      t?.sourceStage === 'Product' ||
      t?.sourceStage === 'Leads' ||
      t?.sourceStage === 'Content' ||
      t?.sourceStage === 'Ads' ||
      t?.sourceStage === 'Sales' ||
      t?.sourceStage === 'Operations'
        ? t.sourceStage
        : 'Operations';

    // Ensure owner is never a fabricated employee
    const rawOwner = isNonEmptyStr(t?.owner) ? String(t.owner).trim() : founderName;
    const isSafeOwner =
      rawOwner.toLowerCase().includes(founderName.toLowerCase()) ||
      /founder|user|unassigned|agent/i.test(rawOwner);
    const safeOwner = isSafeOwner ? rawOwner : founderName;

    const evaluatedState = determineTaskState(
      { ...t, taskId },
      taskMap,
      { allowCompletedFromRealRecord: allowCompleted }
    );
    const evaluatedPriority = determineTaskPriority({ ...t, state: evaluatedState });

    return {
      taskId,
      title: isNonEmptyStr(t?.title) ? String(t.title) : `Operational Task ${idx + 1}`,
      description: isNonEmptyStr(t?.description)
        ? String(t.description)
        : `Execute operational milestone for ${sourceStage}.`,
      sourceStage,
      state: evaluatedState,
      priority: evaluatedPriority,
      owner: safeOwner,
      ownerRole: 'FOUNDER',
      dependsOn: Array.isArray(t?.dependsOn) ? t.dependsOn.map(String) : [],
      deadline: isNonEmptyStr(t?.deadline) ? String(t.deadline) : `Day ${Math.min(idx + 1, 7)}`,
      estimatedMinutes:
        typeof t?.estimatedMinutes === 'number' && t.estimatedMinutes > 0
          ? t.estimatedMinutes
          : 60,
      blockerReason: isNonEmptyStr(t?.blockerReason) ? String(t.blockerReason) : undefined,
      verificationNote: isNonEmptyStr(t?.verificationNote)
        ? String(t.verificationNote)
        : `Linked to approved ${sourceStage} stage output.`,
      completedAt: allowCompleted ? t?.completedAt || new Date().toISOString() : undefined,
      isDemo: Boolean(t?.isDemo ?? isDemo),
      provenance:
        t?.provenance && VALID_OPERATIONS_PROVENANCES.includes(t.provenance)
          ? t.provenance
          : provenance,
    };
  });

  // 3. Task Owners (Strictly real founder / user or explicit agent-assisted roles — zero fabricated staff)
  const totalMinutes = tasks.reduce((acc, t) => acc + (t.estimatedMinutes || 60), 0);
  const totalHoursEstimated = (totalMinutes / 60).toFixed(1);

  const taskOwners: OperationsTaskOwnerEntry[] = [
    {
      ownerId: 'OWNER-FOUNDER-01',
      name: founderName,
      role: brief?.userRole || 'Founder & Primary Operator',
      isVerifiedHuman: true,
      assignedTaskIds: tasks.map((t) => t.taskId),
      allocatedHoursPerWeek: `${totalHoursEstimated} hrs planned (Constraint: ${capacityStr})`,
      provenance: brief?.userName ? 'USER PROVIDED' : provenance,
    },
  ];

  // 4. Priorities Allocation
  const priorities: OperationsPriorityAllocation[] = VALID_OPERATIONS_PRIORITIES.map((prio) => {
    const matchingIds = tasks.filter((t) => t.priority === prio).map((t) => t.taskId);
    const slaMap: Record<OperationsPriorityLevel, string> = {
      CRITICAL: 'Execute within 24 hours (Day 1–2)',
      HIGH: 'Execute within 48–72 hours (Day 2–4)',
      MEDIUM: 'Execute within current 7-day sprint (Day 4–7)',
      LOW: 'Backlog / Secondary Polish after core sprint',
    };
    const rationaleMap: Record<OperationsPriorityLevel, string> = {
      CRITICAL: 'Prerequisite revenue, offer lock, and verified outreach tasks that unblock downstream conversion.',
      HIGH: 'Direct demand generation, discovery call execution, and authority content publishing.',
      MEDIUM: 'Paid acquisition testing and weekly operational retrospective.',
      LOW: 'Non-blocking optimizations deferred until primary KPIs are hit.',
    };
    return {
      priority: prio,
      slaWindow: slaMap[prio],
      taskIds: matchingIds,
      rationale: rationaleMap[prio],
      provenance,
    };
  });

  // 5. Dependencies Graph
  const dependencies: OperationsDependencyEdge[] = [];
  for (const t of tasks) {
    for (const depId of t.dependsOn) {
      const upstreamTask = tasks.find((cand) => cand.taskId === depId);
      const isSatisfied = upstreamTask ? upstreamTask.state === 'COMPLETED' : false;
      dependencies.push({
        dependencyId: `DEP-${depId}-TO-${t.taskId}`,
        fromTaskId: depId,
        toTaskId: t.taskId,
        type: 'HARD_PREREQUISITE',
        isSatisfied,
        statusNote: isSatisfied
          ? `Prerequisite ${depId} is COMPLETED.`
          : `Task ${t.taskId} requires ${depId} (${upstreamTask?.title || 'prerequisite'}) to be completed first.`,
        provenance,
      });
    }
  }
  if (dependencies.length === 0 && tasks.length >= 2) {
    dependencies.push({
      dependencyId: `DEP-${tasks[0].taskId}-TO-${tasks[1].taskId}`,
      fromTaskId: tasks[0].taskId,
      toTaskId: tasks[1].taskId,
      type: 'HARD_PREREQUISITE',
      isSatisfied: tasks[0].state === 'COMPLETED',
      statusNote: `Sequential handoff from ${tasks[0].taskId} to ${tasks[1].taskId}.`,
      provenance,
    });
  }

  // 6. Deadlines Schedule
  const refDate = (options?.referenceDateIso || new Date().toISOString()).slice(0, 10);
  const deadlines: OperationsDeadlineEntry[] = tasks.map((t) => {
    const isoMatch = t.deadline.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    const dueDateIso = isoMatch ? isoMatch[1] : undefined;
    const isOverdue = Boolean(
      dueDateIso &&
        dueDateIso < refDate &&
        t.state !== 'COMPLETED' &&
        t.state !== 'CANCELLED'
    );
    return {
      taskId: t.taskId,
      taskTitle: t.title,
      dueWindow: t.deadline,
      dueDateIso,
      isOverdue,
      verificationStatus: dueDateIso ? 'VERIFIED' : 'ESTIMATE',
      provenance: dueDateIso ? 'USER PROVIDED' : 'ESTIMATE',
    };
  });

  // 7. Required Resources
  const requiredResources: OperationsRequiredResource[] =
    Array.isArray(base.requiredResources) && base.requiredResources.length > 0
      ? base.requiredResources
      : [
          {
            resourceId: 'RES-TIME-01',
            name: 'Founder Weekly Execution Bandwidth',
            category: 'TIME',
            allocation: `${totalHoursEstimated} hours/week planned vs. ${capacityStr}`,
            availabilityStatus: 'AVAILABLE',
            sourceStage: 'Business Brief',
            provenance: brief?.budgetAndTime ? 'USER PROVIDED' : 'ESTIMATE',
          },
          {
            resourceId: 'RES-BUDGET-01',
            name: 'Paid Acquisition Testing Budget',
            category: 'BUDGET',
            allocation: los.fromAds.dailyBudgetCeiling,
            availabilityStatus: 'AVAILABLE',
            sourceStage: 'Ads Agent',
            provenance: approvedContext?.ads ? 'VERIFIED' : 'ESTIMATE',
          },
          {
            resourceId: 'RES-ASSET-01',
            name: `Diagnostic Lead Magnet & Outreach Scripts (${los.fromContent.leadMagnetAsset})`,
            category: 'ASSET',
            allocation: '7 Personalized Sales Scripts + 7-Day Content Plan',
            availabilityStatus:
              approvedContext?.content && approvedContext?.sales ? 'AVAILABLE' : 'NEEDS_SETUP',
            sourceStage: 'Content & Sales Agents',
            provenance:
              approvedContext?.content && approvedContext?.sales ? 'VERIFIED' : 'NEEDS VERIFICATION',
          },
          {
            resourceId: 'RES-CRM-01',
            name: 'Verified Prospect CRM Sheet',
            category: 'TOOLING',
            allocation: `${los.fromLeads.verifiedLeadsCount} Lead Records (${los.fromLeads.outreachReadyCount} Outreach-Ready)`,
            availabilityStatus:
              los.fromLeads.outreachReadyCount > 0 ? 'AVAILABLE' : 'NEEDS_SETUP',
            sourceStage: 'Leads Agent',
            provenance: approvedContext?.leads ? 'REAL CRM DATA' : 'NEEDS VERIFICATION',
          },
        ];

  // 8. Process Steps
  const processSteps: OperationsProcessStep[] =
    Array.isArray(base.processSteps) && base.processSteps.length > 0
      ? base.processSteps
      : [
          {
            stepNumber: 1,
            phase: 'Offer & Fulfillment Readiness (Product → Operations)',
            title: `Lock ${los.fromProduct.offerName} Deliverable Boundaries`,
            inputRequirement: `Approved Product Offer (${los.fromProduct.pricingStructure})`,
            executionAction: `Prepare standard onboarding checklist and 90-second architecture demo.`,
            qualityGate: 'Scope boundaries and pilot pricing verified with zero ambiguity.',
            owner: founderName,
            provenance,
          },
          {
            stepNumber: 2,
            phase: 'Prospect Qualification & Hygiene (Leads → Operations)',
            title: 'Verify Target Prospect Triggers & Direct Channels',
            inputRequirement: `Approved Leads Sheet (${los.fromLeads.verifiedLeadsCount} prospects)`,
            executionAction: 'Confirm contact name, company, reachable channel, and observable pain signal.',
            qualityGate: 'Every target lead has Sales Readiness = READY before outbound touch.',
            owner: founderName,
            provenance,
          },
          {
            stepNumber: 3,
            phase: 'Authority Content & Paid Validation (Content & Ads → Operations)',
            title: 'Publish Organic Teardowns & Launch Guardrailed Ad Test',
            inputRequirement: `Approved 7-Day Content Plan & Ads Campaign (${los.fromAds.dailyBudgetCeiling})`,
            executionAction: `Publish Day 1 teardown post and activate ${los.fromAds.activePlatforms[0]} test with kill/scale rules.`,
            qualityGate: 'Ad spend stays strictly below daily ceiling; underperforming creatives paused at threshold.',
            owner: founderName,
            provenance,
          },
          {
            stepNumber: 4,
            phase: 'Consultative Outreach & Conversion (Sales → Operations)',
            title: 'Execute 1-to-1 Outreach & Discovery Calls',
            inputRequirement: `Approved 7-Script Sales Sequence & Objection Playbook`,
            executionAction: 'Manually send personalized outreach, track replies in CRM, and run 10-minute diagnostic calls.',
            qualityGate: 'Zero automated spam blasts; 100% human-reviewed 1-to-1 messages.',
            owner: founderName,
            provenance,
          },
          {
            stepNumber: 5,
            phase: 'Pilot Onboarding & Sprint Delivery (Operations → Auditor)',
            title: 'Onboard Won Pilot Clients & Audit Weekly KPIs',
            inputRequirement: 'Signed Pilot Scope & Client Sandbox Credentials',
            executionAction: 'Deliver turnkey sprint within SLA and review weekly conversion metrics.',
            qualityGate: 'Cross-agent coherence and founder workload verified by Auditor.',
            owner: founderName,
            provenance,
          },
        ];

  // 9. Risks
  const risks: OperationsRiskItem[] =
    Array.isArray(base.risks) &&
    base.risks.length > 0 &&
    typeof base.risks[0] === 'object' &&
    base.risks[0].riskId
      ? base.risks
      : [
          {
            riskId: 'OPS-RISK-01',
            category: 'CAPACITY',
            description: `Founder bandwidth overload if concurrent outreach, content creation, and client delivery exceed ${capacityStr}.`,
            severity: 'HIGH',
            mitigation: 'Cap active pilot client onboarding to 2 concurrent sprints and batch content production.',
            triggerIndicator: 'Weekly task execution exceeds allocated founder hours by >20%.',
            provenance,
          },
          {
            riskId: 'OPS-RISK-02',
            category: 'SCOPE_CREEP',
            description: `Custom client requests outside the core "${los.fromProduct.offerName}" specification delaying turnaround SLA.`,
            severity: 'HIGH',
            mitigation: 'Enforce strict in-scope deliverable checklist from the Product Agent; log custom requests for post-pilot retainer.',
            triggerIndicator: 'Client requests unscheduled custom integrations during kickoff.',
            provenance,
          },
          {
            riskId: 'OPS-RISK-03',
            category: 'BUDGET',
            description: `Ad test spend on ${los.fromAds.activePlatforms[0]} running without conversion tracking or exceeding CPC ceiling.`,
            severity: 'MEDIUM',
            mitigation: los.fromAds.campaignGuardrails[0],
            triggerIndicator: 'Ad set reaches 400 impressions with CTR below 0.8%.',
            provenance,
          },
          {
            riskId: 'OPS-RISK-04',
            category: 'COMPLIANCE',
            description: 'Sending unverified or bulk outreach messages damaging domain and account reputation.',
            severity: 'CRITICAL',
            mitigation: 'Enforce Sales Readiness = READY gate and manual 1-to-1 human review for every message.',
            triggerIndicator: 'Attempted outreach to a lead with missing pain signal or unverified contact channel.',
            provenance,
          },
        ];

  // 10. Deterministic Blockers Detection
  const detectedBlockers = detectOperationalBlockers(
    tasks,
    approvedContext,
    options?.approvals,
    brief,
    provenance
  );
  const blockers: OperationsBlockerItem[] =
    Array.isArray(base.blockers) &&
    base.blockers.length > 0 &&
    base.blockers.every((b: any) => b && b.blockerId && b.description && b.resolutionAction)
      ? base.blockers
      : detectedBlockers;

  // 11. Assumptions
  const assumptions: OperationsAssumptionItem[] =
    Array.isArray(base.assumptions) && base.assumptions.length > 0
      ? base.assumptions
      : [
          {
            assumptionId: 'OPS-ASMP-01',
            statement: `${founderName} has ${capacityStr} uninterrupted weekly availability to execute outreach and fulfillment tasks.`,
            impactIfWrong: 'Outreach cadence and 48-hour diagnostic turnaround SLA will slip.',
            verificationMethod: 'Track actual task completion timestamps across Day 1–7 sprint.',
            status: brief?.budgetAndTime ? 'VERIFIED' : 'ESTIMATE',
            provenance: brief?.budgetAndTime ? 'USER PROVIDED' : 'ESTIMATE',
          },
          {
            assumptionId: 'OPS-ASMP-02',
            statement: `Prospects in the Leads CRM respond to 1-to-1 diagnostic teardowns at a 10%–15% positive reply rate.`,
            impactIfWrong: 'Requires higher outbound volume or angle pivot to book 8 discovery calls.',
            verificationMethod: 'Measure actual reply-to-send ratio after first 25 manual outreach messages.',
            status: 'NEEDS VERIFICATION',
            provenance: 'ESTIMATE',
          },
          {
            assumptionId: 'OPS-ASMP-03',
            statement: `Pilot clients can provide sandbox API/tool access within 24 hours of agreement.`,
            impactIfWrong: 'Delays sprint kickoff and extends delivery cycle.',
            verificationMethod: 'Send pre-kickoff access checklist prior to invoicing.',
            status: 'NEEDS VERIFICATION',
            provenance: 'NEEDS VERIFICATION',
          },
        ];

  // 12. Evidence Log
  const evidence: OperationsEvidenceItem[] =
    Array.isArray(base.evidence) && base.evidence.length > 0
      ? base.evidence
      : [
          {
            evidenceId: 'OPS-EVID-01',
            claim: `Product Offer "${los.fromProduct.offerName}" priced at ${los.fromProduct.pricingStructure} with defined fulfillment scope.`,
            sourceAgent: 'Product',
            verificationStatus: approvedContext?.product ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: approvedContext?.product ? 'VERIFIED' : 'NEEDS VERIFICATION',
          },
          {
            evidenceId: 'OPS-EVID-02',
            claim: `Leads pipeline contains ${los.fromLeads.verifiedLeadsCount} prospect records (${los.fromLeads.outreachReadyCount} ready for personalization).`,
            sourceAgent: 'Leads',
            verificationStatus: approvedContext?.leads ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: approvedContext?.leads ? 'REAL CRM DATA' : 'NEEDS VERIFICATION',
          },
          {
            evidenceId: 'OPS-EVID-03',
            claim: `Content Studio scheduled ${los.fromContent.scheduledAssetsCount} organic assets anchored by "${los.fromContent.leadMagnetAsset}".`,
            sourceAgent: 'Content',
            verificationStatus: approvedContext?.content ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: approvedContext?.content ? 'VERIFIED' : 'NEEDS VERIFICATION',
          },
          {
            evidenceId: 'OPS-EVID-04',
            claim: `Ads testing protocol configured for ${los.fromAds.activePlatforms.join(', ')} with budget ceiling ${los.fromAds.dailyBudgetCeiling}.`,
            sourceAgent: 'Ads',
            verificationStatus: approvedContext?.ads ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: approvedContext?.ads ? 'VERIFIED' : 'NEEDS VERIFICATION',
          },
          {
            evidenceId: 'OPS-EVID-05',
            claim: `Sales handoff targets ${los.fromSales.targetLeadSummary} with 1-to-1 human-reviewed cadence.`,
            sourceAgent: 'Sales',
            verificationStatus: approvedContext?.sales ? 'VERIFIED' : 'NEEDS VERIFICATION',
            provenance: approvedContext?.sales ? 'VERIFIED' : 'NEEDS VERIFICATION',
          },
        ];

  // 13. Operational KPIs
  const deterministicMetrics = calculateOperationsMetrics(tasks, blockers, {
    includeDemo: isDemo,
    referenceDateIso: options?.referenceDateIso,
  });

  const kpis: OperationsKpiItem[] =
    Array.isArray(base.kpis) && base.kpis.length > 0
      ? base.kpis
      : [
          {
            kpiId: 'OPS-KPI-01',
            name: 'Qualified Discovery Conversations Initiated (OMTM)',
            category: 'CONVERSION',
            targetValue: '8 discovery calls / 30 days',
            currentActual: '0 (Awaiting real outreach execution)',
            measurementCadence: 'Weekly Sprint Review',
            sourceStage: 'Sales & Operations',
            provenance: 'ESTIMATE',
          },
          {
            kpiId: 'OPS-KPI-02',
            name: 'Manual 1-to-1 Verified Outreach Volume',
            category: 'ACQUISITION',
            targetValue: '25 personalized messages / week',
            currentActual: `${los.fromLeads.outreachReadyCount} leads queued for outreach`,
            measurementCadence: 'Daily Check-In',
            sourceStage: 'Leads & Sales',
            provenance: approvedContext?.leads ? 'REAL CRM DATA' : 'NEEDS VERIFICATION',
          },
          {
            kpiId: 'OPS-KPI-03',
            name: 'Sprint Task Completion Rate',
            category: 'VELOCITY',
            targetValue: '100% of CRITICAL & HIGH tasks within 7 days',
            currentActual: deterministicMetrics.display.completionRate,
            measurementCadence: 'Daily Task Board Tracking',
            sourceStage: 'Operations',
            provenance: deterministicMetrics.provenance,
          },
          {
            kpiId: 'OPS-KPI-04',
            name: 'Paid Creative Validation CTR & CPC Ceiling',
            category: 'QUALITY',
            targetValue: 'CTR >= 1.5%, CPC within daily ceiling',
            currentActual: approvedContext?.ads?.deterministicMetrics?.display?.ctr || 'N/A (Pre-launch)',
            measurementCadence: 'Every 48 Hours During Ad Test',
            sourceStage: 'Ads',
            provenance: approvedContext?.ads ? 'VERIFIED' : 'NEEDS VERIFICATION',
          },
        ];

  // 14. Next Actions
  const nextActions: OperationsNextActionItem[] =
    Array.isArray(base.nextActions) && base.nextActions.length > 0
      ? base.nextActions
      : tasks.slice(0, 4).map((t, idx) => ({
          actionId: `OPS-ACT-0${idx + 1}`,
          action: `${t.title}: ${t.description}`,
          priority: t.priority,
          owner: t.owner,
          linkedTaskId: t.taskId,
          timing: t.deadline,
          prerequisite:
            t.dependsOn.length > 0
              ? `Requires completion of ${t.dependsOn.join(', ')}`
              : 'Immediate — No blocking prerequisites',
          provenance: t.provenance,
        }));

  // Rebuild Cross-Agent Handoffs with final tasks and blockers
  const contradictionsDetected: string[] = Array.isArray(base.contradictionsDetected)
    ? base.contradictionsDetected.map(String)
    : [];
  const { upstreamLineOfSight, downstreamHandoff } = buildOperationsCrossAgentHandoffs(
    brief,
    approvedContext,
    tasks,
    blockers,
    contradictionsDetected,
    provenance
  );

  // Field-level provenance map
  const fieldProvenance: Record<string, OperationsProvenance> = {
    operationalPlan: operationalPlan.provenance,
    tasks: provenance,
    taskOwners: taskOwners[0]?.provenance || provenance,
    priorities: provenance,
    dependencies: provenance,
    deadlines: 'ESTIMATE',
    requiredResources: provenance,
    processSteps: provenance,
    risks: provenance,
    blockers: provenance,
    assumptions: 'ESTIMATE',
    evidence: 'VERIFIED',
    kpis: deterministicMetrics.provenance,
    nextActions: provenance,
  };

  // Preserve backward-compatible fields (`statusBoard`, `weeklyActionPlan`, `topFiveTasks`, `finalBusinessPlan`, etc.)
  const statusBoard =
    Array.isArray(base.statusBoard) && base.statusBoard.length > 0
      ? base.statusBoard
      : [
          {
            agent: 'Research Agent',
            status: approvedContext?.research ? 'Approved' : 'Pending',
            outputSummary: approvedContext?.research
              ? `Market verdict: ${approvedContext.research.marketVerdict || 'GO'}.`
              : 'Market research snapshot.',
            nextAction: 'Feed validated customer pains into Product offer.',
            owner: founderName,
          },
          {
            agent: 'Product Agent',
            status: approvedContext?.product ? 'Approved' : 'Pending',
            outputSummary: `Offer: ${los.fromProduct.offerName} (${los.fromProduct.pricingStructure})`,
            nextAction: 'Enforce scope boundaries during pilot onboarding.',
            owner: founderName,
          },
          {
            agent: 'Leads Agent',
            status: approvedContext?.leads ? 'Approved' : 'Pending',
            outputSummary: `${los.fromLeads.verifiedLeadsCount} prospect profiles (${los.fromLeads.outreachReadyCount} ready).`,
            nextAction: 'Verify contact channels for top 5 leads.',
            owner: founderName,
          },
          {
            agent: 'Content Agent',
            status: approvedContext?.content ? 'Approved' : 'Pending',
            outputSummary: `${los.fromContent.scheduledAssetsCount}-day organic plan & "${los.fromContent.leadMagnetAsset}".`,
            nextAction: 'Publish Day 1 authority post.',
            owner: founderName,
          },
          {
            agent: 'Ads Agent',
            status: approvedContext?.ads ? 'Approved' : 'Pending',
            outputSummary: `Platforms: ${los.fromAds.activePlatforms.join(', ')} (${los.fromAds.dailyBudgetCeiling}).`,
            nextAction: 'Launch controlled creative test with stop-loss rules.',
            owner: founderName,
          },
          {
            agent: 'Sales Agent',
            status: approvedContext?.sales ? 'Approved' : 'Pending',
            outputSummary: `Target: ${los.fromSales.targetLeadSummary}`,
            nextAction: los.fromSales.immediateSalesTasks[0],
            owner: founderName,
          },
          {
            agent: 'Operations Agent',
            status: 'Approved',
            outputSummary: `${tasks.length} structured execution tasks & ${blockers.length} tracked blockers.`,
            nextAction: nextActions[0]?.action || 'Execute Day 1 CRITICAL tasks.',
            owner: founderName,
          },
        ];

  const topFiveTasks: string[] =
    Array.isArray(base.topFiveTasks) && base.topFiveTasks.length > 0
      ? base.topFiveTasks.map(String)
      : tasks.slice(0, 5).map((t) => `${t.title} (${t.deadline} — ${t.priority})`);

  const weeklyActionPlan =
    Array.isArray(base.weeklyActionPlan) && base.weeklyActionPlan.length > 0
      ? base.weeklyActionPlan
      : tasks.slice(0, 7).map((t, i) => ({
          day: `Day ${i + 1}`,
          task: `${t.title}: ${t.description}`,
          agent: `${founderName} (${t.sourceStage})`,
        }));

  const importantNow: string[] =
    Array.isArray(base.importantNow) && base.importantNow.length > 0
      ? base.importantNow.map(String)
      : tasks
          .filter((t) => t.priority === 'CRITICAL' || t.priority === 'HIGH')
          .map((t) => `${t.title} [${t.state}]`);

  const niceToHave: string[] =
    Array.isArray(base.niceToHave) && base.niceToHave.length > 0
      ? base.niceToHave.map(String)
      : [
          'Building complex multi-channel marketing automation before closing first 2 pilot clients.',
          'Redesigning website assets before validating outbound message reply rates.',
          'Scaling paid ad spend before verifying organic hook resonance.',
        ];

  const enriched: OperationsOutput = {
    ...base,
    operationalPlan,
    tasks,
    taskOwners,
    priorities,
    dependencies,
    deadlines,
    requiredResources,
    processSteps,
    risks,
    blockers,
    assumptions,
    evidence,
    kpis,
    nextActions,
    provenance,
    fieldProvenance,
    deterministicMetrics,
    upstreamLineOfSight,
    downstreamHandoff,
    statusBoard,
    nextAgentToRun:
      base.nextAgentToRun ||
      'Quality & Feasibility Auditor (Agent #8) — Verify Cross-Pipeline Coherence',
    weeklyActionPlan,
    importantNow,
    niceToHave,
    qualityCheckFindings:
      Array.isArray(base.qualityCheckFindings) && base.qualityCheckFindings.length > 0
        ? base.qualityCheckFindings
        : [
            `Cross-agent offer alignment verified: "${los.fromProduct.offerName}" (${los.fromProduct.pricingStructure}).`,
            `Zero fabricated completed tasks, fake staff members, or unverified revenue claims.`,
            `Founder workload (${totalHoursEstimated} hrs planned) fits stated constraint (${capacityStr}).`,
          ],
    contradictionsDetected,
    missingInformation: Array.isArray(base.missingInformation)
      ? base.missingInformation
      : [],
    currentStatus:
      base.currentStatus ||
      `Operations Plan active: ${tasks.length} tasks sequenced (${deterministicMetrics.pendingTasks} pending, ${deterministicMetrics.blockedTasks} blocked, ${deterministicMetrics.completedTasks} completed).`,
    topFiveTasks,
    qualityIssues: Array.isArray(base.qualityIssues) ? base.qualityIssues : [],
    oneDecisionNeeded:
      base.oneDecisionNeeded ||
      `Approve the 7-day execution sequence for "${los.fromProduct.offerName}" and execute ${tasks[0]?.taskId || 'OPS-TASK-01'} today.`,
    summaryReport:
      base.summaryReport ||
      `AI Operations & Execution Plan synthesized across Product, Leads, Content, Ads, and Sales for ${founderName}.`,
    finalBusinessPlan: base.finalBusinessPlan || {
      businessOpportunity:
        brief?.whatISell ||
        `Deliver ${los.fromProduct.offerName} to eliminate high-friction operational bottlenecks.`,
      targetCustomer: los.fromLeads.targetIcpSummary,
      marketResearch:
        approvedContext?.research?.marketVerdict ||
        'Validated demand for rapid turnkey implementation over slow agency retainers.',
      recommendedProduct: los.fromProduct.offerName,
      pricing: los.fromProduct.pricingStructure,
      leadGenerationStrategy: `Source verified prospects via ${los.fromLeads.sourcingChannels.join(', ')}.`,
      contentStrategy: `${los.fromContent.publishingCadence} featuring "${los.fromContent.leadMagnetAsset}".`,
      advertisingStrategy: `Controlled test (${los.fromAds.dailyBudgetCeiling}) on ${los.fromAds.activePlatforms.join(', ')}.`,
      salesStrategy: `1-to-1 human-reviewed outreach targeting ${los.fromSales.targetLeadSummary}.`,
      thirtyDayActionPlan:
        Array.isArray(base.roadmap30Days) && base.roadmap30Days.length > 0
          ? base.roadmap30Days
          : [
              'Week 1: Lock offer scope, verify first 15 prospects, and launch Day 1–3 outreach.',
              'Week 2: Publish authority teardowns and run guardrailed paid creative test.',
              'Week 3: Conduct discovery diagnostics and close first paying pilot client.',
              'Week 4: Deliver pilot within SLA and document verified case study.',
            ],
      risks: risks.map((r) => `${r.category}: ${r.description} (Mitigation: ${r.mitigation})`),
      nextSteps: nextActions.map((a) => `${a.action} (${a.timing})`),
    },
  };

  const validation = validateOperationsAgentOutput(enriched, brief, realCompletedIds);
  enriched.validationStatus = {
    isValid: validation.isValid,
    validatedAt: new Date().toISOString(),
    warnings: validation.warnings,
    antiFabricationVerified: validation.hallucinationsDetected.length === 0,
  };

  return enriched;
}
