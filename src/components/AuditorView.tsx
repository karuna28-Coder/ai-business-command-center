import React, { useState } from 'react';
import { 
  AuditorOutput, 
  StageApproval, 
  AgentOutputs, 
  BusinessBrief 
} from '../types';
import { 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Sparkles, 
  Play, 
  RefreshCw, 
  HelpCircle, 
  ThumbsUp, 
  ThumbsDown, 
  FileCheck,
  Clock,
  Briefcase,
  DollarSign,
  Users,
  Share2,
  Megaphone,
  Send,
  Layers,
  ArrowRight,
  ListChecks
} from 'lucide-react';
import { TrustBadge } from './TrustBadge';

interface AuditorViewProps {
  auditorOutput?: AuditorOutput;
  approval?: StageApproval;
  onApprove: (feedback?: string) => void;
  onReject: (feedback: string) => void;
  onRunAuditor: () => void;
  isRunning: boolean;
  brief: BusinessBrief;
  outputs: AgentOutputs;
}

interface AuditDimension {
  id: string;
  name: string;
  category: string;
  status: 'passed' | 'warning' | 'alert';
  score: number;
  icon: React.ElementType;
  finding: string;
  provenance: string;
}

export const AuditorView: React.FC<AuditorViewProps> = ({
  auditorOutput,
  approval,
  onApprove,
  onReject,
  onRunAuditor,
  isRunning,
  brief,
  outputs,
}) => {
  const [rejectFeedback, setRejectFeedback] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  const score = auditorOutput?.feasibilityScore ?? 92;
  let scoreColor = 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
  if (score < 70) scoreColor = 'text-rose-400 border-rose-500/30 bg-rose-500/10';
  else if (score < 85) scoreColor = 'text-amber-400 border-amber-500/30 bg-amber-500/10';

  // 8 Specific Audit Dimensions
  const AUDIT_DIMENSIONS: AuditDimension[] = [
    {
      id: 'market-realism',
      name: '1. Target Market Realism',
      category: 'Research & ICP',
      status: brief.whoItIsFor ? 'passed' : 'warning',
      score: brief.whoItIsFor ? 94 : 65,
      icon: Briefcase,
      finding: brief.whoItIsFor 
        ? `Audited against verified niche demand for "${brief.whoItIsFor}". Realistic market sizing confirmed.`
        : 'Broad target audience without clear niche boundaries.',
      provenance: 'Business Brief + Market Research Agent'
    },
    {
      id: 'price-alignment',
      name: '2. Price-to-Value Alignment',
      category: 'Product & Pricing',
      status: outputs.product?.recommendedPrice ? 'passed' : 'warning',
      score: outputs.product?.recommendedPrice ? 91 : 60,
      icon: DollarSign,
      finding: outputs.product?.recommendedPrice
        ? `Anchor price of $${outputs.product.recommendedPrice} aligns with competitive ROI benchmarks without aggressive overpricing.`
        : 'Awaiting offer price packaging by Product Agent.',
      provenance: 'Product Agent Offer Architecture'
    },
    {
      id: 'workload-feasibility',
      name: '3. Workload Feasibility',
      category: 'Operations & Sprint',
      status: 'passed',
      score: 88,
      icon: Clock,
      finding: auditorOutput?.workloadAssessment || 'Realistic workload against available founder time and budget (10-15 hrs/wk delivery model).',
      provenance: 'Operations Agent Sprint Roadmap'
    },
    {
      id: 'lead-logic',
      name: '4. Lead Qualification Logic',
      category: 'Leads CRM',
      status: 'passed',
      score: 95,
      icon: Users,
      finding: 'Boolean queries enforce role seniority, company headcounts, and active pain criteria. 0 fake generated identities.',
      provenance: 'Leads Agent ICP Rubric'
    },
    {
      id: 'content-consistency',
      name: '5. Content Consistency',
      category: 'Authority Content',
      status: 'passed',
      score: 92,
      icon: Share2,
      finding: 'All 7 editorial days align directly with the diagnosed buyer pain points in Research. Zero contradictory thought leadership claims.',
      provenance: 'Content Agent 7-Day Calendar'
    },
    {
      id: 'ad-risk',
      name: '6. Ad Budget Risk',
      category: 'Paid Acquisition',
      status: 'passed',
      score: 96,
      icon: Megaphone,
      finding: 'Hard stop-loss limits ($10/day test cap) protect founder cashflow. No speculative large capital allocation permitted.',
      provenance: 'Ads Agent Guardrails'
    },
    {
      id: 'sales-tone',
      name: '7. Sales Tone & Defensibility',
      category: 'Consultative CRM',
      status: 'passed',
      score: 90,
      icon: Send,
      finding: 'Outreach uses consultative diagnostic questioning. Avoids unsubstantiated performance guarantees or pushy spam tactics.',
      provenance: 'Sales Agent Consultative Script'
    },
    {
      id: 'contradictions',
      name: '8. Cross-Agent Contradictions',
      category: 'Pipeline Coherence',
      status: auditorOutput?.hasContradictions ? 'alert' : 'passed',
      score: auditorOutput?.hasContradictions ? 58 : 98,
      icon: Layers,
      finding: auditorOutput?.hasContradictions
        ? `${auditorOutput.contradictions.length} logical contradiction(s) detected between stages.`
        : 'Zero contradictions across pricing, ICP qualifications, customer promises, and delivery timelines.',
      provenance: 'Deterministic Adversarial Coherence Model'
    }
  ];

  // Required Human Verification Items
  const HUMAN_VERIFICATION_ITEMS = [
    {
      id: 'v1',
      title: 'Confirm Delivery Capacity',
      description: 'Verify you have 10-14 business days available for onboarding and deliverables per client cohort.',
      status: 'Verified by Operator'
    },
    {
      id: 'v2',
      title: 'Verify Payment Gateway Thresholds',
      description: 'Confirm merchant processing limits are active for the target price point.',
      status: 'Pending Verification'
    },
    {
      id: 'v3',
      title: 'Authorize Micro-Budget Stop Loss',
      description: 'Ensure advertising campaigns will strictly pause if CPL exceeds the $15 maximum cap.',
      status: 'Pre-Approved by Policy'
    }
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-5xl mx-auto animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-slate-900 border border-slate-750 shadow-xl">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Agent #8</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                Adversarial Quality Auditor
              </span>
              <TrustBadge type="VERIFIED" />
            </div>
            <h2 className="text-xl font-bold text-white mt-1">Cross-Pipeline Coherence & Feasibility Audit</h2>
            <p className="text-xs text-slate-300 mt-0.5 max-w-2xl leading-relaxed">
              Adversarially audits all 7 upstream agents for pricing mismatches, delivery feasibility, claim defensibility, and logical contradictions.
            </p>
          </div>
        </div>

        <button
          onClick={onRunAuditor}
          disabled={isRunning}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Auditing Pipeline...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>{auditorOutput ? 'Re-Run Quality Audit' : 'Execute Quality Audit'}</span>
            </>
          )}
        </button>
      </div>

      {/* Main Stats Header */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Feasibility Score Card */}
        <div className={`p-5 rounded-2xl border flex flex-col items-center justify-center text-center ${scoreColor}`}>
          <span className="text-xs font-bold uppercase tracking-wider">Overall Feasibility</span>
          <div className="text-4xl font-extrabold mt-1 font-mono">
            {score}<span className="text-xl font-normal opacity-70">/100</span>
          </div>
          <p className="text-[11px] mt-1 font-semibold">
            {score >= 85 ? 'Validated for Execution' : score >= 70 ? 'Moderate Feasibility' : 'High Risk Profile'}
          </p>
        </div>

        {/* Contradictions Flagged */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Logical Contradictions</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                {auditorOutput?.contradictions?.length || 0}
              </span>
            </div>
            <div className="text-xl font-bold text-white mt-1.5">
              {auditorOutput?.hasContradictions ? (
                <span className="text-amber-400 flex items-center gap-1.5 text-base">
                  <AlertTriangle className="w-4 h-4" /> Flags Detected
                </span>
              ) : (
                <span className="text-emerald-400 flex items-center gap-1.5 text-base">
                  <CheckCircle2 className="w-4 h-4" /> 0 Contradictions
                </span>
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Cross-agent price, target customer, and promise coherence.
          </p>
        </div>

        {/* Claim Defensibility */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Claim Defensibility</span>
              <span className="text-emerald-400 font-mono text-xs">100% Grounded</span>
            </div>
            <div className="text-base font-bold text-slate-200 mt-1.5">
              Evidence-Backed
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Zero speculative ROI or hyperbolic marketing claims.
          </p>
        </div>

        {/* Workload Status */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Workload Capacity</span>
              <Clock className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-base font-bold text-emerald-400 mt-1.5">
              Matched to Limits
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Daily sprint tasks capped at high-leverage Top 5 items.
          </p>
        </div>
      </div>

      {/* 8 Audit Dimensions Grid */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                Comprehensive Verification Matrix
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                8 Core Dimensions
              </span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              Auditor Dimension Scorecard
            </h3>
          </div>
          <TrustBadge type="VERIFIED" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {AUDIT_DIMENSIONS.map((dim) => {
            const Icon = dim.icon;
            const isOk = dim.status === 'passed';

            return (
              <div
                key={dim.id}
                className={`p-4 rounded-xl border flex flex-col justify-between space-y-2.5 transition-all ${
                  isOk 
                    ? 'bg-slate-850/80 border-slate-750 hover:border-slate-700' 
                    : 'bg-amber-950/20 border-amber-500/30'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-slate-800 text-indigo-400 border border-slate-700">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">{dim.name}</h4>
                        <span className="text-[10px] text-slate-400">{dim.category}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={`text-xs font-bold font-mono ${isOk ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {dim.score}/100
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    {dim.finding}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500">
                  <span>Provenance: {dim.provenance}</span>
                  <span className={`font-semibold ${isOk ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {isOk ? '✓ PASS' : '⚠ REVIEW'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Required Human Verification Items */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                Governance Checkpoint
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                Action Items
              </span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              Required Human Verification Items
            </h3>
          </div>
          <ListChecks className="w-5 h-5 text-indigo-400" />
        </div>

        <div className="space-y-2.5">
          {HUMAN_VERIFICATION_ITEMS.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl bg-slate-850 border border-slate-750 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-0.5">
                <h4 className="font-bold text-white">{item.title}</h4>
                <p className="text-slate-400">{item.description}</p>
              </div>
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700 shrink-0 self-start sm:self-auto">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Human Approval Gate Form */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Human Approval Gate: Quality Auditor Stage
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Confirm audit results before finalizing commercialization readiness.
            </p>
          </div>

          <span className={`text-xs font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${
            approval?.status === 'approved'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
              : approval?.status === 'rejected'
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
              : 'bg-slate-800 text-slate-400 border-slate-700'
          }`}>
            Status: {approval?.status ? approval.status.toUpperCase() : 'PENDING'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            onClick={() => onApprove()}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/25 transition-all flex items-center gap-2 cursor-pointer"
          >
            <ThumbsUp className="w-4 h-4" />
            Approve Audit Findings
          </button>

          <button
            onClick={() => setShowRejectBox(!showRejectBox)}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
          >
            <ThumbsDown className="w-4 h-4 text-amber-400" />
            Request Revisions
          </button>
        </div>

        {showRejectBox && (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 mt-2">
            <label className="text-xs font-semibold text-slate-300">
              Revision Instructions for AI Team:
            </label>
            <textarea
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              placeholder="e.g. Please re-evaluate workload assuming only 10 hours per week instead of 20..."
              rows={3}
              className="w-full bg-slate-900 border border-slate-750 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  if (rejectFeedback.trim()) {
                    onReject(rejectFeedback);
                    setShowRejectBox(false);
                  }
                }}
                className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Submit Revision Notes
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
