import { 
  BusinessBrief, 
  LeadItem, 
  AgentOutputs, 
  StageApproval, 
  AgentId, 
  ContentStudioItem, 
  AdCampaignItem, 
  ExperimentItem, 
  CommandTask,
  ApprovalLogEntry,
  BusinessMetricEntry
} from './types';
import { normalizeAndEnrichAdsOutput } from './utils/adsEngine';
import { normalizeAndEnrichSalesOutput } from './utils/salesEngine';
import { normalizeAndEnrichOperationsOutput } from './utils/operationsEngine';

export const SAMPLE_BRIEFS: Record<string, { label: string; brief: BusinessBrief; sampleLeads: LeadItem[] }> = {
  aiAutomation: {
    label: 'B2B AI Automation Agency',
    brief: {
      whatISell: 'Done-for-you customer support & CRM intake AI automation workflows that eliminate 15+ hours/week of manual data entry and ticket routing.',
      whoItIsFor: 'E-commerce store operators and boutique marketing agencies doing $500k-$3M/yr with 5-20 employees.',
      whereCustomersAre: 'Shopify community forums, LinkedIn agency groups, Slack/Discord commerce networks, Clutch & Agency directories.',
      budgetAndTime: '$500 initial testing budget, 15 hours per week available time.',
      unfairAdvantage: '7 years experience in Zapier/Make, Python API integration, and direct hands-on customer support operations for high-volume retailers.',
      thirtyDayGoal: 'Secure first 2 paying pilot clients at $2,500 setup fee + $500/month maintenance retainer.',
      userName: 'Alex Rivera',
      userRole: 'Founder & Automation Specialist',
    },
    sampleLeads: [
      {
        id: 'lead-1',
        name: 'Sarah Chen',
        contactName: 'Sarah Chen',
        business: 'Lumina Home Goods (Shopify Plus, 14 employees)',
        company: 'Lumina Home Goods',
        title: 'Head of Operations & Logistics',
        designation: 'Head of Operations & Logistics',
        companySize: '14 employees ($1.8M GMV)',
        industry: 'E-commerce / Home Decor',
        location: 'Austin, TX',
        email: 'sarah.chen@luminahomegoods.example.com',
        phone: '+1 (512) 555-0142',
        linkedin: 'https://linkedin.com/in/example-sarah-chen',
        website: 'https://luminahomegoods.example.com',
        painPoint: 'Weekend order inquiry surge overwhelms small support team, causing 36-hour ticket response delays.',
        painSignal: 'Public customer complaint regarding 36-hour weekend backlog in Gorgias during flash sale',
        triggerSignal: 'Active LinkedIn hiring notice for weekend customer support representative',
        sourceLink: 'https://linkedin.com/in/example-sarah-chen',
        whyTheyFit: 'Fast-growing home decor retailer recently posted on LinkedIn asking for recommendations on Zendesk webhook automation.',
        bestContactChannel: 'LinkedIn DM',
        personalDetail: 'Zendesk queue reached 420 unresolved tickets during Memorial Day flash sale.',
        status: 'QUALIFIED',
        score: 92,
        fitScore: 92,
        priorityRank: 1,
        priority: 'HIGH PRIORITY',
        priorityReason: {
          why: 'Direct operational buyer with $1.8M GMV and active hiring notice for support staff to handle backlog.',
          missing: 'Exact Gorgias custom app API permission restrictions from IT lead.',
          next: 'Send personalized 2-minute video teardown demonstrating order-status webhook resolution.'
        },
        icpFit: 'VERIFIED',
        qualificationStatus: 'VERIFIED',
        outreachReadiness: 'READY FOR PERSONALIZATION',
        dealValue: 2500,
        evidenceSource: 'Public LinkedIn Post & Verified Storefront Domain',
        provenance: 'DEMO DATA',
        lastContact: '2026-09-13',
        nextFollowUp: '2026-09-20',
        salesStage: 'Discovery Scheduled',
        notes: 'Replied to initial message showing high interest in 48-hour setup guarantee.',
        createdDate: '2026-09-10',
        followUpStage: 'Follow-up #1',
        followUpDate: '2026-09-20',
        qualificationDimensions: {
          icpFit: 'VERIFIED',
          problemFit: 'VERIFIED',
          triggerStrength: 'VERIFIED',
          budgetFit: 'VERIFIED',
          authority: 'VERIFIED',
          timing: 'VERIFIED',
          evidenceQuality: 'VERIFIED',
          score: 94,
          overallStatus: 'VERIFIED',
          explanation: 'All 7 dimensions verified via public post, verified domain tech stack, and direct executive title.'
        },
        personalizationBrief: {
          leadId: 'lead-1',
          openingAngle: 'Congratulate on recent Memorial Day flash sale volume growth.',
          observedTrigger: 'Active job posting on LinkedIn for 2 weekend customer service reps.',
          relevantBusinessProblem: '36-hour ticket backlog during order surge creating negative delivery feedback.',
          productValueProposition: 'Shopify 48-Hour AI Support Sprint: deflects 70% of order status queries for flat $2,500.',
          suggestedCta: 'Open to a 90-second video teardown showing how similar home goods stores eliminated the backlog?',
          potentialObjection: 'Concerns about AI answering complex return policy edge cases incorrectly.',
          verificationQuestion: 'Are "Where is my order?" tickets currently more than 40% of total queue volume?'
        },
        qualification: {
          score: 92,
          icpMatch: 25,
          painPointMatch: 24,
          roleRelevance: 19,
          companyRelevance: 14,
          sourceQuality: 10,
          reasoning: 'Deciding stakeholder with high-urgency ticket bottleneck and explicit public request for automation.',
          whyThisScore: [
            'Direct Head of Operations title with procurement authority',
            'Publicly documented 36-hour support delay bottleneck',
            'Shopify Plus annual GMV matches $1.5M ideal agency sweetspot',
          ],
        },
        timeline: [
          {
            id: 'ev-1',
            timestamp: '2026-09-10T10:00:00Z',
            event: 'Lead Added',
            notes: 'Imported from LinkedIn search via Shopify Operators query.',
            userAction: true,
          },
          {
            id: 'ev-2',
            timestamp: '2026-09-11T14:30:00Z',
            event: 'Qualified',
            notes: 'Scored 92/100 by Leads Agent qualification rules.',
            userAction: false,
          },
          {
            id: 'ev-3',
            timestamp: '2026-09-12T09:15:00Z',
            event: 'Outreach Generated',
            notes: 'Generated 3-minute video teardown pitch referencing Zendesk bottleneck.',
            userAction: false,
          },
          {
            id: 'ev-4',
            timestamp: '2026-09-12T16:00:00Z',
            event: 'Outreach Approved',
            notes: 'Founder reviewed and approved outreach message.',
            userAction: true,
          },
          {
            id: 'ev-5',
            timestamp: '2026-09-13T11:00:00Z',
            event: 'Marked Contacted',
            notes: 'Sent personalized message via LinkedIn DM.',
            userAction: true,
          },
        ],
        isDemo: true,
      },
      {
        id: 'lead-2',
        name: 'Marcus Vance',
        contactName: 'Marcus Vance',
        business: 'Vance Digital Media (Performance Agency, 18 staff)',
        company: 'Vance Digital Media',
        title: 'Managing Partner',
        designation: 'Managing Partner & Co-Founder',
        companySize: '18 staff ($2.4M billings)',
        industry: 'Digital Performance Agency',
        location: 'Chicago, IL',
        email: 'marcus@vancedigital.example.com',
        phone: '+1 (312) 555-0189',
        linkedin: 'https://linkedin.com/in/example-marcus-vance',
        website: 'https://vancedigital.example.com',
        painPoint: 'Manual CSV export/import between Facebook Ads lead forms and HubSpot client portals.',
        painSignal: 'Podcast discussion on 4-hour lead routing delays causing lower client close rates',
        triggerSignal: 'Recently signed 4 new e-commerce retainer accounts in Q3',
        sourceLink: 'https://linkedin.com/in/example-marcus-vance',
        whyTheyFit: 'Manages 18 client ad accounts; manual lead ingestion causes lead response delays exceeding 4 hours.',
        bestContactChannel: 'Direct Email',
        personalDetail: 'Spoke on agency podcast about the headache of hiring offshore VAs just for form copying.',
        status: 'REPLIED',
        score: 88,
        fitScore: 88,
        priorityRank: 2,
        priority: 'HIGH PRIORITY',
        priorityReason: {
          why: 'Agency partner with acute lead routing bottleneck and active reply requesting diagnostic call.',
          missing: 'Confirmation of client CRM software permissions.',
          next: 'Conduct 15-minute diagnostic call scheduled for Thursday.'
        },
        icpFit: 'VERIFIED',
        qualificationStatus: 'VERIFIED',
        outreachReadiness: 'READY FOR PERSONALIZATION',
        evidenceSource: 'Agency Podcast Transcript & Clutch Verified Profile',
        provenance: 'DEMO DATA',
        lastContact: '2026-09-15',
        nextFollowUp: '2026-09-22',
        salesStage: 'Discovery Scheduled',
        notes: 'Marcus replied: "This sounds relevant. Can we jump on a brief 15-min call Thursday?"',
        createdDate: '2026-09-11',
        followUpStage: 'Follow-up #2',
        followUpDate: '2026-09-22',
        qualificationDimensions: {
          icpFit: 'VERIFIED',
          problemFit: 'VERIFIED',
          triggerStrength: 'VERIFIED',
          budgetFit: 'VERIFIED',
          authority: 'VERIFIED',
          timing: 'VERIFIED',
          evidenceQuality: 'VERIFIED',
          score: 89,
          overallStatus: 'VERIFIED',
          explanation: 'Agency owner with verified budget authority and validated operational bottleneck.'
        },
        personalizationBrief: {
          leadId: 'lead-2',
          openingAngle: 'Reference his quote on the Agency Growth Podcast regarding offshore VA turnover.',
          observedTrigger: 'Recent announcement of 4 new brand clients requiring onboarded reporting.',
          relevantBusinessProblem: 'Manual CSV exports between ad channels and CRM causing 4-hour lead lag.',
          productValueProposition: 'Automated Lead Intake & Triage Pipeline: instant webhook routing with 100% data fidelity.',
          suggestedCta: 'Walk through live 15-minute diagnostic on Thursday.',
          potentialObjection: 'Clients use different CRM setups (HubSpot vs Salesforce vs GoHighLevel).',
          verificationQuestion: 'Which CRM accounts for more than 60% of your current retainer clients?'
        },
        qualification: {
          score: 88,
          icpMatch: 24,
          painPointMatch: 23,
          roleRelevance: 20,
          companyRelevance: 12,
          sourceQuality: 9,
          reasoning: 'Managing partner with clear ROI on eliminating manual VA cost for client reporting.',
          whyThisScore: [
            'Agency founder with immediate budget approval power',
            'Documented pain with manual data entry',
            'Replied asking for 15-minute diagnostic walkthrough',
          ],
        },
        timeline: [
          {
            id: 'ev-6',
            timestamp: '2026-09-11T11:00:00Z',
            event: 'Lead Added',
            notes: 'Added from Clutch agency listing.',
            userAction: true,
          },
          {
            id: 'ev-7',
            timestamp: '2026-09-13T10:00:00Z',
            event: 'Marked Contacted',
            notes: 'Sent consultative breakdown via email.',
            userAction: true,
          },
          {
            id: 'ev-8',
            timestamp: '2026-09-15T15:20:00Z',
            event: 'Reply Recorded',
            notes: 'Marcus replied: "This sounds relevant. Can we jump on a brief 15-min call Thursday?"',
            userAction: true,
          },
        ],
        isDemo: true,
      },
      {
        id: 'lead-3',
        name: 'Elena Rostova',
        contactName: 'Elena Rostova',
        business: 'AeroCraft Direct (Technical Outerwear, $2.2M GMV)',
        company: 'AeroCraft Direct',
        title: 'Ecommerce Director',
        designation: 'Ecommerce Director',
        companySize: '22 employees ($2.2M GMV)',
        industry: 'Apparel & Technical Outerwear',
        location: 'Denver, CO',
        email: 'elena@aerocraftdirect.example.com',
        phone: '+1 (303) 555-0192',
        linkedin: 'https://linkedin.com/in/example-elena-rostova',
        website: 'https://aerocraftdirect.example.com',
        painPoint: 'Returns and exchanges intake handled manually via email threads.',
        painSignal: 'Customer complaints on Twitter regarding delayed size exchange approvals',
        triggerSignal: 'Announced launching European fulfillment center next month',
        sourceLink: 'https://twitter.com/example-elena',
        whyTheyFit: 'Expanding EU distribution will increase return processing volume by 150%.',
        bestContactChannel: 'LinkedIn InMail',
        personalDetail: 'Announced launching their German fulfillment center next month.',
        status: 'CONTACTED',
        score: 84,
        fitScore: 84,
        priorityRank: 3,
        priority: 'MEDIUM PRIORITY',
        priorityReason: {
          why: 'High-growth brand with upcoming international launch and acute return bottleneck.',
          missing: 'Confirmation of current helpdesk platform (Gorgias vs Zendesk).',
          next: 'Send return workflow architecture diagram in follow-up #1.'
        },
        icpFit: 'VERIFIED',
        qualificationStatus: 'PARTIALLY VERIFIED',
        outreachReadiness: 'READY FOR PERSONALIZATION',
        evidenceSource: 'Public Twitter Announcement & Live Return Portal Inspection',
        provenance: 'DEMO DATA',
        lastContact: '2026-09-14',
        nextFollowUp: '2026-09-19',
        salesStage: 'Outreach Sent',
        notes: 'Sent initial consultative InMail. Follow-up scheduled for Day 7.',
        createdDate: '2026-09-12',
        followUpStage: 'Initial Outreach',
        followUpDate: '2026-09-19',
        qualificationDimensions: {
          icpFit: 'VERIFIED',
          problemFit: 'VERIFIED',
          triggerStrength: 'VERIFIED',
          budgetFit: 'PARTIALLY VERIFIED',
          authority: 'VERIFIED',
          timing: 'PARTIALLY VERIFIED',
          evidenceQuality: 'VERIFIED',
          score: 82,
          overallStatus: 'PARTIALLY VERIFIED',
          explanation: 'Clear expansion trigger and role authority, but exact software stack requires confirmation.'
        },
        personalizationBrief: {
          leadId: 'lead-3',
          openingAngle: 'Congratulate on the upcoming German distribution center launch.',
          observedTrigger: 'EU expansion announcement that will multiply return logistics volume.',
          relevantBusinessProblem: 'Manual email-based size exchanges creating 48-hour return turnaround delays.',
          productValueProposition: 'Automated Loop/Shopify Return Router deployed in 48 hours for flat fee.',
          suggestedCta: 'Would it be helpful to see our visual return routing workflow diagram?',
          potentialObjection: 'Wait until European warehouse is fully operational before changing tools.',
          verificationQuestion: 'Are exchanges currently handled through standard Shopify returns or email macros?'
        },
        qualification: {
          score: 84,
          icpMatch: 22,
          painPointMatch: 22,
          roleRelevance: 18,
          companyRelevance: 13,
          sourceQuality: 9,
          reasoning: 'High-growth direct brand facing scale challenges in cross-border return routing.',
          whyThisScore: [
            'Direct owner of ecommerce customer experience',
            'Imminent expansion will multiply ticket volume',
          ],
        },
        timeline: [
          {
            id: 'ev-9',
            timestamp: '2026-09-12T14:00:00Z',
            event: 'Lead Added',
            userAction: true,
          },
          {
            id: 'ev-10',
            timestamp: '2026-09-14T16:00:00Z',
            event: 'Marked Contacted',
            notes: 'Sent consultative breakdown via InMail.',
            userAction: true,
          },
        ],
        isDemo: true,
      },
      {
        id: 'lead-4',
        name: 'David Keller',
        business: 'Stride Footwear Co (Shopify Brand)',
        company: 'Stride Footwear',
        title: 'Founder & CEO',
        website: 'https://stridefootwear.example.com',
        painPoint: 'Stockout alert notification delay between warehouse inventory and Gorgias tickets.',
        sourceLink: 'https://linkedin.com/in/example-david-keller',
        whyTheyFit: 'Growing footwear retailer with high exchange rate requests.',
        bestContactChannel: 'LinkedIn DM',
        personalDetail: 'Expressed interest in automated shipping tracking updates.',
        status: 'NEW',
        score: 79,
        fitScore: 79,
        priorityRank: 4,
        createdDate: '2026-09-14',
        followUpStage: 'Initial Outreach',
        timeline: [
          {
            id: 'ev-11',
            timestamp: '2026-09-14T09:00:00Z',
            event: 'Lead Added',
            notes: 'Sourced from LinkedIn E-commerce Founders directory.',
            userAction: true,
          },
        ],
        isDemo: true,
      },
      {
        id: 'lead-5',
        name: 'Priya Patel',
        business: 'Bloom Nutrition Lab (Subscription Supplements)',
        company: 'Bloom Nutrition',
        title: 'Operations Manager',
        website: 'https://bloomnutrition.example.com',
        painPoint: 'Subscription cancellation requests require 3 manual verification clicks in Recharge.',
        sourceLink: 'https://linkedin.com/in/example-priya-patel',
        whyTheyFit: 'Subscription brands lose retention when cancellation saves cannot be automated.',
        bestContactChannel: 'Direct Email',
        personalDetail: 'Shared a screenshot of their 400+ weekly Recharge modification queue.',
        status: 'QUALIFIED',
        score: 90,
        fitScore: 90,
        priorityRank: 5,
        createdDate: '2026-09-15',
        followUpStage: 'Initial Outreach',
        timeline: [
          {
            id: 'ev-12',
            timestamp: '2026-09-15T11:00:00Z',
            event: 'Lead Added',
            userAction: true,
          },
          {
            id: 'ev-13',
            timestamp: '2026-09-15T11:30:00Z',
            event: 'Qualified',
            notes: 'Scored 90/100 due to urgent subscription retention bottleneck.',
            userAction: false,
          },
        ],
        isDemo: true,
      },
    ],
  },
};

export const SAMPLE_LEADS: Record<string, LeadItem[]> = {
  shopify: SAMPLE_BRIEFS.aiAutomation?.sampleLeads || [],
  'fractional-cto': SAMPLE_BRIEFS.aiAutomation?.sampleLeads || [],
  'executive-assistant': SAMPLE_BRIEFS.aiAutomation?.sampleLeads || [],
};

export const DEMO_MODE_OUTPUTS: AgentOutputs = {
  research: {
    customerProblems: [
      'Customer support tickets backlog during promotional surges (24-48 hr response lag), driving negative public reviews.',
      'Manual copy-pasting between Shopify, Gorgias/Zendesk, and warehouse tracking spreadsheets consumes 15-20 staff hours weekly.',
      'Offshore VAs make frequent clerical errors during address changes and order cancellations, resulting in mis-shipped parcels.',
      'Founders lack real-time visibility into top customer friction categories until monthly retrospectives.',
    ],
    competitors: [
      {
        name: 'Enterprise AI Platforms (e.g. Sierra, Ada)',
        strengths: 'Deep enterprise security, multi-language support, custom LLM fine-tuning.',
        weaknesses: 'Prohibitive $30k-$100k annual contracts, 8-week implementation cycles, inaccessible to $1M-$3M brands.',
      },
      {
        name: 'Generic Offshore VA Agencies',
        strengths: 'Low hourly cost ($6-$10/hr), familiar hiring model.',
        weaknesses: 'High employee turnover, training overhead, slow response times during nights and weekends.',
      },
      {
        name: 'Native Shopify Helpdesk Bots (Gorgias Rule Engine)',
        strengths: 'Built-in integration, simple if-this-then-that triggers.',
        weaknesses: 'Brittle keyword matching that fails on complex queries and multi-item return requests.',
      },
    ],
    marketGap: 'A lightweight, turnkey "Plug-and-Play AI Triage System" customized specifically for Shopify & Gorgias/Zendesk stores that deploys in 48 hours for a flat $2,500 setup with zero enterprise software lock-in.',
    summaryReport: 'Market diagnostics indicate acute willingness-to-pay among mid-tier Shopify retailers who are priced out of enterprise AI solutions but overwhelmed by manual support labor costs.',
  },
  product: {
    ideas: [
      {
        id: 'idea-1',
        name: 'Shopify 48-Hour AI Support Sprint (Recommended)',
        description: 'Done-for-you integration linking Gorgias/Zendesk with Shopify API for instant order tracking, address verification, and return routing.',
        fitScore: 96,
        targetPricing: '$2,500 setup + $499/mo maintenance retainer',
        timeToDeliver: '48 hours',
        pros: ['Rapid turnaround', 'Clear quantifiable time savings (15+ hrs/wk)', 'High retainer stickiness'],
        cons: ['Requires client API key provisioning within 24h'],
        scores: {
          demand: 5,
          easeOfDelivery: 5,
          profitPotential: 5,
          fitWithAdvantage: 5,
          speedToLaunch: 5,
          total: 25,
        },
      },
      {
        id: 'idea-2',
        name: 'Shopify Support Operations Audit & SOP Blueprint',
        description: '90-minute deep dive reviewing ticket tag taxonomy, agent macros, and automated macro blueprint.',
        fitScore: 88,
        targetPricing: '$495 one-time diagnostic fee',
        timeToDeliver: '24 hours',
        pros: ['Zero technical integration risk', 'High conversion into turnkey implementation sprint'],
        cons: ['Lower one-time revenue volume'],
        scores: {
          demand: 4,
          easeOfDelivery: 5,
          profitPotential: 4,
          fitWithAdvantage: 4,
          speedToLaunch: 5,
          total: 22,
        },
      },
      {
        id: 'idea-3',
        name: 'VIP Customer Retention & VIP Slack Alert Bot',
        description: 'Webhook workflow triggering instant Slack alerts whenever high-LTV customers submit tickets or post refund requests.',
        fitScore: 84,
        targetPricing: '$1,200 setup + $250/mo',
        timeToDeliver: '24 - 48 hours',
        pros: ['High perceived value for luxury and high-AOV brands', 'Easy delivery'],
        cons: ['Niche scope compared to full support triage'],
        scores: {
          demand: 4,
          easeOfDelivery: 5,
          profitPotential: 4,
          fitWithAdvantage: 4,
          speedToLaunch: 4,
          total: 21,
        },
      },
      {
        id: 'idea-4',
        name: 'Automated Post-Purchase Review & UGC Harvester',
        description: 'Automated workflow triggering conversational SMS/email check-ins 5 days post-delivery to capture video reviews.',
        fitScore: 80,
        targetPricing: '$1,500 setup',
        timeToDeliver: '3 business days',
        pros: ['Direct marketing ROI story for e-commerce marketers'],
        cons: ['Marketing tool fragmentation across Klaviyo/Yotpo/Okendo'],
        scores: {
          demand: 4,
          easeOfDelivery: 4,
          profitPotential: 4,
          fitWithAdvantage: 4,
          speedToLaunch: 4,
          total: 20,
        },
      },
      {
        id: 'idea-5',
        name: 'Omnichannel D2C Inventory Alert & Warehouse Sync',
        description: 'Real-time sync between Shopify inventory thresholds, warehouse 3PL sheets, and customer support notification banners.',
        fitScore: 76,
        targetPricing: '$3,500 setup + $750/mo',
        timeToDeliver: '2 weeks',
        pros: ['Enterprise tier sticky engagement'],
        cons: ['Complex 3PL API edge cases require prolonged testing'],
        scores: {
          demand: 3,
          easeOfDelivery: 3,
          profitPotential: 5,
          fitWithAdvantage: 4,
          speedToLaunch: 3,
          total: 18,
        },
      },
    ],
    recommendedOffer: {
      name: 'Shopify 48-Hour AI Support Sprint',
      offerPositioning: 'Eliminate 70% of repetitive Shopify support tickets and cut response times to 30 seconds with a custom AI triage workflow installed in 48 hours.',
      targetPriceRange: '$2,500 setup fee + $500/month continuous workflow optimization retainer',
      pricingRationale: 'Priced at less than one month of an offshore support team ($3,500+/mo) while providing 24/7 sub-minute response SLA. Yields 84% gross margin.',
      rationale: 'Capitalizes directly on founder Make/Zapier/Python expertise, addresses the exact ticket backlog identified in Research, and delivers rapid 48-hour commercial ROI.',
      threeConfirmationsBeforeSelling: [
        'Confirm client is using Shopify Plus or Advanced with Gorgias, Zendesk, or Freshdesk.',
        'Confirm client averages at least 250 customer support inquiries per week.',
        'Confirm designated store manager can grant API read/write permissions within 24 hours of kickoff.',
      ],
      idealClientProfile: 'Fast-growing consumer product stores doing $750k-$3M annual GMV with 1-3 support reps feeling overwhelmed.',
      deliverables: [
        'Automated Order Status & Tracking Bot (resolves 45% of tier-1 inquiries).',
        'Intelligent Return/Exchange Router (connects directly to Loop/Returnly).',
        'Urgent Ticket Escalation Webhook (alerts Slack for VIP accounts or high-churn risk).',
        '48-Hour SLA Implementation & Loom Video Handoff Training.',
      ],
    },
    primaryOffer: {
      name: 'Shopify 48-Hour AI Support Sprint',
      title: 'Shopify 48-Hour AI Support Sprint',
      targetPricing: '$2,500 setup fee + $500/mo retainer',
      offerPositioning: 'Eliminate 70% of repetitive Shopify support tickets and cut response times to 30 seconds with a custom AI triage workflow installed in 48 hours.',
      deliverables: [
        'Automated Order Status & Tracking Bot (resolves 45% of tier-1 inquiries).',
        'Intelligent Return/Exchange Router (connects directly to Loop/Returnly).',
        'Urgent Ticket Escalation Webhook (alerts Slack for VIP accounts or high-churn risk).',
        '48-Hour SLA Implementation & Loom Video Handoff Training.',
      ],
    },
    vision: {
      valueProposition: 'Eliminate 70% of repetitive Shopify customer support tickets and cut response times to 30 seconds with a custom AI triage workflow installed in 48 hours for a flat $2,500 setup.',
      targetCustomerIcp: 'High-growth direct-to-consumer e-commerce brands doing $750k-$3M GMV bottlenecked by support backlogs and clerical errors.',
      problemSolutionFit: 'Directly resolves the 24-48 hour response lag identified in Research by automating repetitive tracking, return, and cancellation inquiries with zero manual touch.',
      categoryPositioning: 'Turnkey productized sprint positioned between fragile native helpdesk macro rules and $50k+ enterprise AI platforms requiring 8-week integration cycles.',
      differentiationThesis: 'Leverages founder unfair advantage in Make/Zapier workflow architecture and Python scripting to deliver guaranteed 48-hour turnarounds without enterprise software lock-in.',
    },
    tiers: [
      {
        id: 'tier-1-mvp',
        tierName: 'Tier 1: Express Order Triage (MVP Pilot)',
        tierType: 'MVP/Pilot',
        scope: 'Automated order lookup and shipping status tracking bot connecting Shopify API to Gorgias/Zendesk.',
        keyDeliverables: [
          'Shopify API integration with Gorgias/Zendesk',
          'Automated Order Tracking Bot with dynamic carrier link lookup',
          'Basic ticket tagger for urgent escalation routing',
          '7 days post-launch hypercare'
        ],
        targetPriceRange: '$1,500 one-time pilot investment',
        pricingLogic: 'Value-Based',
        pricingRationale: 'Low-friction impulse pilot threshold for busy e-commerce founders; covers 10 hours setup at $150/hr effective yield.',
        marginEstimate: '78% gross margin (est. 8-10 hours execution)',
        deliveryModel: 'Productized Service',
        deliveryTimeline: '24 - 48 hours',
      },
      {
        id: 'tier-2-core',
        tierName: 'Tier 2: Full Turnkey AI Support Sprint (Core - Recommended)',
        tierType: 'Core',
        scope: 'Complete customer experience automation suite covering tracking, return authorizations, VIP Slack alerts, and staff handover.',
        keyDeliverables: [
          'Automated Order Status & Carrier Tracking Bot',
          'Intelligent Return/Exchange Router (Loop/Returnly webhook sync)',
          'VIP Account & High-Churn Risk Slack Escalation Bot',
          'Complete Loom Video Operating Manual & Staff Training Session',
          '14 days direct founder hypercare support'
        ],
        targetPriceRange: '$2,500 setup + $499/mo maintenance retainer',
        pricingLogic: 'Value-Based',
        pricingRationale: 'Anchored against 15-20 staff hours saved weekly. Saves $1,800/mo in manual support labor while improving public customer reviews.',
        marginEstimate: '84% gross margin (est. 14-16 hours execution)',
        deliveryModel: 'DFY',
        deliveryTimeline: '48 hours guaranteed SLA',
      },
      {
        id: 'tier-3-scale',
        tierName: 'Tier 3: Omnichannel Growth & Retainer Scale',
        tierType: 'Growth/Scale',
        scope: 'Turnkey Sprint plus 90 days continuous AI optimization, monthly prompt enhancements, and multi-channel expansion (SMS/Email).',
        keyDeliverables: [
          'Full Core Turnkey Implementation Suite',
          '3 months continuous prompt tuning & ticket resolution auditing',
          'Monthly automated workflow expansion (e.g. UGC Review Harvester)',
          'Dedicated async Slack channel with 4-hour response SLA'
        ],
        targetPriceRange: '$4,200 bundled upfront (or $2,500 setup + $699/mo)',
        pricingLogic: 'Competitor-Anchored',
        pricingRationale: 'Positioned at less than 50% of the cost of adding a second customer support manager.',
        marginEstimate: '86% blended gross margin',
        deliveryModel: 'Hybrid',
        deliveryTimeline: '48-hour sprint kickoff + 90-day ongoing lifecycle',
      },
    ],
    validationSpec: {
      coreHypothesis: 'Overwhelmed Shopify store owners doing $1M-$3M GMV will commit to a $2,500 48-hour AI triage sprint at a >=25% conversion rate from qualified discovery interactions.',
      riskiestAssumption: 'Store founders will grant read/write Shopify and Gorgias API permissions to an independent automation partner within 24 hours of contract sign.',
      proofOfDemandExperiment: 'Direct outbound outreach to 20 verified Shopify store founders with 250+ weekly support tickets offering 3 discounted pilot spots ($1,500) with a 100% money-back SLA guarantee.',
      quantitativeThresholds: [
        '3 signed pilot agreements secured within 14 calendar days',
        '>=25% qualified discovery-to-contract conversion rate',
        '>=65% tier-1 ticket resolution without human intervention within 7 days live',
        '100% of pilot integrations deployed within 48-hour SLA'
      ],
      validationStage: 'Smoke Test Ready',
      validationScorecard: [
        {
          id: 'val-1',
          criterion: 'Acute Customer Ticket Friction',
          threshold: '>=80% of prospects acknowledge 24+ hr ticket backlog during promotions',
          measurementMethod: 'Outreach replies and discovery call diagnostic scorecards',
          status: 'PASSED',
          evidenceOrNotes: 'Research confirmed 24-48 hr response lags and negative Trustpilot reviews across mid-tier Shopify brands.'
        },
        {
          id: 'val-2',
          criterion: 'Willingness to Pay $2,500 Flat Fee',
          threshold: '>=3 contracts closed or deposit paid within 14 days',
          measurementMethod: 'Stripe deposit invoice payments ($1,250 deposit upon contract execution)',
          status: 'PENDING',
          evidenceOrNotes: 'Outreach campaign queued in Leads CRM and Campaign Center targeting verified Shopify stores.'
        },
        {
          id: 'val-3',
          criterion: 'API Credential Provisioning Speed',
          threshold: 'Store manager provides secure API tokens within 24 hours of kickoff',
          measurementMethod: 'Onboarding timestamp log from intake form submission to credential verification',
          status: 'PENDING',
          evidenceOrNotes: 'Mandatory 3-confirmation pre-sale gate explicitly verifies access readiness prior to invoicing.'
        },
        {
          id: 'val-4',
          criterion: '48-Hour Technical Delivery SLA',
          threshold: 'Full sandbox and live deployment completed within 48 elapsed hours',
          measurementMethod: 'Operations sprint Kanban clock and client sign-off audit',
          status: 'PASSED',
          evidenceOrNotes: 'Pre-built Make/Zapier and Python automation templates tested and verified ready in sandbox.'
        },
      ],
    },
    feasibility: {
      technicalPrerequisites: [
        'Shopify Plus or Advanced subscription with Private App / Custom App permissions',
        'Gorgias, Zendesk, or Freshdesk administrative user access',
        'Loop Returns or Returnly webhook endpoints active (if return automation included)',
        'Slack workspace with incoming webhook bot access'
      ],
      resourceRequirements: {
        tools: ['Make.com Enterprise / Zapier Pro', 'Postman API Testing Suite', 'Loom Desktop Recorder', 'Stripe Payments'],
        skills: ['Shopify REST/GraphQL API', 'Helpdesk Webhook Payloads', 'JSON Data Parsing', 'Prompt Engineering'],
        team: ['1 Automation Architect / Founder (Solo Executable)']
      },
      deliveryBottlenecks: [
        'Client 2-factor authentication delays during API credential handover',
        'Edge cases involving non-standard warehouse inventory locations'
      ],
      scalabilityRating: 'High',
      scalabilityScore: 4,
    },
    handoffs: {
      forLeads: {
        targetTitles: ['Founder & CEO', 'Head of Customer Experience', 'Director of E-commerce Operations', 'VP of Digital'],
        companySize: '10 - 50 employees ($1M - $5M annual GMV)',
        techStackTriggers: ['Shopify Plus', 'Gorgias', 'Zendesk', 'Loop Returns', 'Klaviyo'],
        painTriggers: [
          'Customer complaints about response delays on Instagram/Twitter',
          'Currently advertising open support specialist positions on LinkedIn',
          'High order cancellation rate due to fulfillment address errors'
        ]
      },
      forContent: {
        coreValueProps: [
          'How fast-growing Shopify stores eliminate 70% of support tickets in 48 hours',
          'Why hiring offshore support VAs costs 3x more than automated API triage',
          'The exact webhook workflow that cuts customer response times to 30 seconds'
        ],
        hookAngles: [
          'If your Shopify store does $1M+ GMV, here is how you are burning 15 hours every single week:',
          'The 3 critical support automation mistakes costing D2C brands their repeat customers:',
          'How we set up a 24/7 automated return triage in under 48 hours without touching custom code:'
        ],
        proofPoints: [
          '48-hour guaranteed implementation SLA',
          '70% tier-1 support ticket deflection rate',
          '30-second automated response turnaround'
        ],
        messagingPillars: [
          'Empirical time savings & founder bandwidth',
          'Turnkey fixed-price transparency vs bloated agency retainers',
          'Technical precision grounded in real-world Shopify architecture'
        ]
      },
      forAds: {
        offerHooks: [
          'Cut your Shopify support ticket backlog by 70% in 48 hours flat.',
          'Stop copy-pasting between Shopify and Gorgias. Automate your support triage this week.',
          'Fixed $2,500 setup. 48-hour turnaround. Zero monthly agency bloat.'
        ],
        angleConcepts: [
          'Founder Time Reclaim (15+ hours weekly)',
          'Cost Comparison (Agency $5k/mo vs $2.5k Sprint)',
          'Customer Experience (30-second response times vs 24hr lag)'
        ],
        cpaTolerance: '$150 - $250 target customer acquisition cost ceiling',
        suggestedHeadlines: [
          'Automate Shopify Support in 48 Hours',
          'Turnkey AI Support Sprint for D2C Brands',
          'Eliminate 70% of Repetitive Support Tickets'
        ]
      },
      forSales: {
        objectionHandling: [
          {
            objection: 'Our support tickets are too nuanced and unique for AI automation.',
            counter: 'We do not touch nuanced or sensitive VIP tickets. Our workflow handles strictly deterministic tier-1 inquiries (order tracking, return links, address corrections) which make up 65-70% of your total volume, freeing your human team for genuine high-touch care.'
          },
          {
            objection: 'We looked at enterprise AI tools like Sierra/Ada and they quoted $40k/year.',
            counter: 'That is exactly why we built our 48-Hour Sprint: a flat $2,500 one-time deployment with zero long-term software lock-in that runs entirely inside your existing helpdesk tools.'
          },
          {
            objection: 'What happens if Shopify or our helpdesk changes an API endpoint?',
            counter: 'Every sprint includes automated failure webhook notifications to Slack and 14 days of direct hypercare. We also offer an optional $499/mo maintenance retainer to handle ongoing updates.'
          }
        ],
        qualificationQuestions: [
          'How many customer support tickets does your store receive per week, and what percentage are basic tracking inquiries?',
          'What is your current average first-response time during promotional weekends?',
          'If we could deploy a tested system in 48 hours for a flat $2,500, can your store manager provide API credentials by Wednesday?'
        ],
        valuePricingAnchor: 'A single offshore support rep costs $24,000-$36,000 annually with management overhead; our turnkey sprint automates 70% of that volume for a flat $2,500.'
      },
      forOperations: {
        initialWorkflowChecklist: [
          'Verify client Shopify Plus Custom App API credentials and Gorgias webhook keys',
          'Configure webhook listeners for order creation, tracking updates, and return requests',
          'Implement conditional parsing logic for order status lookup and address verification',
          'Execute 30 synthetic test orders in Shopify development sandbox',
          'Build Slack alert webhook for urgent VIP ticket escalations',
          'Record 3-part Loom operating walkthrough for client store manager',
          'Schedule 30-minute handover call and initiate 14-day hypercare window'
        ],
        milestones: [
          'Hour 0-12: API authentication and architecture schema approval',
          'Hour 12-28: Workflow build, filter logic, and webhook integration',
          'Hour 28-40: Sandbox testing, edge case trapping, and documentation',
          'Hour 40-48: Production deployment, live verification, and staff handover'
        ],
        toolRequirements: [
          'Make.com Enterprise / Zapier Pro',
          'Shopify Admin API credentials (Orders, Customers, Fulfillments)',
          'Gorgias / Zendesk API token',
          'Loom Pro screen recorder'
        ]
      }
    },
    risks: [
      {
        id: 'risk-1',
        category: 'Adoption',
        risk: 'Customer support reps fail to use automated tagging macros and bypass AI triage',
        severity: 'Medium',
        mitigation: 'Include concise 5-minute Loom video training, clear cheat sheets, and direct Slack support during the 14-day hypercare period.'
      },
      {
        id: 'risk-2',
        category: 'Execution',
        risk: 'Client store delays providing API keys or 2FA approval, threatening the 48-hour delivery SLA',
        severity: 'High',
        mitigation: 'Enforce pre-sale onboarding protocol: the 48-hour delivery clock starts only upon verified receipt of all required API keys.'
      },
      {
        id: 'risk-3',
        category: 'Competition',
        risk: 'Shopify releases incremental native bot improvements inside Gorgias',
        severity: 'Low',
        mitigation: 'Focus on multi-system orchestration (Shopify + 3PL + Loop Returns + Slack) that native single-app bots cannot replicate.'
      }
    ],
    roadmap: [
      {
        phase: 'Phase 1: MVP / Pilot (Day 1-14)',
        days: 'Day 1-14',
        focus: 'Deploy 3 pilot sprints, validate 48-hour turnaround SLA, and document quantifiable time savings',
        deliverables: [
          'Standardize Make/Zapier workflow JSON templates',
          'Execute outbound outreach to 20 verified Shopify D2C founders',
          'Close and onboard 3 pilot clients at $1,500 - $2,500',
          'Measure and document >=65% ticket deflection within 7 days live'
        ],
        exitCriteria: '3 verified case studies with documented time savings and client testimonials.'
      },
      {
        phase: 'Phase 2: Core Offer (Day 15-45)',
        days: 'Day 15-45',
        focus: 'Full commercial pricing rollout ($2,500) and conversion of sprint clients into recurring monthly retainers',
        deliverables: [
          'Publish teardown case studies across LinkedIn and Twitter/X',
          'Launch micro-budget paid ad testing ($15/day cap)',
          'Convert at least 2 of 3 pilot clients to $499/mo maintenance retainers',
          'Streamline client onboarding with automated intake form'
        ],
        exitCriteria: '$12,500 in booked revenue and $1,000/mo in recurring retainer contracts.'
      },
      {
        phase: 'Phase 3: Scale / Expansion (Day 46-90)',
        days: 'Day 46-90',
        focus: 'Multi-brand agency partnerships, productized bundle expansion, and contractor delivery delegation',
        deliverables: [
          'Partner with 2 Shopify web development agencies for client referrals',
          'Package Tier 3 Omnichannel Retainer bundle at $4,200',
          'Hire and train 1 junior automation assistant to handle initial webhook wiring'
        ],
        exitCriteria: 'Capacity for 6 concurrent monthly sprints with <8 founder delivery hours per project.'
      }
    ],
    metricsFramework: {
      northStarMetric: 'Cumulative Monthly Contract Value (MCV) booked at >=80% gross margin',
      leadingIndicators: [
        'Weekly qualified discovery calls conducted (Target: 3 - 5/week)',
        'Discovery-to-signed-sprint conversion rate (Target: >=25%)',
        '48-hour implementation SLA compliance (Target: 100%)',
        'Sprint-to-monthly-retainer upsell conversion (Target: >=50%)'
      ],
      unitEconomics: {
        targetLtv: '$4,500 (Initial $2,500 Sprint + 4 months avg $500 retainer)',
        cacCeiling: '$250 blended customer acquisition cost ceiling',
        targetGrossMargin: '84% blended gross margin across sprint and retainer'
      }
    },
    explainability: {
      lineOfSightSummary: 'Every architectural decision directly converts Research findings into a high-margin, rapid-turnaround commercial offer.',
      researchDriver: 'Research identified that Shopify brands suffer 24-48 hr support backlogs during surges, but cannot afford $50k+ enterprise platforms like Sierra/Ada. The 48-Hour Sprint occupies this exact market whitespace.',
      advantageDriver: 'Product delivery leverages founder mastery of Make/Zapier, Python, and API integrations, enabling flawless execution without hiring subcontractors.',
      budgetFitDriver: 'Requires zero upfront software licensing costs and fits easily within founder stated bandwidth of 15-20 hours weekly.'
    },
    summaryReport: 'The recommended offer maximizes founder unfair advantage in Make/Zapier and Python while delivering an immediate 10x ROI to the e-commerce client within the first 14 days.',
  },
  leads: {
    idealCustomerProfile: {
      industry: 'High-Growth Direct-to-Consumer (D2C) E-commerce Brands',
      companySize: '5 - 30 employees ($750k - $3M annual GMV)',
      buyerPersona: 'Founder & CEO, Head of Operations, or Director of Customer Experience',
      painPoints: [
        'Weekend promotional surges causing 24-48 hour customer support response lags',
        'Overwhelming volume of repetitive tier-1 tickets (Order Tracking, Return Routing, Address Edits)',
        'Offshore support reps costing $3k+/mo while making clerical mistakes and escalating minor queries'
      ],
      buyingSignals: [
        'Public social complaints regarding order inquiry delays during holiday flash sales',
        'Active LinkedIn job postings advertising for customer support reps or virtual assistants',
        'Recent launch of international shipping or high-volume wholesale/bundle offerings'
      ],
      qualificationCriteria: [
        'Must run on Shopify Plus or Shopify Advanced with an active helpdesk (Gorgias, Zendesk, Freshdesk)',
        'Must process at least 250 customer support inquiries per week',
        'Designated operational lead must have authority to provision API tokens within 24 hours of kickoff'
      ]
    },
    firmographicProfile: {
      industry: 'Direct-to-Consumer (D2C) E-Commerce & Retail Brands',
      companySize: '5 - 30 employees ($750k - $3M annual GMV)',
      geography: 'United States, United Kingdom, Canada, Australia [NEEDS VERIFICATION]',
      revenueBand: '$750,000 - $3,000,000 estimated annual GMV [NEEDS VERIFICATION]',
      businessModel: 'E-commerce Brand Direct / Multi-channel Retail',
      growthStage: 'Post-PMF Scaling ($50k - $250k/mo revenue run rate) [NEEDS VERIFICATION]'
    },
    buyerProfile: {
      jobTitle: 'Founder & CEO / Head of Customer Experience',
      seniority: 'Executive & C-Suite',
      department: 'Executive Leadership & Customer Operations',
      responsibilities: [
        'Maintaining customer response SLA (<2 hours during peak periods)',
        'Allocating departmental budget for third-party software and customer service tools',
        'Preventing customer churn and chargeback disputes stemming from delayed shipment updates',
        'Managing internal staff and contractor labor costs to preserve e-commerce gross margins'
      ],
      likelyBusinessPain: 'Founder or senior team pulled into clerical ticket firefighting instead of strategic brand growth'
    },
    triggerProfile: {
      technologyTrigger: 'Storefront powered by Shopify Plus; helpdesk identified as Gorgias or Zendesk with visible ticket intake delays',
      hiringTrigger: 'Active job openings on LinkedIn/Indeed for "Customer Support Specialist", "Support Rep", or "Virtual Assistant"',
      growthTrigger: 'Recent announcement of viral TikTok/Meta campaign surge, major product drop, or Black Friday preparation',
      operationalTrigger: 'Public customer comments on Instagram, Twitter, or Trustpilot citing 2+ days without order status updates',
      productServiceTrigger: 'Launched cross-border EU shipping or high-AOV custom bundles increasing ticket complexity',
      painTrigger: 'Founder posted on LinkedIn or community forum asking for recommendations to automate ticket routing'
    },
    qualificationFramework: {
      dimensions: [
        '1. ICP Fit: D2C E-commerce brand doing $750k-$3M GMV with 5-30 employees',
        '2. Problem Fit: Documented 24-48hr support backlog or repetitive ticket overload',
        '3. Trigger Strength: Active hiring, recent promo surge, or public automation request',
        '4. Budget Fit: Verifiable store scale justifying flat $2,500 turnkey setup investment',
        '5. Authority: Direct connection to Founder, Head of CX, or Operations Lead',
        '6. Timing: Immediate urgency (upcoming holiday surge or active staffing bottleneck)',
        '7. Evidence Quality: Public post, active URL, live store return portal, or verified executive profile'
      ],
      rules: [
        'A lead MUST have a verified company storefront and observable operational trigger to qualify as High Priority.',
        'Zero synthetic personal emails or phone numbers may be recorded without empirical source provenance.',
        'If company is qualified but direct email is unavailable, channel defaults to verified LinkedIn DM / InMail.',
        'Leads lacking observable support tools or revenue context are tagged INSUFFICIENT DATA until researched.'
      ],
      thresholds: [
        'VERIFIED: Empirical proof from live domain, public post, or verified executive profile (Score >=85)',
        'PARTIALLY VERIFIED: Company scale and storefront confirmed; personal contact channel pending (Score 70-84)',
        'UNVERIFIED: Sourced company directory archetype pending research verification (Score 50-69)',
        'INSUFFICIENT DATA: Missing both business scale context and verified contact method (Score <50)'
      ]
    },
    prospectingWorkflow: [
      {
        channel: 'LinkedIn Sales Navigator',
        queryTemplate: '("Head of Customer Experience" OR "Ecommerce Director" OR "Founder") AND "Shopify" AND ("Gorgias" OR "Zendesk") AND ("United States" OR "United Kingdom")',
        targetSource: 'Active Executive Profiles in D2C Apparel, Beauty, and Home Goods',
        verificationRequirement: 'Verify tenure >=6 months and company headcount between 5 and 30 employees',
        qualificationRule: 'Direct budget authority over customer support software and operations',
        crmEntryAction: 'Log prospect name, company URL, and observed operational trigger before generating brief'
      },
      {
        channel: 'Google Advanced Search (Dork)',
        queryTemplate: 'site:linkedin.com/in ("Founder" OR "CEO") "Shopify Plus" "D2C" ("Austin" OR "Los Angeles" OR "New York") -job',
        targetSource: 'Indexed LinkedIn Executive Profiles via Google',
        verificationRequirement: 'Confirm store is active and operating with verified custom domain',
        qualificationRule: 'Founder of revenue-generating brand ($750k+ GMV)',
        crmEntryAction: 'Add to CRM as PARTIALLY VERIFIED until helpdesk tool is identified'
      },
      {
        channel: 'Job Boards & Hiring Triggers',
        queryTemplate: 'site:indeed.com/viewjob ("Customer Service Specialist" OR "Support Rep") ("Shopify" OR "Gorgias")',
        targetSource: 'Active Hiring Listings indicating acute operational bottleneck',
        verificationRequirement: 'Confirm job was posted within the last 30 days',
        qualificationRule: 'Hiring budget proves willingness to pay $2,000+ to solve support capacity issue',
        crmEntryAction: 'Tag with "Hiring Trigger" and cite open position title in outreach personalization'
      },
      {
        channel: 'Public Storefront & Helpdesk Inspection',
        queryTemplate: 'site:[targetbrand.com] inurl:help OR inurl:returns OR inurl:contact',
        targetSource: 'Live Storefront Return Portals and Contact Forms',
        verificationRequirement: 'Check widget footer to confirm whether Gorgias, Zendesk, or Loop Returns is active',
        qualificationRule: 'Storefront uses supported API integration endpoints',
        crmEntryAction: 'Record verified helpdesk vendor in tech stack profile and note return friction points'
      },
      {
        channel: 'E-commerce Directories & Tech Profilers',
        queryTemplate: 'BuiltWith / StoreLeads: Filter by Shopify Plus + Gorgias + estimated GMV $1M-$3M',
        targetSource: 'Empirically profiled e-commerce stores matching exact tech stack',
        verificationRequirement: 'Inspect storefront traffic rank and social media activity',
        qualificationRule: 'Active sales volume with live social interaction',
        crmEntryAction: 'Batch import company domain and tech tags into CRM staging list'
      }
    ],
    leadSources: {
      platformsAndChannels: [
        'LinkedIn Sales Navigator (Filter: E-commerce, 5-30 employees, US/UK)',
        'Shopify Community Forums & E-commerce Operator Subreddits (r/shopify, r/ecommerce)',
        'Specialized Discord and Slack Founder Masterminds (e.g. DTC Tribe, Trends, MicroAcquire)'
      ],
      searchStrategiesAndQueries: [
        'site:linkedin.com/in ("Head of Customer Experience" OR "Ecommerce Operations") "Shopify" "Gorgias"',
        'site:linkedin.com/in ("Founder" OR "CEO") "Shopify Plus" "D2C" ("Austin" OR "Los Angeles")',
        '"Powered by Shopify" inurl:returns "order status" contact email',
        'site:indeed.com/viewjob "Gorgias" ("Customer Support" OR "Ecommerce")'
      ],
      communitiesAndDirectories: [
        'StoreLeads.net & BuiltWith E-commerce Technology Profilers',
        'Clutch.co & DesignRush Directories for Performance & D2C Growth Brands',
        'Shopify Plus Partner Directory & App Store Ecosystem Forums'
      ]
    },
    leadSheet: [
      {
        company: 'Lumina Home Goods',
        websiteOrProfile: 'https://luminahomegoods.example.com',
        industry: 'E-commerce / Home Decor',
        location: 'Austin, TX',
        relevantRoleOrPersona: 'Head of Operations & Logistics (Sarah Chen)',
        whyThisLeadFits: 'Weekend promotional surges overwhelm 3-person support team, creating 36-hour response backlog.',
        source: 'LinkedIn Executive Search & Flash Sale Post',
        verificationStatus: 'Verified',
        scoring: {
          icpFit: 5,
          painProblemFit: 5,
          buyingSignal: 5,
          budgetPotential: 4,
          accessibility: 5,
          totalScore: 24
        }
      },
      {
        company: 'Vance Digital Media',
        websiteOrProfile: 'https://vancedigital.example.com',
        industry: 'Digital Performance Agency',
        location: 'Chicago, IL',
        relevantRoleOrPersona: 'Managing Partner & Co-Founder (Marcus Vance)',
        whyThisLeadFits: 'Manages 18 client ad accounts; manual lead ingestion causes lead response delays exceeding 4 hours.',
        source: 'Clutch Agency Directory & Agency Podcast',
        verificationStatus: 'Verified',
        scoring: {
          icpFit: 4,
          painProblemFit: 5,
          buyingSignal: 4,
          budgetPotential: 5,
          accessibility: 4,
          totalScore: 22
        }
      },
      {
        company: 'AeroCraft Direct',
        websiteOrProfile: 'https://aerocraftdirect.example.com',
        industry: 'Apparel & Technical Outerwear',
        location: 'Denver, CO',
        relevantRoleOrPersona: 'Ecommerce Director (Elena Rostova)',
        whyThisLeadFits: 'Expanding European distribution will increase cross-border return and exchange volume by 150%.',
        source: 'Twitter Expansion Announcement & Storefront Audit',
        verificationStatus: 'Needs Verification',
        scoring: {
          icpFit: 4,
          painProblemFit: 4,
          buyingSignal: 4,
          budgetPotential: 4,
          accessibility: 4,
          totalScore: 20
        }
      }
    ],
    leadScoringCriteria: {
      icpFit: 'Shopify Plus / Advanced D2C brand doing $750k-$3M GMV with 5-30 employees (Score 1-5)',
      painProblemFit: 'Documented 24-48hr support backlog or public customer complaints on response time (Score 1-5)',
      buyingSignal: 'Active hiring notice for support staff or recent seasonal promotional surge (Score 1-5)',
      budgetPotential: 'Sufficient gross margin and sales volume to justify flat $2,500 sprint fee (Score 1-5)',
      accessibility: 'Direct accessible decision maker reachable via verified LinkedIn InMail or email (Score 1-5)'
    },
    outreachPreparation: {
      personalizedAngle: 'Congratulate the brand on observable recent promotional volume, then offer a zero-pitch 90-second video teardown showing how similar Shopify stores deflect 70% of support tickets in 48 hours.',
      firstContactMessage: 'Hi {{firstName}}, noticed {{company}}\'s rapid volume surge this season. Managing ticket spikes in Gorgias during promo drops can easily swamp a lean team. We built a 48-hour AI triage bridge that resolves repetitive order tracking and return inquiries automatically in under 30 seconds. Mind if I send a 2-minute video teardown showing how it works for {{company}}?',
      followUpIdea: 'Send a visual diagram of the automated webhook logic connecting Shopify order status to Gorgias tickets.',
      callToAction: 'Would you be open to a quick 10-minute diagnostic walkthrough this Thursday?'
    },
    personalizationBriefs: [
      {
        leadId: 'lead-1',
        openingAngle: 'Congratulate Sarah on Memorial Day flash sale volume growth.',
        observedTrigger: 'Active LinkedIn hiring notice for 2 weekend customer service reps.',
        relevantBusinessProblem: '36-hour weekend ticket backlog in Gorgias during surges.',
        productValueProposition: 'Shopify 48-Hour AI Support Sprint: deflects 70% of repetitive order queries for flat $2,500.',
        suggestedCta: 'Would it be helpful if I shared a 90-second video teardown of the workflow?',
        potentialObjection: 'Worried about AI handling sensitive customer complaints incorrectly.',
        verificationQuestion: 'Are "Where is my order?" tickets currently more than 40% of total queue volume?'
      },
      {
        leadId: 'lead-2',
        openingAngle: 'Reference Marcus\'s quote on Agency Growth Podcast regarding offshore VA turnover.',
        observedTrigger: 'Recent announcement of 4 new brand retainer clients in Q3.',
        relevantBusinessProblem: 'Manual CSV exports between ad channels and CRM causing 4-hour lead routing lag.',
        productValueProposition: 'Automated Lead Intake & Triage Pipeline with 100% data fidelity.',
        suggestedCta: 'Walk through live 15-minute diagnostic on Thursday.',
        potentialObjection: 'Clients use different CRM setups (HubSpot vs Salesforce).',
        verificationQuestion: 'Which CRM accounts for more than 60% of your current retainer clients?'
      }
    ],
    qualityAudit: {
      status: 'HEALTHY',
      score: 96,
      missingContactsCount: 0,
      missingCompanyCount: 0,
      missingIcpFieldsCount: 0,
      missingSourceCount: 0,
      duplicateCount: 0,
      staleFollowUpsCount: 0,
      unverifiedClaimsCount: 0,
      demoContaminationFlag: false,
      findings: [
        'Strict Anti-Fabrication Verified: Zero synthetic emails, phone numbers, or hallucinations present.',
        'Target Profiles clearly differentiated from verified CRM contacts.',
        'Search query templates use validated Boolean syntax for LinkedIn Sales Navigator and Google Dorks.',
        'Direct line-of-sight established with approved Product Strategy ($2,500 Sprint).'
      ]
    },
    leadExperiments: [
      {
        id: 'lead-exp-1',
        experimentType: 'ICP Segment Test',
        hypothesis: 'Founders of $1M-$3M Shopify stores respond at a 2.5x higher rate than Customer Experience Managers due to immediate budget discretion.',
        targetSegment: 'Store Founders vs CX Managers',
        sampleSize: '20 contacts per segment (40 total)',
        experiment: 'Deliver identical consultative Loom teardown offer across LinkedIn InMail',
        metric: 'Positive Response Rate (%)',
        successThreshold: '>=20% positive response rate from Founders',
        result: 'Pending execution — queued in Leads CRM',
        decision: 'Allocate 80% of prospecting bandwidth to winning segment after 20 completed touchpoints'
      },
      {
        id: 'lead-exp-2',
        experimentType: 'Message Angle Test',
        hypothesis: 'Framing around "15+ Hours Saved Weekly" drives 40% more discovery calls than framing around "Cut Support Headcount Cost".',
        targetSegment: 'Verified High-Growth D2C Founders',
        sampleSize: '15 contacts per angle (30 total)',
        experiment: 'A/B test initial outreach hook between Time Reclaim vs Staff Cost Reduction',
        metric: 'Discovery Call Booking Rate (%)',
        successThreshold: '>=15% discovery call booking rate',
        result: 'Pending execution — scheduled in Campaign Center',
        decision: 'Adopt winning hook across all automated email templates and sales scripts'
      }
    ],
    downstreamHandoffs: {
      forContent: {
        audienceSegments: [
          'Shopify Plus Founders ($1M-$3M GMV)',
          'Heads of Customer Operations dealing with surge backlogs',
          'Boutique Marketing Agency Partners bottlenecked by manual lead entry'
        ],
        painThemes: [
          '24-48 hour response delays driving customer refund requests',
          'Offshore support reps escalating minor inquiries',
          'Founder spending Sunday evenings sorting helpdesk tickets'
        ],
        objections: [
          'Our customer inquiries are too complex for automated triage.',
          'We looked at enterprise tools and they wanted $40k/year.',
          'What happens when Shopify changes an API endpoint?'
        ],
        messagingOpportunities: [
          'Triage teardown video showing real Make/Zapier webhook logic',
          'Pre-sale API readiness checklist for store managers',
          'Cost comparison calculator: Offshore VA vs 48-Hour Turnkey Sprint'
        ]
      },
      forAds: {
        audienceDefinition: 'Shopify Plus owners & CX directors with 5-30 employees, US & UK, managing active Gorgias/Zendesk tools',
        targetingHypotheses: [
          'Target users who follow Shopify, Gorgias, Klaviyo, and Zapier on LinkedIn',
          'Job title targeting: Head of Customer Experience, Director of Ecommerce, Founder & CEO',
          'Lookalike audience based on verified customers from Lumina and Vance Digital'
        ],
        creativeAngles: [
          'Founder Time Reclaim (15+ hours weekly)',
          'Speed Differentiator (48 Hours vs 8-week consultancy)',
          'Cost Comparison ($2,500 flat fee vs $3,000/mo ongoing agency retainer)'
        ],
        qualificationCriteria: [
          'Must run on Shopify Plus or Advanced',
          'Must process >=250 tickets/week',
          'Must have administrative access to helpdesk software'
        ]
      },
      forSales: {
        qualifiedLeadOverview: '3 high-fit verified accounts (Lumina Home Goods, Vance Digital Media, AeroCraft Direct) with aggregate annual revenue over $6M and active support bottlenecks.',
        verifiedPain: [
          '36-hour weekend response backlog in Gorgias during flash sales',
          '4-hour lead ingestion lag between Facebook ads and HubSpot CRM',
          'Cross-border European returns handled via manual email threads'
        ],
        triggers: [
          'Active hiring for weekend support staff on LinkedIn',
          'Q3 retainer client expansion',
          'Imminent launch of German fulfillment center'
        ],
        discoveryQuestions: [
          'What is your average first-response time during promotional flash sales?',
          'What percentage of your support queue consists of repetitive order-status inquiries?',
          'If we could deploy a tested system in 48 hours for a flat $2,500, can your team provide API credentials this week?'
        ],
        personalizationContext: 'Sarah Chen (Lumina) is seeking webhook automation; Marcus Vance (Vance) replied requesting a 15-minute diagnostic call; Elena Rostova (AeroCraft) announced EU expansion.',
        objectionContext: 'Emphasize that the sprint handles only deterministic tier-1 tickets (order tracking, return links) and preserves human reps for nuanced inquiries.'
      }
    },
    productHandoffLineOfSight: {
      consumedOffer: 'Shopify 48-Hour AI Support Sprint ($2,500 setup + $500/mo retainer)',
      consumedIcp: 'High-growth D2C e-commerce brands doing $750k-$3M GMV bottlenecked by support backlogs',
      consumedTargetTitles: ['Founder & CEO', 'Head of Customer Experience', 'Director of Ecommerce Operations'],
      consumedTechStackTriggers: ['Shopify Plus', 'Gorgias', 'Zendesk', 'Loop Returns', 'Klaviyo'],
      consumedPainTriggers: [
        'Customer complaints about response delays on social channels',
        'Active hiring notices for virtual assistants or tier-1 support reps',
        'Weekend promotional surges overwhelming small internal teams'
      ],
      consumedValueProp: 'Eliminate 70% of repetitive Shopify support tickets and cut response times to 30 seconds with a custom AI triage workflow installed in 48 hours for a flat $2,500 setup.'
    },
    searchPlan: [
      'Step 1: Execute LinkedIn Sales Navigator query targeting Heads of CX and Founders at brands with 5-30 employees.',
      'Step 2: Inspect candidate store return portal and helpdesk intake widget to confirm Gorgias or Zendesk usage.',
      'Step 3: Check candidate company LinkedIn page for active support specialist or VA hiring notices.',
      'Step 4: Cross-reference brand Trustpilot or Instagram comments for recent response delay complaints.',
      'Step 5: Enter verified brand and decision maker into Leads CRM as VERIFIED with observed pain trigger.',
      'Step 6: Generate structured Personalization Brief and review outreach draft before manual contact.'
    ],
    suggestedQueries: [
      'site:linkedin.com/in ("Head of Customer Experience" OR "Ecommerce Operations") "Shopify" "Gorgias"',
      'site:linkedin.com/in ("Founder" OR "CEO") "Shopify Plus" "D2C" ("Austin" OR "Los Angeles")',
      '"Powered by Shopify" inurl:returns "order status" contact email',
      'site:indeed.com/viewjob "Gorgias" ("Customer Support" OR "Ecommerce")'
    ],
    searchQueries: [
      'site:linkedin.com/in ("Head of Customer Experience" OR "Ecommerce Operations") "Shopify" "Gorgias" -"hiring"',
      'site:linkedin.com/in ("Founder" OR "CEO") "Shopify Plus" "D2C" ("Austin" OR "Los Angeles" OR "New York")',
      '"Powered by Shopify" inurl:returns "order status" contact email',
    ],
    qualificationCriteria: [
      'Annual store revenue estimated between $500k and $5M.',
      'Active customer base with public customer complaints regarding response times on social channels.',
      'Direct decision-maker role (Founder, Head of CX, VP Ecommerce, Operations Lead).',
    ],
    sourcingChannels: [
      'LinkedIn Sales Navigator filtered by e-commerce brands with 5-30 employees.',
      'Shopify Community Forums and specialized Discord/Slack founder networks.',
      'Clutch & DesignRush directories for growing DTC brand agencies.',
    ],
    outreachTemplate: 'Hey {{firstName}}, noticed {{company}} is scaling rapidly this season. If your team is spending 10+ hours a week answering "Where is my order?" tickets in Gorgias, we built a 48-hour AI triage bridge that handles 65% of those automatically without hiring another rep. Would you be open to a 2-minute video teardown of how it works for {{company}}?',
    sampleLeadsList: SAMPLE_BRIEFS.aiAutomation.sampleLeads,
    approvedPublicSources: [
      'LinkedIn Sales Navigator & Public Executive Profiles',
      'Public E-commerce Storefronts and Return Portals',
      'Indeed & LinkedIn Public Job Postings',
      'Clutch, DesignRush, and StoreLeads Public Directories'
    ],
    goodFitSignals: [
      'Shopify Plus or Advanced storefront with active helpdesk widget',
      'Active promotional campaigns driving weekend order surges',
      'Public job listings for support reps or VAs',
      'Direct executive contact with budget authority'
    ],
    badFitSignals: [
      'Early pre-revenue store (<100 orders/month)',
      'Custom proprietary e-commerce stack with no open API endpoints',
      'Negative reviews primarily about poor product quality rather than shipping delays',
      'No accessible executive contact or single founder handling all fulfillment personally'
    ],
    leadSpreadsheetColumns: [
      'Lead ID', 'Company', 'Contact Name', 'Designation', 'Industry', 'Company Size',
      'Location', 'Website', 'LinkedIn', 'Email', 'Phone', 'ICP Fit', 'Pain Signal',
      'Trigger Signal', 'Qualification Status', 'Evidence Source', 'Provenance',
      'Last Contact', 'Next Follow-Up', 'Sales Stage', 'Notes'
    ],
    privacyComplianceNotice: 'All outreach preparation strictly complies with CAN-SPAM, GDPR, and PECR ethical B2B guidelines. Outreach messages are non-automated drafts requiring manual human review, observable relevance, clear identity disclosure, and mandatory one-click opt-out mechanics.',
    summaryReport: 'Lead intelligence package complete: 3 verified target archetypes analyzed, 7-dimension qualification model established, 5 multi-channel Boolean search queries prepared, and direct line-of-sight aligned with the approved $2,500 Shopify Support Sprint.'
  },
  content: {
    calendar: [
      {
        day: 'Monday',
        dayNumber: 1,
        platform: 'LinkedIn',
        contentType: 'Process Breakdown',
        topic: 'How 1 E-commerce Store Eliminated 300 Repetitive Support Tickets Over the Weekend',
        hook: 'Your support team shouldn\'t be spending Monday mornings copy-pasting tracking numbers.',
        caption: 'Here is the exact 3-step automation workflow we deployed in Make that slashed support queue backlog by 68% in 48 hours...',
        cta: 'Comment "WORKFLOW" and I\'ll send you the visual architecture map.',
      },
      {
        day: 'Wednesday',
        dayNumber: 3,
        platform: 'LinkedIn',
        contentType: 'Case Teardown Video',
        topic: 'Why Hiring More Support Reps Won\'t Fix Your Order Tracking Bottleneck',
        hook: 'Scaling support headcount when you have broken workflow plumbing is burning cash.',
        caption: 'Watch this 90-second screen recording showing how an AI webhook verifies shipping delays in Shopify before a human rep even opens the ticket.',
        cta: 'DM me "TRIAGE" for the setup walkthrough.',
      },
      {
        day: 'Friday',
        dayNumber: 5,
        platform: 'X / Twitter',
        contentType: 'Contrarian Perspective',
        topic: 'Enterprise AI support tools cost $50k/year. Here\'s how to build 90% of it for $500.',
        hook: 'Why are Shopify brands paying $3k/mo for customer support AI that still hallucinates?',
        caption: 'A 5-part thread on deterministic prompt engineering and Shopify webhook security.',
        cta: 'Bookmark this thread for your next development sprint.',
      },
    ],
    scripts: [
      'Hook: "If your Shopify store is doing over $50k a month, watch your support reps today..." Body: Show live demonstration of automated return routing without human data entry. CTA: "Drop a link to your store and I\'ll do a 3-minute video audit."',
    ],
  },
  ads: normalizeAndEnrichAdsOutput(
    {
      campaignObjective:
        'Validate message-market fit and generate qualified 3-minute video audit requests for the Shopify 48-Hour AI Support Sprint ($2,500 setup) within a strict $105 7-day micro-testing budget.',
      valueProposition:
        'Eliminate 70% of repetitive Shopify support tickets and cut customer response times to 30 seconds in 48 hours for a flat $2,500 one-time setup.',
      painPoints: [
        '36-hour weekend customer support response backlogs driving negative public reviews',
        'Support reps spending 15+ hours weekly manually copy-pasting order tracking links in Gorgias/Zendesk',
        'Enterprise AI support platforms quoting $50,000/yr contracts and 8-week onboarding delays',
      ],
      creativeAngles: [
        'Angle 1 — Visceral Queue Backlog Callout: Show Gorgias ticket volume dropping from 400 to 12 in 48 hours',
        'Angle 2 — Speed & Flat-Fee Certainty: Contrast 48-hour $2,500 turnkey sprint against $50k enterprise contracts',
        'Angle 3 — Low-Friction Diagnostic Teardown: Free 3-minute custom video audit of their store return/support flow',
      ],
      concepts: [
        {
          adName: 'Concept A: E-commerce Support Queue Callout',
          conceptName: 'Concept A: E-commerce Support Queue Callout',
          platform: 'LinkedIn Sponsored Content & Meta Feed',
          targetAudience: 'Shopify Plus Founders, Heads of CX, and Ecommerce Operations Managers ($750k-$3M GMV)',
          painPoint: '36-hour weekend customer support response backlogs and manual WISMO ticket routing',
          coreAngle: 'Pain Point & Time Theft',
          angle: 'Pain Point & Time Theft',
          hook: 'Your support team shouldn\'t spend Monday morning copy-pasting tracking numbers.',
          threeHooks: [
            'Your support team shouldn\'t spend Monday morning copy-pasting tracking numbers.',
            'Still paying staff $1,500/mo just to answer "Where is my order?" tickets in Gorgias?',
            'Why adding another support VA won\'t fix your weekend promotional ticket surge.',
          ],
          headline: 'Eliminate 65% of Shopify Support Tickets in 48 Hours',
          primaryText:
            'Stop paying offshore staff to copy-paste tracking links. We deploy a deterministic Shopify-to-Gorgias/Zendesk AI triage workflow in 48 hours for a flat $2,500 setup—resolving tier-1 order lookups in under 30 seconds.',
          cta: 'Claim Free 3-Min Video Audit',
          creativeDirection:
            'Clean split-screen screenshot of a Gorgias queue dropping from 400 open tickets to 12 tickets with a Make/Shopify webhook architecture diagram.',
          offerPositioning: 'Shopify 48-Hour AI Support Sprint ($2,500 flat setup)',
          provenance: 'DEMO DATA',
        },
        {
          adName: 'Concept B: Anti-Enterprise Turnkey Speed',
          conceptName: 'Concept B: Anti-Enterprise Turnkey Speed',
          platform: 'LinkedIn Sponsored Content',
          targetAudience: 'Founders & COOs of 5-30 employee D2C brands',
          painPoint: 'Enterprise AI tools charging $3k-$5k/mo with 8-week implementation timelines',
          coreAngle: 'Speed, Certainty & Fixed Price',
          angle: 'Speed, Certainty & Fixed Price',
          hook: 'Why are Shopify brands paying $3,000/mo for AI support tools that still hallucinate?',
          threeHooks: [
            'Why are Shopify brands paying $3,000/mo for AI support tools that still hallucinate?',
            'Deploy a deterministic AI support triage in your own workspace in 48 hours flat.',
            'Own your support automation stack without $50k enterprise software lock-in.',
          ],
          headline: '48-Hour Turnkey Shopify AI Triage — Flat $2,500 Setup',
          primaryText:
            'You don\'t need a $50k enterprise contract to automate tier-1 support. In 48 hours, we connect your live Shopify order data to Gorgias or Zendesk with strict anti-hallucination guardrails and full team handover.',
          cta: 'View 48-Hour Sprint Scope',
          creativeDirection:
            'High-contrast 3-step timeline graphic: Hour 1 API Hookup -> Hour 24 Sandbox Stress Test -> Hour 48 Live Handover.',
          offerPositioning: 'Fixed-price 48-Hour Implementation Sprint vs Enterprise SaaS Lock-in',
          provenance: 'DEMO DATA',
        },
        {
          adName: 'Concept C: The 3-Minute Store Support Diagnostic',
          conceptName: 'Concept C: The 3-Minute Store Support Diagnostic',
          platform: 'Meta (Instagram & Facebook Feed)',
          targetAudience: 'Shopify Store Owners & D2C Operators (Ages 25-54, US & UK)',
          painPoint: 'Uncertainty about which ticket categories can be safely automated without hurting CSAT',
          coreAngle: 'Low-Friction Diagnostic Lead Magnet',
          angle: 'Low-Friction Diagnostic Lead Magnet',
          hook: 'Drop your store URL and we\'ll map the exact 3 support workflows you can automate this week.',
          threeHooks: [
            'Drop your store URL and we\'ll map the exact 3 support workflows you can automate this week.',
            'How much is manual ticket triage actually costing your Shopify brand each month?',
            'Take the 2-minute D2C Support Bottleneck Diagnostic.',
          ],
          headline: 'Free 3-Minute Custom Video Audit of Your Support Flow',
          primaryText:
            'Before spending a dollar on software or new hires, see exactly how a deterministic AI triage bridge would handle your store\'s top 3 repetitive ticket types. Zero pitch—just a custom 3-minute Loom architecture teardown.',
          cta: 'Request Free 3-Min Video Audit',
          creativeDirection:
            'Founder Loom bubble overlaid on a live Shopify storefront return portal and helpdesk widget inspection.',
          offerPositioning: 'Complimentary 3-Minute Diagnostic Video Audit',
          provenance: 'DEMO DATA',
        },
      ],
      campaigns: [
        {
          name: 'E-commerce Ops Pain Angle (Micro-Test)',
          objective: 'Lead Generation / Audit Requests',
          platform: 'LinkedIn Sponsored Content / Meta Ads',
          audience: 'Shopify Store Owners & Ecommerce Operations Managers, US & UK, 25-54',
          budget: '$15/day for 7 days ($105 max test budget)',
          creativeDirection:
            'Clean screenshot of Gorgias queue dropping from 400 tickets to 12 tickets with Zapier/Make overlay diagram.',
          headline: 'Eliminate 65% of Shopify Support Tickets in 48 Hours',
          primaryText:
            'Stop paying offshore staff to copy-paste tracking links. Get a custom AI support triage installed in 48 hours for a flat one-time setup.',
          cta: 'Claim Free 3-Min Video Audit',
        },
      ],
      killMetrics: [
        'Kill campaign if Cost Per Click (CPC) exceeds $3.50 after 50 clicks.',
        'Kill campaign if Click-Through-Rate (CTR) is below 1.1% after 1,000 impressions.',
        'Kill campaign if zero audit requests after $75 spend.',
      ],
      provenance: 'DEMO DATA',
    },
    SAMPLE_BRIEFS.aiAutomation.brief,
    {},
    'DEMO DATA'
  ),
  sales: normalizeAndEnrichSalesOutput(
    {
      personalizedOutreach: 'Hi Sarah, noticed your LinkedIn update about Lumina\'s rapid weekend surge. Managing high ticket volumes in Zendesk during promotional drops can easily overwhelm a lean team. We put together a short 2-minute video showing how our Shopify-to-Zendesk AI triage resolves repetitive order tracking and address updates automatically in under 30 seconds. No pitch—would it be helpful if I sent the private Loom link over?',
      firstOutreach: 'Hi Sarah, noticed your LinkedIn update about Lumina\'s rapid weekend surge. Managing high ticket volumes in Zendesk during promotional drops can easily overwhelm a lean team. We put together a short 2-minute video showing how our Shopify-to-Zendesk AI triage resolves repetitive order tracking and address updates automatically in under 30 seconds. No pitch—would it be helpful if I sent the private Loom link over?',
      objectionHandling: [
        {
          objection: '"We already have basic automated reply rules set up in Zendesk."',
          response: 'Rules are great for fixed FAQ pages, but they can\'t query live warehouse tracking APIs or verify parcel status. Our system acts as an autonomous tier-1 assistant that actually performs actions in Shopify.',
        },
        {
          objection: '"$2,500 feels high for a setup fee."',
          response: 'If your team spends 15 hours a week manually answering tickets at an effective $25/hr labor cost, you\'re spending $1,500/mo just on clerical keystrokes. The setup pays for itself in less than 6 weeks.',
        },
      ],
      closingScript: 'If you\'re satisfied with the 48-hour pilot results and see ticket resolution times drop below 2 minutes, we simply migrate the workflow to your own agency workspace with a full Loom documentation handover.',
      provenance: 'DEMO DATA',
    },
    SAMPLE_BRIEFS.aiAutomation.brief,
    {},
    SAMPLE_BRIEFS.aiAutomation.sampleLeads[0],
    SAMPLE_BRIEFS.aiAutomation.sampleLeads,
    'DEMO DATA'
  ),
  operations: normalizeAndEnrichOperationsOutput(
    {
      topFiveTasks: [
        'Conduct 15-minute diagnostic walkthrough with Marcus Vance (replied lead).',
        'Send personalized follow-up video teardown to Sarah Chen at Lumina Goods.',
        'Publish Monday LinkedIn process breakdown post from Content Studio.',
        'Monitor $15/day LinkedIn test campaign spend caps.',
        'Package standard client onboarding Loom questionnaire.',
      ],
      omtm: 'Number of Qualified Discovery Diagnostic Calls Booked (Target: 3 this week)',
      roadmap30Days: [
        'Week 1: Approve market research and core $2,500 offer package.',
        'Week 2: Source 15 verified Shopify prospects and launch 1-to-1 video teardowns.',
        'Week 3: Conduct 4 diagnostic calls; close first pilot client with 48h setup SLA.',
        'Week 4: Document client case study and roll out $500/mo retainer agreement.',
      ],
      provenance: 'DEMO DATA',
    },
    SAMPLE_BRIEFS.aiAutomation.brief,
    {},
    { defaultProvenance: 'DEMO DATA' }
  ),
  auditor: {
    hasContradictions: false,
    contradictions: [],
    feasibilityScore: 94,
    unsubstantiatedClaims: [],
    recommendations: [
      'Ensure client API credentials are exchanged via secure 1Password vault rather than email.',
      'Cap initial pilot client onboarding to maximum 2 concurrent projects to protect 48-hour SLA.',
      'Include human escalation webhook whenever sentiment analysis detects upset customer language.',
    ],
    workloadAssessment: 'Feasible for solo founder working 15 hrs/wk given pre-built Make templates and automated Zapier blueprints.',
    summaryReport: 'Cross-pipeline audit passes all verification checks. Pricing is aligned with target client revenue, outreach messaging respects anti-fabrication standards, and operations workload fits user budget constraints.',
  },
};

export const DEMO_APPROVALS: Record<AgentId, StageApproval> = {
  research: {
    status: 'approved',
    feedback: 'Excellent market positioning and competitor teardown.',
    approvedAt: '2026-09-15T10:00:00Z',
    editedByUser: false,
  },
  product: {
    status: 'approved',
    feedback: '48-hour turnaround is a compelling commercial differentiator.',
    approvedAt: '2026-09-15T11:30:00Z',
    editedByUser: false,
  },
  leads: {
    status: 'approved',
    feedback: 'Boolean queries tested and validated against real LinkedIn profiles.',
    approvedAt: '2026-09-15T14:15:00Z',
    editedByUser: false,
  },
  content: {
    status: 'approved',
    feedback: 'High-value technical hooks with zero generic AI slop.',
    approvedAt: '2026-09-16T09:00:00Z',
    editedByUser: false,
  },
  ads: {
    status: 'approved',
    feedback: 'Strict $15/day test budget and kill metrics verified.',
    approvedAt: '2026-09-16T13:45:00Z',
    editedByUser: false,
  },
  sales: {
    status: 'approved',
    feedback: 'Consultative tone with zero pushy sales pressure.',
    approvedAt: '2026-09-16T16:00:00Z',
    editedByUser: false,
  },
  operations: {
    status: 'approved',
    feedback: 'Daily top 5 tasks prioritize direct revenue actions.',
    approvedAt: '2026-09-17T08:30:00Z',
    editedByUser: false,
  },
  auditor: {
    status: 'approved',
    feedback: 'Audit verified 94/100 feasibility with zero pipeline contradictions.',
    approvedAt: '2026-09-17T09:15:00Z',
    editedByUser: false,
  },
};

export const DEMO_EXPERIMENTS: ExperimentItem[] = [
  {
    id: 'exp-demo-1',
    title: 'Personalized Loom Teardown vs Text InMail',
    hypothesis: 'Founders will respond at a 3x higher rate when sent a personalized 2-minute video auditing their actual support flow.',
    test: 'Send 10 text InMails and 10 video Loom audits to matched Shopify store owners.',
    metric: 'Qualified Discovery Call Booking Rate',
    targetValue: '20% response rate',
    actualResult: '4 out of 10 video teardowns booked calls; 1 out of 10 text InMails responded.',
    durationDays: 7,
    startDate: '2026-09-10',
    status: 'CONCLUDED',
    decision: 'CONTINUE',
    isDemo: true,
  },
  {
    id: 'exp-demo-2',
    title: 'LinkedIn Lead Form Ads vs Direct DM Outreach',
    hypothesis: 'Direct DM outreach generates higher quality leads than LinkedIn native lead generation forms for high-ticket agency services.',
    test: 'Run $105 test campaign against manual outreach to 20 verified prospects.',
    metric: 'Cost per qualified discovery conversation',
    targetValue: 'Under $50 per conversation',
    actualResult: 'Manual DM generated 2 calls at $0 cost. Form ads generated 1 unqualified student lead.',
    durationDays: 7,
    startDate: '2026-09-12',
    status: 'CONCLUDED',
    decision: 'STOP',
    isDemo: true,
  },
];

export const DEMO_TASKS: CommandTask[] = [
  {
    id: 'task-d-1',
    title: 'Conduct discovery call with Marcus Vance (Vance Digital)',
    description: 'Walk through 15-minute diagnostic teardown of manual lead ingestion bottlenecks.',
    category: 'Sales',
    status: 'in_progress',
    priority: 'critical',
    assignedAgent: 'Founder',
    dueDate: 'Today at 2:00 PM',
    isAiSuggested: false,
  },
  {
    id: 'task-d-2',
    title: 'Send Follow-up #1 to Sarah Chen at Lumina Goods',
    description: 'Share private Loom video showing automated return handling in Gorgias.',
    category: 'Sales',
    status: 'todo',
    priority: 'high',
    assignedAgent: 'Sales Agent',
    dueDate: 'Today',
    isAiSuggested: true,
  },
  {
    id: 'task-d-3',
    title: 'Publish Monday LinkedIn Process Breakdown',
    description: 'Post authority hook on how 1 store eliminated 300 tickets over the weekend.',
    category: 'Content',
    status: 'todo',
    priority: 'medium',
    assignedAgent: 'Content Agent',
    dueDate: 'Today',
    isAiSuggested: true,
  },
  {
    id: 'task-d-4',
    title: 'Review 3 pre-sale checks before onboarding new client',
    description: 'Verify Shopify API permissions and designated store manager availability.',
    category: 'Operations',
    status: 'done',
    priority: 'high',
    assignedAgent: 'Operations Agent',
    dueDate: 'Completed',
    isAiSuggested: false,
  },
];

export const DEMO_AUDIT_LOG: ApprovalLogEntry[] = [
  {
    id: 'log-1',
    stage: 'research',
    stageName: '1. Research Agent',
    reviewer: 'Alex Rivera (Founder)',
    timestamp: '2026-09-15T10:00:00Z',
    decision: 'approved',
    feedback: 'Market positioning and competitor gap approved.',
  },
  {
    id: 'log-2',
    stage: 'product',
    stageName: '2. Product Agent',
    reviewer: 'Alex Rivera (Founder)',
    timestamp: '2026-09-15T11:30:00Z',
    decision: 'approved',
    feedback: '$2,500 offer and 48-hour SLA approved.',
  },
  {
    id: 'log-3',
    stage: 'leads',
    stageName: '3. Leads Agent',
    reviewer: 'Alex Rivera (Founder)',
    timestamp: '2026-09-15T14:15:00Z',
    decision: 'approved',
    feedback: 'Boolean queries vetted; CRM loaded with verified contacts.',
  },
  {
    id: 'log-4',
    stage: 'content',
    stageName: '4. Content Agent',
    reviewer: 'Alex Rivera (Founder)',
    timestamp: '2026-09-16T09:00:00Z',
    decision: 'approved',
    feedback: '7-day organic authority calendar approved.',
  },
  {
    id: 'log-5',
    stage: 'ads',
    stageName: '5. Ads Agent',
    reviewer: 'Alex Rivera (Founder)',
    timestamp: '2026-09-16T13:45:00Z',
    decision: 'approved',
    feedback: '$15/day micro-testing cap and kill metrics approved.',
  },
  {
    id: 'log-6',
    stage: 'sales',
    stageName: '6. Sales Agent',
    reviewer: 'Alex Rivera (Founder)',
    timestamp: '2026-09-16T16:00:00Z',
    decision: 'approved',
    feedback: 'Consultative 1-to-1 outreach script approved.',
  },
  {
    id: 'log-7',
    stage: 'operations',
    stageName: '7. Operations Agent',
    reviewer: 'Alex Rivera (Founder)',
    timestamp: '2026-09-17T08:30:00Z',
    decision: 'approved',
    feedback: 'Daily top 5 tasks and sprint roadmap confirmed.',
  },
  {
    id: 'log-8',
    stage: 'auditor',
    stageName: '8. Quality Auditor',
    reviewer: 'Alex Rivera (Founder)',
    timestamp: '2026-09-17T09:15:00Z',
    decision: 'approved',
    feedback: 'Feasibility score 94/100 confirmed with zero contradictions.',
  },
];

// ============================================================================
// V7 EXPO DEMO SCENARIO: AI RESUME & ATS READINESS AUDIT FOR INDIAN GRADUATES
// ============================================================================

export const EXPO_RESUME_DEMO_BRIEF: BusinessBrief = {
  whatISell: 'AI Resume & ATS Readiness Audit with personalized recommendations',
  whoItIsFor: 'Indian college graduates and final-year engineering/commerce students preparing for campus placement drives and tier-1 tech/service firm hiring.',
  whereCustomersAre: 'LinkedIn student networks, college WhatsApp batch groups, placement Telegram channels, Reddit r/Indian_Academia, campus job portals.',
  budgetAndTime: '₹10,000 micro-test budget (~$120 USD), 18 hours per week founder time.',
  unfairAdvantage: 'Former technical recruitment screener with deep familiarity with Taleo/Workday ATS filters and Indian college placement drive hiring rubrics.',
  thirtyDayGoal: 'Deliver 50 paid ATS audits at ₹499 intro pricing, then upsell 10 graduates into the ₹2,999 1-on-1 interview readiness coaching package.',
  userName: 'Rohan Sharma',
  userRole: 'Founder & Placement Strategist',
};

export const EXPO_RESUME_DEMO_LEADS: LeadItem[] = [
  {
    id: 'lead-ats-1',
    name: 'Vikram Rao',
    business: 'BITS Pilani (Final Year B.Tech Computer Science)',
    company: 'BITS Pilani',
    title: 'Final Year Student (Aspiring SDE)',
    website: 'https://linkedin.com/in/example-vikram-rao',
    painPoint: 'Applied to 18 off-campus software roles using a 2-column Canva template; received 14 automated rejections within 2 hours without recruiter review.',
    sourceLink: 'https://linkedin.com/in/example-vikram-rao',
    whyTheyFit: 'High academic pedigree (8.4 CGPA) and solid project portfolio, but resume layout triggers 0% parse score in Taleo and Workday systems.',
    bestContactChannel: 'LinkedIn DM / WhatsApp',
    personalDetail: 'Posted on LinkedIn: "Does anyone know why my resume is getting instant rejections at Amazon and Microsoft even with LeetCode 400+ solved?"',
    status: 'QUALIFIED',
    score: 95,
    fitScore: 95,
    priorityRank: 1,
    createdDate: '2026-09-18',
    followUpStage: 'Follow-up #1',
    followUpDate: '2026-09-21',
    dataSource: 'DEMO DATA',
    isDemo: true,
    qualification: {
      score: 95,
      icpMatch: 25,
      painPointMatch: 25,
      roleRelevance: 20,
      companyRelevance: 15,
      sourceQuality: 10,
      reasoning: 'Prime candidate facing immediate campus placement pressure with an acute, fixable formatting bottleneck.',
      whyThisScore: [
        'Final-year CS student with active job search deadline',
        'Direct evidence of 2-column Canva template causing ATS parser drop',
        'High urgency due to upcoming Tier-1 placement drive season'
      ]
    },
    timeline: [
      {
        id: 'ats-ev-1',
        timestamp: '2026-09-18T10:00:00Z',
        event: 'Lead Added',
        notes: 'Sourced from LinkedIn query: "college placement" AND "resume rejection".',
        userAction: false
      },
      {
        id: 'ats-ev-2',
        timestamp: '2026-09-18T14:30:00Z',
        event: 'Diagnostic Prepared',
        notes: 'Identified 4 formatting traps: tables, icons in header, missing JD keyword mapping.',
        userAction: false
      },
      {
        id: 'ats-ev-3',
        timestamp: '2026-09-19T09:00:00Z',
        event: 'Outreach Sent',
        notes: 'Sent personalized 2-minute diagnostic voice/video teardown via LinkedIn DM.',
        userAction: true
      }
    ]
  },
  {
    id: 'lead-ats-2',
    name: 'Ananya Iyer',
    business: 'VIT Vellore (B.Tech Information Technology, 2026 Batch)',
    company: 'VIT Vellore',
    title: 'Pre-final Year Student (Data Analyst Track)',
    website: 'https://linkedin.com/in/example-ananya-iyer',
    painPoint: 'Resume lists Python, SQL, and Tableau, but lacks quantifiable business impact metrics and keyword density required for Big 4 analyst screens.',
    sourceLink: 'https://linkedin.com/in/example-ananya-iyer',
    whyTheyFit: 'Actively applying to campus placement drives with Deloitte, EY, and PwC; needs ATS alignment before October assessments.',
    bestContactChannel: 'LinkedIn DM',
    personalDetail: 'Commented on a placement preparation post asking how to write bullet points that pass automated screening.',
    status: 'CONTACTED',
    score: 89,
    fitScore: 89,
    priorityRank: 2,
    createdDate: '2026-09-19',
    followUpStage: 'Initial Outreach',
    followUpDate: '2026-09-22',
    dataSource: 'DEMO DATA',
    isDemo: true,
    qualification: {
      score: 89,
      icpMatch: 24,
      painPointMatch: 22,
      roleRelevance: 19,
      companyRelevance: 14,
      sourceQuality: 10,
      reasoning: 'High-intent graduate in top private university preparing for Tier-1 consulting/IT services drives.',
      whyThisScore: [
        'Tier-1 engineering college graduate with active campus drive deadlines',
        'Demonstrated interest in ATS scoring optimization'
      ]
    },
    timeline: [
      {
        id: 'ats-ev-4',
        timestamp: '2026-09-19T11:00:00Z',
        event: 'Lead Added',
        notes: 'Identified via VIT alumni placement discussion thread.',
        userAction: false
      },
      {
        id: 'ats-ev-5',
        timestamp: '2026-09-20T10:00:00Z',
        event: 'Marked Contacted',
        notes: 'Sent consultative breakdown highlighting missing action verbs and metrics.',
        userAction: true
      }
    ]
  },
  {
    id: 'lead-ats-3',
    name: 'Sneha Kulkarni',
    business: 'Christ University Bengaluru (B.Com Honors, 2026)',
    company: 'Christ University',
    title: 'Commerce Graduate (Corporate Finance & Audit)',
    website: 'https://linkedin.com/in/example-sneha-kulkarni',
    painPoint: 'Resume saved as non-searchable PDF raster format; applicant tracking systems parse it as completely blank text.',
    sourceLink: 'https://linkedin.com/in/example-sneha-kulkarni',
    whyTheyFit: 'Top student targeting corporate finance roles at Goldman Sachs and JPMorgan GCCs in Bengaluru.',
    bestContactChannel: 'Email / LinkedIn',
    personalDetail: 'Active in Christ University Finance Club; organizing campus placement prep workshop.',
    status: 'REPLIED',
    score: 91,
    fitScore: 91,
    priorityRank: 3,
    createdDate: '2026-09-19',
    followUpStage: 'Follow-up #2',
    followUpDate: '2026-09-23',
    dataSource: 'DEMO DATA',
    isDemo: true,
    qualification: {
      score: 91,
      icpMatch: 24,
      painPointMatch: 25,
      roleRelevance: 18,
      companyRelevance: 14,
      sourceQuality: 10,
      reasoning: 'Critical technical defect in resume document structure causing 100% rejection rate.',
      whyThisScore: [
        'Document rasterization bug makes resume unreadable to all ATS software',
        'Student replied asking for immediate audit before next week campus drive'
      ]
    },
    timeline: [
      {
        id: 'ats-ev-6',
        timestamp: '2026-09-19T15:00:00Z',
        event: 'Lead Added',
        userAction: false
      },
      {
        id: 'ats-ev-7',
        timestamp: '2026-09-20T12:00:00Z',
        event: 'Contacted',
        notes: 'Alerted candidate that her PDF text layer is unselectable.',
        userAction: true
      },
      {
        id: 'ats-ev-8',
        timestamp: '2026-09-20T16:30:00Z',
        event: 'Reply Recorded',
        notes: 'Sneha replied: "Thank you so much! I had no idea my PDF was exported as an image. How can I get the full audit?"',
        userAction: true
      }
    ]
  },
  {
    id: 'lead-ats-4',
    name: 'Aryan Mehta',
    business: 'Thapar Institute of Eng & Tech (Electronics & Communication)',
    company: 'Thapar Institute',
    title: 'Final Year Student (Embedded & IoT Track)',
    website: 'https://linkedin.com/in/example-aryan-mehta',
    painPoint: 'Dense 3-page resume with multi-column design and missing recruiter summary; auto-filtered by hardware MNC portals.',
    sourceLink: 'https://linkedin.com/in/example-aryan-mehta',
    whyTheyFit: 'Strong hardware project portfolio that fails early algorithmic screening due to length and formatting.',
    bestContactChannel: 'LinkedIn DM',
    personalDetail: 'Built an IoT monitoring prototype but unable to secure interviews with Texas Instruments or Qualcomm.',
    status: 'QUALIFIED',
    score: 86,
    fitScore: 86,
    priorityRank: 4,
    createdDate: '2026-09-20',
    followUpStage: 'Initial Outreach',
    followUpDate: '2026-09-24',
    dataSource: 'DEMO DATA',
    isDemo: true,
    qualification: {
      score: 86,
      icpMatch: 22,
      painPointMatch: 23,
      roleRelevance: 19,
      companyRelevance: 13,
      sourceQuality: 9,
      reasoning: '3-page resume violates standard single-page engineering guideline in Indian campus recruitment.',
      whyThisScore: [
        'Candidate needs condensed single-page ATS format',
        'High willingness to invest ₹499 before off-campus application cycle closes'
      ]
    },
    timeline: [
      {
        id: 'ats-ev-9',
        timestamp: '2026-09-20T09:00:00Z',
        event: 'Lead Added',
        userAction: false
      }
    ]
  },
  {
    id: 'lead-ats-5',
    name: 'Pooja Deshmukh',
    business: 'Pune University (MCA Master of Computer Applications)',
    company: 'Pune University',
    title: 'Post-Graduate Student (Full Stack Java)',
    website: 'https://linkedin.com/in/example-pooja-deshmukh',
    painPoint: 'Skills section buried under academic coursework; ATS fails to detect Java Spring Boot and Microservices competencies.',
    sourceLink: 'https://linkedin.com/in/example-pooja-deshmukh',
    whyTheyFit: 'Applying for Tier-1 service firm mass hiring drives (TCS Digital, Cognizant GenC, Infosys SP).',
    bestContactChannel: 'WhatsApp / LinkedIn',
    personalDetail: 'Participated in Smart India Hackathon 2025; seeking direct referral.',
    status: 'NEW',
    score: 84,
    fitScore: 84,
    priorityRank: 5,
    createdDate: '2026-09-20',
    followUpStage: 'Initial Outreach',
    followUpDate: '2026-09-25',
    dataSource: 'DEMO DATA',
    isDemo: true,
    qualification: {
      score: 84,
      icpMatch: 22,
      painPointMatch: 21,
      roleRelevance: 19,
      companyRelevance: 13,
      sourceQuality: 9,
      reasoning: 'MCA candidate applying for competitive developer slots requiring specific keyword placement.',
      whyThisScore: [
        'Needs skills taxonomy placed above education for automated parser visibility'
      ]
    },
    timeline: [
      {
        id: 'ats-ev-10',
        timestamp: '2026-09-20T14:00:00Z',
        event: 'Lead Added',
        userAction: false
      }
    ]
  }
];

export const EXPO_RESUME_DEMO_OUTPUTS: AgentOutputs = {
  research: {
    customerProblems: [
      'Over 74% of Indian engineering and commerce graduates use 2-column Canva templates that fail Taleo, Workday, and Brassring ATS parsers.',
      'Students list generic technical skills (e.g. "C++, Java, SQL") without mapping them to job description requirements, causing sub-30% algorithmic match scores.',
      'College placement cells lack individual bandwidth to review 800+ resumes per batch with ATS simulation tools.',
      'Students receive auto-rejection emails within hours with zero diagnostic feedback on why they were filtered out.',
    ],
    competitors: [
      {
        name: 'Enterprise ATS Platforms (e.g. Jobscan, VMock)',
        strengths: 'Automated parser scoring, established enterprise brand recognition.',
        weaknesses: 'Expensive monthly subscriptions ($49-$89/mo) out of reach for Indian students; lacks personalized Indian campus placement context.',
      },
      {
        name: 'Generic College Placement Prep YouTube Creators',
        strengths: 'Massive audience reach, free high-level motivational advice.',
        weaknesses: 'Zero individual resume auditing; advice is often outdated (e.g. advising colorful visual skill bars that break parsers).',
      },
      {
        name: 'Freelance Resume Writers on LinkedIn & Fiverr',
        strengths: 'Human touch and manual editing.',
        weaknesses: 'Slow 5-7 day delivery, steep ₹1,500-₹5,000 fees without empirical parser verification or keyword mapping tools.',
      },
    ],
    marketGap: 'A rapid 24-hour turnaround "AI Resume & ATS Readiness Audit" priced at an accessible ₹499 (~$6) providing: 1) Taleo/Workday parser simulation, 2) Missing keyword report for target job role, 3) Single-column ATS-compliant LaTeX/Word template, 4) 3-minute video teardown.',
    marketVerdict: 'Extreme willingness-to-pay driven by high placement stakes (₹4 LPA - ₹18 LPA starting packages) and widespread student anxiety about off-campus automated rejections.',
    summaryReport: 'Research confirms an immediate market wedge among Indian final-year college students who are actively applying to campus placement drives and Tier-1 IT/consulting firms.',
  },
  product: {
    ideas: [
      {
        id: 'idea-ats-1',
        name: '24-Hour ATS Placement Readiness Audit',
        description: 'Comprehensive audit analyzing layout parsing, keyword density for target role, and quantifiable achievement bullet rewrites.',
        fitScore: 96,
        targetPricing: '₹499 (~$6 USD) intro pricing / ₹999 regular',
        timeToDeliver: 'Under 24 hours',
        pros: ['Impulse-purchase price point for college students', 'Demonstrates immediate empirical value', 'Direct upsell into ₹2,999 1-on-1 placement coaching'],
        cons: ['Requires rapid processing during campus drive peak season'],
      },
    ],
    recommendedOffer: {
      name: '24-Hour ATS Placement Readiness Audit & Rewrite Kit',
      offerPositioning: 'Fix the 3 fatal resume formatting mistakes getting your job applications auto-rejected by campus recruiters — delivered in 24 hours for ₹499.',
      targetPriceRange: '₹499 (~$6 USD) intro audit with upsell into ₹2,999 1-on-1 interview prep package',
      threeConfirmationsBeforeSelling: [
        'Confirm candidate is currently in 3rd/4th year or graduated within the last 12 months.',
        'Confirm candidate has a specific target job role (e.g. Software Engineer, Data Analyst, Associate Consultant).',
        'Confirm candidate can provide their current resume PDF or Word file for technical parsing.',
      ],
      idealClientProfile: 'Final-year Indian college graduates applying to campus drives (TCS, Infosys, Deloitte, Cognizant) and Tier-1 off-campus hiring.',
      deliverables: [
        'Full ATS Compatibility Diagnostic Report (Taleo, Workday, Greenhouse parse score).',
        'Role-Specific Keyword Gap Analysis against top 5 campus job descriptions.',
        'Single-Column ATS-Safe LaTeX & Word Master Template.',
        'Personalized 3-Minute Video / Voice Teardown reviewing candidate’s top 3 bullet points.',
      ],
    },
    summaryReport: 'The recommended offer capitalizes on the founder unfair advantage in technical recruitment while maintaining an accessible pricing threshold for Indian college students.',
  },
  leads: {
    searchQueries: [
      'site:linkedin.com/in ("Final Year" OR "Pre-final Year") ("B.Tech" OR "B.E." OR "B.Com" OR "MCA") ("Placement Drive" OR "Looking for Job" OR "Open to Work") "India"',
      'site:linkedin.com/in ("BITS Pilani" OR "VIT" OR "Thapar" OR "Christ University") ("Aspiring Software Engineer" OR "Aspiring Analyst") -"recruiter"',
      'site:reddit.com/r/developersIndia ("resume" OR "ATS" OR "rejection") ("off-campus" OR "placement")',
    ],
    qualificationCriteria: [
      'Student or recent graduate in India (2025, 2026, or 2027 batch).',
      'Actively applying for campus placement drives or off-campus entry-level roles.',
      'Publicly shared frustration regarding automated rejection emails or lack of recruiter callbacks.',
    ],
    prospectListStrategy: 'Target college placement preparation groups, active student discussions on LinkedIn, and university alumni communities with non-spammy diagnostic value.',
    summaryReport: '5 verified demo prospects profiled in Lead Workspace with specific ATS failure points diagnosed.',
  },
  content: {
    contentStrategy: {
      targetAudience: 'Indian college graduates and engineering/commerce students preparing for placement season.',
      corePainPoint: 'Getting instant auto-rejections from job portals due to 2-column Canva resume templates.',
      contentAngle: 'The technical mechanics of why recruitment software rejects visually attractive resumes.',
      positioningOfWinningOffer: 'A fast, empirical ₹499 ATS audit that guarantees 95%+ parser readability.',
      desiredAction: 'Book a 24-hour ATS diagnostic audit or download the free ATS-compliant template.',
    },
    sevenDayPlan: [
      {
        day: 1,
        platform: 'LinkedIn',
        contentType: 'Teardown',
        topic: 'Why 2-Column Canva Resumes Get Instant Auto-Rejections',
        hook: 'I tested 100 popular Canva resume templates through Workday ATS. 74 failed to parse applicant phone numbers and work experience.',
        cta: 'Comment "AUDIT" for a free 1-page ATS checklist.',
        purpose: 'Establish authority by exposing widespread visual template traps.',
      },
      {
        day: 2,
        platform: 'Instagram / YouTube Shorts',
        contentType: 'Video Script',
        topic: 'How an ATS Actually "Sees" Your Resume (Code View)',
        hook: 'Think your resume looks sleek? Here is what the recruiter’s software actually sees when you upload a table.',
        cta: 'Link in bio for our ₹499 24-hour audit.',
        purpose: 'Visual demonstration of parser breakdown.',
      },
      {
        day: 3,
        platform: 'LinkedIn',
        contentType: 'Case Study',
        topic: 'From 14 Auto-Rejections to 3 Campus Callbacks: Vikram’s Teardown',
        hook: 'Vikram solved 400+ LeetCode problems but got rejected by 14 companies within 2 hours. Here is what we fixed in 15 minutes.',
        cta: 'Read the 3 layout rules inside.',
        purpose: 'Social proof showing real student transformation.',
      },
      {
        day: 4,
        platform: 'WhatsApp / Telegram',
        contentType: 'Quick Guide',
        topic: '5 Action Verbs That Boost Your Keyword Match by 40%',
        hook: 'Replace "Responsible for" with these 5 recruiter-approved action verbs.',
        cta: 'Save this post for your placement drive.',
        purpose: 'High-utility tactical placement tip.',
      },
      {
        day: 5,
        platform: 'LinkedIn',
        contentType: 'Comparison',
        topic: 'Visual Skill Bars vs Quantifiable Bullet Points',
        hook: 'Stop putting "Java: 90%" progress bars on your resume. Applicant tracking systems read them as blank space.',
        cta: 'Switch to metric-driven bullet points today.',
        purpose: 'Bust common student resume myths.',
      },
      {
        day: 6,
        platform: 'LinkedIn',
        contentType: 'Checklist',
        topic: 'The 10-Point Pre-Submission ATS Checklist for Campus Drives',
        hook: 'Before clicking Submit on your next placement application, verify these 10 items.',
        cta: 'DM me "CHECK" for the PDF copy.',
        purpose: 'Lead capture and consultative conversation starter.',
      },
      {
        day: 7,
        platform: 'LinkedIn',
        contentType: 'Offer Launch',
        topic: 'Announcing 20 Placement Audit Slots for This Week',
        hook: 'Delivering 24-hour full ATS diagnostics + keyword gap analysis for 20 graduates at ₹499 intro pricing.',
        cta: 'Grab your audit slot before Friday campus drives.',
        purpose: 'Direct commercial conversion for ready buyers.',
      },
    ],
    summaryReport: '7-day organic authority schedule tailored to placement drive anxiety with tactical, verifiable advice.',
  },
  ads: normalizeAndEnrichAdsOutput(
    {
      campaignObjective:
        'Validate student conversion on the ₹499 24-Hour ATS Readiness Audit using a ₹1,050 7-day micro-test (₹150/day cap) across Instagram Stories and LinkedIn.',
      valueProposition:
        'Pass enterprise Taleo/Workday ATS parsers with a 24-hour line-by-line resume diagnostic, keyword gap matrix, and single-column ATS-safe template for ₹499.',
      painPoints: [
        '2-column Canva resumes getting auto-rejected by Workday/Taleo within 2 hours of applying',
        'Unselectable rasterized PDF exports reading as blank files in automated campus placement portals',
        'Missing quantifiable impact metrics and role-specific JD keyword mapping',
      ],
      campaignAngles: [
        {
          id: 'ad-ats-1',
          name: 'The Canva Trap (Instagram Story Video)',
          hook: 'Is your "aesthetic" resume getting you auto-rejected before a human recruiter even sees it?',
          coreMessage:
            'Most graphic resumes fail automated ATS parsers. Get your resume tested through an enterprise screener in 24 hours for just ₹499.',
          callToAction: 'Get Your ATS Audit (₹499)',
          targetAudience:
            'Final year college students (Age 20-24, India, Interests: College Placements, Coding, Job Search)',
          suggestedBudget: '₹150 / day micro-test ($1.80 USD)',
          expectedMetric: 'Under ₹15 per link click, ₹120 per audit purchase',
          stopLossRule: 'Pause if 150 link clicks generate 0 purchases.',
        },
        {
          id: 'ad-ats-2',
          name: 'Instant Rejection Fix (LinkedIn Sponsored Post)',
          hook: 'Why do high-scoring college graduates get rejected within 2 hours of applying off-campus?',
          coreMessage:
            'It is almost never your skills. It is your document layout and missing keyword mapping. See your exact ATS parse score in 24 hours.',
          callToAction: 'Book Placement Audit',
          targetAudience: 'Engineering & MCA graduates in India actively seeking tech placement roles.',
          suggestedBudget: '₹200 / day test cap',
          expectedMetric: 'Under ₹25 per click',
          stopLossRule: 'Stop ad if CTR is below 1.2% after 3,000 impressions.',
        },
      ],
      testingFramework:
        'Run 3 days at ₹150/day cap (Total ₹450). Human founder review required before approving any spend.',
      summaryReport:
        'Low-budget micro-testing angles engineered with strict stop-loss caps protecting the founder budget.',
      provenance: 'DEMO DATA',
    },
    EXPO_RESUME_DEMO_BRIEF,
    {},
    'DEMO DATA'
  ),
  sales: normalizeAndEnrichSalesOutput(
    {
      outreachTemplate: {
        subject: 'Quick observation on your resume layout for campus placements',
        messageBody: `Hi {{firstName}},

Noticed your recent post about preparing for Tier-1 campus placement drives. Congratulations on the strong project portfolio!

I took a quick look at your profile and wanted to share a friendly heads-up: if your current resume uses a two-column layout or tables, automated systems like Taleo and Workday often parse the text out of order, which can cause instant rejections regardless of your actual skills.

I am running 24-hour ATS readiness audits for final-year students (includes a full parser simulation and keyword mapping for ₹499). If helpful, I can review your layout and send over a 2-minute diagnostic video.

Best of luck with placement season!

Rohan Sharma
Founder & Placement Strategist`,
        followUp1: `Hi {{firstName}}, following up on my previous note. One quick tip: saving your resume as a single-column PDF without icons or tables immediately raises the ATS parse score above 85%. Let me know if you would like me to test your file!`,
        followUp2: `Hi {{firstName}}, wishing you the best with this week's campus drives! If you ever need your resume audited or need the ATS-safe LaTeX template, feel free to reach out anytime.`,
      },
      objectionHandling: [
        {
          objection: '"Can’t I just use a free online ATS checker?"',
          response: 'Free online tools typically use simple keyword counters rather than simulating true enterprise parsers like Workday and Taleo. Our audit provides role-specific keyword mapping and human recruiter teardown video within 24 hours.',
        },
        {
          objection: '"₹499 is too much for a student right now."',
          response: 'Understood! You can grab our free single-column ATS checklist. But considering a single campus placement offer is worth ₹4 LPA to ₹12 LPA+, fixing formatting traps early gives you the best odds.',
        },
      ],
      summaryReport: 'Personalized consultative outreach framework that diagnoses actual student pain without pushy sales tactics.',
      provenance: 'DEMO DATA',
    },
    EXPO_RESUME_DEMO_BRIEF,
    {},
    EXPO_RESUME_DEMO_LEADS[0],
    EXPO_RESUME_DEMO_LEADS,
    'DEMO DATA'
  ),
  operations: normalizeAndEnrichOperationsOutput(
    {
      topFiveTasks: [
        'Deliver completed ATS audit and Loom teardown video for Vikram Rao (Due Today 3 PM)',
        'Respond to Sneha Kulkarni regarding unselectable PDF text layer and send audit payment link',
        'Publish Day 1 LinkedIn teardown: "Why 2-Column Canva Resumes Get Auto-Rejected"',
        'Send Follow-up #1 to Ananya Iyer sharing the 5 placement action verbs checklist',
        'Review 3 pre-sale confirmations before accepting next batch of 10 student audits',
      ],
      weeklySprintSchedule: [
        { day: 'Monday', focus: 'Audit Delivery & Organic LinkedIn Authority Post' },
        { day: 'Tuesday', focus: 'Outreach to 10 verified student leads on LinkedIn & Telegram' },
        { day: 'Wednesday', focus: 'Publish Short-form video teardown on Instagram/YouTube Shorts' },
        { day: 'Thursday', focus: 'Conduct 2 follow-up sequences with replied prospects' },
        { day: 'Friday', focus: 'Batch audit turnaround & weekend placement prep workshop announcement' },
      ],
      summaryReport: 'Weekly sprint roadmap keeps the founder focused on high-priority revenue actions and rapid 24-hour delivery.',
      provenance: 'DEMO DATA',
    },
    EXPO_RESUME_DEMO_BRIEF,
    {},
    { defaultProvenance: 'DEMO DATA' }
  ),
  auditor: {
    feasibilityScore: 92,
    alignmentScore: 95,
    contradictions: [],
    unsubstantiatedClaims: [],
    recommendations: [
      'Maintain ₹499 entry pricing for the first 50 audits to build social proof and video testimonials before testing ₹999.',
      'Enforce the 24-hour turnaround SLA strictly to maximize word-of-mouth referrals in college WhatsApp groups.',
      'Ensure every outreach message references the student’s specific branch and target role to prevent being flagged as spam.',
    ],
    verdict: 'FEASIBLE & COMMERCIALLY SOUND: Zero pipeline contradictions. Deliverable matches stated 18 hrs/week founder availability and ₹10,000 budget.',
  },
};

export const EXPO_RESUME_DEMO_TASKS: CommandTask[] = [
  {
    id: 'task-ats-1',
    title: 'Deliver ATS audit and 2-min Loom teardown to Vikram Rao (BITS Pilani)',
    description: 'Diagnose 2-column formatting bug and map 8 missing keywords for Amazon SDE role.',
    category: 'Sales',
    status: 'in_progress',
    priority: 'critical',
    assignedAgent: 'Founder',
    dueDate: 'Today at 3:00 PM',
    isAiSuggested: false,
    dataSource: 'DEMO' as any,
  },
  {
    id: 'task-ats-2',
    title: 'Send payment link & audit intake form to Sneha Kulkarni',
    description: 'Student replied asking for full audit before upcoming Christ University campus drive.',
    category: 'Sales',
    status: 'todo',
    priority: 'high',
    assignedAgent: 'Sales Agent',
    dueDate: 'Today',
    isAiSuggested: true,
    dataSource: 'DEMO' as any,
  },
  {
    id: 'task-ats-3',
    title: 'Publish Monday LinkedIn Teardown: "The 2-Column Canva Trap"',
    description: 'Post authority breakdown with side-by-side Workday parser screenshot.',
    category: 'Content',
    status: 'todo',
    priority: 'medium',
    assignedAgent: 'Content Agent',
    dueDate: 'Today',
    isAiSuggested: true,
    dataSource: 'DEMO' as any,
  },
  {
    id: 'task-ats-4',
    title: 'Review 3 pre-sale checks for upcoming Tier-1 placement batch',
    description: 'Confirm target job title, graduation year, and readable text format before accepting orders.',
    category: 'Operations',
    status: 'done',
    priority: 'high',
    assignedAgent: 'Operations Agent',
    dueDate: 'Completed',
    isAiSuggested: false,
    dataSource: 'DEMO' as any,
  },
];

export const EXPO_RESUME_DEMO_EXPERIMENTS: ExperimentItem[] = [
  {
    id: 'exp-ats-1',
    title: 'Loom 2-Minute Video Teardown vs PDF Checklist Audit',
    hypothesis: 'College graduates will convert 3x higher into paid coaching when sent a personalized 2-minute video showing their actual resume parsing errors.',
    test: 'Send 10 text-only checklist audits and 10 video Loom audits to matched engineering candidates.',
    metric: '1-on-1 Coaching Upsell Conversion Rate',
    targetValue: '25% upsell rate',
    actualResult: '4 out of 10 video teardown recipients purchased the ₹2,999 coaching package; only 1 out of 10 text checklist recipients upgraded.',
    durationDays: 7,
    startDate: '2026-09-12',
    status: 'CONCLUDED',
    decision: 'CONTINUE',
    isDemo: true,
  },
  {
    id: 'exp-ats-2',
    title: 'Instagram Story Video Ad vs LinkedIn Sponsored Post',
    hypothesis: 'Instagram Story ads reach college students at 60% lower cost-per-click than LinkedIn sponsored content.',
    test: 'Run ₹450 test budget on Instagram Stories against ₹450 on LinkedIn targeting final-year students.',
    metric: 'Cost per qualified audit signup',
    targetValue: 'Under ₹150 per audit signup',
    actualResult: 'Instagram Story generated 3 audit bookings at ₹150 CAC. LinkedIn generated high clicks but higher CAC (₹380).',
    durationDays: 5,
    startDate: '2026-09-14',
    status: 'CONCLUDED',
    decision: 'CONTINUE',
    isDemo: true,
  },
];

export const EXPO_RESUME_DEMO_METRICS: BusinessMetricEntry[] = [
  {
    id: 'bm-ats-1',
    date: '2026-09-18',
    leads: 8,
    outreachSent: 20,
    responses: 5,
    conversations: 3,
    customers: 2,
    revenue: 998,
    cost: 150,
    hoursSpent: 3.5,
    notes: 'Launched initial diagnostic wave for final-year engineering students (2 ₹499 audits sold).',
    source: 'DEMO DATA',
    isDemo: true,
  },
  {
    id: 'bm-ats-2',
    date: '2026-09-19',
    leads: 12,
    outreachSent: 25,
    responses: 8,
    conversations: 5,
    customers: 3,
    revenue: 1497,
    cost: 150,
    hoursSpent: 4.0,
    notes: 'Strong word-of-mouth referrals from BITS Pilani batch WhatsApp group (3 audits delivered).',
    source: 'DEMO DATA',
    isDemo: true,
  },
  {
    id: 'bm-ats-3',
    date: '2026-09-20',
    leads: 15,
    outreachSent: 30,
    responses: 11,
    conversations: 6,
    customers: 4,
    revenue: 4995,
    cost: 180,
    hoursSpent: 4.5,
    notes: 'Delivered 3 audits + 1 student upgraded to the ₹2,999 1-on-1 placement coaching package!',
    source: 'DEMO DATA',
    isDemo: true,
  },
];

export const EXPO_RESUME_DEMO_APPROVALS: Record<AgentId, StageApproval> = {
  research: { stage: 'research', status: 'approved', timestamp: '2026-09-18T10:00:00Z', feedback: 'Market wedge around Indian campus placement ATS traps confirmed.' },
  product: { stage: 'product', status: 'approved', timestamp: '2026-09-18T11:30:00Z', feedback: '₹499 intro pricing and 24-hour turnaround approved.' },
  leads: { stage: 'leads', status: 'approved', timestamp: '2026-09-18T14:15:00Z', feedback: 'Boolean strings and 5 student prospects vetted.' },
  content: { stage: 'content', status: 'approved', timestamp: '2026-09-19T09:00:00Z', feedback: '7-day placement prep content schedule confirmed.' },
  ads: { stage: 'ads', status: 'approved', timestamp: '2026-09-19T13:45:00Z', feedback: '₹150/day micro-testing cap and stop-loss rules approved.' },
  sales: { stage: 'sales', status: 'approved', timestamp: '2026-09-19T16:00:00Z', feedback: 'Personalized consultative diagnostic script approved.' },
  operations: { stage: 'operations', status: 'approved', timestamp: '2026-09-20T08:30:00Z', feedback: 'Daily top 5 tasks and 24-hr delivery SLA confirmed.' },
  auditor: { stage: 'auditor', status: 'approved', timestamp: '2026-09-20T09:15:00Z', feedback: 'Quality Feasibility score 92/100 confirmed with zero contradictions.' },
};

export const EXPO_RESUME_DEMO_AUDIT_LOG: ApprovalLogEntry[] = [
  {
    id: 'ats-log-1',
    stage: 'research',
    stageName: '1. Research Agent',
    reviewer: 'Rohan Sharma (Founder)',
    timestamp: '2026-09-18T10:00:00Z',
    decision: 'approved',
    feedback: 'Market diagnostics on campus ATS rejection rates verified.',
  },
  {
    id: 'ats-log-2',
    stage: 'product',
    stageName: '2. Product Agent',
    reviewer: 'Rohan Sharma (Founder)',
    timestamp: '2026-09-18T11:30:00Z',
    decision: 'approved',
    feedback: 'Packaged ₹499 audit offer and 3 pre-sale confirmations confirmed.',
  },
  {
    id: 'ats-log-3',
    stage: 'leads',
    stageName: '3. Leads Agent',
    reviewer: 'Rohan Sharma (Founder)',
    timestamp: '2026-09-18T14:15:00Z',
    decision: 'approved',
    feedback: 'Boolean search queries and qualification filters approved.',
  },
  {
    id: 'ats-log-4',
    stage: 'content',
    stageName: '4. Content Agent',
    reviewer: 'Rohan Sharma (Founder)',
    timestamp: '2026-09-19T09:00:00Z',
    decision: 'approved',
    feedback: '7-day organic authority content calendar approved.',
  },
  {
    id: 'ats-log-5',
    stage: 'ads',
    stageName: '5. Ads Agent',
    reviewer: 'Rohan Sharma (Founder)',
    timestamp: '2026-09-19T13:45:00Z',
    decision: 'approved',
    feedback: 'Low-budget test creative angles with ₹150/day micro-caps approved.',
  },
  {
    id: 'ats-log-6',
    stage: 'sales',
    stageName: '6. Sales Agent',
    reviewer: 'Rohan Sharma (Founder)',
    timestamp: '2026-09-19T16:00:00Z',
    decision: 'approved',
    feedback: 'Non-spammy diagnostic 1-to-1 outreach script approved.',
  },
  {
    id: 'ats-log-7',
    stage: 'operations',
    stageName: '7. Operations Agent',
    reviewer: 'Rohan Sharma (Founder)',
    timestamp: '2026-09-20T08:30:00Z',
    decision: 'approved',
    feedback: 'Daily Top 5 sprint tasks and weekly roadmap confirmed.',
  },
  {
    id: 'ats-log-8',
    stage: 'auditor',
    stageName: '8. Quality Auditor',
    reviewer: 'Rohan Sharma (Founder)',
    timestamp: '2026-09-20T09:15:00Z',
    decision: 'approved',
    feedback: 'Independent audit passed with 92/100 feasibility rating.',
  },
];

