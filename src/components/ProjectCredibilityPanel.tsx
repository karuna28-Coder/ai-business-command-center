import React from 'react';
import { 
  ShieldCheck, 
  Users, 
  BarChart3, 
  CheckCircle2, 
  Lock, 
  Megaphone, 
  Mail, 
  Database, 
  Sliders, 
  Calculator, 
  BrainCircuit, 
  FileText 
} from 'lucide-react';

interface ProjectCredibilityPanelProps {
  onSelectView?: (view: any) => void;
  className?: string;
}

export const ProjectCredibilityPanel: React.FC<ProjectCredibilityPanelProps> = ({
  onSelectView,
  className = ''
}) => {
  const commitments = [
    {
      id: 'no-fabricated-leads',
      title: 'No Fabricated Leads',
      description: 'The system strictly rejects synthetic contacts and fake email generation. The Leads Agent formulates targeted Boolean query strategies for real prospect discovery.',
      icon: <Users className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'STRICT ZERO-FAKE'
    },
    {
      id: 'no-fabricated-metrics',
      title: 'No Fabricated Metrics',
      description: 'Dashboard analytics, revenue numbers, and conversion rates are derived solely from real recorded business operations or clearly labelled demo batches.',
      icon: <BarChart3 className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'VERIFIED TRUTH'
    },
    {
      id: 'human-approval-gates',
      title: 'Human Approval Before External Actions',
      description: 'Mandatory executive sign-off is enforced on all deliverables before downstream stages can consume them or trigger execution.',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'FOUNDER GOVERNED'
    },
    {
      id: 'no-automatic-ad-spending',
      title: 'No Automatic Ad Spending',
      description: 'Micro-budget ad testing protocols enforce hard stop-loss caps (₹150/day). The platform never autonomously debits funds or activates live campaigns without manual authorization.',
      icon: <Megaphone className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'HARD STOP-LOSS'
    },
    {
      id: 'no-automatic-external-messaging',
      title: 'No Automatic External Messaging',
      description: 'Outreach emails, LinkedIn DMs, and social scripts are generated for human review. No autonomous spamming or unapproved dispatching.',
      icon: <Mail className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'HUMAN DISPATCH'
    },
    {
      id: 'data-provenance',
      title: 'Data Provenance',
      description: 'Every record, lead, metric, and hypothesis explicitly tags its origin (USER PROVIDED, IMPORTED, or DEMO DATA) so founders never mistake mock data for traction.',
      icon: <Database className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'LINEAGE TRACKED'
    },
    {
      id: 'demo-real-data-separation',
      title: 'Demo / Real Data Separation',
      description: 'Expo Demo Mode runs in an isolated workspace partition. Real production data is backed up and never overwritten or merged with demo fixtures.',
      icon: <Sliders className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'ISOLATED SANDBOX'
    },
    {
      id: 'deterministic-calculations',
      title: 'Deterministic Business Calculations',
      description: 'Unit economics, CAC, LTV, conversion funnels, and payback periods are computed using mathematically safe formulas with zero-denominator guards.',
      icon: <Calculator className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'MATHEMATICAL SAFETY'
    },
    {
      id: 'persistent-business-memory',
      title: 'Persistent Business Memory',
      description: 'Cross-agent context, validated market assumptions, and architectural constraints persist across browser refreshes using structured versioned envelopes.',
      icon: <BrainCircuit className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'DURABLE CONTEXT'
    },
    {
      id: 'audit-trail',
      title: 'Audit Trail',
      description: 'Every human approval, rejection with feedback, CSV import, and agent execution is immutably logged with precise timestamps and reviewer identity.',
      icon: <FileText className="w-4 h-4 text-emerald-600 shrink-0" />,
      badge: 'IMMUTABLE LOG'
    }
  ];

  return (
    <div className={`bg-white border border-slate-200 rounded-xl p-6 shadow-xs ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Project Credibility & Safety Architecture</h2>
            <p className="text-xs text-slate-500">10 Non-Negotiable Operational Commitments for Production Multi-Agent Systems</p>
          </div>
        </div>
        <span className="self-start sm:self-auto px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
          10/10 Verified Active
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {commitments.map((item, idx) => (
          <div 
            key={item.id} 
            className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200/80 hover:border-slate-300 hover:bg-white transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  {item.icon}
                  <h3 className="text-xs font-bold text-slate-900">{idx + 1}. {item.title}</h3>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {item.badge}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed pl-6">
                {item.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
