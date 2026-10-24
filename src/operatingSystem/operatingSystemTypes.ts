/**
 * PHASE 3.16 — FINAL AI BUSINESS OPERATING SYSTEM
 * Unified Domain Types, Contracts, and Controlled Vocabulary
 */

import type { UserRole } from '../security/securityTypes';
import type { GovernanceAutonomyLevel } from '../governance/governanceTypes';

export type OperatingSystemStage =
  | 'LIVE_DATA'
  | 'NORMALIZATION'
  | 'SIGNALS'
  | 'INTELLIGENCE'
  | 'KNOWLEDGE_GRAPH'
  | 'DECISIONS'
  | 'STRATEGY'
  | 'SIMULATION'
  | 'AUTOPILOT'
  | 'GOVERNANCE'
  | 'EXECUTION'
  | 'MEASUREMENT'
  | 'LEARNING'
  | 'OPTIMIZATION'
  | 'CONTINUOUS_GROWTH';

export const OPERATING_SYSTEM_STAGES: ReadonlyArray<OperatingSystemStage> = [
  'LIVE_DATA',
  'NORMALIZATION',
  'SIGNALS',
  'INTELLIGENCE',
  'KNOWLEDGE_GRAPH',
  'DECISIONS',
  'STRATEGY',
  'SIMULATION',
  'AUTOPILOT',
  'GOVERNANCE',
  'EXECUTION',
  'MEASUREMENT',
  'LEARNING',
  'OPTIMIZATION',
  'CONTINUOUS_GROWTH',
] as const;

export type EpistemicStatus = 'FACT' | 'INFERENCE' | 'ESTIMATE' | 'ASSUMPTION';

export interface EpistemicIntegrityMetrics {
  readonly observedFactsCount: number;
  readonly inferencesCount: number;
  readonly estimatesCount: number;
  readonly assumptionsCount: number;
  readonly zeroFabricationVerified: boolean;
}

export interface OperatingSystemProvenance {
  readonly sourceClassification: 'LIVE_SAAS_INGESTION' | 'DEMO_SANDBOX' | 'DERIVED_COMPUTE';
  readonly providersConsulted: ReadonlyArray<string>;
  readonly verifiedAt: string;
  readonly checksum: string;
  readonly isSimulatedOrDemo: boolean;
}

export interface CrossDomainMetricsSummary {
  readonly revenue: {
    readonly mrrUsd: number;
    readonly arrUsd: number;
    readonly growthMoMPct: number;
    readonly netRevenueRetentionPct: number;
  };
  readonly customer: {
    readonly activeCustomersCount: number;
    readonly monthlyChurnRatePct: number;
    readonly avgCustomerLtvUsd: number;
    readonly highRiskChurnCount: number;
  };
  readonly marketing: {
    readonly blendedCacUsd: number;
    readonly returnOnAdSpend: number;
    readonly activeCampaignsCount: number;
    readonly pipelineLeadCount: number;
  };
  readonly operations: {
    readonly systemUptimePct: number;
    readonly errorRatePct: number;
    readonly activeBreakersCount: number;
    readonly pendingApprovalsCount: number;
  };
  readonly governance: {
    readonly currentAutonomyLevel: GovernanceAutonomyLevel;
    readonly isEmergencyStopActive: boolean;
    readonly dailySpendTotalUsd: number;
    readonly dailySpendLimitUsd: number;
  };
  readonly strategy: {
    readonly activeObjectivesCount: number;
    readonly strategicAlignmentScore: number;
    readonly inProgressInitiativesCount: number;
  };
  readonly knowledgeGraph: {
    readonly totalNodes: number;
    readonly totalEdges: number;
    readonly graphDensityScore: number;
  };
}

export interface SystemReadinessSubsystemCheck {
  readonly subsystem: string;
  readonly ready: boolean;
  readonly latencyMs: number;
  readonly message: string;
}

export interface SystemReadinessReport {
  readonly status: 'READY' | 'DEGRADED' | 'NOT_READY';
  readonly score: number; // 0 - 100
  readonly checks: ReadonlyArray<SystemReadinessSubsystemCheck>;
  readonly emergencyStopActive: boolean;
  readonly activeIncidentsCount: number;
  readonly checkedAt: string;
}

export interface StageExecutionReport {
  readonly stage: OperatingSystemStage;
  readonly status: 'COMPLETED' | 'SKIPPED' | 'FAILED' | 'RECOVERED';
  readonly durationMs: number;
  readonly summary: string;
  readonly data?: Record<string, unknown>;
}

export interface OperatingSystemCycleRecord {
  readonly cycleId: string;
  readonly workspaceId: string;
  readonly stage: OperatingSystemStage;
  readonly status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'RECOVERED';
  readonly stageReports: Record<OperatingSystemStage, StageExecutionReport>;
  readonly recoveryAttempted: boolean;
  readonly recoverySummary?: string;
  readonly totalDurationMs: number;
  readonly createdAt: string;
  readonly completedAt?: string;
}

export interface OperatingSystemAuditEntry {
  readonly entryId: string;
  readonly workspaceId: string;
  readonly cycleId?: string;
  readonly subsystem: string;
  readonly eventType: string;
  readonly actorUserId: string;
  readonly actorRole: UserRole | string;
  readonly classification?: string;
  readonly outcome: 'SUCCESS' | 'BLOCKED' | 'REQUIRES_APPROVAL' | 'RECOVERED' | 'FAILED';
  readonly riskScore: number;
  readonly costUsd: number;
  readonly description: string;
  readonly metadata?: Record<string, unknown>;
  readonly createdAt: string;
}

export interface UnifiedBusinessOperatingState {
  readonly workspaceId: string;
  readonly snapshotId: string;
  readonly timestamp: string;
  readonly overallHealthScore: number; // 0 - 100
  readonly systemReadiness: SystemReadinessReport;
  readonly epistemicIntegrity: EpistemicIntegrityMetrics;
  readonly crossDomainMetrics: CrossDomainMetricsSummary;
  readonly activeCycle?: OperatingSystemCycleRecord;
  readonly recentAuditTrail: ReadonlyArray<OperatingSystemAuditEntry>;
  readonly executiveSummary: string;
  readonly provenance: OperatingSystemProvenance;
}

export interface AuditorOperatingSystemVerdict {
  readonly status: 'CERTIFIED_OPERATIONAL' | 'DEGRADED' | 'NON_COMPLIANT';
  readonly score: number; // 0 - 100
  readonly checks: ReadonlyArray<{
    readonly checkId: string;
    readonly name: string;
    readonly passed: boolean;
    readonly detail: string;
  }>;
  readonly evaluatedAt: string;
}

export interface CrossSystemRecoveryResult {
  readonly recoveryId: string;
  readonly workspaceId: string;
  readonly failedSubsystem: string;
  readonly actionsExecuted: ReadonlyArray<string>;
  readonly recoveredStatus: 'RESOLVED' | 'REQUIRES_MANUAL_INTERVENTION';
  readonly resetCircuitBreakersCount: number;
  readonly emergencyStopCleared: boolean;
  readonly recoveryTimestamp: string;
  readonly message: string;
}

export interface OperatingSystemCopilotResponse {
  readonly query: string;
  readonly answer: string;
  readonly confidence: number;
  readonly evidenceSources: ReadonlyArray<{
    readonly domain: string;
    readonly metric: string;
    readonly value: unknown;
    readonly status: EpistemicStatus;
  }>;
  readonly groundedAuditRef: string;
  readonly timestamp: string;
}
