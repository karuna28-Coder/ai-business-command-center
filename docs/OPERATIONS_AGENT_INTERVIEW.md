# AI Operations & Execution Agent — 20 Technical Interview Questions & Answers

### 1. What is the primary architectural role of the Operations Agent in the 8-Agent AI Business Command Center?
**Answer:** The Operations Agent (Stage 7) is the execution synthesis engine. It consumes approved outputs from `Product`, `Leads`, `Content`, `Ads`, and `Sales` (`upstreamLineOfSight`), converts strategic outputs into a 14-section operational execution plan with deterministic task states, priorities, dependencies, blockers, and metrics, and produces a structured `downstreamHandoff.forAuditor` for the Quality & Feasibility Auditor (Stage 8).

---

### 2. What are the 14 required structured sections validated in `OperationsOutput`?
**Answer:** `validateOperationsAgentOutput()` in `src/utils/operationsEngine.ts` enforces the presence of:
1. `operationalPlan` (object)
2. `tasks` (array)
3. `taskOwners` (array)
4. `priorities` (array)
5. `dependencies` (array)
6. `deadlines` (array)
7. `requiredResources` (array)
8. `processSteps` (array)
9. `risks` (array)
10. `blockers` (array)
11. `assumptions` (array)
12. `evidence` (array)
13. `kpis` (array)
14. `nextActions` (array)

---

### 3. How does the deterministic task state machine (`determineTaskState`) work?
**Answer:** `determineTaskState()` evaluates every task into one of 6 canonical states (`BACKLOG`, `READY`, `IN PROGRESS`, `BLOCKED`, `COMPLETED`, `CANCELLED`). It checks `CANCELLED` first, then only allows `COMPLETED` if backed by a verified user completion record (`allowCompletedFromRealRecord` or `completedAt`). Next, if the upstream stage is unapproved, if `blockerReason` is set, or if a prerequisite task in `dependsOn` is `BLOCKED`, it forces the state to `BLOCKED`. Otherwise, it resolves `IN PROGRESS`, `BACKLOG` (if prerequisites are still pending), or `READY`.

---

### 4. How does the Operations Agent prevent the LLM from fabricating completed tasks?
**Answer:** In `detectHallucinatedOperationsClaims()`, every task in the raw Gemini output is inspected. If any task has `state === 'COMPLETED'` when its `taskId` is not present in `realCompletedTaskIds` (derived from real user task board completions), the validator flags a hallucination error, rejects the raw LLM response, and triggers deterministic fallback recovery where new tasks start in `READY`, `BACKLOG`, or `BLOCKED`.

---

### 5. How does the Operations Agent prevent fabricated employees and fake task owners?
**Answer:** `detectHallucinatedOperationsClaims()` inspects `raw.taskOwners` and `raw.tasks`. If an owner has `isVerifiedHuman: true` but the name does not match the real founder (`brief.userName`), `Founder`, `User`, `Unassigned`, or an explicit agent role, it flags a fabricated employee violation. Furthermore, `normalizeAndEnrichOperationsOutput()` sanitizes task owners to the verified founder identity.

---

### 6. What are the 4 deterministic priority levels and how are they assigned?
**Answer:** `VALID_OPERATIONS_PRIORITIES` defines `CRITICAL`, `HIGH`, `MEDIUM`, and `LOW`. `determineTaskPriority()` preserves valid priority enums or deterministically classifies tasks based on blocker state, stage origin (`Product`, `Leads`, `Sales`, `Content`, `Ads`), and urgency keywords (e.g., Day 1 prerequisites and SLA items become `CRITICAL`).

---

### 7. How does `detectOperationalBlockers()` deterministically identify blockers?
**Answer:** It evaluates four sources:
1. **Unapproved Upstream Stages (`MISSING_APPROVAL`)**: Checks whether `Product`, `Leads`, `Content`, `Ads`, and `Sales` are approved.
2. **Explicit Task & Dependency Blockers (`UNMET_DEPENDENCY`)**: Identifies tasks with `state === 'BLOCKED'`, `blockerReason`, or blocked `dependsOn` prerequisites.
3. **Sales Readiness Gate (`INSUFFICIENT_DATA`)**: Detects when `approvedContext.sales.salesReadiness !== 'READY'`, blocking outbound sales tasks until lead verification completes.
4. **Founder Bandwidth Guardrails (`RESOURCE_CONSTRAINT`)**: Ensures weekly hours from `brief.budgetAndTime` are respected.

---

### 8. How are the 8 deterministic operational metrics calculated in `calculateOperationsMetrics()`?
**Answer:** From non-demo tasks and blockers:
- `totalTasks`: `filteredTasks.length`
- `completedTasks`: count where `state === 'COMPLETED'`
- `pendingTasks`: count where `state` is `BACKLOG`, `READY`, or `IN PROGRESS`
- `blockedTasks`: count where `state === 'BLOCKED'`
- `completionRate`: `(completedTasks / (totalTasks - cancelledTasks)) * 100`
- `overdueTasks`: count of non-completed, non-cancelled tasks whose ISO `deadline` (`YYYY-MM-DD`) is `< referenceDateIso`
- `criticalBlockers`: count of blockers with `isCritical === true` or `severity === 'CRITICAL'`
- `executionVelocity`: `completedTasks / sprintDaysElapsed`

---

### 9. How does `calculateOperationsMetrics()` handle zero-division and insufficient data cases?
**Answer:** When `filteredTasks.length === 0` (e.g., empty task list or only demo tasks when `includeDemo` is false), `calculateOperationsMetrics()` immediately returns `hasSufficientData: false`, `status: 'INSUFFICIENT_DATA'`, `completionRate: null`, `executionVelocity: null`, and `'N/A'` for all 8 display strings. Additionally, if all tasks are `CANCELLED` (`activeDenominator === 0`), `completionRate` safely evaluates to `null` (`'N/A'`) rather than `NaN` or `Infinity`.

---

### 10. How is demo data isolated from real operational metrics?
**Answer:** Every demo task is tagged with `isDemo: true` and `provenance: 'DEMO DATA'`. By default, `calculateOperationsMetrics()` filters out any task where `t.isDemo` is truthy or `t.provenance === 'DEMO DATA'`, preventing demo scenarios from polluting real workspace operational KPIs unless `options.includeDemo` is explicitly enabled.

---

### 11. How is the sequential approval gate enforced before Operations can execute?
**Answer:** Both `verifyOperationsApprovalGate()` in `src/utils/operationsEngine.ts`, `runAgent()` in `src/App.tsx`, and `/api/agent/run` in `server.ts` verify that `product`, `leads`, `content`, `ads`, and `sales` are all in `'approved'` status. If any upstream stage is unapproved, `/api/agent/run` returns HTTP `400` with the exact list of missing upstream approvals, and the UI displays an approval gate lock banner.

---

### 12. How does the `Product -> Operations` handoff work?
**Answer:** `buildOperationsCrossAgentHandoffs()` extracts `recommendedOffer.name`, `targetPriceRange`, `whatsIncluded` (`deliveryScope`), and `handoffs.forOperations.fulfillmentChecklist` from `approvedContext.product` into `upstreamLineOfSight.fromProduct`, and seeds `OPS-TASK-01` (`Lock Offer Scope & Pre-Flight Fulfillment Checklist`).

---

### 13. How does the `Leads -> Operations` handoff work?
**Answer:** It extracts `icpSummary`, `verifiedLeadsCount`, `sourcingChannels`, and `outreachReadyCount` from `approvedContext.leads` into `upstreamLineOfSight.fromLeads`, grounding `OPS-TASK-02` (`Verify Top Prospect Profiles & Contact Channels in Leads Sheet`) and the CRM tooling resource allocation.

---

### 14. How does the `Content -> Operations` handoff work?
**Answer:** It extracts `editorialPillars`, `scheduledAssetsCount` from `sevenDayPlan`, and `leadMagnet.title` from `approvedContext.content` into `upstreamLineOfSight.fromContent`, grounding `OPS-TASK-04` (`Publish Day 1 Organic Authority Post & Prepare Lead Magnet`).

---

### 15. How does the `Ads -> Operations` handoff work?
**Answer:** It extracts `activePlatforms`, `dailyBudgetCeiling`, `winningAngles`, and stop-loss/scale `campaignGuardrails` from `approvedContext.ads` into `upstreamLineOfSight.fromAds`, grounding `OPS-TASK-05` (`Configure Controlled Ad Test`) and budget risk mitigations.

---

### 16. How does the `Sales -> Operations` handoff work?
**Answer:** It consumes `approvedContext.sales.downstreamHandoff.forOperations` (including `targetLeadSummary`, `activeDealStage`, `salesReadiness`, `followUpState`, `immediateSalesTasks`, and `cadenceAndSlaRules`). If `salesReadiness !== 'READY'`, Operations automatically marks outbound Sales tasks (`OPS-TASK-03`, `OPS-TASK-06`) as `BLOCKED` and creates a `CRITICAL` blocker (`BLK-SALES-READINESS`).

---

### 17. What are the 8 canonical provenance values supported by the Operations Agent?
**Answer:** `VALID_OPERATIONS_PROVENANCES` in `src/utils/operationsEngine.ts` defines:
1. `USER PROVIDED`
2. `AI GENERATED`
3. `VERIFIED`
4. `NEEDS VERIFICATION`
5. `ESTIMATE`
6. `REAL CRM DATA`
7. `DEMO DATA`
8. `DETERMINISTIC FALLBACK`

---

### 18. How does `classifyOperationsFailure()` categorize runtime and validation failures?
**Answer:** It maps errors into 6 canonical `OperationsFailureMode` values:
- `RATE_LIMIT`: HTTP 429, `RESOURCE_EXHAUSTED`, or quota errors.
- `TIMEOUT`: `DEADLINE_EXCEEDED`, `ETIMEDOUT`, or 504 timeouts.
- `NETWORK_ERROR`: `ECONNREFUSED`, `ECONNRESET`, or `fetch failed`.
- `INSUFFICIENT_DATA`: Missing or unapproved upstream context errors.
- `VALIDATION_FAILURE`: Missing required sections or anti-fabrication violations.
- `INVALID_RESPONSE`: Malformed or non-object JSON output.

---

### 19. How does deterministic fallback recovery preserve backward compatibility while satisfying the new 14-section schema?
**Answer:** In `serverFallback.ts`, `generateFallbackAgentData("operations", ...)` constructs the complete legacy manager payload (`statusBoard`, `weeklyActionPlan`, `importantNow`, `niceToHave`, `topFiveTasks`, `finalBusinessPlan`, `dailyChecklist`, `oneMetricThatMatters`, `whenToStopOrPivot`) and passes it into `normalizeAndEnrichOperationsOutput()`, which attaches all 14 structured sections, provenance maps, handoffs, and deterministic metrics without losing a single legacy field.

---

### 20. How can the user interactively update task states and priorities in `OperationsView.tsx`?
**Answer:** `OperationsView.tsx` renders interactive `<select>` controls bound to `handleTaskStateChange()` and `handleTaskPriorityChange()`. When a user updates a task's state (e.g., marking a task `COMPLETED` after executing it), the handler sets `completedAt`, tags the task provenance as `'USER PROVIDED'`, clears `isDemo`, recomputes `deterministicMetrics` via `calculateOperationsMetrics()`, and persists the updated `OperationsOutput` via `onUpdateOutput`.
