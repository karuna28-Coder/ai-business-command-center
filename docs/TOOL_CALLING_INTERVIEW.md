# Production-Grade Tool Calling Architecture — AI/ML Systems Interview Guide (Stage 2.4)

## 1. 60-Second Architecture Pitch

> "In our 8-agent AI Business Command Center, we never let the LLM perform KPI math, evaluate state machines, or execute unchecked side effects. Instead, I built a strongly-typed Tool Registry and Tool Execution Engine (`agentTools.ts`) with 13 deterministic tools governed by per-agent ACLs (`AGENT_ALLOWED_TOOLS`) and strict Zod input/output schemas. Before an agent synthesizes strategy, the orchestrator runs its permitted deterministic tools—computing verified Ads ROAS/CPA, CRM pipeline metrics, Sales readiness states, and operational blockers with zero-division guards and demo-data isolation—and logs every tool invocation in the workflow execution history."

---

## 2. Top 15 Interview Questions & Answers

### Q1: Why shouldn't an LLM calculate metrics like CTR, CPC, Conversion Rate, or Pipeline Value directly in its JSON response?
**Answer**: LLMs are probabilistic next-token predictors, not deterministic calculators. They can hallucinate ratios, divide by zero, conflate demo data with real CRM records, or round inconsistently. By delegating all KPI math to deterministic tools (`calculate_ads_metrics`, `calculate_sales_pipeline_metrics`, `calculate_operations_metrics`), we guarantee 100% mathematical accuracy, zero-division protection (`INSUFFICIENT_DATA` / `N/A`), and strict provenance tagging.

### Q2: How do you prevent an agent from calling a tool it shouldn't have access to?
**Answer**: Every `ToolDefinition` declares `allowedAgents: AgentId[]`, and `AGENT_ALLOWED_TOOLS` maps each of the 8 agents to its exact least-privilege tool list. In Stage 3 of `executeToolCall()`, `canAgentCallTool(agentId, toolName)` checks both lists before arguments are even parsed. For example, if `research` or `content` tries to call `calculate_ads_metrics`, `executeToolCall()` immediately rejects the request with `status: 'ERROR'` and `errorCode: 'UNAUTHORIZED_TOOL'`.

### Q3: What happens if an LLM hallucinates a tool name (e.g., `send_autonomous_cold_emails`)?
**Answer**: In Stage 2 of `executeToolCall()`, `isKnownToolName(toolName)` checks the request against `TOOL_REGISTRY`. Because `send_autonomous_cold_emails` is not registered, it returns a structured `ToolCallResult` with `errorCode: 'UNKNOWN_TOOL'`, logs the rejected call in `toolExecutionLog`, and appends a warning to workflow state without crashing.

### Q4: How do you validate tool arguments and tool outputs at runtime?
**Answer**: Every tool in `TOOL_REGISTRY` defines both a strict Zod `inputSchema` (`.strict()`) and a Zod `outputSchema`.
- Before `tool.execute()` runs, `tool.inputSchema.safeParse(request.arguments)` validates the arguments. Negative numbers, `NaN`, wrong types, or unexpected keys fail with `errorCode: 'INVALID_TOOL_ARGUMENTS'` and field-level `validationErrors`.
- After `tool.execute()` completes, `tool.outputSchema.safeParse(rawOutput)` validates the return payload (`errorCode: 'INVALID_TOOL_OUTPUT'` on mismatch).

### Q5: Why validate a tool's output if the tool itself is deterministic TypeScript code?
**Answer**: Validating tool outputs (`outputSchema`) enforces a hard contract boundary between the tool layer and the agent orchestration state. If a downstream utility is refactored or receives unexpected upstream data that produces `NaN` or `undefined`, the `outputSchema` catches it at the tool boundary before it can pollute the prompt or workflow state.

### Q6: How do you handle tools that propose state changes vs. read-only tools?
**Answer**: Every tool explicitly declares `sideEffects: 'READ_ONLY' | 'INTERNAL_STATE_PROPOSAL'` and `requiresApproval: boolean`. All 12 calculation/inspection tools are `READ_ONLY` (`requiresApproval: false`). The state-proposal tool (`propose_stage_approval_transition`) has `sideEffects: 'INTERNAL_STATE_PROPOSAL'` and `requiresApproval: true`. If invoked without `context.humanApprovalGranted === true`, `executeToolCall()` blocks it with `errorCode: 'APPROVAL_REQUIRED'`.

### Q7: Why are external side-effect tools (sending emails, charging ad accounts, mutating external CRMs) excluded?
**Answer**: In a commercial AI operating system, autonomous external actions create severe financial and reputational risk (e.g., spamming real prospects with unreviewed copy or spending real ad budget). Our architecture enforces human-in-the-loop approval gates at every stage and restricts tools to deterministic read-only computation and human-gated internal proposals.

### Q8: How does the tool layer prevent DEMO DATA from polluting real business metrics?
**Answer**: Tools like `calculate_sales_pipeline_metrics` and `calculate_operations_metrics` default to `includeDemo: false`. They filter out any record where `isDemo === true` or `provenance === 'DEMO DATA'` before computing conversion rates, pipeline value, or task completion velocity.

### Q9: How does `evaluate_task_state_and_priority` prevent fabricated task completions?
**Answer**: Even if an LLM proposes a task with `state: "COMPLETED"`, `evaluate_task_state_and_priority` passes `allowCompletedFromRealRecord: false` unless backed by a verified completion timestamp (`completedAt`). It downgrades unverified `COMPLETED` tasks to `READY` or `BLOCKED` and sets `wasDowngradedFromCompleted: true`.

### Q10: How is tool execution observability structured for debugging and audits?
**Answer**: Every tool call produces a `ToolExecutionLogEntry` containing `callId`, `workflowId`, `agentId`, `toolName`, `argumentsSummary`, `resultSummary`, `status`, `errorCode`, `provenance`, `startedAt`, `completedAt`, and `durationMs`. These logs are attached to both `WorkflowExecutionHistoryEntry.toolCalls` (per agent run) and `AgentWorkflowState.toolExecutionLog` (workflow-wide).
