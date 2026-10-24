/**
 * STAGE 2.4 — ZOD STRUCTURED OUTPUT SCHEMAS FOR ALL 8 AGENTS
 */

import { z } from 'zod';
import type { AgentId, BusinessBrief } from '../types';

export const AgentOutputSchema = z
  .object({
    agentId: z.string(),
    summary: z.string().min(5),
    keyFindings: z.array(z.string()).min(1),
    recommendations: z.array(z.string()).min(1),
    metrics: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
    generatedAt: z.string(),
  })
  .passthrough();

export function buildDeterministicAgentOutput(
  agentId: AgentId,
  brief: BusinessBrief,
  customInstruction?: string
): Record<string, any> {
  const company = brief.businessName || brief.name || 'Veloce Cloud AI';
  const nowIso = new Date().toISOString();

  const baseByAgent: Record<AgentId, Record<string, any>> = {
    research: {
      agentId: 'research',
      summary: `Market & Competitive Intelligence for ${company} in ${brief.industry}`,
      marketSizeTam: '$14.8B Global FinOps & Cloud Optimization Market (24.6% CAGR)',
      icpProfile: brief.targetAudience,
      keyFindings: [
        `Enterprise cloud GPU and Kubernetes waste averages 32% across target ${brief.industry} organizations`,
        `Primary buyer trigger is unforecasted cloud spend variance exceeding 15% quarter-over-quarter`,
        `Competitors (${(brief.competitors || ['Cast AI', 'Vantage']).join(', ')}) lack autonomous commitment + workload right-sizing in a single loop`,
      ],
      recommendations: [
        'Position 14-day read-only telemetry savings audit as primary zero-friction entry point',
        'Anchor ROI messaging on guaranteed net savings within first billing cycle',
      ],
      metrics: {
        tamBillionsUsd: 14.8,
        cagrPercent: 24.6,
        avgBuyerUrgencyScore: 89,
      },
      generatedAt: nowIso,
    },
    product: {
      agentId: 'product',
      summary: `Product Packaging, Pricing & Value Architecture for ${company}`,
      coreOffer: brief.productOffer,
      pricingModel: brief.pricePoint,
      keyFindings: [
        'Hybrid pricing (base platform fee + performance % of verified savings) removes CFO procurement friction',
        '15-minute non-intrusive Kubernetes controller onboarding maximizes technical buyer trust',
      ],
      recommendations: [
        'Bundle automated SOC2 read-only audit mode for fast-track security approval',
        'Include executive live FinOps savings dashboard in standard tier',
      ],
      metrics: {
        targetGrossMarginPercent: 84,
        timeToValueDays: 14,
        projectedNdrPercent: 122,
      },
      generatedAt: nowIso,
    },
    leads: {
      agentId: 'leads',
      summary: `High-Intent B2B Lead Generation & Account Scoring Strategy for ${company}`,
      targetSegments: ['Series B-D AI/ML SaaS', 'High-scale Kubernetes FinTech platforms'],
      keyFindings: [
        'Accounts with 50+ Kubernetes nodes and active SRE hiring convert at 3.2x baseline rate',
        'Direct outreach to VP Infrastructure + FinOps Director multi-threading lifts SQL rate by 41%',
      ],
      recommendations: [
        'Prioritize top 100 accounts exhibiting multi-cloud GPU expansion signals',
        'Automate personalized cloud waste teardown reports per target domain',
      ],
      metrics: {
        targetMonthlyMqls: 65,
        sqlConversionRatePercent: 28,
        avgPipelinePerLeadUsd: 42000,
      },
      generatedAt: nowIso,
    },
    content: {
      agentId: 'content',
      summary: `Authority Content & Technical Thought Leadership Engine for ${company}`,
      editorialPillars: [
        'Zero-Downtime Kubernetes Right-Sizing Benchmarks',
        'GPU Cluster Utilization & Spot Instance Orchestration',
        'FinOps Board Reporting Templates',
      ],
      keyFindings: [
        'Engineering leaders engage 4.1x more with empirical benchmark teardowns than generic whitepapers',
        'Interactive cloud waste calculators drive 24% visitor-to-assessment conversion',
      ],
      recommendations: [
        'Publish weekly anonymized Kubernetes cost teardown case studies',
        'Distribute technical architecture diagrams via LinkedIn & CNCF community channels',
      ],
      metrics: {
        organicPipelineSharePercent: 38,
        calculatorConversionPercent: 24,
      },
      generatedAt: nowIso,
    },
    ads: {
      agentId: 'ads',
      summary: `Paid Acquisition & Account-Based Demand Capture Plan for ${company}`,
      budgetAllocation: brief.budget,
      channels: ['LinkedIn ABM Sponsored Executive Briefings', 'High-Intent Search (FinOps / EKS Cost)'],
      keyFindings: [
        'LinkedIn Conversation Ads paired with 14-day shadow audit offer yield $310 cost-per-SQL',
        'Competitor comparison landing pages capture bottom-of-funnel intent at 14.2% CVR',
      ],
      recommendations: [
        'Allocate 60% of budget to ABM matched account lists and 40% to high-intent search capture',
        'Retarget technical documentation visitors with SOC2 architecture proof points',
      ],
      metrics: {
        targetCacPaybackMonths: 6.8,
        roasMultiplier: 4.9,
      },
      generatedAt: nowIso,
    },
    sales: {
      agentId: 'sales',
      summary: `Enterprise Consultative Sales Playbook & Closing Framework for ${company}`,
      salesMotion: '14-Day Telemetry Shadow Audit -> Technical Validation -> CFO ROI Sign-Off',
      keyFindings: [
        'Showing live cluster over-provisioning within 48 hours of discovery call compresses sales cycle to 21 days',
        'Pre-answering workload stability & rollback guarantees eliminates SRE objections',
      ],
      recommendations: [
        'Enforce mutual action plan (MAP) tied to verified savings threshold on every qualified deal',
        'Equip AEs with instant CFO payback calculator during commercial review',
      ],
      metrics: {
        targetWinRatePercent: 34,
        avgSalesCycleDays: 21,
        acvTargetUsd: 45000,
      },
      generatedAt: nowIso,
    },
    operations: {
      agentId: 'operations',
      summary: `Customer Onboarding, SLA Governance & RevOps Execution Plan for ${company}`,
      slaCommitments: ['99.99% controller availability', 'Zero unapproved production pod evictions'],
      keyFindings: [
        'Automated Day-1 telemetry verification reduces onboarding engineering effort by 78%',
        'Bi-weekly automated FinOps executive digest drives 96% gross retention',
      ],
      recommendations: [
        'Standardize 15-minute Terraform/Helm onboarding runbook across all enterprise cohorts',
        'Trigger automated expansion play when customer cluster node count grows >25%',
      ],
      metrics: {
        onboardingTimeMinutes: 15,
        grossRetentionPercent: 96,
      },
      generatedAt: nowIso,
    },
    auditor: {
      agentId: 'auditor',
      summary: `Executive Risk, Compliance & Unit Economics Audit for ${company}`,
      overallReadinessScore: 93,
      keyFindings: [
        'GTM unit economics (LTV:CAC 4.6x, 6.8-month payback) exceed enterprise SaaS top-decile benchmarks',
        'Strict human-in-the-loop approval gates and SOC2 read-only defaults mitigate operational risk',
      ],
      recommendations: [
        'Maintain mandatory stage approval gates before activating paid spend or outbound sequences',
        'Review dead-letter and anomaly queues weekly via SRE Command Center',
      ],
      metrics: {
        readinessScore: 93,
        complianceRiskLevel: 'LOW',
      },
      generatedAt: nowIso,
    },
  };

  const base = { ...baseByAgent[agentId] };
  if (customInstruction) {
    base.customInstructionApplied = customInstruction;
  }
  return base;
}
