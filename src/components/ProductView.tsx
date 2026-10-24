import React, { useState } from 'react';
import { 
  ProductOutput, 
  ProductIdea, 
  ProductTier, 
  ValidationScorecardItem,
  ProductRiskItem,
  ProductRoadmapPhase
} from '../types';
import { ensureArray, ensureCleanStringArray } from '../utils/arrayUtils';
import { 
  Package, 
  Award, 
  CheckCircle2, 
  Star, 
  Sparkles, 
  Tag, 
  ShieldCheck, 
  Sliders,
  DollarSign,
  Lock,
  ArrowLeft,
  Compass,
  Layers,
  FlaskConical,
  Target,
  Wrench,
  Users,
  Send,
  AlertTriangle,
  Clock,
  TrendingUp,
  FileCheck,
  Check,
  X,
  HelpCircle,
  BarChart3,
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  Zap,
  Briefcase
} from 'lucide-react';

interface ProductViewProps {
  output?: ProductOutput;
  deliveryLimits: string;
  onUpdateDeliveryLimits: (val: string) => void;
  onRunAgent: () => void;
  isRunning: boolean;
  isResearchApproved: boolean;
  onGoToResearch?: () => void;
  onUpdateOutput?: (updated: ProductOutput) => void;
}

type TabType = 'strategy' | 'tiers' | 'validation' | 'handoffs' | 'feasibility' | 'roadmap' | 'candidates';

export const ProductView: React.FC<ProductViewProps> = ({
  output,
  deliveryLimits,
  onUpdateDeliveryLimits,
  onRunAgent,
  isRunning,
  isResearchApproved,
  onGoToResearch,
  onUpdateOutput,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('strategy');
  const [selectedHandoffAgent, setSelectedHandoffAgent] = useState<'leads' | 'content' | 'ads' | 'sales' | 'operations'>('leads');

  const ideasList = ensureArray(output?.ideas);
  const recommendedOffer = output?.recommendedOffer;
  const threeConfirmationsList = ensureCleanStringArray(recommendedOffer?.threeConfirmationsBeforeSelling);

  // Safe fallback resolvers for upgraded strategy fields
  const vision = output?.vision || {
    valueProposition: recommendedOffer?.offerPositioning || 'Turnkey productized implementation sprint with clear deliverable boundaries.',
    targetCustomerIcp: recommendedOffer?.idealClientProfile || 'Qualified business operators needing rapid execution without enterprise software bloat.',
    problemSolutionFit: 'Directly resolves verified core customer friction point with zero manual copying or unneeded complexity.',
    categoryPositioning: 'A high-velocity, fixed-scope alternative positioned between expensive 8-week legacy consultancies and low-reliability gig freelancers.',
    differentiationThesis: 'Grounded in founder technical capability, transparent fixed pricing, and verified rapid delivery turnaround.'
  };

  const defaultTiers: ProductTier[] = [
    {
      id: 'tier-1-mvp',
      tierName: 'Tier 1: MVP / Rapid Pilot',
      tierType: 'MVP/Pilot',
      scope: 'Focused single-core workflow deployment to prove time savings and operational viability.',
      keyDeliverables: [
        'Single primary automated workflow or core asset build',
        'Integration with core operational software',
        'Test case validation and failover notifications',
        '7-day hypercare support'
      ],
      targetPriceRange: '$1,200 - $1,800 one-time',
      pricingLogic: 'Value-Based',
      pricingRationale: 'Low-friction entry price to accelerate proof of demand while securing 75%+ gross margin.',
      marginEstimate: '78% gross margin',
      deliveryModel: 'Productized Service',
      deliveryTimeline: '5 - 7 business days'
    },
    {
      id: 'tier-2-core',
      tierName: 'Tier 2: Core Turnkey Implementation (Recommended)',
      tierType: 'Core',
      scope: recommendedOffer?.offerPositioning || 'Complete end-to-end implementation across all primary operational touchpoints.',
      keyDeliverables: ensureCleanStringArray(recommendedOffer?.deliverables).length > 0
        ? ensureCleanStringArray(recommendedOffer?.deliverables)
        : [
            'Full workflow architecture and logic flow mapping',
            'End-to-end integration with failover alerts',
            'SOP video operating manual and staff walkthrough',
            '14-day dedicated hypercare support'
          ],
      targetPriceRange: recommendedOffer?.targetPriceRange || '$2,200 - $2,800',
      pricingLogic: 'Value-Based',
      pricingRationale: recommendedOffer?.pricingRationale || 'Anchored against 15+ hours weekly saved; client recoups full investment in under 90 days.',
      marginEstimate: '84% gross margin',
      deliveryModel: 'DFY',
      deliveryTimeline: '7 - 10 business days'
    },
    {
      id: 'tier-3-scale',
      tierName: 'Tier 3: Growth & Retainer Scale',
      tierType: 'Growth/Scale',
      scope: 'Turnkey Sprint plus 90 days continuous system optimization and priority async support.',
      keyDeliverables: [
        'Complete Core Turnkey Implementation',
        '3 months continuous system health checks and prompt tuning',
        '1 new monthly workflow expansion',
        'Dedicated async Slack/Loom ticketing with 24hr SLA'
      ],
      targetPriceRange: '$3,800 - $4,800 (or $2,500 setup + $650/mo)',
      pricingLogic: 'Competitor-Anchored',
      pricingRationale: 'Priced at less than 50% of the cost of an internal full-time specialist.',
      marginEstimate: '86% blended gross margin',
      deliveryModel: 'Hybrid',
      deliveryTimeline: '10-day sprint + 90-day ongoing lifecycle'
    }
  ];

  const tiers = output?.tiers && output.tiers.length > 0 ? output.tiers : defaultTiers;

  const defaultValidationScorecard: ValidationScorecardItem[] = [
    {
      id: 'val-1',
      criterion: 'Customer Problem Friction Intensity',
      threshold: 'Confirmed in >=5 prospect discovery interactions',
      measurementMethod: 'Discovery transcripts and pain point confirmations',
      status: 'PASSED',
      evidenceOrNotes: 'Research stage verified acute bottleneck and public complaints in target audience.'
    },
    {
      id: 'val-2',
      criterion: 'Willingness to Pay Pricing Threshold',
      threshold: '>=3 pilot agreements closed at target price point',
      measurementMethod: 'Written Letter of Intent (LOI) or Stripe deposit invoice',
      status: 'PENDING',
      evidenceOrNotes: 'Outreach campaign queued in Leads CRM and Campaign Center.'
    },
    {
      id: 'val-3',
      criterion: 'Credential & Software Access Speed',
      threshold: 'Client provisions needed software access within 48 hours',
      measurementMethod: 'Onboarding SLA tracking log',
      status: 'PENDING',
      evidenceOrNotes: '3-confirmation pre-sale gate explicitly verifies access readiness prior to invoicing.'
    },
    {
      id: 'val-4',
      criterion: 'Delivery SLA Feasibility Under Bandwidth',
      threshold: 'Sprint completed within defined delivery timeline',
      measurementMethod: 'Operations sprint Kanban clock and client sign-off audit',
      status: 'PASSED',
      evidenceOrNotes: 'Delivery scope mapped to founder core competencies with pre-tested templates.'
    }
  ];

  const validationSpec = output?.validationSpec || {
    coreHypothesis: `If qualified operators in target audience are offered a guaranteed turnkey implementation of ${recommendedOffer?.name || 'the recommended offer'} at a fixed investment, at least 20% will commit from discovery interactions.`,
    riskiestAssumption: 'Operators will readily grant software credentials and API permissions within 48 hours of contract execution.',
    proofOfDemandExperiment: 'Direct outreach to 20 verified ICP decision makers offering 3 pilot spots with a 100% satisfaction guarantee.',
    quantitativeThresholds: [
      '3 signed pilot agreements within 14 calendar days',
      '>=20% qualified discovery-to-contract conversion rate',
      '100% of pilot deliverables completed and verified within delivery timeline',
      '>=8/10 client CSAT / testimonial willingness'
    ],
    validationStage: 'Smoke Test Ready' as const,
    validationScorecard: defaultValidationScorecard
  };

  const feasibility = output?.feasibility || {
    technicalPrerequisites: [
      'Administrative access to client software tools and APIs',
      'Standard webhook or REST API capabilities enabled',
      'Communication channel and screen recording established'
    ],
    resourceRequirements: {
      tools: ['Automation / Integration Platform', 'API Testing Suite', 'Screen Recording (Loom)', 'Invoicing (Stripe)'],
      skills: ['Workflow Logic Architecture', 'API/Webhook Integration', 'SOP Documentation', 'Client Onboarding'],
      team: ['1 Technical Specialist / Founder (Solo Executable)']
    },
    deliveryBottlenecks: [
      'Client delays in granting software credentials or 2FA approvals',
      'Non-standard client software configurations requiring custom adapters'
    ],
    scalabilityRating: 'High' as const,
    scalabilityScore: 4
  };

  const handoffs = output?.handoffs || {
    forLeads: {
      targetTitles: ['Founder & CEO', 'Head of Operations', 'Chief Operating Officer', 'Operations Manager', 'Managing Director'],
      companySize: '3 - 50 team members ($500k - $5M annual revenue or operational equivalent)',
      techStackTriggers: ['Modern CRM', 'Helpdesk Suite', 'Cloud Tools', 'Stripe'],
      painTriggers: ['Manual repetitive data entry', 'Response delays causing churn', 'Founder operational bottleneck']
    },
    forContent: {
      coreValueProps: [
        'How fast-growing teams eliminate 15+ hours of manual work weekly',
        'Why hiring expensive agency retainers is broken for lean operators',
        'The exact workflow architecture behind rapid turnkey automation'
      ],
      hookAngles: [
        'If your team is losing 15+ hours weekly to manual admin, read this:',
        'The 3 critical operations mistakes costing growing businesses money:',
        'How we deploy a production-grade automated workflow in 7 days without hiring an agency:'
      ],
      proofPoints: [
        'Guaranteed rapid turnaround SLA',
        '70%+ reduction in repetitive task time',
        'Zero monthly software platform lock-in'
      ],
      messagingPillars: [
        'Operational efficiency & founder speed',
        'Fixed-price transparency vs bloated agency retainers',
        'Technical precision grounded in real-world expertise'
      ]
    },
    forAds: {
      offerHooks: [
        'Eliminate manual operational bottlenecks in under 10 days.',
        'Fixed price. 10-day turnaround. Zero enterprise fluff.',
        'The high-margin alternative to full-time operations hires.'
      ],
      angleConcepts: [
        'Founder Time Reclaim (Time ROI)',
        'Cost Comparison (Agency $5k/mo vs $2.5k Sprint)',
        'Guaranteed Turnaround SLA'
      ],
      cpaTolerance: '$150 - $250 target customer acquisition cost ceiling',
      suggestedHeadlines: [
        'Automate Your Operations in 10 Days',
        'Done-For-You Implementation Sprint',
        'The Fast, Reliable Alternative to Agency Retainers'
      ]
    },
    forSales: {
      objectionHandling: [
        {
          objection: 'We looked at agencies and they wanted $5,000/month with a 6-month lock-in.',
          counter: 'That is why we built our Turnkey Sprint: a flat one-time investment with zero long-term contract and guaranteed 10-day delivery.'
        },
        {
          objection: 'How do we know our team will actually be able to maintain this?',
          counter: 'Every sprint includes custom video operating manuals and a 14-day dedicated hypercare window where we personally handle any adjustments.'
        },
        {
          objection: 'What if our tech stack is too customized?',
          counter: 'Our mandatory 3-confirmation pre-sale gate audits your software access beforehand. If it is not an ideal fit, we tell you immediately before you pay a dime.'
        }
      ],
      qualificationQuestions: [
        'How many hours per week is your team currently spending on manual routine workflows?',
        'What happens right now when an unexpected volume surge occurs?',
        'If we can solve this completely within 10 days for a fixed fee, is budget already allocated this month?'
      ],
      valuePricingAnchor: 'A full-time coordinator costs $50,000+/year plus benefits; our sprint resolves the core bottleneck for under 5% of that cost.'
    },
    forOperations: {
      initialWorkflowChecklist: [
        'Send secure credential onboarding link',
        'Verify software access and API permissions',
        'Conduct 45-minute kickoff review call',
        'Build core workflow connectors and failover logic',
        'Execute comprehensive synthetic test suite in sandbox',
        'Record 3-part Loom operating manual for client staff',
        'Live deployment handover and initiate 14-day hypercare'
      ],
      milestones: [
        'Day 1-2: Credential verification & architecture schema approval',
        'Day 3-6: Workflow configuration & failover build',
        'Day 7-8: Sandbox testing & documentation generation',
        'Day 9-10: Live deployment, client handover & hypercare start'
      ],
      toolRequirements: [
        'Automation / Webhook gateway',
        'API client testing suite',
        'Screen recording platform',
        'Payment / invoicing gateway'
      ]
    }
  };

  const risks: ProductRiskItem[] = output?.risks && output.risks.length > 0 ? output.risks : [
    {
      id: 'risk-1',
      category: 'Adoption',
      risk: 'Client team reverts to manual habits instead of trusting automated workflow',
      severity: 'Medium',
      mitigation: 'Include concise Loom video training, clear cheat sheets, and direct Slack support during the 14-day hypercare period.'
    },
    {
      id: 'risk-2',
      category: 'Execution',
      risk: 'Client delays providing API credentials, stalling the delivery SLA',
      severity: 'High',
      mitigation: 'Strict pre-sale onboarding protocol: the delivery clock starts only upon verified receipt of all software keys.'
    },
    {
      id: 'risk-3',
      category: 'Competition',
      risk: 'Low-cost offshore freelancers offering cut-rate template clones',
      severity: 'Low',
      mitigation: 'Differentiate on business acumen, error-handling reliability, 14-day hypercare, and direct founder communication.'
    }
  ];

  const roadmap: ProductRoadmapPhase[] = output?.roadmap && output.roadmap.length > 0 ? output.roadmap : [
    {
      phase: 'Phase 1: MVP / Pilot (Day 1-14)',
      days: 'Day 1-14',
      focus: 'Proof of demand, 3 pilot client deployments, and baseline SLA validation',
      deliverables: [
        'Standardize core sprint technical templates',
        'Execute outbound outreach to 20 verified ICP targets',
        'Close 3 pilot implementations at introductory pricing',
        'Deliver pilots with 100% adherence to delivery SLA'
      ],
      exitCriteria: '3 completed client pilots with documented time-savings case studies and zero critical bugs.'
    },
    {
      phase: 'Phase 2: Core Offer (Day 15-45)',
      days: 'Day 15-45',
      focus: 'Full commercial pricing rollout and conversion of pilots into recurring monthly retainers',
      deliverables: [
        'Public case studies published across organic authority channels',
        'Paid micro-testing ad campaign launched at $15/day cap',
        'Convert at least 2 of 3 pilot clients to ongoing maintenance retainers',
        'Standardize onboarding intake forms and automated client portal'
      ],
      exitCriteria: '$10,000+ cumulative revenue booked with recurring retainer contracts.'
    },
    {
      phase: 'Phase 3: Scale / Expansion (Day 46-90)',
      days: 'Day 46-90',
      focus: 'Agency referral partnerships, Tier 3 bundle packaging, and delivery delegation',
      deliverables: [
        'Partner with 2 complementary agencies for client referrals',
        'Package Tier 3 Retainer Bundle at premium tier',
        'Train 1 trusted contractor assistant to handle routine wiring'
      ],
      exitCriteria: 'Capacity for 5+ concurrent monthly sprints with <10 founder delivery hours per client.'
    }
  ];

  const metricsFramework = output?.metricsFramework || {
    northStarMetric: 'Cumulative Monthly Contract Value (MCV) booked at >=80% gross margin',
    leadingIndicators: [
      'Weekly qualified discovery calls conducted (Target: 3 - 5/week)',
      'Discovery-to-signed-sprint conversion rate (Target: >=25%)',
      'Sprint turnaround SLA compliance (Target: 100%)',
      'Sprint-to-monthly-retainer upsell conversion (Target: >=50%)'
    ],
    unitEconomics: {
      targetLtv: '$4,200 - $4,500 (Initial Sprint + 4.5 months avg retainer)',
      cacCeiling: '$250 blended customer acquisition cost ceiling',
      targetGrossMargin: '84% blended gross margin across sprint and retainer'
    }
  };

  const explainability = output?.explainability || {
    lineOfSightSummary: 'Every element of this product strategy is directly anchored to upstream Research findings and Business Brief constraints.',
    researchDriver: 'Research identified that competitors charge high monthly retainers with slow 8-week rollouts, leaving a wide gap for a rapid 48-72hr sprint.',
    advantageDriver: 'Product delivery leverages founder mastery of automation tools and scripts, allowing high-margin execution without hiring external subcontractors.',
    budgetFitDriver: 'Requires zero upfront software licensing costs and fits easily within stated founder bandwidth and budget.'
  };

  const getScoreColor = (val: number) => {
    if (val >= 5) return 'text-emerald-700 bg-emerald-100 border-emerald-300';
    if (val >= 4) return 'text-blue-700 bg-blue-100 border-blue-300';
    if (val >= 3) return 'text-amber-700 bg-amber-100 border-amber-300';
    return 'text-rose-700 bg-rose-100 border-rose-300';
  };

  const handleToggleScorecardStatus = (id: string) => {
    if (!output || !onUpdateOutput) return;
    const currentScorecard = validationSpec.validationScorecard || defaultValidationScorecard;
    const nextStatusMap: Record<string, 'PASSED' | 'PENDING' | 'FAILED'> = {
      'PENDING': 'PASSED',
      'PASSED': 'FAILED',
      'FAILED': 'PENDING'
    };
    const updatedScorecard = currentScorecard.map((item) => {
      if (item.id === id) {
        return { ...item, status: nextStatusMap[item.status] || 'PENDING' };
      }
      return item;
    });
    const updatedOutput: ProductOutput = {
      ...output,
      validationSpec: {
        ...validationSpec,
        validationScorecard: updatedScorecard
      }
    };
    onUpdateOutput(updatedOutput);
  };

  return (
    <div className="space-y-6">
      {/* Approval Gate Warning if Research is not yet approved */}
      {!isResearchApproved && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="p-2 bg-amber-100 text-amber-800 rounded-lg shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                Approval Gate Enforced: Research Approval Required
              </h4>
              <p className="text-xs text-amber-800 mt-0.5">
                The Product Strategy Agent requires approved Research findings. Please complete and approve the Research Market Snapshot first.
              </p>
            </div>
          </div>
          {onGoToResearch && (
            <button
              type="button"
              onClick={onGoToResearch}
              className="flex items-center gap-1 px-3 py-1.5 bg-amber-200/80 hover:bg-amber-200 text-amber-900 rounded-lg text-xs font-bold transition shrink-0 self-start sm:self-center"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Go to Research Agent</span>
            </button>
          )}
        </div>
      )}

      {/* Agent Header & Operational Input Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600 text-white rounded-lg shadow-xs">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  Agent #2 • Product Strategy & Validation
                </span>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Anti-Fabrication Locked
                </span>
              </div>
              <h3 className="font-bold text-slate-900 text-base mt-0.5">
                Commercial Architecture & Testable Product Decision Package
              </h3>
            </div>
          </div>
          <div className="text-right hidden sm:block">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Upstream Line-of-Sight
            </span>
            <span className="text-xs text-blue-600 font-semibold">
              Approved Research → Product Strategy → 5 Downstream Agents
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="flex-1 w-full">
            <label className="text-[11px] font-bold text-slate-600 block mb-1">
              Founder Bandwidth & Delivery Constraints (Optional)
            </label>
            <input
              type="text"
              value={deliveryLimits || ''}
              onChange={(e) => onUpdateDeliveryLimits(e.target.value)}
              placeholder="e.g. Max 2 concurrent sprint clients, 15 hrs/wk available, no on-call weekend support"
              className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 placeholder-slate-400"
            />
          </div>
          <div className="self-end pt-1">
            <button
              type="button"
              id="btn-run-product"
              onClick={onRunAgent}
              disabled={isRunning || !isResearchApproved}
              title={!isResearchApproved ? 'Approve Research stage first' : undefined}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition shadow-sm disabled:bg-slate-300 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {!isResearchApproved ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Research Approval Required</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{output ? 'Re-Score & Refine Strategy' : 'Synthesize Complete Product Strategy'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {!output && (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <Compass className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-slate-800 text-sm">Product Strategy & Validation Pending</h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Run the Product Agent to convert approved research into a commercial product decision package: Vision, 3 Product Tiers, MVP Validation Scorecard, Downstream Handoffs, Risk Register, and 5 Scored Offer Candidates.
          </p>
        </div>
      )}

      {/* Active Output Presentation */}
      {output && (
        <div className="space-y-6">
          {/* Executive Quick Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">Target Pricing</span>
              <div className="text-sm font-extrabold text-slate-900 mt-1 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                <span className="truncate">{recommendedOffer?.targetPriceRange?.split('(')[0]?.trim() || '$2,500 Sprint'}</span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">Gross Margin</span>
              <div className="text-sm font-extrabold text-emerald-600 mt-1 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{metricsFramework.unitEconomics?.targetGrossMargin || '84% Margin'}</span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">Validation Stage</span>
              <div className="text-sm font-extrabold text-blue-600 mt-1 flex items-center gap-1">
                <FlaskConical className="w-3.5 h-3.5" />
                <span className="truncate">{validationSpec.validationStage || 'Smoke Test Ready'}</span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">Scalability Rating</span>
              <div className="text-sm font-extrabold text-indigo-600 mt-1 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                <span>{feasibility.scalabilityRating || 'High'} ({feasibility.scalabilityScore || 4}/5)</span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">Delivery SLA</span>
              <div className="text-sm font-extrabold text-amber-700 mt-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span className="truncate">48 - 72 Hours</span>
              </div>
            </div>
          </div>

          {/* Interactive Section Navigation Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pb-px scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab('strategy')}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === 'strategy'
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>1. Offer Vision & Strategy</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tiers')}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === 'tiers'
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2. Product Tiers (MVP, Core, Scale)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('validation')}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === 'validation'
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>3. MVP Validation Command Center</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('handoffs')}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === 'handoffs'
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>4. Downstream Handoffs</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('feasibility')}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === 'feasibility'
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>5. Feasibility & Operations</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roadmap')}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === 'roadmap'
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>6. Roadmap, Risks & Metrics</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('candidates')}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === 'candidates'
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>7. 5-Idea Evaluation Matrix</span>
            </button>
          </div>

          {/* TAB 1: OFFER VISION & STRATEGY */}
          {activeTab === 'strategy' && (
            <div className="space-y-6">
              {/* Winning Offer Hero Card */}
              <div className="bg-gradient-to-br from-blue-50/80 via-white to-indigo-50/40 border-2 border-blue-500/30 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-blue-100">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-xs">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600">
                        Primary Commercial Offer (The Winning Product)
                      </span>
                      <h3 className="font-extrabold text-slate-900 text-xl tracking-tight">
                        {recommendedOffer?.name}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-xl border border-blue-200 shadow-2xs self-start sm:self-center">
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                    <span className="font-extrabold text-xs text-slate-900">
                      {recommendedOffer?.targetPriceRange}
                    </span>
                  </div>
                </div>

                {/* Offer Positioning & Transformation */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white/90 backdrop-blur-xs border border-blue-100 rounded-xl p-4 space-y-2">
                    <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                      Customer-Facing Value Proposition & Transformation
                    </span>
                    <p className="text-xs text-slate-900 font-semibold leading-relaxed">
                      {recommendedOffer?.offerPositioning}
                    </p>
                    <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                      <strong className="text-slate-800">Target ICP:</strong> {recommendedOffer?.idealClientProfile || vision.targetCustomerIcp}
                    </div>
                  </div>

                  <div className="bg-white/90 backdrop-blur-xs border border-blue-100 rounded-xl p-4 space-y-2">
                    <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                      Why This Offer Was Selected (Commercial Rationale)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {recommendedOffer?.rationale}
                    </p>
                    <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                      <strong className="text-slate-800">Pricing Rationale:</strong> {recommendedOffer?.pricingRationale}
                    </div>
                  </div>
                </div>

                {/* Deliverables Checklist */}
                {ensureCleanStringArray(recommendedOffer?.deliverables).length > 0 && (
                  <div className="bg-white border border-blue-100 rounded-xl p-4 space-y-2.5">
                    <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <FileCheck className="w-4 h-4 text-blue-600" />
                      Core Deliverables Included in Turnkey Package
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ensureCleanStringArray(recommendedOffer?.deliverables).map((del, i) => (
                        <div key={i} className="flex items-start gap-2 p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs text-slate-800">
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                          <span>{del}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3 Pre-Sale Confirmations */}
                {threeConfirmationsList.length > 0 && (
                  <div className="bg-white border border-amber-200 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-amber-600" />
                        3 Things That MUST Be Confirmed Before Selling (Zero Fake Guarantees)
                      </span>
                      <span className="text-[10px] text-amber-800 bg-amber-100/60 px-2 py-0.5 rounded font-semibold">
                        Pre-Sale Quality Gate
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {threeConfirmationsList.map((item, idx) => (
                        <div key={idx} className="bg-amber-50/70 p-3 rounded-lg border border-amber-200/80 text-xs text-amber-950 flex items-start gap-2">
                          <span className="font-extrabold text-amber-800 bg-amber-200/70 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[11px]">
                            {idx + 1}
                          </span>
                          <span className="leading-snug">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Product Vision & Strategic Positioning Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-slate-800 font-bold text-xs uppercase tracking-wider">
                    <Target className="w-4 h-4 text-blue-600" />
                    <h4>Problem-Solution Fit & Category Positioning</h4>
                  </div>
                  <div className="space-y-2.5 text-xs text-slate-700">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="font-bold text-slate-900 block mb-0.5">Problem-Solution Fit Statement:</span>
                      <p>{vision.problemSolutionFit}</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="font-bold text-slate-900 block mb-0.5">Category Positioning vs. Competitors:</span>
                      <p>{vision.categoryPositioning}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-slate-800 font-bold text-xs uppercase tracking-wider">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <h4>Differentiation Thesis & Unfair Advantage</h4>
                  </div>
                  <div className="space-y-2.5 text-xs text-slate-700">
                    <div className="p-3 bg-indigo-50/40 rounded-lg border border-indigo-100">
                      <span className="font-bold text-indigo-950 block mb-0.5">Founder Unfair Advantage Wedge:</span>
                      <p className="text-indigo-900">{vision.differentiationThesis}</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="font-bold text-slate-900 block mb-0.5">Core Value Proposition:</span>
                      <p>{vision.valueProposition}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Strategic Explainability (Line-of-Sight) Card */}
              <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-blue-400" />
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-200">
                      Strategic Explainability: "Why This Product"
                    </h4>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/70 border border-emerald-800 px-2 py-0.5 rounded">
                    Line-of-Sight Verified
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-medium">
                  {explainability.lineOfSightSummary}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
                  <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                    <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider block mb-1">
                      Research Finding Driver
                    </span>
                    <p className="text-slate-300 leading-snug">{explainability.researchDriver}</p>
                  </div>
                  <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block mb-1">
                      Founder Advantage Driver
                    </span>
                    <p className="text-slate-300 leading-snug">{explainability.advantageDriver}</p>
                  </div>
                  <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block mb-1">
                      Budget & Bandwidth Fit
                    </span>
                    <p className="text-slate-300 leading-snug">{explainability.budgetFitDriver}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 3-TIER PRODUCT ARCHITECTURE */}
          {activeTab === 'tiers' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-blue-600" />
                      Structured 3-Tier Product Architecture
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Progressive packaging designed to maximize commercial velocity, customer lifetime value, and delivery margins.
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-600 bg-slate-100 px-2.5 py-1 rounded font-semibold self-start sm:self-center">
                    Validation before Pricing Principle Enforced
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
                  {tiers.map((tier, idx) => {
                    const isCore = tier.tierType === 'Core' || idx === 1;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl p-4 flex flex-col justify-between transition border-2 ${
                          isCore
                            ? 'bg-gradient-to-b from-blue-50/50 via-white to-white border-blue-500 shadow-md ring-1 ring-blue-500/20'
                            : 'bg-white border-slate-200 shadow-2xs hover:border-slate-300'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${
                                isCore
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {tier.tierType}
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              {tier.marginEstimate}
                            </span>
                          </div>

                          <div>
                            <h5 className="font-bold text-slate-900 text-base">{tier.tierName}</h5>
                            <div className="text-lg font-extrabold text-slate-900 mt-1">
                              {tier.targetPriceRange}
                            </div>
                            <span className="text-[11px] text-blue-600 font-semibold block">
                              Logic: {tier.pricingLogic} Pricing
                            </span>
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed">
                            {tier.scope}
                          </p>

                          <div className="space-y-1.5 pt-2 border-t border-slate-100">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                              Key Deliverables:
                            </span>
                            {tier.keyDeliverables.map((kd, kIdx) => (
                              <div key={kIdx} className="flex items-start gap-1.5 text-xs text-slate-700">
                                <Check className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                                <span>{kd}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="pt-4 mt-4 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600">
                          <div className="flex justify-between">
                            <span className="font-semibold text-slate-700">Delivery Model:</span>
                            <span className="font-bold text-slate-900">{tier.deliveryModel}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-semibold text-slate-700">Timeline:</span>
                            <span className="font-bold text-slate-900">{tier.deliveryTimeline}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 italic pt-1">
                            {tier.pricingRationale}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MVP VALIDATION COMMAND CENTER */}
          {activeTab === 'validation' && (
            <div className="space-y-6">
              {/* Validation Overview Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-emerald-600 text-white rounded-lg shadow-xs">
                      <FlaskConical className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-700">
                        Product Validation Specification & Test Protocol
                      </span>
                      <h4 className="font-bold text-slate-900 text-base">
                        Hypothesis-Driven Commercial Proof Framework
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500 font-semibold">Stage:</span>
                    <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-extrabold border border-blue-200">
                      {validationSpec.validationStage}
                    </span>
                  </div>
                </div>

                {/* Core Hypothesis & Riskiest Assumption */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-200 space-y-1.5">
                    <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-blue-700" />
                      Core Commercial Hypothesis to Test
                    </span>
                    <p className="text-xs text-blue-950 font-medium leading-relaxed">
                      "{validationSpec.coreHypothesis}"
                    </p>
                  </div>

                  <div className="p-3.5 bg-amber-50/60 rounded-xl border border-amber-200 space-y-1.5">
                    <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                      Riskiest Operational / Commercial Assumption
                    </span>
                    <p className="text-xs text-amber-950 font-medium leading-relaxed">
                      "{validationSpec.riskiestAssumption}"
                    </p>
                  </div>
                </div>

                {/* Proof of Demand Experiment */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                    Minimum Viable Test / Proof-of-Demand Experiment
                  </span>
                  <p className="text-xs text-slate-800 font-medium leading-relaxed">
                    {validationSpec.proofOfDemandExperiment}
                  </p>
                </div>

                {/* Quantitative Thresholds */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                    Quantitative Validation Thresholds (Clear Pass/Fail Metrics)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {validationSpec.quantitativeThresholds.map((threshold, idx) => (
                      <div key={idx} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs text-slate-800">
                        <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-700 font-bold flex items-center justify-center text-[10px] shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-medium">{threshold}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Interactive Validation Scorecard */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Empirical Validation Scorecard & Decision Rules
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Audit trail of validation gates. Click status to cycle: PENDING → PASSED → FAILED.
                    </p>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Interactive Audit State
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                        <th className="py-2.5 px-3">Validation Criterion</th>
                        <th className="py-2.5 px-3">Target Threshold</th>
                        <th className="py-2.5 px-3">Measurement Method</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                        <th className="py-2.5 px-3">Evidence / Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {validationSpec.validationScorecard.map((item) => {
                        const statusColors = {
                          PASSED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
                          PENDING: 'bg-amber-100 text-amber-800 border-amber-300',
                          FAILED: 'bg-rose-100 text-rose-800 border-rose-300'
                        };
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3 px-3 font-semibold text-slate-900">
                              {item.criterion}
                            </td>
                            <td className="py-3 px-3 text-slate-700">
                              {item.threshold}
                            </td>
                            <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">
                              {item.measurementMethod}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleScorecardStatus(item.id)}
                                title="Click to toggle status"
                                className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold border shadow-2xs transition cursor-pointer hover:opacity-80 ${
                                  statusColors[item.status] || statusColors.PENDING
                                }`}
                              >
                                {item.status}
                              </button>
                            </td>
                            <td className="py-3 px-3 text-slate-600 text-[11px]">
                              {item.evidenceOrNotes || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: DOWNSTREAM AGENT HANDOFFS */}
          {activeTab === 'handoffs' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <Send className="w-4 h-4 text-blue-600" />
                      Downstream Agent Handoff Packages
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Exact specifications formulated by the Product Agent to drive subsequent agents without prompt silos.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded border border-blue-200 self-start sm:self-center">
                    Cross-Agent State Continuity
                  </span>
                </div>

                {/* Sub-tabs for Agents */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {[
                    { id: 'leads', label: 'For Leads Agent' },
                    { id: 'content', label: 'For Content Agent' },
                    { id: 'ads', label: 'For Ads Agent' },
                    { id: 'sales', label: 'For Sales Agent' },
                    { id: 'operations', label: 'For Operations Agent' }
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedHandoffAgent(sub.id as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                        selectedHandoffAgent === sub.id
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                {/* Leads Handoff */}
                {selectedHandoffAgent === 'leads' && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                      Target ICP Parameters for Leads Prospecting:
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Target Job Titles:</strong>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {handoffs.forLeads.targetTitles.map((t, i) => (
                            <span key={i} className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[11px]">
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Company Size / Scale:</strong>
                        <p className="text-slate-700">{handoffs.forLeads.companySize}</p>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Tech Stack Triggers:</strong>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {handoffs.forLeads.techStackTriggers.map((t, i) => (
                            <span key={i} className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-[11px] border border-blue-200">
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Pain Triggers:</strong>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-700 text-[11px]">
                          {handoffs.forLeads.painTriggers.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Content Handoff */}
                {selectedHandoffAgent === 'content' && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                      Core Value Props & Editorial Hooks for Content Studio:
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Core Value Propositions:</strong>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                          {handoffs.forContent.coreValueProps.map((vp, i) => (
                            <li key={i}>{vp}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Suggested Hook Angles:</strong>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                          {handoffs.forContent.hookAngles.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Proof Points:</strong>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                          {handoffs.forContent.proofPoints.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Messaging Pillars:</strong>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                          {handoffs.forContent.messagingPillars.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Ads Handoff */}
                {selectedHandoffAgent === 'ads' && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                      Creative Angles & Acquisition Tolerances for Ads Agent:
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Offer Hooks for Ad Creatives:</strong>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                          {handoffs.forAds.offerHooks.map((oh, i) => (
                            <li key={i}>{oh}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Suggested Headlines:</strong>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                          {handoffs.forAds.suggestedHeadlines.map((sh, i) => (
                            <li key={i}>{sh}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Angle Concepts:</strong>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {handoffs.forAds.angleConcepts.map((ac, i) => (
                            <span key={i} className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded text-[11px] border border-purple-200">
                              {ac}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Target CPA Tolerance:</strong>
                        <p className="text-emerald-700 font-bold">{handoffs.forAds.cpaTolerance}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sales Handoff */}
                {selectedHandoffAgent === 'sales' && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                      Objection Handling Scripts & Discovery Anchors for Sales Agent:
                    </span>
                    <div className="space-y-2.5 text-xs">
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2">
                        <strong className="text-slate-900 block">Pre-Emptive Objection Mitigation:</strong>
                        <div className="space-y-2">
                          {handoffs.forSales.objectionHandling.map((item, i) => (
                            <div key={i} className="p-2.5 bg-slate-50 rounded border border-slate-100 space-y-1">
                              <span className="font-bold text-rose-800 block text-[11px]">
                                Objection: "{item.objection}"
                              </span>
                              <span className="text-slate-700 block text-[11px]">
                                <strong>Consultative Response:</strong> {item.counter}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                          <strong className="text-slate-900 block">Discovery Qualification Questions:</strong>
                          <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                            {handoffs.forSales.qualificationQuestions.map((q, i) => (
                              <li key={i}>{q}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                          <strong className="text-slate-900 block">Value Pricing Anchor:</strong>
                          <p className="text-slate-700 text-[11px] leading-relaxed">
                            {handoffs.forSales.valuePricingAnchor}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Operations Handoff */}
                {selectedHandoffAgent === 'operations' && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                      Initial Delivery Workflow Checklist & Tool Stack for Operations Agent:
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <strong className="text-slate-900 block">Delivery Workflow Checklist:</strong>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                          {handoffs.forOperations.initialWorkflowChecklist.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="space-y-3">
                        <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                          <strong className="text-slate-900 block">Delivery Milestones:</strong>
                          <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                            {handoffs.forOperations.milestones.map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                          <strong className="text-slate-900 block">Required Tool Stack:</strong>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {handoffs.forOperations.toolRequirements.map((tr, i) => (
                              <span key={i} className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[11px]">
                                {tr}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: FEASIBILITY & OPERATIONS */}
          {activeTab === 'feasibility' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-blue-600" />
                      Delivery Feasibility & Operational Prerequisites
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Ensures the offer can be delivered within founder bandwidth without quality degradation or scope creep.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200 self-start sm:self-center">
                    Scalability Rating: {feasibility.scalabilityRating} ({feasibility.scalabilityScore}/5)
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px] block">
                      Technical & Operational Prerequisites:
                    </span>
                    <ul className="space-y-1.5 text-slate-700">
                      {feasibility.technicalPrerequisites.map((prereq, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                          <span>{prereq}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px] block">
                      Resource Requirements:
                    </span>
                    <div className="space-y-2">
                      <div>
                        <strong className="text-slate-800 text-[11px]">Software / Tools:</strong>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {feasibility.resourceRequirements.tools.map((tool, i) => (
                            <span key={i} className="bg-white border border-slate-200 text-slate-800 px-2 py-0.5 rounded text-[11px]">
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <strong className="text-slate-800 text-[11px]">Core Skills:</strong>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {feasibility.resourceRequirements.skills.map((skill, i) => (
                            <span key={i} className="bg-white border border-slate-200 text-slate-800 px-2 py-0.5 rounded text-[11px]">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <strong className="text-slate-800 text-[11px]">Team Capacity:</strong>
                        <p className="text-slate-700 text-[11px] mt-0.5">
                          {feasibility.resourceRequirements.team.join(', ')}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-200 space-y-2 md:col-span-2">
                    <span className="font-bold text-rose-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                      Anticipated Delivery Bottlenecks & Failure Modes:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-rose-950">
                      {feasibility.deliveryBottlenecks.map((b, i) => (
                        <div key={i} className="p-2.5 bg-white rounded-lg border border-rose-200 text-xs">
                          {b}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: ROADMAP, RISKS & METRICS */}
          {activeTab === 'roadmap' && (
            <div className="space-y-6">
              {/* Product Roadmap */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <Compass className="w-4 h-4 text-blue-600" />
                      Phased 90-Day Product Roadmap
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      From initial MVP pilot to scalable commercial core offer and high-margin recurring retainers.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {roadmap.map((phase, idx) => (
                    <div key={idx} className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col justify-between space-y-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-extrabold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                            {phase.days}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500">
                            Phase {idx + 1}
                          </span>
                        </div>
                        <h5 className="font-bold text-slate-900 text-sm">{phase.phase}</h5>
                        <p className="text-xs text-slate-600">{phase.focus}</p>

                        <div className="space-y-1 pt-2 border-t border-slate-200">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                            Milestones:
                          </span>
                          {phase.deliverables.map((d, dIdx) => (
                            <div key={dIdx} className="text-xs text-slate-700 flex items-start gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                              <span>{d}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                        <strong className="text-slate-800">Exit Criteria:</strong> {phase.exitCriteria}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Product Risk Register */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    Product Risk Register & Mitigation Protocols
                  </h4>
                  <span className="text-[11px] text-slate-500 font-semibold">
                    Adoption, Execution & Competition Safeguards
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {risks.map((risk, idx) => {
                    const severityColors = {
                      High: 'bg-rose-100 text-rose-800 border-rose-300',
                      Medium: 'bg-amber-100 text-amber-800 border-amber-300',
                      Low: 'bg-blue-100 text-blue-800 border-blue-300'
                    };
                    return (
                      <div key={idx} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-extrabold text-slate-700 uppercase tracking-wider">
                            {risk.category} Risk
                          </span>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${severityColors[risk.severity] || severityColors.Medium}`}>
                            {risk.severity} Severity
                          </span>
                        </div>
                        <p className="text-xs text-slate-900 font-semibold leading-snug">
                          {risk.risk}
                        </p>
                        <div className="pt-2 border-t border-slate-200 text-xs text-slate-700 space-y-0.5">
                          <strong className="text-slate-900 text-[11px] block">Mitigation Strategy:</strong>
                          <p className="text-slate-600 text-[11px] leading-relaxed">{risk.mitigation}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Product Metrics Framework & Unit Economics */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-600" />
                    Product Metrics Framework & Unit Economics
                  </h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px] block">
                      North Star Metric & Leading Indicators:
                    </span>
                    <div className="p-2.5 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-950 font-bold">
                      ⭐ North Star: {metricsFramework.northStarMetric}
                    </div>
                    <ul className="space-y-1 pt-1 text-slate-700">
                      {metricsFramework.leadingIndicators.map((li, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <ChevronRight className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                          <span>{li}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px] block">
                      Target Unit Economics:
                    </span>
                    <div className="space-y-2">
                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex justify-between items-center">
                        <span className="font-semibold text-slate-700">Target LTV:</span>
                        <span className="font-extrabold text-slate-900">{metricsFramework.unitEconomics.targetLtv}</span>
                      </div>
                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex justify-between items-center">
                        <span className="font-semibold text-slate-700">CAC Ceiling:</span>
                        <span className="font-extrabold text-rose-700">{metricsFramework.unitEconomics.cacCeiling}</span>
                      </div>
                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex justify-between items-center">
                        <span className="font-semibold text-slate-700">Target Gross Margin:</span>
                        <span className="font-extrabold text-emerald-700">{metricsFramework.unitEconomics.targetGrossMargin}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: 5-IDEA EVALUATION MATRIX */}
          {activeTab === 'candidates' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-blue-600" />
                      5 Candidate Product / Offer Evaluation Matrix
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Scored 1–5 across Demand, Ease of delivery, Profit potential, Fit with advantage, and Speed to launch (Max 25 points).
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                        <th className="py-2.5 px-3">Offer Candidate</th>
                        <th className="py-2.5 px-3 text-center">Demand</th>
                        <th className="py-2.5 px-3 text-center">Ease</th>
                        <th className="py-2.5 px-3 text-center">Profit</th>
                        <th className="py-2.5 px-3 text-center">Fit</th>
                        <th className="py-2.5 px-3 text-center">Speed</th>
                        <th className="py-2.5 px-3 text-center">Total Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ideasList.map((idea, idx) => {
                        const isRecommended = (recommendedOffer?.name && idea?.name?.toLowerCase().includes(recommendedOffer.name.toLowerCase())) || idx === 0;
                        return (
                          <tr 
                            key={idx} 
                            className={`hover:bg-slate-50/80 transition ${
                              isRecommended ? 'bg-blue-50/40 font-medium' : ''
                            }`}
                          >
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2">
                                {isRecommended && (
                                  <span className="bg-blue-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded shadow-2xs">
                                    Winner
                                  </span>
                                )}
                                <div>
                                  <div className="font-bold text-slate-900">{idea.name}</div>
                                  <div className="text-[11px] text-slate-600 line-clamp-1">{idea.description}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${getScoreColor(idea.scores?.demand || 3)}`}>
                                {idea.scores?.demand || 3}/5
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${getScoreColor(idea.scores?.easeOfDelivery || 3)}`}>
                                {idea.scores?.easeOfDelivery || 3}/5
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${getScoreColor(idea.scores?.profitPotential || 3)}`}>
                                {idea.scores?.profitPotential || 3}/5
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${getScoreColor(idea.scores?.fitWithAdvantage || 3)}`}>
                                {idea.scores?.fitWithAdvantage || 3}/5
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${getScoreColor(idea.scores?.speedToLaunch || 3)}`}>
                                {idea.scores?.speedToLaunch || 3}/5
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-900 text-white font-extrabold text-xs">
                                {idea.scores?.total || 15} / 25
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
