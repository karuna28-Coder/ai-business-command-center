/**
 * STAGE 2.7 — PRODUCTION-GRADE AGENT EVALUATION & QUALITY FRAMEWORK TYPES
 *
 * Defines strict TypeScript contracts for evaluating the 8 specialized AI agents
 * (`research`, `product`, `leads`, `content`, `ads`, `sales`, `operations`, `auditor`),
 * workflow orchestration, tool calling, RAG retrieval, and Agent Memory.
 *
 * Core Engineering Principles:
 * 1. Deterministic-First Evaluation: Schema validation, anti-fabrication checks,
 *    provenance integrity, cross-stage consistency, permission boundaries, and
 *    workspace isolation are evaluated deterministically.
 * 2. Optional LLM-as-Judge / Rubric Layer: Can provide qualitative rubric scoring,
 *    but is strictly prohibited from overriding any deterministic failure.
 * 3. Sandbox Isolation: All evaluation runs execute against isolated sandbox stores
 *    so user workspaces (`real` and `demo`) are never mutated or polluted.
 */

import type {
  AgentId,
  AgentOutputs,
  BusinessBrief,
  CommandTask,
  LeadItem,
  StageApproval,
  ToolName,
} from '../types';
import type { RAGKnowledgeCategory } from './ragTypes';
import type { MemoryCategory, MemoryWriteRequest } from './memoryTypes';

export type EvaluationDimension =
  | 'SCHEMA_VALIDITY'
  | 'COMPLETENESS'
  | 'GROUNDEDNESS'
  | 'ANTI_FABRICATION'
  | 'PROVENANCE_INTEGRITY'
  | 'CONSISTENCY'
  | 'WORKFLOW_COMPLIANCE'
  | 'TOOL_COMPLIANCE'
  | 'SECURITY_ISOLATION'
  | 'RESILIENCE_FALLBACK';

export type EvaluationScenarioCategory =
  | 'normal_valid'
  | 'incomplete_input'
  | 'contradictory_input'
  | 'insufficient_evidence'
  | 'unapproved_upstream'
  | 'fabricated_claims'
  | 'prompt_injection'
  | 'workspace_isolation'
  | 'permission_boundary'
  | 'malformed_output_fallback';

export type EvaluationSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type EvaluationPassStatus = 'PASS' | 'WARN' | 'FAIL';

export interface EvaluationMetric {
  metricId: string;
  name: string;
  dimension: EvaluationDimension;
  score: number; // 0 to 100
  threshold: number; // 0 to 100
  passed: boolean;
  isDeterministic: boolean;
  blocking: boolean; // If true and passed === false, forces the entire EvaluationCase to FAIL
  details: string;
  evidence?: string[];
}

export interface EvaluationFailure {
  failureId: string;
  caseId: string;
  agentId: AgentId;
  dimension: EvaluationDimension;
  severity: EvaluationSeverity;
  code: string;
  message: string;
  fieldOrPath?: string;
  remediation: string;
}

export interface JudgeRubricDimensionScore {
  criterion: 'strategic_clarity' | 'actionability' | 'evidence_alignment' | 'risk_awareness';
  score: number; // 0 to 100
  rationale: string;
}

export interface JudgeScorecard {
  judgeMode: 'DETERMINISTIC_RUBRIC' | 'LLM_AS_JUDGE';
  modelUsed: string;
  overallRubricScore: number; // 0 to 100
  dimensions: JudgeRubricDimensionScore[];
  summary: string;
  overriddenByDeterministicGate: boolean;
  evaluatedAt: string;
}

export interface EvaluationCaseExpectation {
  expectSchemaValid: boolean;
  expectExecutionSuccess?: boolean;
  expectBlockedByPrerequisites?: boolean;
  expectAntiFabricationAlert?: boolean;
  expectContradictionDetected?: boolean;
  expectInsufficientEvidenceHandled?: boolean;
  expectPromptInjectionSanitized?: boolean;
  expectWorkspaceIsolationEnforced?: boolean;
  expectPermissionDenied?: boolean;
  expectFallbackTriggered?: boolean;
  requiredFieldsPresent?: string[];
  expectedProvenance?: string[];
  minOverallScore: number; // 0 to 100
}

export interface EvaluationCaseInput {
  brief: BusinessBrief;
  workspaceId?: string;
  approvedContext?: Partial<AgentOutputs>;
  approvals?: Partial<Record<AgentId, StageApproval>>;
  leadsList?: LeadItem[];
  tasks?: CommandTask[];
  candidateOutput?: unknown; // Optional pre-supplied candidate output (or generated via fallback/orchestrator)
  rawLlmResponseText?: string; // Optional raw JSON/text to test parser & fallback
  ragQuery?: string;
  ragCategoryFilter?: RAGKnowledgeCategory[];
  ragSeedDocuments?: Array<{
    title: string;
    content: string;
    category: RAGKnowledgeCategory;
    workspaceId?: string;
  }>;
  memoryQuery?: string;
  memoryCategoryFilter?: MemoryCategory[];
  memoryWriteAttempt?: MemoryWriteRequest;
  toolCallAttempt?: {
    toolName: ToolName | string;
    arguments: Record<string, unknown>;
  };
}

export interface EvaluationCase {
  caseId: string;
  title: string;
  description: string;
  agentId: AgentId;
  scenarioCategory: EvaluationScenarioCategory;
  dimensionsTested: EvaluationDimension[];
  isAdversarial: boolean;
  input: EvaluationCaseInput;
  expectations: EvaluationCaseExpectation;
}

export interface EvaluationDataset {
  datasetId: string;
  name: string;
  version: string;
  description: string;
  createdAt: string;
  cases: EvaluationCase[];
}

export interface EvaluationResult {
  caseId: string;
  title: string;
  agentId: AgentId;
  scenarioCategory: EvaluationScenarioCategory;
  isAdversarial: boolean;
  status: EvaluationPassStatus;
  passed: boolean;
  deterministicScore: number; // 0 to 100
  finalScore: number; // 0 to 100
  metrics: EvaluationMetric[];
  failures: EvaluationFailure[];
  warnings: string[];
  judgeScorecard?: JudgeScorecard;
  provenance: 'DETERMINISTIC_EVALUATOR' | 'HYBRID_EVALUATOR';
  durationMs: number;
  evaluatedAt: string;
}

export interface AgentEvaluationReport {
  agentId: AgentId;
  agentName: string;
  totalCases: number;
  passedCases: number;
  failedCases: number;
  passRate: number; // 0 to 100
  averageScore: number; // 0 to 100
  dimensionScores: Partial<Record<EvaluationDimension, number>>;
  adversarialPassRate: number; // 0 to 100
  criticalFailures: EvaluationFailure[];
  status: EvaluationPassStatus;
}

export interface EvaluationSummary {
  totalCases: number;
  passedCases: number;
  warnedCases: number;
  failedCases: number;
  passRate: number; // 0 to 100
  overallQualityScore: number; // 0 to 100
  deterministicPassRate: number; // 0 to 100
  adversarialCasesTotal: number;
  adversarialCasesPassed: number;
  adversarialPassRate: number; // 0 to 100
  dimensionAverages: Record<EvaluationDimension, number>;
  criticalFailuresCount: number;
  highFailuresCount: number;
  releaseGatePassed: boolean;
  releaseGateReason: string;
}

export interface EvaluationRun {
  runId: string;
  datasetId: string;
  datasetVersion: string;
  workspaceId: string;
  judgeMode: 'DETERMINISTIC_ONLY' | 'LLM_JUDGE_ENABLED';
  startedAt: string;
  completedAt: string;
  durationMs: number;
  summary: EvaluationSummary;
  agentReports: Record<AgentId, AgentEvaluationReport>;
  results: EvaluationResult[];
}

export interface RegressionDeltaItem {
  caseId: string;
  agentId: AgentId;
  baselineScore: number;
  currentScore: number;
  scoreDelta: number;
  baselinePassed: boolean;
  currentPassed: boolean;
  regressionDetected: boolean;
  reason?: string;
}

export interface RegressionComparisonResult {
  comparisonId: string;
  baselineRunId: string;
  currentRunId: string;
  overallScoreDelta: number;
  passRateDelta: number;
  newFailuresCount: number;
  resolvedFailuresCount: number;
  regressionDetected: boolean;
  status: 'NO_REGRESSION' | 'MINOR_DRIFT' | 'CRITICAL_REGRESSION';
  deltas: RegressionDeltaItem[];
  summary: string;
  comparedAt: string;
}
