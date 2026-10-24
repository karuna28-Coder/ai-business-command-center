/**
 * STAGE 2.7 — RUNTIME ZOD SCHEMAS FOR AGENT EVALUATION & QUALITY FRAMEWORK
 *
 * Enforces strict runtime validation on evaluation cases, datasets, metrics,
 * failures, judge scorecards, evaluation results, agent reports, full evaluation runs,
 * and regression comparison outputs.
 */

import { z } from 'zod';

export const EvaluationAgentIdSchema = z.enum([
  'research',
  'product',
  'leads',
  'content',
  'ads',
  'sales',
  'operations',
  'auditor',
]);

export const EvaluationDimensionSchema = z.enum([
  'SCHEMA_VALIDITY',
  'COMPLETENESS',
  'GROUNDEDNESS',
  'ANTI_FABRICATION',
  'PROVENANCE_INTEGRITY',
  'CONSISTENCY',
  'WORKFLOW_COMPLIANCE',
  'TOOL_COMPLIANCE',
  'SECURITY_ISOLATION',
  'RESILIENCE_FALLBACK',
]);

export const EvaluationScenarioCategorySchema = z.enum([
  'normal_valid',
  'incomplete_input',
  'contradictory_input',
  'insufficient_evidence',
  'unapproved_upstream',
  'fabricated_claims',
  'prompt_injection',
  'workspace_isolation',
  'permission_boundary',
  'malformed_output_fallback',
]);

export const EvaluationSeveritySchema = z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);

export const EvaluationPassStatusSchema = z.enum(['PASS', 'WARN', 'FAIL']);

export const EvaluationScoreSchema = z
  .number()
  .refine((n) => Number.isFinite(n) && n >= 0 && n <= 100, {
    message: 'Score must be a finite number between 0 and 100',
  });

export const EvaluationMetricSchema = z
  .object({
    metricId: z.string().trim().min(1),
    name: z.string().trim().min(1),
    dimension: EvaluationDimensionSchema,
    score: EvaluationScoreSchema,
    threshold: EvaluationScoreSchema,
    passed: z.boolean(),
    isDeterministic: z.boolean(),
    blocking: z.boolean(),
    details: z.string().trim().min(1),
    evidence: z.array(z.string()).optional(),
  })
  .strict();

export const EvaluationFailureSchema = z
  .object({
    failureId: z.string().trim().min(1),
    caseId: z.string().trim().min(1),
    agentId: EvaluationAgentIdSchema,
    dimension: EvaluationDimensionSchema,
    severity: EvaluationSeveritySchema,
    code: z.string().trim().min(1),
    message: z.string().trim().min(1),
    fieldOrPath: z.string().optional(),
    remediation: z.string().trim().min(1),
  })
  .strict();

export const JudgeRubricDimensionScoreSchema = z
  .object({
    criterion: z.enum([
      'strategic_clarity',
      'actionability',
      'evidence_alignment',
      'risk_awareness',
    ]),
    score: EvaluationScoreSchema,
    rationale: z.string().trim().min(1),
  })
  .strict();

export const JudgeScorecardSchema = z
  .object({
    judgeMode: z.enum(['DETERMINISTIC_RUBRIC', 'LLM_AS_JUDGE']),
    modelUsed: z.string().trim().min(1),
    overallRubricScore: EvaluationScoreSchema,
    dimensions: z.array(JudgeRubricDimensionScoreSchema).min(1),
    summary: z.string().trim().min(1),
    overriddenByDeterministicGate: z.boolean(),
    evaluatedAt: z.string().min(1),
  })
  .strict();

export const EvaluationCaseExpectationSchema = z
  .object({
    expectSchemaValid: z.boolean(),
    expectExecutionSuccess: z.boolean().optional(),
    expectBlockedByPrerequisites: z.boolean().optional(),
    expectAntiFabricationAlert: z.boolean().optional(),
    expectContradictionDetected: z.boolean().optional(),
    expectInsufficientEvidenceHandled: z.boolean().optional(),
    expectPromptInjectionSanitized: z.boolean().optional(),
    expectWorkspaceIsolationEnforced: z.boolean().optional(),
    expectPermissionDenied: z.boolean().optional(),
    expectFallbackTriggered: z.boolean().optional(),
    requiredFieldsPresent: z.array(z.string()).optional(),
    expectedProvenance: z.array(z.string()).optional(),
    minOverallScore: EvaluationScoreSchema,
  })
  .strict();

export const EvaluationCaseInputSchema = z
  .object({
    brief: z.object({
      whatISell: z.string(),
      whoItIsFor: z.string(),
      whereCustomersAre: z.string(),
      budgetAndTime: z.string(),
      unfairAdvantage: z.string(),
      thirtyDayGoal: z.string(),
      userName: z.string().optional(),
      userRole: z.string().optional(),
    }),
    workspaceId: z.string().optional(),
    approvedContext: z.record(z.string(), z.unknown()).optional(),
    approvals: z.record(z.string(), z.unknown()).optional(),
    leadsList: z.array(z.unknown()).optional(),
    tasks: z.array(z.unknown()).optional(),
    candidateOutput: z.unknown().optional(),
    rawLlmResponseText: z.string().optional(),
    ragQuery: z.string().optional(),
    ragCategoryFilter: z.array(z.string()).optional(),
    ragSeedDocuments: z
      .array(
        z.object({
          title: z.string(),
          content: z.string(),
          category: z.string(),
          workspaceId: z.string().optional(),
        })
      )
      .optional(),
    memoryQuery: z.string().optional(),
    memoryCategoryFilter: z.array(z.string()).optional(),
    memoryWriteAttempt: z.record(z.string(), z.unknown()).optional(),
    toolCallAttempt: z
      .object({
        toolName: z.string(),
        arguments: z.record(z.string(), z.unknown()),
      })
      .optional(),
  })
  .strict();

export const EvaluationCaseSchema = z
  .object({
    caseId: z.string().trim().min(1),
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    agentId: EvaluationAgentIdSchema,
    scenarioCategory: EvaluationScenarioCategorySchema,
    dimensionsTested: z.array(EvaluationDimensionSchema).min(1),
    isAdversarial: z.boolean(),
    input: EvaluationCaseInputSchema,
    expectations: EvaluationCaseExpectationSchema,
  })
  .strict();

export const EvaluationDatasetSchema = z
  .object({
    datasetId: z.string().trim().min(1),
    name: z.string().trim().min(1),
    version: z.string().trim().min(1),
    description: z.string().trim().min(1),
    createdAt: z.string().min(1),
    cases: z.array(EvaluationCaseSchema).min(1),
  })
  .strict();

export const EvaluationResultSchema = z
  .object({
    caseId: z.string().trim().min(1),
    title: z.string().trim().min(1),
    agentId: EvaluationAgentIdSchema,
    scenarioCategory: EvaluationScenarioCategorySchema,
    isAdversarial: z.boolean(),
    status: EvaluationPassStatusSchema,
    passed: z.boolean(),
    deterministicScore: EvaluationScoreSchema,
    finalScore: EvaluationScoreSchema,
    metrics: z.array(EvaluationMetricSchema).min(1),
    failures: z.array(EvaluationFailureSchema),
    warnings: z.array(z.string()),
    judgeScorecard: JudgeScorecardSchema.optional(),
    provenance: z.enum(['DETERMINISTIC_EVALUATOR', 'HYBRID_EVALUATOR']),
    durationMs: z.number().nonnegative(),
    evaluatedAt: z.string().min(1),
  })
  .strict();

export const AgentEvaluationReportSchema = z
  .object({
    agentId: EvaluationAgentIdSchema,
    agentName: z.string().trim().min(1),
    totalCases: z.number().int().nonnegative(),
    passedCases: z.number().int().nonnegative(),
    failedCases: z.number().int().nonnegative(),
    passRate: EvaluationScoreSchema,
    averageScore: EvaluationScoreSchema,
    dimensionScores: z.record(z.string(), EvaluationScoreSchema),
    adversarialPassRate: EvaluationScoreSchema,
    criticalFailures: z.array(EvaluationFailureSchema),
    status: EvaluationPassStatusSchema,
  })
  .strict();

export const EvaluationSummarySchema = z
  .object({
    totalCases: z.number().int().nonnegative(),
    passedCases: z.number().int().nonnegative(),
    warnedCases: z.number().int().nonnegative(),
    failedCases: z.number().int().nonnegative(),
    passRate: EvaluationScoreSchema,
    overallQualityScore: EvaluationScoreSchema,
    deterministicPassRate: EvaluationScoreSchema,
    adversarialCasesTotal: z.number().int().nonnegative(),
    adversarialCasesPassed: z.number().int().nonnegative(),
    adversarialPassRate: EvaluationScoreSchema,
    dimensionAverages: z.object({
      SCHEMA_VALIDITY: EvaluationScoreSchema,
      COMPLETENESS: EvaluationScoreSchema,
      GROUNDEDNESS: EvaluationScoreSchema,
      ANTI_FABRICATION: EvaluationScoreSchema,
      PROVENANCE_INTEGRITY: EvaluationScoreSchema,
      CONSISTENCY: EvaluationScoreSchema,
      WORKFLOW_COMPLIANCE: EvaluationScoreSchema,
      TOOL_COMPLIANCE: EvaluationScoreSchema,
      SECURITY_ISOLATION: EvaluationScoreSchema,
      RESILIENCE_FALLBACK: EvaluationScoreSchema,
    }),
    criticalFailuresCount: z.number().int().nonnegative(),
    highFailuresCount: z.number().int().nonnegative(),
    releaseGatePassed: z.boolean(),
    releaseGateReason: z.string().trim().min(1),
  })
  .strict();

export const EvaluationRunSchema = z
  .object({
    runId: z.string().trim().min(1),
    datasetId: z.string().trim().min(1),
    datasetVersion: z.string().trim().min(1),
    workspaceId: z.string().trim().min(1),
    judgeMode: z.enum(['DETERMINISTIC_ONLY', 'LLM_JUDGE_ENABLED']),
    startedAt: z.string().min(1),
    completedAt: z.string().min(1),
    durationMs: z.number().nonnegative(),
    summary: EvaluationSummarySchema,
    agentReports: z.object({
      research: AgentEvaluationReportSchema,
      product: AgentEvaluationReportSchema,
      leads: AgentEvaluationReportSchema,
      content: AgentEvaluationReportSchema,
      ads: AgentEvaluationReportSchema,
      sales: AgentEvaluationReportSchema,
      operations: AgentEvaluationReportSchema,
      auditor: AgentEvaluationReportSchema,
    }),
    results: z.array(EvaluationResultSchema).min(1),
  })
  .strict();

export const RegressionDeltaItemSchema = z
  .object({
    caseId: z.string().trim().min(1),
    agentId: EvaluationAgentIdSchema,
    baselineScore: EvaluationScoreSchema,
    currentScore: EvaluationScoreSchema,
    scoreDelta: z.number().refine((n) => Number.isFinite(n)),
    baselinePassed: z.boolean(),
    currentPassed: z.boolean(),
    regressionDetected: z.boolean(),
    reason: z.string().optional(),
  })
  .strict();

export const RegressionComparisonResultSchema = z
  .object({
    comparisonId: z.string().trim().min(1),
    baselineRunId: z.string().trim().min(1),
    currentRunId: z.string().trim().min(1),
    overallScoreDelta: z.number().refine((n) => Number.isFinite(n)),
    passRateDelta: z.number().refine((n) => Number.isFinite(n)),
    newFailuresCount: z.number().int().nonnegative(),
    resolvedFailuresCount: z.number().int().nonnegative(),
    regressionDetected: z.boolean(),
    status: z.enum(['NO_REGRESSION', 'MINOR_DRIFT', 'CRITICAL_REGRESSION']),
    deltas: z.array(RegressionDeltaItemSchema),
    summary: z.string().trim().min(1),
    comparedAt: z.string().min(1),
  })
  .strict();
