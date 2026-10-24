import React from 'react';
import { 
  Check, 
  X, 
  ShieldCheck, 
  Sparkles, 
  Users, 
  Lock, 
  Database, 
  Layers, 
  BrainCircuit, 
  Activity, 
  FileCheck 
} from 'lucide-react';

export const ProjectDifferentiationPanel: React.FC = () => {
  const capabilities = [
    {
      title: '1. Multi-Agent Orchestration',
      description: '8 specialized, single-responsibility agents executing in strict sequence and parallel forks rather than a single prompt or monolithic wrapper.',
      traditionalApproach: 'Single generic prompt or chat playground trying to hallucinate entire company simultaneously',
      ourPlatform: 'Dedicated agents (Market Analyst, CPO, Growth, Editor, Media Buyer, Closer, COO, Quality Auditor)'
    },
    {
      title: '2. Human-in-the-Loop Governance',
      description: 'Mandatory non-bypassable approval gates between critical stages with full revision feedback cycles.',
      traditionalApproach: 'Uncontrolled autonomous execution that executes without founder review or consent',
      ourPlatform: 'Hard approval barriers requiring human sign-off before unlocking downstream pipeline budgets or stages'
    },
    {
      title: '3. Agent Handoff Contracts',
      description: 'Strict schema contracts defining required inputs, validated outputs, provenance, and downstream consumers for every agent.',
      traditionalApproach: 'Loose, unverified natural language text dumped between LLM calls causing hallucinations',
      ourPlatform: 'Formal I/O data contracts with schema validation and deterministic pre-condition checks'
    },
    {
      title: '4. Persistent Business Memory',
      description: 'Multi-session durable storage of business briefs, approvals, outputs, CRM contacts, tasks, and audit histories.',
      traditionalApproach: 'Ephemeral single-session context lost on page reload',
      ourPlatform: 'Resilient multi-layer browser and cloud persistence retaining complete enterprise workspace'
    },
    {
      title: '5. Data Provenance & Trust System',
      description: 'Transparent visual tagging across all data: REAL DATA, FACT, SYNTHESIZED, VERIFIED, and PROJECTED.',
      traditionalApproach: 'Opaque outputs with zero indication whether data was observed, measured, or fabricated',
      ourPlatform: 'Deterministic provenance badging distinguishing real CRM records from AI projections'
    },
    {
      title: '6. Real CRM Data & Outreach',
      description: 'Real CSV import, prospect validation, and empirical outreach response logging.',
      traditionalApproach: 'Mock placeholders and fabricated stats with no user data integration',
      ourPlatform: 'Real lead pipeline management, contact verification, and authentic response telemetry'
    },
    {
      title: '7. Empirical Experimentation Flywheel',
      description: 'Explicit 7-step learning loop: Hypothesis → Experiment → Outcome → Evidence → Learning → Decision → Action.',
      traditionalApproach: 'Static plans that never adapt based on measured real-world customer outcomes',
      ourPlatform: 'Closed-loop empirical learning feeding dynamic updates to the Decision Copilot'
    },
    {
      title: '8. Business Intelligence & Unit Economics',
      description: 'Deterministic formulas for CAC, CPL, margin, hourly yield, and readiness tier scoring.',
      traditionalApproach: 'Vague marketing buzzwords without unit economics or quantitative rigor',
      ourPlatform: 'Strict financial models and 100-point multi-vector business readiness system'
    },
    {
      title: '9. Strategic Decision Support',
      description: 'Real-time Next Best Action recommendations backed by deterministic explainability engines.',
      traditionalApproach: 'Overwhelming endless choice menus with no prioritized sequence',
      ourPlatform: 'Prioritized P0/P1/P2 actionable decisions answering "Why this action?"'
    },
    {
      title: '10. Safety Controls & Containment',
      description: 'Zero client API key leakage, sandbox demo isolation, and an adversarial quality auditor that flags contradictions.',
      traditionalApproach: 'Client-side API keys exposed in DevTools, unbounded spend, ungrounded promises',
      ourPlatform: 'Server-side API proxying, isolated demo workspaces, and built-in feasibility guardrails'
    }
  ];

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-750 p-6 md:p-8 space-y-6 shadow-2xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
              <FileCheck className="w-5 h-5" />
            </span>
            <h3 className="text-lg md:text-xl font-black text-white tracking-tight">
              Project Differentiation Matrix
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Factual capabilities demonstrating how the AI Business Command Center solves real enterprise orchestration challenges
          </p>
        </div>

        <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold self-start sm:self-auto">
          10 CORE CAPABILITIES
        </span>
      </div>

      {/* Comparison Table / Grid */}
      <div className="space-y-4">
        {capabilities.map((cap, idx) => (
          <div
            key={idx}
            className="p-4 rounded-xl bg-slate-950 border border-slate-800/90 space-y-3 transition-all hover:border-slate-700"
          >
            <div>
              <h4 className="text-xs font-bold text-white tracking-wide">{cap.title}</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{cap.description}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
              <div className="p-2.5 rounded-lg bg-rose-500/5 border border-rose-500/20 text-rose-300 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[10px] uppercase text-rose-400 tracking-wider">
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span>Generic AI Demos</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{cap.traditionalApproach}</p>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-emerald-300 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[10px] uppercase text-emerald-400 tracking-wider">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>AI Business Command Center</span>
                </div>
                <p className="text-[11px] text-slate-300 font-medium leading-snug">{cap.ourPlatform}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
