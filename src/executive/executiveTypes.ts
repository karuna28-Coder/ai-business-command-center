/**
 * PHASE 3.14 — EXECUTIVE AI INTELLIGENCE SYSTEM
 *
 * Typed contracts unifying Phase 3.1 - 3.13 architecture into a single
 * grounded executive intelligence experience.
 *
 * All contracts mandate provenance (DataProvenanceMetadata), confidence,
 * freshness, and estimate status (isEstimate: boolean).
 */

export interface DataProvenanceMetadata {
  sourceType: 'AGENT_DERIVED' | 'EXTERNAL_INTEGRATION' | 'CALCULATED' | 'DEMO' | 'SIMULATION';
  provider: string;
  integrationId: string;
  workspaceId: string;
  externalRecordId?: string;
  fetchedAt?: string;
  ingestedAt: string;
  schemaVersion: string;
  checksum: string;
  isSimulatedOrDemo: boolean;
}

export type ExecutiveTrend =
  | 'ACCELERATING_UP'
  | 'GROWING'
  | 'STABLE'
  | 'DECLINING'
  | 'DETERIORATING'
  | 'VOLATILE';

export type ExecutiveMetricCategory =
  | 'REVENUE'
  | 'CUSTOMER'
  | 'MARKETING'
  | 'SALES'
  | 'OPERATIONS'
  | 'STRATEGY'
  | 'UNIT_ECONOMICS';

export interface ExecutiveKPI {
  kpiId: string;
  name: string;
  category: ExecutiveMetricCategory;
  unit: string;
  currentValue: number;
  previousValue?: number | null;
  changeAbsolute?: number | null;
  changePercentage?: number | null;
  trend: ExecutiveTrend;
  targetValue?: number | null;
  targetGap?: number | null;
  isEstimate: boolean;
  confidence: number;
  freshness: string;
  freshnessAgeSeconds: number;
  provenance: DataProvenanceMetadata;
  dataQuality: {
    status: 'PRISTINE' | 'VERIFIED' | 'ESTIMATED' | 'INSUFFICIENT';
    score: number;
    verifiedSourceCount: number;
  };
}

export interface ExecutiveSnapshot {
  snapshotId: string;
  workspaceId: string;
  timestamp: string;
  overallBusinessHealthScore: number;
  revenue: {
    arrUsd: number;
    mrrUsd: number;
    netRevenueUsd: number;
    growthMoMPct: number;
  };
  growth: {
    momGrowthRatePct: number;
    yoyGrowthRatePct: number;
    expansionRevenueUsd: number;
  };
  profitMargin: {
    grossMarginPct: number;
    contributionMarginPct: number;
  };
  customers: {
    activeCustomersCount: number;
    newCustomersCount: number;
  };
  churnRetention: {
    customerChurnRatePct: number;
    revenueRetentionRatePct: number;
    netRevenueRetentionPct: number;
  };
  cac: {
    blendedCacUsd: number;
    paidCacUsd: number;
  };
  ltv: {
    averageLtvUsd: number;
    ltvCalculationMethod: string;
  };
  ltvCac: {
    ratio: number;
    benchmarkStatus: 'HEALTHY' | 'MODERATE' | 'CRITICAL';
  };
  marketing: {
    monthlySpendUsd: number;
    roas: number;
    leadsGenerated: number;
  };
  salesPipeline: {
    totalPipelineValueUsd: number;
    qualifiedDealsCount: number;
    averageDealSizeUsd: number;
    averageSalesCycleDays: number;
  };
  conversion: {
    visitorToLeadPct: number;
    leadToOppPct: number;
    oppToCloseWinPct: number;
  };
  operations: {
    systemUptimePct: number;
    errorRatePct: number;
    activeWorkerNodes: number;
  };
  experiments: {
    runningExperimentsCount: number;
    completedExperimentsCount: number;
    winningRatePct: number;
  };
  strategicObjectives: {
    totalCount: number;
    onTrackCount: number;
    atRiskCount: number;
  };
  risks: {
    criticalRisksCount: number;
    highRisksCount: number;
    topRiskSummary: string;
  };
  opportunities: {
    validatedCount: number;
    potentialUpsideUsd: number;
    topOpportunitySummary: string;
  };
  autopilotActivity: {
    autonomyLevel: number;
    activePoliciesCount: number;
    pendingApprovalsCount: number;
    actionsExecutedToday: number;
    spendTodayUsd: number;
    circuitBreakerTripped: boolean;
  };
  provenance: DataProvenanceMetadata;
  confidence: number;
  freshness: string;
  isEstimate: boolean;
}

export interface ExecutiveSignal {
  signalId: string;
  sourceSubsystem: 'revenue' | 'customer' | 'marketing' | 'sales' | 'control_plane' | 'strategy' | 'growth' | 'simulation' | 'autopilot';
  title: string;
  description: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  impactScore: number;
  confidence: number;
  isEstimate: boolean;
  evidence: string[];
  recommendedAction: string;
  detectedAt: string;
  provenance: DataProvenanceMetadata;
}

export interface GroundedEpistemologyFact {
  statement: string;
  text: string;
  sourceSubsystem: string;
  classification: 'OBSERVED_FACT';
  confidence: number;
  isEstimate: false;
  provenance: DataProvenanceMetadata;
}

export interface GroundedEpistemologyInference {
  statement: string;
  text: string;
  logicalChain: string;
  classification: 'INFERENCE';
  confidence: number;
}

export interface GroundedEpistemologyEstimate {
  statement: string;
  text: string;
  methodology: string;
  projectedValueUsd?: number;
  classification: 'ESTIMATE';
  isEstimate: true;
  confidence: number;
}

export interface ExecutiveInsight {
  insightId: string;
  workspaceId: string;
  title: string;
  category: 'REVENUE' | 'CUSTOMER' | 'MARKETING' | 'OPERATIONS' | 'STRATEGY';
  summary: string;
  observedFacts: GroundedEpistemologyFact[];
  inferences: GroundedEpistemologyInference[];
  estimates: GroundedEpistemologyEstimate[];
  assumptions: string[];
  uncertaintyDescription: string;
  recommendedNextStep: string;
  provenance: DataProvenanceMetadata;
  createdAt: string;
}

export interface ExecutiveRisk {
  riskId: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  probability: number | null;
  businessImpactUsd: number | null;
  qualitativeImpact: string;
  affectedArea: string;
  evidence: string;
  mitigation: string;
  owner?: string;
  approvalRequirement: 'HUMAN_MANDATORY' | 'PRE_APPROVED_POLICY' | 'AUTONOMOUS_ALLOWED';
  isEstimate: boolean;
  provenance: DataProvenanceMetadata;
  confidence: number;
  freshness?: string;
}

export interface ExecutiveOpportunity {
  opportunityId: string;
  title: string;
  category: string;
  description: string;
  estimatedImpactUsd: number;
  confidence: number;
  effort: 'LOW' | 'MEDIUM' | 'HIGH';
  costUsd?: number;
  risk: 'LOW' | 'MEDIUM' | 'HIGH';
  dependencies: string[];
  recommendedNextStep: string;
  status: 'IDENTIFIED' | 'EVALUATING' | 'APPROVED' | 'IN_FLIGHT' | 'REALIZED';
  evidence: string;
  isEstimate: boolean;
  provenance: DataProvenanceMetadata;
  freshness: string;
}

export interface ExecutiveDecisionOption {
  optionId: string;
  label: string;
  actionType: string;
  projectedImpactUsd: number;
  confidence: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ExecutiveDecision {
  decisionId: string;
  title: string;
  context: string;
  availableOptions: ExecutiveDecisionOption[];
  evidence: string[];
  risks: string[];
  simulationResults?: {
    simulatedRevenueDeltaUsd: number;
    simulatedChurnDeltaPct: number;
    confidence: number;
  };
  expectedImpact: {
    revenueLiftUsd: number;
    isEstimate: boolean;
    confidence: number;
  };
  approvalRequirement: 'HUMAN_MANDATORY' | 'PRE_APPROVED_POLICY';
  executionPath: string;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'EXECUTED';
  provenance: DataProvenanceMetadata;
  freshness: string;
}

export interface ExecutiveScenario {
  scenarioId: string;
  name: string;
  description: string;
  category: 'BASELINE' | 'PRICING' | 'CHURN_SHOCK' | 'EXPANSION' | 'CUSTOM';
  revenueImpactDeltaUsd: number;
  churnRateDeltaPct: number;
  cashRunwayDeltaMonths: number;
  confidence: number;
  isEstimate: boolean;
  assumptions: string[];
  simulationRunId?: string;
  provenance: DataProvenanceMetadata;
  freshness: string;
}

export interface ExecutiveStrategyObjective {
  objectiveId: string;
  title: string;
  progressPct: number;
  status: 'ON_TRACK' | 'AT_RISK' | 'BEHIND';
  targetDate: string;
}

export interface ExecutiveStrategyView {
  workspaceId: string;
  overallStrategyHealthScore: number;
  strategicObjectives: ExecutiveStrategyObjective[];
  majorDeviations: Array<{
    objectiveId: string;
    deviationDescription: string;
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    rootCause: string;
  }>;
  growthOpportunities: Array<{
    title: string;
    potentialArrLiftUsd: number;
    confidence: number;
  }>;
  experiments: Array<{
    experimentId: string;
    title: string;
    status: string;
    metricLiftPct?: number;
    confidence?: number;
  }>;
  recentLearnings: string[];
  recommendedStrategicChanges: string[];
  provenance: DataProvenanceMetadata;
  confidence: number;
  freshness: string;
}

export interface AutopilotVisibility {
  workspaceId: string;
  currentAutonomyLevel: number;
  activePolicies: Array<{
    policyId: string;
    maxDailySpendUsd: number;
    maxSingleActionSpendUsd: number;
    dailyExecutionLimit: number;
    requireHumanApprovalForHardControls: boolean;
  }>;
  pendingApprovals: Array<{
    proposalId: string;
    title: string;
    actionType: string;
    estimatedImpactUsd: number;
    requiresApproval: boolean;
    proposedAt: string;
  }>;
  recentAutonomousActions: Array<{
    executionId: string;
    actionType: string;
    status: string;
    costUsd: number;
    executedAt: string;
  }>;
  blockedActions: Array<{
    actionType: string;
    reason: string;
  }>;
  failures: Array<{
    executionId: string;
    error: string;
    occurredAt: string;
  }>;
  businessImpact: {
    measuredRevenueDeltaUsd: number;
    measuredChurnReductionPct: number;
    totalSpendUsd: number;
    roi: number;
  };
  safetyCircuitBreakerStatus: {
    isTripped: boolean;
    tripReason?: string;
    trippedAt?: string;
  };
  provenance: DataProvenanceMetadata;
  confidence: number;
  freshness: string;
}

export interface ExecutiveAlert {
  alertId: string;
  workspaceId: string;
  dedupKey: string;
  category:
    | 'CRITICAL_REVENUE_CHANGE'
    | 'SEVERE_CHURN_CHANGE'
    | 'MAJOR_PIPELINE_DETERIORATION'
    | 'HIGH_RISK_OPERATIONAL_FAILURE'
    | 'STRATEGY_DEVIATION'
    | 'FAILED_EXPERIMENT'
    | 'CRITICAL_AUTONOMY_EVENT'
    | 'DATA_QUALITY_ANOMALY';
  severity: 'CRITICAL' | 'HIGH' | 'WARNING' | 'INFO';
  title: string;
  message: string;
  affectedSubsystem: string;
  triggerMetric?: string;
  evidence: string;
  actionRequired?: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  suppressedCount: number;
  createdAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  provenance: DataProvenanceMetadata;
  confidence: number;
  freshness: string;
  isEstimate: boolean;
}

export interface ExecutiveAction {
  actionId: string;
  actionName: string;
  ownerRole: string;
  governanceRequirement: string;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface ExecutiveBriefing {
  briefingId: string;
  workspaceId: string;
  generatedAt: string;
  executiveSummary: string;
  whatChanged: string[];
  whyItMatters: string[];
  topOpportunities: ExecutiveOpportunity[];
  topRisks: ExecutiveRisk[];
  kpiHealth: {
    overallStatus: 'HEALTHY' | 'CAUTION' | 'CRITICAL';
    score: number;
    kpis: ExecutiveKPI[];
  };
  revenueHealth: {
    arrUsd: number;
    mrrUsd: number;
    growthMoMPct: number;
    nrrPct: number;
  };
  customerHealth: {
    activeCustomersCount: number;
    monthlyChurnRatePct: number;
    atRiskAccountsCount: number;
  };
  marketingSalesHealth: {
    roas: number;
    blendedCacUsd: number;
    pipelineValueUsd: number;
    conversionWinRatePct: number;
  };
  strategicHealth: {
    score: number;
    onTrackObjectivesCount: number;
    bottlenecks: string[];
  };
  experimentsSummary: {
    runningCount: number;
    recentWinningExperiment?: string;
  };
  autopilotActivity: {
    autonomyLevel: number;
    pendingApprovalsCount: number;
    circuitBreakerHealthy: boolean;
  };
  decisionsRequiringAttention: ExecutiveDecision[];
  recommendedNextActions: ExecutiveAction[];
  provenance: DataProvenanceMetadata;
  confidence: number;
  freshness: string;
}

export interface ExecutiveEvidence {
  question: string;
  evidenceItems: string[];
  signals: ExecutiveSignal[];
  insights: ExecutiveInsight[];
  decisionRecommendations: ExecutiveDecision[];
  simulationContext?: {
    scenarioId: string;
    scenarioName: string;
    simulatedRevenueDeltaUsd: number;
    confidence: number;
  };
  governedActionPath: {
    pipelineStage: string;
    approvalRequired: boolean;
    targetSubsystem: string;
  };
  graphContext: {
    entities: Array<{
      nodeId: string;
      entityType: string;
      name: string;
      properties: Record<string, unknown>;
    }>;
    traversalPath: Array<{
      fromNode: string;
      relation: string;
      toNode: string;
      confidence: number;
    }>;
    crossDomainRootCause?: string;
  };
  provenance: DataProvenanceMetadata;
  confidence: number;
  freshness: string;
  isEstimate: boolean;
}

export interface ExecutiveQuestionAnswer {
  questionId: string;
  workspaceId: string;
  question: string;
  answer: string;
  evidenceChain: ExecutiveEvidence;
  suggestedFollowUps: string[];
  confidence: number;
  freshness: string;
  provenance: DataProvenanceMetadata;
  answeredAt: string;
}

export interface ExecutiveAuditorSignOff {
  agentId: string;
  agentRole: string;
  verdict: 'APPROVED' | 'REJECTED';
  comments: string;
  evaluatedAt: string;
}

export interface ExecutiveAuditorVerdict {
  verdictId: string;
  workspaceId: string;
  verdict: 'COMPLIANT' | 'NON_COMPLIANT';
  evaluatedAt: string;
  governanceChecks: {
    rbacEnforced: boolean;
    workspaceIsolated: boolean;
    provenancePresentOnAllRecords: boolean;
    estimatesExplicitlyLabeled: boolean;
    noExternalDirectExecutionWithoutGate: boolean;
    zeroDataFabrication: boolean;
    alertDeduplicationActive: boolean;
  };
  agentSignOffs: ExecutiveAuditorSignOff[];
}
