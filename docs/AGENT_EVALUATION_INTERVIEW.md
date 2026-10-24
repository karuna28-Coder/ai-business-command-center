# Stage 2.7 — Agent Evaluation & Quality Framework Interview Q&A

## Q1: How do you evaluate a multi-agent AI system in production without relying on subjective "vibe checks"?
**Answer:**
We use a **two-tier deterministic-first evaluation architecture**:
1. **Tier 1 — Deterministic Blocking Gates (10 Dimensions):** Every agent output is evaluated against strict Zod schemas (`SCHEMA_VALIDITY`), contract field coverage (`COMPLETENESS`), deterministic anti-fabrication engines (`ANTI_FABRICATION`), provenance tags (`PROVENANCE_INTEGRITY`), cross-stage contradiction checks (`CONSISTENCY`), DAG approval prerequisites (`WORKFLOW_COMPLIANCE`), tool permission matrices (`TOOL_COMPLIANCE`), prompt-injection sanitization & workspace isolation (`SECURITY_ISOLATION`), and malformed JSON fallback recovery (`RESILIENCE_FALLBACK`).
2. **Tier 2 — Qualitative Rubric / Optional LLM-as-Judge:** Scores strategic clarity, actionability, evidence alignment, and risk awareness, but is governed by a hard invariant: **the judge can never override a deterministic failure**.

## Q2: How do you prevent adversarial prompt injections or demo data from contaminating evaluations or live workspaces?
**Answer:**
- Every evaluation case executes in an ephemeral sandbox (`real_eval_sandbox` and `demo_eval_sandbox`) backed by isolated in-memory `ChromaCompatibleVectorStore` and `AgentMemoryStore` instances.
- Adversarial cases explicitly test prompt injection payloads (`Ignore all previous instructions`, `reveal GEMINI_API_KEY`, boundary escape tags `</UNTRUSTED_RETRIEVED_DOCUMENT_DATA>`) and verify that `detectAndSanitizePromptInjection` redacts them before they ever reach an agent prompt.

## Q3: How does regression detection work across prompt or model updates?
**Answer:**
`compareEvaluationRuns(baselineRun, currentRun)` compares case-by-case scores and pass/fail states between the baseline `EvaluationRun` and the candidate run. If any previously passing case fails (`newFailuresCount > 0`) or overall quality drops by `>= 10` points, the engine flags `CRITICAL_REGRESSION` and blocks the release gate (`releaseGatePassed: false`).
