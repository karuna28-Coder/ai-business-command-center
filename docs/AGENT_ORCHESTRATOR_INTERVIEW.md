# Explicit Agent Orchestrator — AI/ML Systems Interview Guide (Stage 2.2)

## 1. 60-Second Architecture Pitch

> "Rather than chaining LLM prompts implicitly inside React button handlers or letting agents call each other ad-hoc, I architected a deterministic, stateful **Agent Orchestration Layer** (`AgentOrchestrator` in `/src/utils/agentOrchestrator.ts`).
>
> The orchestrator models our 8-agent business workflow (`Research → Product → Leads → Content → Ads → Sales → Operations → Auditor`) as an explicit Directed Acyclic Graph (`AGENT_WORKFLOW_GRAPH`) over a centralized state container (`AgentWorkflowState`).
>
> Every agent implements a uniform `AgentNode` contract with five deterministic lifecycle hooks: `checkPrerequisites`, `buildInput`, `validateOutput`, `runFallback`, and `assignProvenance`. After any agent finishes, the state machine transitions to `WAITING_FOR_APPROVAL`, isolating raw outputs in `state.outputs` and only promoting them into `state.approvedContext` once a human approves the stage. If a founder revises an earlier stage like Product, `invalidateDownstream()` deterministically resets all downstream approvals (`Leads` through `Auditor`) and purges their context so downstream agents never act on stale upstream strategy."

---

## 2. Top 12 Deep-Dive Interview Questions & Answers

### Q1: Why did you build an explicit custom orchestrator instead of calling agents directly from React state or using a heavyweight framework?
- **Answer**: Calling agents directly from UI components couples business dependency rules to view rendering and makes headless testing impossible. Conversely, heavyweight agent frameworks often obscure prompt construction and deterministic validation behind opaque abstractions. By building `AgentOrchestrator` as a pure TypeScript state machine with injectable executors (`OrchestratorExecutor`), the exact same orchestration graph runs in the React client, enforces server-side context verification in `/server.ts`, and executes 18 deterministic unit tests in milliseconds in `/tests/workflow_test.ts`.

### Q2: How do you prevent unapproved or hallucinated upstream outputs from contaminating downstream agents?
- **Answer**: `AgentWorkflowState` strictly separates `outputs` (pending stage outputs) from `approvedContext` (verified upstream context). `buildApprovedContext(outputs, approvals)` iterates over `STAGE_ORDER` and only copies `outputs[stage]` into `approvedContext[stage]` when `approvals[stage].status === 'approved'`. Furthermore, `/server.ts` invokes `buildVerifiedApprovedContext()` on every request so even a crafted API call cannot pass unapproved upstream data to a downstream agent.

### Q3: Walk through what happens when a user clicks "Run Business Team" from a fresh brief.
- **Answer**:
  1. `startWorkflow()` invokes `executeAgent('research')`.
  2. `checkAgentPrerequisites('research', state)` verifies `brief.whatISell` and `brief.whoItIsFor` are non-empty.
  3. The orchestrator transitions to `RUNNING`, records `startedAt`, and invokes the executor for `research`.
  4. Raw output is validated and normalized via `AGENT_NODES.research.validateOutput()`, tagged with provenance (`AI GENERATED` or `DETERMINISTIC FALLBACK`), and stored in `state.outputs.research`.
  5. A `WorkflowExecutionHistoryEntry` is appended to `state.executionHistory`.
  6. Because `requiresHumanApproval` is `true`, the orchestrator calls `pauseForApproval('research')`, setting `approvals.research.status = 'pending'` and `state.status = 'WAITING_FOR_APPROVAL'`.
  7. Downstream agents (`product` through `auditor`) remain deterministically blocked until `approveStage('research')` is called, followed by `resumeAfterApproval()`.

### Q4: Why does the Operations Agent require five explicit upstream approvals (`product`, `leads`, `content`, `ads`, `sales`) instead of just `sales`?
- **Answer**: In a sequential pipeline where someone might inspect or restore partial state, checking only the immediate predecessor (`sales`) is insufficient if an earlier stage (`product` or `content`) was edited or left pending. `AGENT_PREREQUISITES.operations` explicitly requires both `requiredUpstreamApprovals: ['product', 'leads', 'content', 'ads', 'sales']` and `requiredUpstreamOutputs: ['product', 'leads', 'content', 'ads', 'sales']` so Operations can synthesize a unified 30-day execution plan across all five functional domains.

### Q5: How does cascading invalidation (`invalidateDownstream`) work when a user revises an earlier stage?
- **Answer**: When a user requests a revision on `editedAgent` (e.g., `product`), `invalidateDownstream('product', reason)` locates `product` at index `1` of `STAGE_ORDER`. It preserves index `0` (`research` remains `approved`), sets `approvals.product.status = 'rejected'` with the revision notes, and loops over indices `2..7` (`leads`, `content`, `ads`, `sales`, `operations`, `auditor`), resetting their approval statuses to `'pending'`. Finally, it recomputes `approvedContext` so only `research` remains in `approvedContext`.

### Q6: How does the orchestrator handle Gemini API failures (429 rate limits, network timeouts, malformed JSON, or schema validation errors)?
- **Answer**: `executeAgent()` wraps executor invocation and output validation in a structured recovery pipeline:
  1. Any thrown error or failed `node.validateOutput()` check is classified into an explicit `OrchestratorFailureMode` (`RATE_LIMIT`, `TIMEOUT`, `NETWORK_ERROR`, `INVALID_RESPONSE`, `VALIDATION_ERROR`, `INSUFFICIENT_DATA`).
  2. The error is logged to `state.errors`.
  3. The orchestrator invokes `node.runFallback(state, options)`, which runs the deterministic fallback engine (`generateFallbackAgentData`) and passes the fallback payload through the agent's deterministic normalizer (`normalizeAndEnrichAdsOutput`, `normalizeAndEnrichSalesOutput`, `normalizeAndEnrichOperationsOutput`).
  4. Provenance is stamped as `'DETERMINISTIC FALLBACK'`, the execution history entry records `status: 'COMPLETED_WITH_FALLBACK'`, and the workflow pauses normally at `WAITING_FOR_APPROVAL` so the user is never stuck on a broken screen.

### Q7: What is stored in `executionHistory` and why is it important for production AI governance?
- **Answer**: Every agent run records a `WorkflowExecutionHistoryEntry` containing `workflowId`, `agentId`, `startedAt`, `completedAt`, `duration`, `status`, `modelUsed`, `provenance`, `fallbackTriggered`, `failureMode`, `inputSummary`, and `outputSummary`. It deliberately excludes API keys or raw PII while giving engineers and auditors a complete trace of latency, fallback frequency, and model provenance across the 8-agent DAG.

### Q8: How do you test an 8-agent orchestrator deterministically without flaky LLM calls?
- **Answer**: `AgentOrchestrator` accepts an injectable `OrchestratorExecutor` in its constructor. In `/tests/workflow_test.ts` (`testAgentOrchestrator18PointSuite`), we inject both a deterministic success executor and a simulated `429 RESOURCE_EXHAUSTED` failure executor to test all 18 orchestration invariants—including topological ordering, prerequisite blocking for every stage, pause-for-approval, resume-after-approval, rate-limit fallback recovery, execution history telemetry, and cascading invalidation from both `product` and `research`.
