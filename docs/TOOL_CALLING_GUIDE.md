# Production-Grade Tool Calling Architecture — Deep-Dive Guide (Stage 2.4)

## 1. Architectural Purpose

Large Language Models excel at strategic synthesis, positioning, and structured reasoning, but they should **never** be trusted to:
1. Perform financial, campaign, or operational math (CTR, CPC, CPL, CPA, ROAS, conversion rates, velocity).
2. Evaluate deterministic state machines (Sales Readiness, Deal Stage, Follow-Up State, Task State, Priority Level).
3. Bypass human approval gates or inspect unapproved upstream stage outputs.
4. Execute autonomous external side effects (sending real emails, charging ad cards, mutating external CRMs).

Stage 2.4 introduces a **Safe, Explicit, Deterministic Tool Calling Architecture** (`/src/utils/agentTools.ts` and `/src/utils/toolRegistry.ts`) integrated directly into `AgentOrchestrator` (`/src/utils/agentOrchestrator.ts`) and the Express backend (`/server.ts`).

---

## 2. Core Contracts (`ToolDefinition`, `ToolCallRequest`, `ToolCallResult`)

Every registered tool implements the `ToolDefinition<TInput, TOutput>` contract:

```ts
export interface ToolDefinition<TInput = any, TOutput = any> {
  name: ToolName;
  description: string;
  allowedAgents: AgentId[];
  inputSchema: z.ZodType<TInput>;
  outputSchema: z.ZodType<TOutput>;
  execute: (input: TInput, context?: ToolExecutionContext) => Promise<TOutput> | TOutput;
  sideEffects: 'READ_ONLY' | 'INTERNAL_STATE_PROPOSAL';
  requiresApproval: boolean;
}
```

### 7-Stage Execution Safety Pipeline (`executeToolCall`)
Every tool invocation passes through 7 deterministic verification stages:
1. **Agent Identity Verification (`UNKNOWN_AGENT`)**: Verifies `request.agentId` belongs to the 8 canonical agents (`research` through `auditor`).
2. **Tool Registry Lookup (`UNKNOWN_TOOL`)**: Verifies `request.toolName` exists in `TOOL_REGISTRY`. Hallucinated tool names (e.g., `send_autonomous_cold_emails`) are immediately blocked.
3. **Agent-to-Tool Permission Boundary (`UNAUTHORIZED_TOOL`)**: Verifies both `tool.allowedAgents.includes(agentId)` and `AGENT_ALLOWED_TOOLS[agentId].includes(toolName)`. Least-privilege access is enforced per agent.
4. **Human Approval Gate Check (`APPROVAL_REQUIRED`)**: Tools with `requiresApproval: true` (such as `propose_stage_approval_transition`) are blocked unless `context.humanApprovalGranted === true`.
5. **Runtime Zod Input Validation (`INVALID_TOOL_ARGUMENTS`)**: Validates `request.arguments` against `tool.inputSchema` (using `.strict()` schemas and finite non-negative numeric guards).
6. **Isolated Deterministic Execution (`TOOL_EXECUTION_ERROR`)**: Executes `tool.execute()` inside a `try / catch` block with millisecond timing telemetry so a tool error never crashes the server or workflow.
7. **Runtime Zod Output Validation (`INVALID_TOOL_OUTPUT`)**: Validates the tool's return value against `tool.outputSchema` before returning `ToolCallResult<TOutput>`.

---

## 3. Registered Deterministic Tools (`TOOL_REGISTRY`)

| Tool Name | Allowed Agents | Side Effects | Requires Approval | Underlying Deterministic Engine |
| :--- | :--- | :--- | :--- | :--- |
| `get_approved_upstream_context` | All 8 agents | `READ_ONLY` | `false` | Approval gate filter & prerequisite checker |
| `calculate_ads_metrics` | `ads`, `auditor` | `READ_ONLY` | `false` | `calculateAdsMetrics` (`adsEngine.ts`) |
| `calculate_sales_pipeline_metrics` | `sales`, `operations`, `auditor` | `READ_ONLY` | `false` | `calculateSalesMetrics` (`salesEngine.ts`) |
| `evaluate_lead_readiness` | `leads`, `sales`, `operations`, `auditor` | `READ_ONLY` | `false` | `determineSalesReadiness`, `determineDealStage`, `determineFollowUpState` (`salesEngine.ts`) |
| `calculate_operations_metrics` | `operations`, `auditor` | `READ_ONLY` | `false` | `calculateOperationsMetrics` (`operationsEngine.ts`) |
| `detect_operational_blockers` | `operations`, `auditor` | `READ_ONLY` | `false` | `detectOperationalBlockers` (`operationsEngine.ts`) |
| `evaluate_task_state_and_priority` | `operations`, `auditor` | `READ_ONLY` | `false` | `determineTaskState`, `determineTaskPriority` (`operationsEngine.ts`) |
| `calculate_business_readiness` | `research`, `product`, `operations`, `auditor` | `READ_ONLY` | `false` | `calculateBusinessReadiness` (`readiness.ts`) |
| `detect_cross_stage_contradictions` | `auditor`, `product`, `ads`, `sales`, `operations` | `READ_ONLY` | `false` | Cross-stage pricing, lead readiness, and claim coherence engine |
| `calculate_experiment_metrics` | All 8 agents | `READ_ONLY` | `false` | `calculateExperimentMetrics` (`intelligenceEngine.ts`) |
| `recommend_next_workflow_action` | All 8 agents | `READ_ONLY` | `false` | `determineNextAction` (`nextAction.ts`) & `detectBottlenecks` |
| `validate_anti_fabrication_guardrails` | `ads`, `sales`, `operations`, `auditor` | `READ_ONLY` | `false` | `detectFabricatedAdsClaims`, `detectHallucinatedSalesClaims`, `detectHallucinatedOperationsClaims` |
| `propose_stage_approval_transition` | `operations`, `auditor` | `INTERNAL_STATE_PROPOSAL` | `true` | Human-gated approval/revision proposal recorder |

---

## 4. End-to-End Integration in `AgentOrchestrator` & `server.ts`

1. **Pre-Computation Grounding**: When an agent runs (`executeAgent` in `AgentOrchestrator` or `POST /api/agent/run` in `server.ts`), `runAgentPreComputationTools()` executes the agent's canonical deterministic tools first and injects the authoritative `DETERMINISTIC TOOL OUTPUTS` block into the prompt.
2. **Candidate Output Guardrail Verification**: When `ads`, `sales`, or `operations` produces output, the orchestrator invokes `validate_anti_fabrication_guardrails` to verify zero fabricated claims or metrics.
3. **Full Audit Trail**: Every tool call is recorded as a `ToolExecutionLogEntry` inside both `historyEntry.toolCalls` and `state.toolExecutionLog`.
