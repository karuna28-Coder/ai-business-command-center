# Explicit Agent Orchestrator — Deep-Dive Learning Guide (Stage 2.2)

## 1. Architectural Purpose

In Stage 2.2, the AI Business Command Center upgrades its 8-agent sequential workflow from UI-coupled handler functions into an **explicit, stateful, deterministic Agent Orchestration Layer** (`/src/utils/agentOrchestrator.ts` and `/src/types.ts`).

The orchestrator governs the end-to-end lifecycle of all 8 specialized agents without replacing existing deterministic engines, approval gates, or Gemini fallbacks:

```text
Research → Product → Leads → Content → Ads → Sales → Operations → Quality & Feasibility Auditor
```

---

## 2. Explicit Workflow State (`AgentWorkflowState`)

Defined in `/src/types.ts` and initialized via `createInitialWorkflowState()` in `/src/utils/agentOrchestrator.ts`:

```ts
export type AgentWorkflowStatus =
  | 'IDLE'
  | 'RUNNING'
  | 'WAITING_FOR_APPROVAL'
  | 'APPROVED'
  | 'BLOCKED'
  | 'FAILED'
  | 'FALLBACK'
  | 'COMPLETED'
  | 'COMPLETED_WITH_FALLBACK';

export interface AgentWorkflowState {
  workflowId: string;
  currentAgent: AgentId | null;
  status: AgentWorkflowStatus;
  brief: BusinessBrief;
  outputs: AgentOutputs;
  approvedContext: Partial<AgentOutputs>;
  approvals: Record<AgentId, StageApproval>;
  leadsList: LeadItem[];
  tasks: CommandTask[];
  executionHistory: WorkflowExecutionHistoryEntry[];
  errors: Array<{
    agentId: AgentId;
    timestamp: string;
    failureMode: OrchestratorFailureMode;
    message: string;
    recoveredViaFallback: boolean;
  }>;
  startedAt: string;
  updatedAt: string;
}
```

### Why Separate `outputs` from `approvedContext`?
- `outputs` stores raw or normalized outputs produced by an agent while its approval status is still `pending`.
- `approvedContext` is deterministically computed by `buildApprovedContext(outputs, approvals)` and **only** contains outputs for stages where `approvals[stage].status === 'approved'`.
- Downstream agents only ever receive `approvedContext`, guaranteeing at both the client orchestrator level and the `/api/agent/:agentId` server route (`buildVerifiedApprovedContext()`) that unapproved outputs cannot leak into downstream prompts or deterministic engines.

---

## 3. Explicit Agent Node Contract (`AgentNode` & `AGENT_NODES`)

Every agent in the 8-agent system implements the `AgentNode` contract in `/src/utils/agentOrchestrator.ts`:

```ts
export interface AgentNode<TInput = any, TOutput = any> {
  agentId: AgentId;
  name: string;
  role: string;
  upstreamDependencies: AgentId[];
  downstreamDependents: AgentId[];
  requiresHumanApproval: boolean;
  prerequisiteSpec: AgentPrerequisiteSpec;
  checkPrerequisites: (state: AgentWorkflowState) => AgentPrerequisiteCheckResult;
  buildInput: (state: AgentWorkflowState, options?: {...}) => TInput;
  validateOutput: (rawOutput: any, state: AgentWorkflowState, options?: {...}) => {
    valid: boolean;
    errors: string[];
    normalizedOutput: TOutput;
  };
  runFallback: (state: AgentWorkflowState, options?: {...}) => TOutput;
  assignProvenance: (output: TOutput, provenance: DataProvenance, isFallback: boolean) => TOutput;
}
```

### How Each Node Validates & Normalizes Output
- **`research` / `product` / `leads` / `content` / `auditor`**: Validates required structural fields and applies deterministic cross-field normalization.
- **`ads`**: Delegates to `validateAdsAgentOutput()` and `normalizeAndEnrichAdsOutput()` in `/src/utils/adsEngine.ts`.
- **`sales`**: Delegates to `validateSalesAgentOutput()` and `normalizeAndEnrichSalesOutput()` in `/src/utils/salesEngine.ts`.
- **`operations`**: Delegates to `validateOperationsAgentOutput()` and `normalizeAndEnrichOperationsOutput()` in `/src/utils/operationsEngine.ts`.

---

## 4. Explicit Workflow Graph (`AGENT_WORKFLOW_GRAPH`)

Defined in `/src/utils/agentOrchestrator.ts`:

- **Entry Node**: `research`
- **Terminal Node**: `auditor`
- **Topological Order**: `['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor']`
- **Directed Edges**:
  1. `research → product`
  2. `product → leads`
  3. `leads → content`
  4. `content → ads`
  5. `ads → sales`
  6. `sales → operations`
  7. `operations → auditor`

---

## 5. Deterministic Prerequisite Matrix (`AGENT_PREREQUISITES`)

Checked via `checkAgentPrerequisites(agentId, state)` before any LLM call or fallback execution:

| Agent | Required Upstream Approvals | Required Upstream Outputs | Required Brief Fields |
| :--- | :--- | :--- | :--- |
| **`research`** | `[]` | `[]` | `brief.whatISell`, `brief.whoItIsFor` |
| **`product`** | `['research']` | `['research']` | `brief.whatISell`, `brief.whoItIsFor` |
| **`leads`** | `['research', 'product']` | `['research', 'product']` | `brief.whatISell`, `brief.whoItIsFor` |
| **`content`** | `['research', 'product', 'leads']` | `['research', 'product', 'leads']` | `brief.whatISell`, `brief.whoItIsFor` |
| **`ads`** | `['product', 'leads', 'content']` | `['product', 'leads', 'content']` | `brief.whatISell`, `brief.whoItIsFor` |
| **`sales`** | `['product', 'leads', 'content', 'ads']` | `['product', 'leads', 'content', 'ads']` | `brief.whatISell`, `brief.whoItIsFor` |
| **`operations`** | `['product', 'leads', 'content', 'ads', 'sales']` | `['product', 'leads', 'content', 'ads', 'sales']` | `brief.whatISell`, `brief.whoItIsFor` |
| **`auditor`** | `['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations']` | `['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations']` | `brief.whatISell`, `brief.whoItIsFor` |

If any check fails, the orchestrator immediately returns `status: 'BLOCKED'` and `failureMode: 'APPROVAL_GATE_BLOCKED'` or `'MISSING_PREREQUISITES'` without invoking Gemini.

---

## 6. Core Orchestrator Functions (`AgentOrchestrator`)

1. **`startWorkflow(options)`**
   - Starts execution at `AGENT_WORKFLOW_GRAPH.entryNode` (`research`).
2. **`determineNextAgent(state)`**
   - Inspects `STAGE_ORDER` in topological sequence.
   - If a stage has output and is `pending` approval, returns that stage (indicating a pause at the approval checkpoint).
   - Returns the first stage without output or with `rejected` status.
   - Returns `null` when all 8 stages through `auditor` are approved.
3. **`executeAgent(agentId, options)`**
   - Runs `checkPrerequisites(agentId)`.
   - Transitions state to `RUNNING`.
   - Calls the configured executor (either `/api/agent/:agentId` in browser runtime or a custom executor in unit tests).
   - Validates and normalizes the output through `node.validateOutput()`.
   - On any LLM failure (`RATE_LIMIT`, `TIMEOUT`, `NETWORK_ERROR`, `INVALID_RESPONSE`, `VALIDATION_ERROR`), classifies the failure via `classifyOrchestratorFailure()` and runs `node.runFallback()` (`generateFallbackAgentData()`), marking provenance as `'DETERMINISTIC FALLBACK'` and execution history status as `'COMPLETED_WITH_FALLBACK'`.
   - Sets stage approval to `'pending'` and transitions workflow status to `'WAITING_FOR_APPROVAL'`.
4. **`pauseForApproval(agentId)` & `approveStage(agentId, notes)`**
   - Records human sign-off on `agentId`, rebuilds `approvedContext`, and transitions status to `'APPROVED'` (or `'COMPLETED'` / `'COMPLETED_WITH_FALLBACK'` if `agentId === 'auditor'`).
5. **`resumeAfterApproval(options)`**
   - Determines the next unexecuted agent in `STAGE_ORDER`.
   - Verifies its prerequisites are now unlocked and executes it.
6. **`invalidateDownstream(editedAgent, reason)`**
   - Deterministically resets every stage after `editedAgent` in `STAGE_ORDER` back to `status: 'pending'`, marks `editedAgent` as `'rejected'`, preserves all upstream approvals prior to `editedAgent`, and rebuilds `approvedContext` so invalidated outputs are immediately purged from downstream context.

---

## 7. Execution History & Telemetry (`WorkflowExecutionHistoryEntry`)

Every agent execution appends an immutable audit record to `state.executionHistory`:

- `workflowId`: Unique identifier of the workflow session
- `agentId`: Which of the 8 agents ran
- `startedAt` / `completedAt`: ISO-8601 timestamps
- `duration`: Execution latency in milliseconds
- `status`: `'COMPLETED' | 'COMPLETED_WITH_FALLBACK' | 'BLOCKED' | 'FAILED'`
- `modelUsed`: e.g., `'gemini-2.5-flash'` or `'deterministic-fallback-engine'`
- `provenance`: `'AI GENERATED' | 'DETERMINISTIC FALLBACK' | ...`
- `fallbackTriggered`: Boolean flag
- `failureMode`: Optional classified failure reason (`'RATE_LIMIT'`, `'TIMEOUT'`, etc.)
- `inputSummary` / `outputSummary`: Concise human-readable summaries (never logs API keys or secrets)

---

## 8. Running the 18-Point Orchestrator Test Suite

Run the full validation suite via:

```bash
npx tsx tests/workflow_test.ts
```

`testAgentOrchestrator18PointSuite()` in `/tests/workflow_test.ts` deterministically verifies all 18 orchestration invariants without requiring live network calls.
