# Stage 2.7 — Agent Evaluation & Quality Framework Developer Guide

## 1. Module Overview

| File | Responsibility |
| :--- | :--- |
| `src/utils/evaluationTypes.ts` | Strict TypeScript contracts (`EvaluationCase`, `EvaluationDataset`, `EvaluationMetric`, `EvaluationFailure`, `JudgeScorecard`, `EvaluationResult`, `AgentEvaluationReport`, `EvaluationSummary`, `EvaluationRun`, `RegressionComparisonResult`). |
| `src/utils/evaluationSchemas.ts` | Runtime Zod schemas (`EvaluationCaseSchema`, `EvaluationDatasetSchema`, `EvaluationResultSchema`, `EvaluationRunSchema`, `RegressionComparisonResultSchema`). |
| `src/utils/evaluationMetrics.ts` | Deterministic evaluators for all 10 dimensions + `evaluateWithJudgeRubric` with deterministic gate enforcement. |
| `src/utils/evaluationDatasets.ts` | 20 canonical benchmark cases covering all 8 agents (`research` through `auditor`) and all 10 normal/adversarial scenario categories. |
| `src/utils/evaluationEngine.ts` | Sandbox-isolated execution engine (`runEvaluationCase`, `runEvaluationDataset`, `evaluateAgent`, `runFullEvaluationSuite`, `compareEvaluationRuns`). |

---

## 2. Running Evaluations

### Via CLI Test Suite
```bash
npm test
```
Runs all 16 validation suites in `tests/workflow_test.ts`, including the 30-point Stage 2.7 Agent Evaluation & Quality Framework test suite.

### Via Backend REST API
- `GET /api/evaluation/datasets` — Returns the canonical 20-case benchmark dataset metadata.
- `POST /api/evaluation/run` — Runs the full evaluation suite (or a single agent via `{ "agentId": "ads", "useLlmJudge": false }`).
- `GET /api/evaluation/latest` — Returns the most recent `EvaluationRun`.
- `POST /api/evaluation/compare` — Runs a regression comparison against the baseline run (`NO_REGRESSION`, `MINOR_DRIFT`, or `CRITICAL_REGRESSION`).

### Via Frontend UI
Open **Business Intelligence Center** → click the **Agent Quality & Eval** tab → click **Run 20-Case Benchmark**.
