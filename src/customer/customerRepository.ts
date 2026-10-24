/**
 * PHASE 3.9 — CUSTOMER INTELLIGENCE REPOSITORY
 *
 * Provides persistent SQLite storage with workspace isolation for:
 * - Customer 360 profiles
 * - Segments & segment memberships
 * - Churn & retention risks
 * - Customer opportunities
 * - Cohorts & lifecycle transitions
 * - Outcome learnings
 */

import type { DatabaseProvider } from '../data/database';
import { redactSecrets } from '../integrations/integrationSecurity';
import type {
  Customer360Profile,
  CustomerCohortRecord,
  CustomerJourneyStageAnalysis,
  CustomerLearningRecord,
  CustomerOpportunityRecord,
  CustomerRiskRecord,
  CustomerSegmentRecord,
} from './customerTypes';

export class CustomerRepository {
  constructor(private readonly db: DatabaseProvider) {}

  // ============================================================================
  // CUSTOMER PROFILES
  // ============================================================================

  public insertProfile(profile: Customer360Profile): void {
    const sanitizedFlags = redactSecrets(profile.flags || {});
    this.db.execute(
      `INSERT OR REPLACE INTO customer_profiles (
        customer_id, workspace_id, external_id, name, email, company_name,
        plan_tier, lifecycle_stage, status, mrr_usd, arr_usd, total_spend_usd,
        total_orders_count, first_seen_at, last_active_at, days_inactive,
        segments_json, risk_score, health_score, is_demo, provenance_json,
        interactions_json, flags_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        profile.customerId,
        profile.workspaceId,
        profile.externalId,
        profile.name,
        profile.email,
        profile.companyName,
        profile.planTier,
        profile.lifecycleStage,
        profile.status,
        profile.mrrUsd,
        profile.arrUsd,
        profile.totalSpendUsd,
        profile.totalOrdersCount,
        profile.firstSeenAt,
        profile.lastActiveAt,
        profile.daysInactive,
        JSON.stringify(profile.segments || []),
        profile.riskScore,
        profile.healthScore,
        profile.isDemo ? 1 : 0,
        JSON.stringify(profile.provenance),
        JSON.stringify(profile.recentInteractions || []),
        JSON.stringify(sanitizedFlags),
        new Date().toISOString(),
      ]
    );
  }

  public listProfiles(workspaceId: string, limit = 50): Customer360Profile[] {
    const rows = this.db.query<any>(
      `SELECT * FROM customer_profiles WHERE workspace_id = ? ORDER BY last_active_at DESC LIMIT ?`,
      [workspaceId, limit]
    );

    return rows.map((r) => this.mapProfileRow(r));
  }

  public getProfileById(workspaceId: string, customerId: string): Customer360Profile | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM customer_profiles WHERE workspace_id = ? AND customer_id = ?`,
      [workspaceId, customerId]
    );

    return row ? this.mapProfileRow(row) : null;
  }

  public countProfiles(workspaceId: string): { total: number; demo: number; real: number } {
    const row = this.db.queryOne<{ total: number; demo_count: number; real_count: number }>(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN is_demo = 1 THEN 1 ELSE 0 END) as demo_count,
        SUM(CASE WHEN is_demo = 0 THEN 1 ELSE 0 END) as real_count
       FROM customer_profiles WHERE workspace_id = ?`,
      [workspaceId]
    );

    return {
      total: Number(row?.total || 0),
      demo: Number(row?.demo_count || 0),
      real: Number(row?.real_count || 0),
    };
  }

  // ============================================================================
  // RISKS
  // ============================================================================

  public insertRisk(risk: CustomerRiskRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO customer_risks (
        risk_id, workspace_id, customer_id, customer_name, risk_type,
        severity, numerical_evidence_json, confidence, freshness,
        provenance_json, recommended_action, measurement_plan, status, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        risk.riskId,
        risk.workspaceId,
        risk.customerId,
        risk.customerName,
        risk.riskType,
        risk.severity,
        JSON.stringify(risk.numericalEvidence),
        risk.confidence,
        risk.freshness,
        JSON.stringify(risk.provenance),
        risk.recommendedAction,
        risk.measurementPlan,
        risk.status,
        risk.detectedAt,
      ]
    );
  }

  public listRisks(workspaceId: string, limit = 50): CustomerRiskRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM customer_risks WHERE workspace_id = ? ORDER BY detected_at DESC LIMIT ?`,
      [workspaceId, limit]
    );

    return rows.map((r) => ({
      riskId: r.risk_id,
      workspaceId: r.workspace_id,
      customerId: r.customer_id,
      customerName: r.customer_name,
      riskType: r.risk_type,
      severity: r.severity,
      numericalEvidence: JSON.parse(r.numerical_evidence_json || '{}'),
      confidence: Number(r.confidence),
      freshness: r.freshness,
      provenance: JSON.parse(r.provenance_json || '{}'),
      recommendedAction: r.recommended_action,
      measurementPlan: r.measurement_plan,
      detectedAt: r.detected_at,
      status: r.status,
    }));
  }

  public updateRiskStatus(workspaceId: string, riskId: string, status: 'ACTIVE' | 'MITIGATED' | 'DISMISSED'): void {
    this.db.execute(
      `UPDATE customer_risks SET status = ? WHERE workspace_id = ? AND risk_id = ?`,
      [status, workspaceId, riskId]
    );
  }

  // ============================================================================
  // OPPORTUNITIES
  // ============================================================================

  public insertOpportunity(opp: CustomerOpportunityRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO customer_opportunities (
        opportunity_id, workspace_id, customer_id, target_segment, category,
        title, description, evidence_json, expected_impact_json, confidence,
        cost_usd, effort_hours, risk_level, dependencies_json, time_to_impact_days,
        measurement_plan_json, status, is_demo, provenance_json, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        opp.opportunityId,
        opp.workspaceId,
        opp.customerId || null,
        opp.targetSegment || null,
        opp.category,
        opp.title,
        opp.description,
        JSON.stringify(opp.evidence || []),
        JSON.stringify(opp.expectedImpactEstimate),
        opp.confidence,
        opp.costUsd,
        opp.effortHours,
        opp.riskLevel,
        JSON.stringify(opp.dependencies || []),
        opp.timeToImpactDays,
        JSON.stringify(opp.measurementPlan),
        opp.status,
        opp.isDemo ? 1 : 0,
        JSON.stringify(opp.provenance),
        opp.detectedAt,
      ]
    );
  }

  public listOpportunities(workspaceId: string): CustomerOpportunityRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM customer_opportunities WHERE workspace_id = ? ORDER BY detected_at DESC`,
      [workspaceId]
    );

    return rows.map((r) => ({
      opportunityId: r.opportunity_id,
      workspaceId: r.workspace_id,
      customerId: r.customer_id || undefined,
      targetSegment: r.target_segment || undefined,
      category: r.category,
      title: r.title,
      description: r.description,
      evidence: JSON.parse(r.evidence_json || '[]'),
      expectedImpactEstimate: JSON.parse(r.expected_impact_json || '{}'),
      confidence: Number(r.confidence),
      costUsd: Number(r.cost_usd),
      effortHours: Number(r.effort_hours),
      riskLevel: r.risk_level,
      dependencies: JSON.parse(r.dependencies_json || '[]'),
      timeToImpactDays: Number(r.time_to_impact_days),
      measurementPlan: JSON.parse(r.measurement_plan_json || '{}'),
      status: r.status,
      isDemo: Boolean(r.is_demo),
      provenance: JSON.parse(r.provenance_json || '{}'),
      detectedAt: r.detected_at,
    }));
  }

  public updateOpportunityStatus(workspaceId: string, opportunityId: string, status: string): void {
    this.db.execute(
      `UPDATE customer_opportunities SET status = ? WHERE workspace_id = ? AND opportunity_id = ?`,
      [status, workspaceId, opportunityId]
    );
  }

  // ============================================================================
  // LEARNINGS
  // ============================================================================

  public insertLearning(learning: CustomerLearningRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO customer_learning (
        learning_id, workspace_id, opportunity_id, target_segment,
        expected_impact_rate, measured_impact_rate, variance_percent,
        root_cause, verified_memory_id, is_demo, provenance_json, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        learning.learningId,
        learning.workspaceId,
        learning.opportunityId || null,
        learning.targetSegment || null,
        learning.expectedImpactRate,
        learning.measuredImpactRate,
        learning.variancePercent,
        learning.rootCause,
        learning.verifiedMemoryId || null,
        learning.isDemo ? 1 : 0,
        JSON.stringify(learning.provenance),
        learning.recordedAt,
      ]
    );
  }

  public listLearnings(workspaceId: string): CustomerLearningRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM customer_learning WHERE workspace_id = ? ORDER BY recorded_at DESC`,
      [workspaceId]
    );

    return rows.map((r) => ({
      learningId: r.learning_id,
      workspaceId: r.workspace_id,
      opportunityId: r.opportunity_id || null,
      targetSegment: r.target_segment || undefined,
      expectedImpactRate: Number(r.expected_impact_rate),
      measuredImpactRate: Number(r.measured_impact_rate),
      variancePercent: Number(r.variance_percent),
      rootCause: r.root_cause,
      verifiedMemoryId: r.verified_memory_id || null,
      isDemo: Boolean(r.is_demo),
      provenance: JSON.parse(r.provenance_json || '{}'),
      recordedAt: r.recorded_at,
    }));
  }

  // ============================================================================
  // PRIVATE MAPPER
  // ============================================================================

  private mapProfileRow(r: any): Customer360Profile {
    return {
      customerId: r.customer_id,
      workspaceId: r.workspace_id,
      externalId: r.external_id,
      name: r.name,
      email: r.email,
      companyName: r.company_name,
      planTier: r.plan_tier,
      lifecycleStage: r.lifecycle_stage,
      status: r.status,
      mrrUsd: Number(r.mrr_usd),
      arrUsd: Number(r.arr_usd),
      totalSpendUsd: Number(r.total_spend_usd),
      totalOrdersCount: Number(r.total_orders_count),
      firstSeenAt: r.first_seen_at,
      lastActiveAt: r.last_active_at,
      daysInactive: Number(r.days_inactive),
      segments: JSON.parse(r.segments_json || '[]'),
      riskScore: Number(r.risk_score),
      healthScore: Number(r.health_score),
      isDemo: Boolean(r.is_demo),
      provenance: JSON.parse(r.provenance_json || '{}'),
      recentInteractions: JSON.parse(r.interactions_json || '[]'),
      flags: JSON.parse(r.flags_json || '{}'),
    };
  }
}
