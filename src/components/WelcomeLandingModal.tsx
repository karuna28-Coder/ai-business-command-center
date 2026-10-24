import React from 'react';
import { Sparkles, ShieldCheck, ArrowRight, FlaskConical, Play, CheckCircle2, X } from 'lucide-react';
import { TrustBadge } from './TrustBadge';

interface WelcomeLandingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadDemoMode: () => void;
  onStartFresh: () => void;
}

export const WelcomeLandingModal: React.FC<WelcomeLandingModalProps> = ({
  isOpen,
  onClose,
  onLoadDemoMode,
  onStartFresh,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in">
      <div className="bg-slate-900 border border-slate-750 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col">
        {/* Header Hero */}
        <div className="p-8 pb-6 bg-gradient-to-b from-indigo-950/50 to-slate-900 border-b border-slate-800 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 mb-3">
            <span className="px-2.5 py-1 text-[11px] font-bold rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              AI BUSINESS EXECUTION OS V2
            </span>
            <TrustBadge type="REAL CRM DATA" />
          </div>

          <h1 className="text-2xl font-black text-slate-100 tracking-tight">
            AI Money-Making Team
          </h1>
          <p className="text-sm text-slate-300 mt-1 max-w-lg leading-relaxed">
            An enterprise-grade autonomous operating system that coordinates 8 specialized AI agents with strict human approval gates and verified CRM prospects.
          </p>
        </div>

        {/* Value Pillars */}
        <div className="p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-850 border border-slate-800 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-2">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-semibold text-slate-200">Zero Hallucinations</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Anti-fabrication rules ensure no fake leads or fake business metrics are ever created.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-850 border border-slate-800 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-2">
                <Sparkles className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-semibold text-slate-200">8 Autonomous Agents</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Sequential workflow from Research and Product to CRM, Ads, Sales, and Quality Audit.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-850 border border-slate-800 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-2">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-semibold text-slate-200">Human Approval Gates</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                No automatic ad spend or unvetted client outreach without explicit human sign-off.
              </p>
            </div>
          </div>

          {/* Action Choice Buttons */}
          <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center gap-3">
            <button
              onClick={() => {
                onLoadDemoMode();
                onClose();
              }}
              className="w-full sm:w-1/2 py-3 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
            >
              <FlaskConical className="w-4 h-4 text-amber-400" />
              Load College Expo Demo Mode
            </button>

            <button
              onClick={() => {
                onStartFresh();
                onClose();
              }}
              className="w-full sm:w-1/2 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
            >
              Start Fresh Business Brief
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] text-center text-slate-500">
            Demo mode populates sample approved stages, CRM records, and campaigns for live presentation.
          </p>
        </div>
      </div>
    </div>
  );
};
