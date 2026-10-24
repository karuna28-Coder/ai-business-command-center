/**
 * PHASE 3.10 — MARKETING & SALES INTELLIGENCE REPOSITORY
 *
 * Provides persistent SQLite storage with workspace isolation for:
 * - Marketing campaigns
 * - Leads
 * - Sales pipeline deals
 * - Marketing attributions
 * - Marketing/sales opportunities
 * - Marketing learnings
 */

import type { DatabaseProvider } from '../data/database';
import { redactSecrets } from '../integrations/integrationSecurity';
import type {
  AttributionRecord,
  CampaignRecord,
  LeadRecord,
  MarketingLearningRecord,
  MarketingOpportunityRecord,
  SalesDealRecord,
} from './marketingTypes';

export class MarketingRepository {
  constructor(private readonly db: DatabaseProvider) {}

  // ============================================================================
  // CAMPAIGNS
  // ============================================================================

  public insertCampaign(campaign: CampaignRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO marketing_campaigns (
        campaign_id, workspace_id, external_id, name, channel, status,
        budget_usd, spend_usd, impressions, clicks, ctr_percent, cpc_usd,
        leads_count, qualified_leads_count, opportunities_count, customers_count,
        conversion_rate_percent, cac_usd, revenue_usd, roas, roi_percent,
        performance_status, is_demo, provenance_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        campaign.campaignId,
        campaign.workspaceId,
        campaign.externalId,
        campaign.name,
        campaign.channel,
        campaign.status,
        campaign.budgetUsd,
        campaign.spendUsd,
        campaign.impressions,
        campaign.clicks,
        campaign.ctrPercent,
        campaign.cpcUsd,
        campaign.leadsCount,
        campaign.qualifiedLeadsCount,
        campaign.opportunitiesCount,
        campaign.customersCount,
        campaign.conversionRatePercent,
        campaign.cacUsd,
        campaign.revenueUsd,
        campaign.roas,
        campaign.roiPercent,
        campaign.performanceStatus,
        campaign.isDemo ? 1 : 0,
        JSON.stringify(campaign.provenance),
        campaign.createdAt,
        campaign.updatedAt || new Date().toISOString(),
      ]
    );
  }

  public listCampaigns(workspaceId: string, limit = 50): CampaignRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM marketing_campaigns WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapCampaignRow(r));
  }

  public getCampaignById(workspaceId: string, campaignId: string): CampaignRecord | null {
    const rows = this.db.query<any>(
      `SELECT * FROM marketing_campaigns WHERE workspace_id = ? AND campaign_id = ? LIMIT 1`,
      [workspaceId, campaignId]
    );
    return rows.length > 0 ? this.mapCampaignRow(rows[0]) : null;
  }

  public countCampaigns(workspaceId: string): number {
    const rows = this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM marketing_campaigns WHERE workspace_id = ?`,
      [workspaceId]
    );
    return Number(rows[0]?.total || 0);
  }

  // ============================================================================
  // LEADS
  // ============================================================================

  public insertLead(lead: LeadRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO marketing_leads (
        lead_id, workspace_id, external_id, name, email, company,
        source_channel, campaign_id, lead_score, qualification_status,
        engagement_score, conversion_likelihood_percent, days_aging,
        last_activity_at, follow_up_status, is_demo, provenance_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        lead.leadId,
        lead.workspaceId,
        lead.externalId,
        lead.name,
        lead.email,
        lead.company,
        lead.sourceChannel,
        lead.campaignId || null,
        lead.leadScore,
        lead.qualificationStatus,
        lead.engagementScore,
        lead.conversionLikelihoodPercent,
        lead.daysAging,
        lead.lastActivityAt,
        lead.followUpStatus,
        lead.isDemo ? 1 : 0,
        JSON.stringify(lead.provenance),
        lead.createdAt,
        lead.updatedAt || new Date().toISOString(),
      ]
    );
  }

  public listLeads(workspaceId: string, limit = 100): LeadRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM marketing_leads WHERE workspace_id = ? ORDER BY last_activity_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapLeadRow(r));
  }

  public getLeadById(workspaceId: string, leadId: string): LeadRecord | null {
    const rows = this.db.query<any>(
      `SELECT * FROM marketing_leads WHERE workspace_id = ? AND lead_id = ? LIMIT 1`,
      [workspaceId, leadId]
    );
    return rows.length > 0 ? this.mapLeadRow(rows[0]) : null;
  }

  public countLeads(workspaceId: string): number {
    const rows = this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM marketing_leads WHERE workspace_id = ?`,
      [workspaceId]
    );
    return Number(rows[0]?.total || 0);
  }

  // ============================================================================
  // SALES PIPELINE DEALS
  // ============================================================================

  public insertDeal(deal: SalesDealRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO sales_deals (
        deal_id, workspace_id, external_id, lead_id, customer_id,
        deal_name, company_name, stage, value_usd, win_probability_percent,
        days_in_stage, close_date_estimated, expected_revenue_usd,
        is_stalled, assigned_rep, is_demo, provenance_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        deal.dealId,
        deal.workspaceId,
        deal.externalId,
        deal.leadId || null,
        deal.customerId || null,
        deal.dealName,
        deal.companyName,
        deal.stage,
        deal.valueUsd,
        deal.winProbabilityPercent,
        deal.daysInStage,
        deal.closeDateEstimated,
        deal.expectedRevenueUsd,
        deal.isStalled ? 1 : 0,
        deal.assignedRep,
        deal.isDemo ? 1 : 0,
        JSON.stringify(deal.provenance),
        deal.createdAt,
        deal.updatedAt || new Date().toISOString(),
      ]
    );
  }

  public listDeals(workspaceId: string, limit = 100): SalesDealRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM sales_deals WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapDealRow(r));
  }

  public countDeals(workspaceId: string): number {
    const rows = this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM sales_deals WHERE workspace_id = ?`,
      [workspaceId]
    );
    return Number(rows[0]?.total || 0);
  }

  // ============================================================================
  // ATTRIBUTIONS
  // ============================================================================

  public insertAttribution(attr: AttributionRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO marketing_attributions (
        attribution_id, workspace_id, attribution_model, campaign_id,
        channel, customer_id, total_touchpoints, attributed_revenue_usd,
        confidence, assumptions_json, status, provenance_json, calculated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        attr.attributionId,
        attr.workspaceId,
        attr.attributionModel,
        attr.campaignId || null,
        attr.channel,
        attr.customerId || null,
        attr.totalTouchpoints,
        attr.attributedRevenueUsd,
        attr.confidence,
        JSON.stringify(attr.assumptions || []),
        attr.status,
        JSON.stringify(attr.provenance),
        attr.calculatedAt,
      ]
    );
  }

  public listAttributions(workspaceId: string, limit = 50): AttributionRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM marketing_attributions WHERE workspace_id = ? ORDER BY calculated_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => ({
      attributionId: r.attribution_id,
      workspaceId: r.workspace_id,
      attributionModel: r.attribution_model,
      campaignId: r.campaign_id || undefined,
      channel: r.channel,
      customerId: r.customer_id || undefined,
      totalTouchpoints: Number(r.total_touchpoints),
      attributedRevenueUsd: Number(r.attributed_revenue_usd),
      confidence: Number(r.confidence),
      assumptions: JSON.parse(r.assumptions_json || '[]'),
      status: r.status,
      provenance: JSON.parse(r.provenance_json || '{}'),
      calculatedAt: r.calculated_at,
    }));
  }

  // ============================================================================
  // OPPORTUNITIES
  // ============================================================================

  public insertOpportunity(opp: MarketingOpportunityRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO marketing_opportunities (
        opportunity_id, workspace_id, category, title, description,
        evidence_json, expected_impact_json, confidence, cost_usd,
        effort_hours, risk_level, dependencies_json, time_to_impact_days,
        measurement_plan_json, status, is_demo, provenance_json, detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        opp.opportunityId,
        opp.workspaceId,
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

  public listOpportunities(workspaceId: string, limit = 50): MarketingOpportunityRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM marketing_opportunities WHERE workspace_id = ? ORDER BY detected_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => this.mapOpportunityRow(r));
  }

  public updateOpportunityStatus(
    workspaceId: string,
    opportunityId: string,
    status: MarketingOpportunityRecord['status']
  ): void {
    this.db.execute(
      `UPDATE marketing_opportunities SET status = ? WHERE workspace_id = ? AND opportunity_id = ?`,
      [status, workspaceId, opportunityId]
    );
  }

  // ============================================================================
  // LEARNINGS
  // ============================================================================

  public insertLearning(learning: MarketingLearningRecord): void {
    this.db.execute(
      `INSERT OR REPLACE INTO marketing_learnings (
        learning_id, workspace_id, opportunity_id, category,
        expected_impact_usd, measured_impact_usd, variance_percent,
        root_cause, verified_memory_id, is_demo, provenance_json, recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        learning.learningId,
        learning.workspaceId,
        learning.opportunityId || null,
        learning.category || null,
        learning.expectedImpactUsd,
        learning.measuredImpactUsd,
        learning.variancePercent,
        learning.rootCause,
        learning.verifiedMemoryId || null,
        learning.isDemo ? 1 : 0,
        JSON.stringify(learning.provenance),
        learning.recordedAt,
      ]
    );
  }

  public listLearnings(workspaceId: string, limit = 50): MarketingLearningRecord[] {
    const rows = this.db.query<any>(
      `SELECT * FROM marketing_learnings WHERE workspace_id = ? ORDER BY recorded_at DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => ({
      learningId: r.learning_id,
      workspaceId: r.workspace_id,
      opportunityId: r.opportunity_id || null,
      category: r.category || undefined,
      expectedImpactUsd: Number(r.expected_impact_usd),
      measuredImpactUsd: Number(r.measured_impact_usd),
      variancePercent: Number(r.variance_percent),
      rootCause: r.root_cause,
      verifiedMemoryId: r.verified_memory_id || null,
      isDemo: Boolean(r.is_demo),
      provenance: JSON.parse(r.provenance_json || '{}'),
      recordedAt: r.recorded_at,
    }));
  }

  // ============================================================================
  // ROW MAPPERS
  // ============================================================================

  private mapCampaignRow(r: any): CampaignRecord {
    return {
      campaignId: r.campaign_id,
      workspaceId: r.workspace_id,
      externalId: r.external_id,
      name: r.name,
      channel: r.channel,
      status: r.status,
      budgetUsd: Number(r.budget_usd),
      spendUsd: Number(r.spend_usd),
      impressions: Number(r.impressions),
      clicks: Number(r.clicks),
      ctrPercent: Number(r.ctr_percent),
      cpcUsd: Number(r.cpc_usd),
      leadsCount: Number(r.leads_count),
      qualifiedLeadsCount: Number(r.qualified_leads_count),
      opportunitiesCount: Number(r.opportunities_count),
      customersCount: Number(r.customers_count),
      conversionRatePercent: Number(r.conversion_rate_percent),
      cacUsd: Number(r.cac_usd),
      revenueUsd: Number(r.revenue_usd),
      roas: Number(r.roas),
      roiPercent: Number(r.roi_percent),
      performanceStatus: r.performance_status,
      isDemo: Boolean(r.is_demo),
      provenance: JSON.parse(r.provenance_json || '{}'),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  private mapLeadRow(r: any): LeadRecord {
    return {
      leadId: r.lead_id,
      workspaceId: r.workspace_id,
      externalId: r.external_id,
      name: r.name,
      email: r.email,
      company: r.company,
      sourceChannel: r.source_channel,
      campaignId: r.campaign_id || undefined,
      leadScore: Number(r.lead_score),
      qualificationStatus: r.qualification_status,
      engagementScore: Number(r.engagement_score),
      conversionLikelihoodPercent: Number(r.conversion_likelihood_percent),
      daysAging: Number(r.days_aging),
      lastActivityAt: r.last_activity_at,
      followUpStatus: r.follow_up_status,
      isDemo: Boolean(r.is_demo),
      provenance: JSON.parse(r.provenance_json || '{}'),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  private mapDealRow(r: any): SalesDealRecord {
    return {
      dealId: r.deal_id,
      workspaceId: r.workspace_id,
      externalId: r.external_id,
      leadId: r.lead_id || undefined,
      customerId: r.customer_id || undefined,
      dealName: r.deal_name,
      companyName: r.company_name,
      stage: r.stage,
      valueUsd: Number(r.value_usd),
      winProbabilityPercent: Number(r.win_probability_percent),
      daysInStage: Number(r.days_in_stage),
      closeDateEstimated: r.close_date_estimated,
      expectedRevenueUsd: Number(r.expected_revenue_usd),
      isStalled: Boolean(r.is_stalled),
      assignedRep: r.assigned_rep,
      isDemo: Boolean(r.is_demo),
      provenance: JSON.parse(r.provenance_json || '{}'),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  private mapOpportunityRow(r: any): MarketingOpportunityRecord {
    return {
      opportunityId: r.opportunity_id,
      workspaceId: r.workspace_id,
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
    };
  }
}
