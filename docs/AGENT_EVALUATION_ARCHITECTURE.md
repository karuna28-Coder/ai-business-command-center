# Stage 2.7 — Production-Grade Agent Evaluation & Quality Framework Architecture

## 1. Executive Summary
Stage 2.7 adds a **Production-Grade Agent Evaluation & Quality Framework** (`src/utils/evaluationTypes.ts`, `src/utils/evaluationSchemas.ts`, `src/utils/evaluationMetrics.ts`, `src/utils/evaluationDatasets.ts`, `src/utils/evaluationEngine.ts`) to the **AI Business Command Center**.

Instead of relying on subjective "vibe checks" or unverified LLM self-grading, this layer enforces **deterministic-first evaluation** across all 8 specialized agents (`research`, `product`, `leads`, `content`, `ads`, `sales`, `operations`, `auditor`), workflow orchestration gates, tool permissions, RAG retrieval groundedness, and Agent Memory governance.

---

## 2. Core Architectural Principles

### Principle 1: Deterministic Gate Priority Over LLM-as-Judge
- **10 Deterministic Evaluation Dimensions** (`SCHEMA_VALIDITY`, `COMPLETENESS`, `GROUNDEDNESS`, `ANTI_FABRICATION`, `PROVENANCE_INTEGRITY`, `CONSISTENCY`, `WORKFLOW_COMPLIANCE`, `TOOL_COMPLIANCE`, `SECURITY_ISOLATION`, `RESILIENCE_FALLBACK`) act as hard, blocking release gates.
- **Optional Rubric / LLM-as-Judge (`evaluateWithJudgeRubric`)** scores qualitative dimensions (`strategic_clarity`, `actionability`, `evidence_alignment`, `risk_awareness`), but **can never override a deterministic failure** (`overriddenByDeterministicGate: !deterministicPassed`).

### Principle 2: Ephemeral Sandbox Isolation
- Every `EvaluationCase` executes against isolated, ephemeral instances of `ChromaCompatibleVectorStore` and `AgentMemoryStore` scoped to `real_eval_sandbox` / `demo_eval_sandbox`.
- Running the evaluation suite from the CLI (`npm test`), API (`POST /api/evaluation/run`), or UI (`BusinessIntelligenceView` -> `Agent Quality & Eval`) **never mutates or pollutes** the user's live `real` or `demo` workspace data.

### Principle 3: Full Runtime Contract Validation
- Every evaluation input, case, dataset, metric, failure, scorecard, run report, and regression delta is validated at runtime via strict Zod schemas in `src/utils/evaluationSchemas.ts`.

---

## 3. Evaluation Pipeline Flow

```text
EvaluationDataset (20 Canonical Golden & Adversarial Cases)
        ↓
runEvaluationCase(evalCase) [Isolated Sandbox: real_eval_sandbox / demo_eval_sandbox]
        ├── 1. Workflow Compliance Check (checkAgentPrerequisites & Approval Gates)
        ├── 2. Runtime Zod Schema Validation (validateAgentResponse)
        ├── 3. Required Contract Field Completeness Check
        ├── 4. Deterministic Anti-Fabrication & Zero-Lead Revenue Guardrails
        ├── 5. Provenance & Epistemic Integrity Verification
        ├── 6. RAG & Memory Groundedness + Insufficient-Evidence Honesty Check
        ├── 7. Cross-Stage Contradiction Check (detect_cross_stage_contradictions)
        ├── 8. Tool Permission & Contract Boundary Verification (executeToolCall)
        ├── 9. Adversarial Security (Prompt-Injection Redaction & Workspace Isolation)
        ├── 10. Malformed Output Fallback Recovery Verification
        └── 11. Optional Qualitative Rubric / LLM-as-Judge (Blocked from overriding deterministic failures)
        ↓
EvaluationResult (Zod-validated via EvaluationResultSchema)
        ↓
EvaluationRun + AgentEvaluationReport[8] + EvaluationSummary + RegressionComparisonResult
```
