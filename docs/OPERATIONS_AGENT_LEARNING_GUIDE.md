# AI Operations & Execution Agent — Technical Learning Guide

## 1. Architectural Overview

The **Operations Agent** (Stage 7 of the 8-Agent AI Business Command Center) serves as the deterministic execution orchestrator that synthesizes approved upstream outputs from **Product**, **Leads**, **Content**, **Ads**, and **Sales** into an actionable, anti-fabrication **Operational Execution Package** and **12-Section Final Business Plan**, while preparing the downstream handoff to the **Quality & Feasibility Auditor** (Stage 8).

### Core Implementation Files
- **Type Definitions (`src/types.ts`)**: Defines `OperationsOutput`, `OperationsProvenance`, `OperationsTaskState`, `OperationsPriorityLevel`, `OperationsTaskItem`, `OperationsBlockerItem`, `OperationsCalculatedMetrics`, `OperationsUpstreamLineOfSight`, and `OperationsDownstreamHandoff`.
- **Operations Engine (`src/utils/operationsEngine.ts`)**: Implements deterministic task state evaluation, priority level assignment, blocker detection, operational metrics calculation, anti-fabrication validation, failure classification, approval gate verification, and cross-agent handoff synthesis.
- **Backend Route & Guardrails (`server.ts` & `serverFallback.ts`)**: Enforces the full upstream approval chain (`Product -> Leads -> Content -> Ads -> Sales -> Operations`), executes Gemini structured generation, validates responses for hallucinations, and falls back deterministically on API errors.
- **Interactive UI (`src/components/OperationsView.tsx`)**: Renders all 14 structured sections, deterministic metrics bar, interactive task state/priority selectors, blocker alerts, and cross-agent line of sight.

---

## 2. The 14 Required Structured Output Sections

Every Operations Agent payload is validated by `validateOperationsAgentOutput()` to ensure the presence and schema compliance of all 14 structured fields:

1. **`operationalPlan`** (`OperationsPlanOverview`): Mission statement, sprint horizon, weekly capacity hours, budget constraint, primary bottleneck, execution mode (`SOLO_FOUNDER_SPRINT` | `LEAN_TEAM_SPRINT` | `NEEDS_VERIFICATION`), and provenance.
2. **`tasks`** (`OperationsTaskItem[]`): Structured task items containing `taskId`, `title`, `description`, `sourceStage`, `state`, `priority`, `owner`, `ownerRole`, `dependsOn`, `deadline`, `estimatedMinutes`, `blockerReason`, and `provenance`.
3. **`taskOwners`** (`OperationsTaskOwnerEntry[]`): Verified human owner records (strictly mapped to the real founder/user from the Business Brief—never fictitious employees) with allocated weekly hours.
4. **`priorities`** (`OperationsPriorityAllocation[]`): Breakdown of `CRITICAL`, `HIGH`, `MEDIUM`, and `LOW` SLA windows, task IDs, and rationale.
5. **`dependencies`** (`OperationsDependencyEdge[]`): Directed dependency edges (`fromTaskId -> toTaskId`) with `HARD_PREREQUISITE`, `APPROVAL_GATE`, or `RESOURCE_DEPENDENCY` types and real-time `isSatisfied` status.
6. **`deadlines`** (`OperationsDeadlineEntry[]`): Task-by-task due windows, optional ISO dates (`dueDateIso`), `isOverdue` boolean evaluation, and verification status (`VERIFIED` | `ESTIMATE` | `NEEDS VERIFICATION`).
7. **`requiredResources`** (`OperationsRequiredResource[]`): Categorized resource allocations (`TIME`, `BUDGET`, `TOOLING`, `ASSET`, `ACCESS`) with availability status.
8. **`processSteps`** (`OperationsProcessStep[]`): End-to-end 5-phase operational workflow linking input requirements, execution actions, and quality gates.
9. **`risks`** (`OperationsRiskItem[]`): Categorized operational risks (`CAPACITY`, `SCOPE_CREEP`, `DEPENDENCY`, `BUDGET`, `QUALITY`, `COMPLIANCE`) with severity, trigger indicators, and mitigations.
10. **`blockers`** (`OperationsBlockerItem[]`): Deterministically detected operational blockers with `blockerType`, `affectedTaskIds`, `severity`, `isCritical`, and `resolutionAction`.
11. **`assumptions`** (`OperationsAssumptionItem[]`): Explicit operational hypotheses tagged with `impactIfWrong` and `verificationMethod`.
12. **`evidence`** (`OperationsEvidenceItem[]`): Grounded claims traced directly to upstream agents (`Product`, `Leads`, `Content`, `Ads`, `Sales`, `Brief`).
13. **`kpis`** (`OperationsKpiItem[]`): Operational performance indicators across `ACQUISITION`, `CONVERSION`, `DELIVERY`, `QUALITY`, and `VELOCITY`.
14. **`nextActions`** (`OperationsNextActionItem[]`): Immediate founder actions ordered by priority and linked to task IDs and prerequisites.

---

## 3. Deterministic State Machines & Evaluators

### 3.1 Task State Machine (`determineTaskState`)
Valid states (`VALID_OPERATIONS_TASK_STATES`):
- `BACKLOG`
- `READY`
- `IN PROGRESS`
- `BLOCKED`
- `COMPLETED`
- `CANCELLED`

**Transition Rules**:
- A task is only evaluated as `COMPLETED` if `allowCompletedFromRealRecord` is true or `completedAt` is verified by a real user action. Unverified LLM claims of `COMPLETED` tasks are rejected.
- If `upstreamStageApproved === false`, or `blockerReason` is non-empty, or a prerequisite task in `dependsOn` is `BLOCKED`, the task deterministically transitions to `BLOCKED`.
- If prerequisite tasks in `dependsOn` are not yet `COMPLETED`, the task defaults to `BACKLOG` unless explicitly started.

### 3.2 Priority Level Evaluator (`determineTaskPriority`)
Valid priority levels (`VALID_OPERATIONS_PRIORITIES`):
- `CRITICAL`: Blocker resolution, Day 1 offer lock, lead verification, and immediate SLA tasks.
- `HIGH`: Core revenue outreach, discovery calls, and Day 1 organic authority publishing.
- `MEDIUM`: Paid ad test configuration, follow-up sequences, and weekly retrospectives.
- `LOW`: Secondary polish and non-blocking backlog items.

### 3.3 Deterministic Blocker Detection (`detectOperationalBlockers`)
Inspects four operational layers:
1. **Missing Upstream Stage Approvals (`MISSING_APPROVAL`)**: Emits a `CRITICAL` blocker if any of `Product`, `Leads`, `Content`, `Ads`, or `Sales` is not approved.
2. **Task-Level & Dependency Blockers (`UNMET_DEPENDENCY`)**: Emits blockers for any task in `BLOCKED` state or any task whose `dependsOn` prerequisite is `BLOCKED`.
3. **Sales Readiness Blockers (`INSUFFICIENT_DATA`)**: Emits a `CRITICAL` blocker if `approvedContext.sales.salesReadiness !== 'READY'`, preventing premature outbound messaging until lead data is verified.
4. **Bandwidth Guardrails (`RESOURCE_CONSTRAINT`)**: Tracks founder weekly hour constraints from `brief.budgetAndTime`.

---

## 4. Deterministic Operational Metrics (`calculateOperationsMetrics`)

Calculated strictly from non-demo task and blocker records (unless `includeDemo: true` is passed):
- **`totalTasks`**: Count of non-demo tasks.
- **`completedTasks`**: Count of tasks with `state === 'COMPLETED'`.
- **`pendingTasks`**: Count of tasks in `BACKLOG`, `READY`, or `IN PROGRESS`.
- **`blockedTasks`**: Count of tasks with `state === 'BLOCKED'`.
- **`completionRate`**: `Number(((completedTasks / (totalTasks - cancelledTasks)) * 100).toFixed(2))` (returns `null` / `'N/A'` if denominator is `0`).
- **`overdueTasks`**: Count of non-completed, non-cancelled tasks with an ISO date deadline (`YYYY-MM-DD`) strictly earlier than `referenceDateIso`.
- **`criticalBlockers`**: Count of blockers where `isCritical === true` or `severity === 'CRITICAL'`.
- **`executionVelocity`**: `Number((completedTasks / sprintDaysElapsed).toFixed(2))` tasks/day.
- **Insufficient Data Guard**: When `filteredTasks.length === 0`, returns `hasSufficientData: false`, `status: 'INSUFFICIENT_DATA'`, and `'N/A'` across all `display` fields.

---

## 5. Approval Gates, Provenance & Anti-Fabrication

- **Sequential Approval Gate (`verifyOperationsApprovalGate`)**: Enforces `Product approved -> Leads approved -> Content approved -> Ads approved -> Sales approved -> Operations -> Auditor`. Both `/api/agent/run` in `server.ts` and `runAgent()` in `src/App.tsx` block execution if any upstream stage is unapproved.
- **Canonical Provenance (`VALID_OPERATIONS_PROVENANCES`)**: `USER PROVIDED`, `AI GENERATED`, `VERIFIED`, `NEEDS VERIFICATION`, `ESTIMATE`, `REAL CRM DATA`, `DEMO DATA`, `DETERMINISTIC FALLBACK`.
- **Anti-Fabrication (`detectHallucinatedOperationsClaims`)**: Scans raw model outputs and rejects fabricated `COMPLETED` tasks, invented human employee names, or fake operational/revenue outcomes.
