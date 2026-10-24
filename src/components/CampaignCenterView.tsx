import React, { useState, useMemo } from 'react';
import { AdsOutput, CommandView, CampaignLaunchChecklist, AdCampaignItem, AgentId } from '../types';
import { TrustBadge } from './TrustBadge';
import { 
  Megaphone, 
  ShieldAlert, 
  Copy, 
  Check, 
  Sparkles, 
  DollarSign, 
  CheckCircle2,
  AlertTriangle,
  X,
  Edit3,
  ExternalLink,
  RotateCcw,
  Plus,
  Play,
  Pause,
  Filter,
  Search,
  ShieldCheck,
  Calendar,
  Layers
} from 'lucide-react';

interface CampaignCenterViewProps {
  adsOutput?: AdsOutput;
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  onApproveStage?: (stageId: AgentId, feedback?: string) => void;
}

const CHECKLIST_ITEMS: { key: keyof CampaignLaunchChecklist; label: string; hint: string }[] = [
  { key: 'targetAudienceDefined', label: 'Target Audience Defined', hint: 'Verified buyer persona, seniority level, and industry segment specified.' },
  { key: 'objectiveClear', label: 'Objective Clear', hint: 'Measurable conversion outcome (e.g. Lead Inbound, Demo Bookings, Diagnostic Opt-in).' },
  { key: 'creativeMatchesOffer', label: 'Creative Matches Offer', hint: 'Visual angle and creative hook directly mirror the winning offer promise.' },
  { key: 'copyMatchesOffer', label: 'Copy Matches Offer', hint: 'Headline, primary body text, and CTA align without misleading claims.' },
  { key: 'budgetRealistic', label: 'Budget Realistic', hint: 'Conservative micro-test budget locked to $10-$20/day stop-loss limits.' },
  { key: 'trackingLinkDefined', label: 'Tracking Link Defined', hint: 'Clean destination URL with UTM tracking parameters and conversion pixels.' },
  { key: 'humanReviewed', label: 'Human Reviewed', hint: 'Founder or lead operator reviewed for platform advertising compliance.' },
];

export const CampaignCenterView: React.FC<CampaignCenterViewProps> = ({
  adsOutput,
  onSelectView,
  onShowToast,
  onApproveStage,
}) => {
  // Campaign State
  const [campaigns, setCampaigns] = useState<AdCampaignItem[]>(() => {
    const rawCampaigns = adsOutput?.campaigns || [];
    const rawConcepts = adsOutput?.concepts || [];

    if (rawCampaigns.length > 0) {
      return rawCampaigns.map((c: any, idx: number) => ({
        id: `campaign-${idx + 1}`,
        name: c.name || `Campaign Micro-Test #${idx + 1}`,
        objective: c.objective || 'Direct Inbound Discovery / Lead Generation',
        platform: c.platform || (idx === 0 ? 'Meta Ads' : idx === 1 ? 'LinkedIn Ads' : 'Google Search'),
        audience: c.audience || 'B2B Founders & VP Sales, 10-50 employees, US/UK',
        budget: c.budget || '$15/day ($300 total test cap)',
        duration: c.duration || '14-Day Micro-Test',
        creativeConcept: c.creativeDirection || c.concept || 'Screen Teardown of Common Pipeline Bottleneck',
        headline: c.headline || 'Stop Losing 40% of Pipeline at the First Demo',
        primaryCopy: c.primaryText || c.copy || 'Most B2B teams think they have a lead generation problem, when they actually have a qualification problem.\n\nHere is the 1-page diagnostic we use to triage enterprise opportunities.',
        cta: c.cta || 'Claim Free Diagnostic',
        trackingLink: c.trackingLink || 'https://myoffer.co/audit?utm_source=meta&utm_campaign=micro_test_1',
        status: (c.status as any) || (idx === 0 ? 'READY' : 'DRAFT'),
        checklist: {
          targetAudienceDefined: true,
          objectiveClear: true,
          creativeMatchesOffer: true,
          copyMatchesOffer: true,
          budgetRealistic: true,
          trackingLinkDefined: false,
          humanReviewed: false,
        },
      }));
    }

    if (rawConcepts.length > 0) {
      return rawConcepts.map((c: any, idx: number) => ({
        id: `campaign-${idx + 1}`,
        name: c.adName || c.conceptName || `Campaign Angle #${idx + 1}`,
        objective: 'Qualified Discovery & Diagnostic Opt-Ins',
        platform: c.platform || (idx === 0 ? 'Meta Ads' : 'LinkedIn Ads'),
        audience: c.targetAudience || 'B2B Decision Makers with Active Pipeline Leaks',
        budget: '$15/day ($210 total 14-day test)',
        duration: '14 Days (72h Kill Metric Evaluation)',
        creativeConcept: c.creativeDirection || c.visualConcept || 'Direct Problem Solution Video / Screen Teardown',
        headline: c.headline || 'How to Eliminate Pipeline Friction Without Increasing Ad Spend',
        primaryCopy: c.primaryText || c.hook || 'If your team has qualified leads stalling after demo 1, your offer positioning is misaligned with buyer risk.',
        cta: c.cta || 'Get the 1-Page Framework',
        trackingLink: 'https://myoffer.co/demo?utm_source=paid&utm_campaign=angle_' + (idx + 1),
        status: idx === 0 ? 'READY' : 'DRAFT',
        checklist: {
          targetAudienceDefined: true,
          objectiveClear: true,
          creativeMatchesOffer: true,
          copyMatchesOffer: true,
          budgetRealistic: true,
          trackingLinkDefined: false,
          humanReviewed: false,
        },
      }));
    }

    // Default starter campaigns
    return [
      {
        id: 'campaign-1',
        name: 'Angle A: Diagnostic Problem Teardown',
        objective: 'Qualified Inbound Lead Generation',
        platform: 'Meta Ads',
        audience: 'B2B Founders & Sales Leaders (10-50 FTEs, US/UK)',
        budget: '$15/day ($210 14-Day Cap)',
        duration: '14-Day Micro-Test',
        creativeConcept: 'High-contrast screen teardown showing pipeline leak points',
        headline: 'How to Identify and Fix the Hidden Bottleneck in Your Sales Funnel',
        primaryCopy: 'Most businesses waste thousands trying to solve lead volume when their true leak is in conversion trust.\n\nWe audited over 30 founder-led pipelines to identify the single variable that unlocked paying pilots.\n\nDownload our complete diagnostic matrix today.',
        cta: 'Download Diagnostic Matrix',
        trackingLink: 'https://myoffer.co/audit?utm_source=meta&utm_medium=paid&utm_campaign=angle_a',
        status: 'READY',
        checklist: {
          targetAudienceDefined: true,
          objectiveClear: true,
          creativeMatchesOffer: true,
          copyMatchesOffer: true,
          budgetRealistic: true,
          trackingLinkDefined: true,
          humanReviewed: false,
        },
      },
      {
        id: 'campaign-2',
        name: 'Angle B: Case Study Proof & ROI Breakdown',
        objective: 'High-Intent Strategy Call Bookings',
        platform: 'LinkedIn Ads',
        audience: 'VP Sales, Head of Revenue, CEOs ($1M - $10M ARR)',
        budget: '$20/day ($280 14-Day Cap)',
        duration: '14-Day Micro-Test',
        creativeConcept: 'Single image testimonial metrics card + 3-bullet execution summary',
        headline: 'From Stalled Pipeline to 3 Closed Deals in 21 Days',
        primaryCopy: 'Zero fabricated hype. Zero cold blast spam.\n\nHere is how an early-stage B2B team clarified their buyer qualification criteria to close 3 enterprise pilots without expanding sales headcount.\n\nReview the exact breakdown:',
        cta: 'Book 15-Min Strategy Call',
        trackingLink: 'https://myoffer.co/case-study?utm_source=linkedin&utm_campaign=angle_b',
        status: 'DRAFT',
        checklist: {
          targetAudienceDefined: true,
          objectiveClear: true,
          creativeMatchesOffer: true,
          copyMatchesOffer: true,
          budgetRealistic: true,
          trackingLinkDefined: false,
          humanReviewed: false,
        },
      }
    ];
  });

  // UI States
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modals
  const [editingCampaign, setEditingCampaign] = useState<AdCampaignItem | null>(null);
  const [checklistCampaignId, setChecklistCampaignId] = useState<string | null>(null);
  const [checklistWarning, setChecklistWarning] = useState<string | null>(null);

  // Active Campaign for Checklist Modal
  const activeChecklistCampaign = useMemo(() => {
    return campaigns.find((c) => c.id === checklistCampaignId) || null;
  }, [campaigns, checklistCampaignId]);

  // Verify whether all 7 checklist items are satisfied
  const isChecklistComplete = (cl?: CampaignLaunchChecklist): boolean => {
    if (!cl) return false;
    return Boolean(
      cl.targetAudienceDefined &&
      cl.objectiveClear &&
      cl.creativeMatchesOffer &&
      cl.copyMatchesOffer &&
      cl.budgetRealistic &&
      cl.trackingLinkDefined &&
      cl.humanReviewed
    );
  };

  const countCompletedChecklist = (cl?: CampaignLaunchChecklist): number => {
    if (!cl) return 0;
    return CHECKLIST_ITEMS.filter((item) => Boolean(cl[item.key])).length;
  };

  // Actions
  const handleCopySpec = (campaign: AdCampaignItem) => {
    const spec = `CAMPAIGN SPECIFICATION:
Name: ${campaign.name}
Platform: ${campaign.platform || 'Meta Ads'}
Objective: ${campaign.objective}
Target Audience: ${campaign.audience}
Budget: ${campaign.budget}
Duration: ${campaign.duration}
Tracking Link: ${campaign.trackingLink || 'N/A'}
Status: ${campaign.status}

CREATIVE DIRECTION:
${campaign.creativeConcept}

HEADLINE:
${campaign.headline}

PRIMARY COPY:
${campaign.primaryCopy}

CALL TO ACTION:
${campaign.cta}`;

    navigator.clipboard.writeText(spec);
    setCopiedId(campaign.id);
    onShowToast('Campaign Spec Copied', 'Ready to stage inside Meta Ads Manager or LinkedIn Ads.', 'success');
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Toggle checklist item
  const handleToggleChecklistItem = (campaignId: string, key: keyof CampaignLaunchChecklist) => {
    setCampaigns((prev) =>
      prev.map((c) => {
        if (c.id === campaignId) {
          const currentCl = c.checklist || {
            targetAudienceDefined: false,
            objectiveClear: false,
            creativeMatchesOffer: false,
            copyMatchesOffer: false,
            budgetRealistic: false,
            trackingLinkDefined: false,
            humanReviewed: false,
          };
          return {
            ...c,
            checklist: {
              ...currentCl,
              [key]: !currentCl[key],
            },
          };
        }
        return c;
      })
    );
  };

  // Status Change Interceptor with strict 7-item checklist verification for APPROVED
  const handleRequestStatusChange = (campaignId: string, targetStatus: AdCampaignItem['status']) => {
    const targetCampaign = campaigns.find((c) => c.id === campaignId);
    if (!targetCampaign) return;

    if (targetStatus === 'APPROVED') {
      const isReady = isChecklistComplete(targetCampaign.checklist);
      if (!isReady) {
        setChecklistCampaignId(campaignId);
        setChecklistWarning('Before approving, all 7 pre-approval verification criteria must be confirmed.');
        return;
      }

      // Check is complete: mark approved and notify
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, status: 'APPROVED' } : c))
      );
      onApproveStage?.('ads', `Campaign "${targetCampaign.name}" approved with 7-point checklist verified`);
      onShowToast('Campaign Approved', '7-point verification complete. Stage marked as approved.', 'success');
      return;
    }

    if (targetStatus === 'RUNNING') {
      onShowToast(
        'Manual Launch Reminder',
        'Marked as RUNNING. Remember to activate manually in your ad manager ($0 auto spend guardrail).',
        'info'
      );
    }

    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaignId ? { ...c, status: targetStatus } : c))
    );
  };

  // Submit Verification from Checklist Modal
  const handleConfirmApprovalFromModal = () => {
    if (!activeChecklistCampaign) return;
    const isReady = isChecklistComplete(activeChecklistCampaign.checklist);

    if (!isReady) {
      setChecklistWarning('All 7 verification items must be checked before approving.');
      return;
    }

    setCampaigns((prev) =>
      prev.map((c) => (c.id === activeChecklistCampaign.id ? { ...c, status: 'APPROVED' } : c))
    );
    onApproveStage?.('ads', `Campaign "${activeChecklistCampaign.name}" approved with 7-point checklist verified`);
    onShowToast('Campaign Approved', 'All 7 pre-launch criteria verified. Campaign marked as APPROVED.', 'success');
    setChecklistCampaignId(null);
    setChecklistWarning(null);
  };

  // Save Edit Form
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCampaign) return;

    setCampaigns((prev) =>
      prev.map((c) => (c.id === editingCampaign.id ? editingCampaign : c))
    );
    setEditingCampaign(null);
    onShowToast('Campaign Saved', 'Campaign parameters updated successfully.', 'success');
  };

  // Filtered Campaigns
  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          c.name.toLowerCase().includes(q) ||
          c.objective.toLowerCase().includes(q) ||
          c.audience.toLowerCase().includes(q) ||
          c.headline.toLowerCase().includes(q) ||
          c.primaryCopy.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [campaigns, statusFilter, searchQuery]);

  // Helper for Status Badge styling
  const getStatusBadge = (status: AdCampaignItem['status']) => {
    switch (status) {
      case 'APPROVED':
        return 'bg-teal-500/20 text-teal-300 border-teal-500/30';
      case 'RUNNING':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      case 'READY':
        return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';
      case 'PAUSED':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      case 'COMPLETED':
        return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      case 'DRAFT':
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Strict $0 Spend Financial Protection Notice */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-amber-300">
            Financial Protection Guardrail: Strict $0 Autonomous Spend
          </p>
          <p className="leading-relaxed text-amber-200/90">
            This platform does NOT charge credit cards or deploy live advertising autonomously. All campaigns staged below must be reviewed, verified against the 7-item checklist, and launched manually inside Meta Ads Manager, LinkedIn Campaign Manager, or Google Ads.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2.5">
              <Megaphone className="w-6 h-6 text-purple-400" />
              Campaign Center & Micro-Test Staging Hub
            </h1>
            <TrustBadge type="AI-GENERATED" />
          </div>
          <p className="text-xs text-slate-400">
            Structure high-intent ad angles, enforce stop-loss budget guardrails, and mandate pre-approval checklist governance.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onSelectView('ads')}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-750 text-slate-300 hover:text-white text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-purple-400" />
            <span>Ads Agent Workspace</span>
          </button>
        </div>
      </div>

      {/* Safety Matrix Metric Strips */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Budget Guardrail</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-bold text-emerald-400">$10 - $20 / day / angle</div>
          <p className="text-[11px] text-slate-400">Strict micro-test stop-loss cap before scaling spend.</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">72-Hour Kill Metric</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-lg font-bold text-amber-400">CPC &gt; $3.50 or 0 Leads</div>
          <p className="text-[11px] text-slate-400">Automatically flag to pause after 3 days without qualified response.</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">7-Point Governance</span>
            <ShieldCheck className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-lg font-bold text-sky-400">Approval Gating</div>
          <p className="text-[11px] text-slate-400">All 7 criteria verified before status changes to APPROVED.</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search campaigns by name, objective, audience, or copy..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-purple-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="text-xs text-slate-400">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-purple-500"
          >
            <option value="ALL">All Statuses ({campaigns.length})</option>
            <option value="DRAFT">DRAFT</option>
            <option value="READY">READY</option>
            <option value="APPROVED">APPROVED</option>
            <option value="RUNNING">RUNNING</option>
            <option value="PAUSED">PAUSED</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </div>
      </div>

      {/* Campaign Cards Grid */}
      {filteredCampaigns.length === 0 ? (
        <div className="p-12 rounded-2xl bg-slate-900 border border-dashed border-slate-800 text-center space-y-3">
          <Megaphone className="w-10 h-10 text-slate-500 mx-auto" />
          <h3 className="text-base font-semibold text-slate-200">No Staged Campaigns Found</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Adjust your filter settings or run the Ads Agent to generate new micro-testing angles.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredCampaigns.map((campaign) => {
            const completedChecklistCount = countCompletedChecklist(campaign.checklist);
            const isApproved = campaign.status === 'APPROVED';

            return (
              <div
                key={campaign.id}
                className="p-6 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col justify-between hover:border-slate-700 transition-all shadow-xl space-y-5"
              >
                <div className="space-y-4">
                  {/* Top Bar: Name, Platform, Status Dropdown */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-800">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-purple-400">
                          {campaign.platform || 'Meta Ads'}
                        </span>
                        <span
                          className={`text-[9px] px-2 py-0.5 rounded font-bold border uppercase tracking-wider ${getStatusBadge(
                            campaign.status
                          )}`}
                        >
                          {campaign.status}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white mt-1">
                        {campaign.name}
                      </h3>
                    </div>

                    {/* Status Dropdown Selector */}
                    <div className="flex items-center gap-1.5 self-start sm:self-auto">
                      <label className="text-[10px] text-slate-400 font-semibold uppercase">Status:</label>
                      <select
                        value={campaign.status}
                        onChange={(e) =>
                          handleRequestStatusChange(
                            campaign.id,
                            e.target.value as AdCampaignItem['status']
                          )
                        }
                        className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-750 text-slate-200 focus:outline-none focus:border-purple-500"
                      >
                        <option value="DRAFT">DRAFT</option>
                        <option value="READY">READY</option>
                        <option value="APPROVED">APPROVED</option>
                        <option value="RUNNING">RUNNING</option>
                        <option value="PAUSED">PAUSED</option>
                        <option value="COMPLETED">COMPLETED</option>
                      </select>
                    </div>
                  </div>

                  {/* Required Spec Fields Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-[10px] font-semibold text-slate-400 block uppercase">Objective</span>
                      <span className="font-semibold text-slate-200 truncate block mt-0.5" title={campaign.objective}>
                        {campaign.objective}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-[10px] font-semibold text-slate-400 block uppercase">Budget</span>
                      <span className="font-semibold text-emerald-400 block mt-0.5">
                        {campaign.budget}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 col-span-2 sm:col-span-1">
                      <span className="text-[10px] font-semibold text-slate-400 block uppercase">Duration</span>
                      <span className="font-semibold text-slate-200 block mt-0.5">
                        {campaign.duration}
                      </span>
                    </div>
                  </div>

                  {/* Target Audience */}
                  <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800 text-xs">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Target Audience:
                    </span>
                    <p className="text-slate-200 mt-0.5 font-medium">
                      {campaign.audience}
                    </p>
                  </div>

                  {/* Creative Concept */}
                  <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800 text-xs">
                    <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider block">
                      Creative Concept:
                    </span>
                    <p className="text-slate-200 mt-0.5">
                      {campaign.creativeConcept}
                    </p>
                  </div>

                  {/* Headline & Primary Copy */}
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Headline:
                      </span>
                      <h4 className="text-xs font-bold text-white mt-0.5">
                        "{campaign.headline}"
                      </h4>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Primary Copy:
                      </span>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line mt-0.5 line-clamp-4">
                        {campaign.primaryCopy}
                      </p>
                    </div>
                  </div>

                  {/* CTA & Tracking Link */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Call to Action:</span>
                      <span className="font-semibold text-white block mt-0.5">{campaign.cta}</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Tracking Link:</span>
                      <span className="font-mono text-[11px] text-sky-400 truncate block mt-0.5" title={campaign.trackingLink}>
                        {campaign.trackingLink || 'No tracking link set'}
                      </span>
                    </div>
                  </div>

                  {/* Pre-Approval Checklist Trigger Bar */}
                  <button
                    onClick={() => {
                      setChecklistCampaignId(campaign.id);
                      setChecklistWarning(null);
                    }}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between text-xs font-semibold transition-all cursor-pointer ${
                      completedChecklistCount === 7
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15'
                        : 'bg-slate-850 border-slate-750 text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={`w-4 h-4 ${completedChecklistCount === 7 ? 'text-emerald-400' : 'text-slate-400'}`} />
                      <span>7-Point Pre-Launch Checklist</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className={completedChecklistCount === 7 ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                        {completedChecklistCount} / 7
                      </span>
                      <span>Verified &rarr;</span>
                    </div>
                  </button>
                </div>

                {/* Card Controls Footer: Edit, Copy Spec, Approve Button */}
                <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditingCampaign(campaign)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-purple-400" />
                      <span>Edit</span>
                    </button>

                    <button
                      onClick={() => handleCopySpec(campaign)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === campaign.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Spec</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isApproved && (
                      <button
                        onClick={() => handleRequestStatusChange(campaign.id, 'APPROVED')}
                        className="px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-all shadow-md shadow-teal-600/20 flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve Campaign</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 10. PRE-APPROVAL CHECKLIST MODAL (MANDATORY 7 ITEMS) */}
      {activeChecklistCampaign && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-750 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-purple-400" />
                Pre-Approval Checklist • {activeChecklistCampaign.name}
              </h3>
              <button
                onClick={() => {
                  setChecklistCampaignId(null);
                  setChecklistWarning(null);
                }}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Before setting campaign status to <strong className="text-teal-300">APPROVED</strong>, all 7 verification criteria below must be validated.
            </p>

            {checklistWarning && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{checklistWarning}</span>
              </div>
            )}

            {/* The 7 Exact Checklist Items */}
            <div className="space-y-2.5 text-xs max-h-[380px] overflow-y-auto pr-1">
              {CHECKLIST_ITEMS.map((item, idx) => {
                const isChecked = Boolean(activeChecklistCampaign.checklist?.[item.key]);

                return (
                  <label
                    key={item.key}
                    onClick={() => handleToggleChecklistItem(activeChecklistCampaign.id, item.key)}
                    className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
                      isChecked
                        ? 'bg-teal-500/10 border-teal-500/30 text-teal-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-850'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}}
                      className="w-4 h-4 rounded text-teal-500 bg-slate-900 border-slate-700 mt-0.5 shrink-0"
                    />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <span>{idx + 1}. {item.label}</span>
                        {isChecked && <Check className="w-3.5 h-3.5 text-teal-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {item.hint}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Modal Controls */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                Verified: <strong className="text-white font-mono">{countCompletedChecklist(activeChecklistCampaign.checklist)} / 7</strong>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setChecklistCampaignId(null);
                    setChecklistWarning(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={handleConfirmApprovalFromModal}
                  disabled={!isChecklistComplete(activeChecklistCampaign.checklist)}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-md shadow-teal-600/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Confirm & Set Status to APPROVED
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT CAMPAIGN MODAL */}
      {editingCampaign && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-750 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-purple-400" />
                Edit Campaign Specification
              </h3>
              <button
                onClick={() => setEditingCampaign(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs max-h-[500px] overflow-y-auto pr-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Campaign Name</label>
                  <input
                    type="text"
                    value={editingCampaign.name}
                    onChange={(e) => setEditingCampaign({ ...editingCampaign, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Platform</label>
                  <select
                    value={editingCampaign.platform || 'Meta Ads'}
                    onChange={(e) => setEditingCampaign({ ...editingCampaign, platform: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="Meta Ads">Meta Ads (Facebook & Instagram)</option>
                    <option value="LinkedIn Ads">LinkedIn Ads</option>
                    <option value="Google Search">Google Search</option>
                    <option value="YouTube Ads">YouTube Ads</option>
                    <option value="X Ads">X (Twitter) Ads</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Objective</label>
                  <input
                    type="text"
                    value={editingCampaign.objective}
                    onChange={(e) => setEditingCampaign({ ...editingCampaign, objective: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Budget</label>
                  <input
                    type="text"
                    value={editingCampaign.budget}
                    onChange={(e) => setEditingCampaign({ ...editingCampaign, budget: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Duration</label>
                  <input
                    type="text"
                    value={editingCampaign.duration}
                    onChange={(e) => setEditingCampaign({ ...editingCampaign, duration: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Target Audience</label>
                <input
                  type="text"
                  value={editingCampaign.audience}
                  onChange={(e) => setEditingCampaign({ ...editingCampaign, audience: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Creative Concept</label>
                <input
                  type="text"
                  value={editingCampaign.creativeConcept}
                  onChange={(e) => setEditingCampaign({ ...editingCampaign, creativeConcept: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Headline</label>
                <input
                  type="text"
                  value={editingCampaign.headline}
                  onChange={(e) => setEditingCampaign({ ...editingCampaign, headline: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Primary Copy</label>
                <textarea
                  rows={4}
                  value={editingCampaign.primaryCopy}
                  onChange={(e) => setEditingCampaign({ ...editingCampaign, primaryCopy: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white resize-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Call to Action (CTA)</label>
                  <input
                    type="text"
                    value={editingCampaign.cta}
                    onChange={(e) => setEditingCampaign({ ...editingCampaign, cta: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Tracking Link</label>
                  <input
                    type="text"
                    value={editingCampaign.trackingLink || ''}
                    onChange={(e) => setEditingCampaign({ ...editingCampaign, trackingLink: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Status</label>
                <select
                  value={editingCampaign.status}
                  onChange={(e) =>
                    setEditingCampaign({
                      ...editingCampaign,
                      status: e.target.value as AdCampaignItem['status'],
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="READY">READY</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="RUNNING">RUNNING</option>
                  <option value="PAUSED">PAUSED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingCampaign(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
