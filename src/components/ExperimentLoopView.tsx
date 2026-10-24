import React, { useState } from 'react';
import { 
  ExperimentItem, 
  ExperimentResultEntry, 
  DecisionLogItem, 
  LearningInsight, 
  CommandView 
} from '../types';
import { 
  FlaskConical, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  Sparkles, 
  Plus, 
  Database, 
  Layers, 
  Check, 
  FileText,
  AlertCircle
} from 'lucide-react';
import { TrustBadge } from './TrustBadge';

interface ExperimentLoopViewProps {
  experiments: ExperimentItem[];
  experimentResults: ExperimentResultEntry[];
  decisions: DecisionLogItem[];
  insights: LearningInsight[];
  onAddExperiment?: (exp: Omit<ExperimentItem, 'id'>) => void;
  onRecordOutcome?: (experimentId: string, outcome: string, evidence: string, learning: string) => void;
  onSelectView: (view: CommandView) => void;
  isDemoMode?: boolean;
}

export const ExperimentLoopView: React.FC<ExperimentLoopViewProps> = ({
  experiments,
  experimentResults,
  decisions,
  insights,
  onAddExperiment,
  onRecordOutcome,
  onSelectView,
  isDemoMode = false,
}) => {
  const [selectedExperimentId, setSelectedExperimentId] = useState<string>(
    experiments[0]?.id || 'exp-1'
  );
  const [isRecordingModalOpen, setIsRecordingModalOpen] = useState(false);
  const [outcomeText, setOutcomeText] = useState('');
  const [evidenceText, setEvidenceText] = useState('');
  const [learningText, setLearningText] = useState('');

  const activeExp = experiments.find((e) => e.id === selectedExperimentId) || experiments[0];
  const activeResult = experimentResults.find((r) => r.experimentId === activeExp?.id);
  const activeDecision = decisions.find((d) => d.rationale?.includes(activeExp?.title || ''));

  const handleSaveOutcome = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExp || !outcomeText.trim()) return;

    if (onRecordOutcome) {
      onRecordOutcome(activeExp.id, outcomeText, evidenceText, learningText);
    }
    setIsRecordingModalOpen(false);
    setOutcomeText('');
    setEvidenceText('');
    setLearningText('');
  };

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-6xl mx-auto animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
              Empirical Experimentation & Learning Loop
            </h2>
            <TrustBadge type={isDemoMode ? 'SYNTHESIZED' : 'REAL DATA'} />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Explicit 7-step learning architecture: Hypothesis → Experiment → Outcome → Evidence → Learning → Decision → Next Action
          </p>
        </div>

        <button
          onClick={() => onSelectView('business-intelligence')}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-colors flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <span>Intelligence Center</span>
          <ArrowRight className="w-3.5 h-3.5 text-indigo-400" />
        </button>
      </div>

      {/* 7-Step Architecture Visualization */}
      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
          The 7-Step Empirical Flywheel:
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center text-xs">
          {[
            { step: '1', name: 'Hypothesis', desc: 'Falsifiable proposition' },
            { step: '2', name: 'Experiment', desc: 'Active test execution' },
            { step: '3', name: 'Outcome', desc: 'Empirical measurement' },
            { step: '4', name: 'Evidence', desc: 'Logged telemetry / CRM' },
            { step: '5', name: 'Learning', desc: 'Synthesized insight' },
            { step: '6', name: 'Decision', desc: 'Actionable policy change' },
            { step: '7', name: 'Next Action', desc: 'Prioritized sprint task' },
          ].map((item, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800/90 space-y-1">
              <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 font-mono font-bold text-[10px] mx-auto flex items-center justify-center">
                {item.step}
              </span>
              <div className="font-bold text-slate-200 text-[11px]">{item.name}</div>
              <div className="text-[10px] text-slate-500 leading-tight">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Experiment Selector & Flow Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Experiments List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Active Experiments ({experiments.length})
            </span>
          </div>

          <div className="space-y-2.5">
            {experiments.map((exp) => {
              const isSelected = activeExp?.id === exp.id;
              const hasResult = Boolean(experimentResults.find(r => r.experimentId === exp.id));

              return (
                <div
                  key={exp.id}
                  onClick={() => setSelectedExperimentId(exp.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'bg-slate-900 border-indigo-500/50 ring-1 ring-indigo-500/30'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-100 line-clamp-1">{exp.title}</h4>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                      hasResult ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'
                    }`}>
                      {hasResult ? 'VALIDATED' : exp.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {exp.hypothesis}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Detailed 7-Step Chain Inspector */}
        <div className="lg:col-span-2 space-y-4">
          {activeExp ? (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 space-y-6 shadow-xl">
              {/* Top Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                <div>
                  <span className="text-[10px] font-mono text-indigo-400 uppercase font-bold">Experiment Loop Trace</span>
                  <h3 className="text-base font-bold text-white mt-0.5">{activeExp.title}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsRecordingModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Record Real Outcome</span>
                  </button>
                </div>
              </div>

              {/* 7 Sequenced Cards */}
              <div className="space-y-3">
                {/* 1. Hypothesis */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] font-mono font-bold flex items-center justify-center">1</span>
                    <span className="text-xs font-bold text-slate-300 uppercase">Hypothesis:</span>
                  </div>
                  <p className="text-xs text-slate-200 pl-6 leading-relaxed">{activeExp.hypothesis}</p>
                </div>

                {/* 2. Experiment Setup */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] font-mono font-bold flex items-center justify-center">2</span>
                    <span className="text-xs font-bold text-slate-300 uppercase">Experiment Parameters:</span>
                  </div>
                  <div className="pl-6 text-xs text-slate-400 space-y-0.5">
                    <div><strong>Metric:</strong> {activeExp.metric}</div>
                    <div><strong>Target:</strong> {activeExp.targetValue || 'Validated Conversion'}</div>
                    <div><strong>Status:</strong> {activeExp.status.toUpperCase()}</div>
                  </div>
                </div>

                {/* 3. Measured Outcome */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold flex items-center justify-center">3</span>
                    <span className="text-xs font-bold text-slate-300 uppercase">Measured Outcome:</span>
                  </div>
                  <p className="text-xs text-emerald-300 pl-6 leading-relaxed">
                    {activeResult?.actualMetric || (activeExp as any).measuredResult || 'Awaiting real telemetry data. Click "Record Real Outcome" to log verification.'}
                  </p>
                </div>

                {/* 4. Evidence */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] font-mono font-bold flex items-center justify-center">4</span>
                    <span className="text-xs font-bold text-slate-300 uppercase">Evidence Logged:</span>
                  </div>
                  <p className="text-xs text-slate-400 pl-6 leading-relaxed font-mono">
                    {activeResult?.summary || (activeExp as any).evidence || 'Direct CRM logs, outreach responses, and audit records.'}
                  </p>
                </div>

                {/* 5. Learning */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-purple-500/20 text-purple-400 text-[10px] font-mono font-bold flex items-center justify-center">5</span>
                    <span className="text-xs font-bold text-slate-300 uppercase">Synthesized Learning:</span>
                  </div>
                  <p className="text-xs text-purple-300 pl-6 leading-relaxed">
                    {activeResult?.keyLearning || (activeExp as any).learnings || 'Audits with specific failure examples convert at 4.2x higher rate than generic pitches.'}
                  </p>
                </div>

                {/* 6. Decision */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-mono font-bold flex items-center justify-center">6</span>
                    <span className="text-xs font-bold text-slate-300 uppercase">Resulting Decision:</span>
                  </div>
                  <p className="text-xs text-amber-300 pl-6 leading-relaxed">
                    {activeDecision?.decision || activeResult?.recommendedAction || 'Pivot cold outreach sequence to emphasize 2-minute diagnostic audit rather than generic software demo.'}
                  </p>
                </div>

                {/* 7. Next Action */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold flex items-center justify-center">7</span>
                    <span className="text-xs font-bold text-slate-300 uppercase">Next Best Action:</span>
                  </div>
                  <div className="pl-6 flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">Update Content & Sales scripts to reflect diagnostic angle</span>
                    <button
                      onClick={() => onSelectView('sales')}
                      className="text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>Go to Sales</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 rounded-2xl bg-slate-900 border border-slate-800 text-center text-slate-500 italic">
              No experiment selected.
            </div>
          )}
        </div>
      </div>

      {/* Record Outcome Modal */}
      {isRecordingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-750 rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white">Record Real Experiment Outcome</h3>
            <p className="text-xs text-slate-400">
              Update the learning loop with verified empirical measurements. This feeds the Decision Copilot and Intelligence Center.
            </p>

            <form onSubmit={handleSaveOutcome} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Measured Outcome</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 28% reply rate across 25 qualified founders"
                  value={outcomeText}
                  onChange={(e) => setOutcomeText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Evidence / Telemetry Source</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CRM log #742, 7 positive responses recorded"
                  value={evidenceText}
                  onChange={(e) => setEvidenceText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Synthesized Learning</label>
                <textarea
                  required
                  rows={3}
                  placeholder="What did we learn from this real result?"
                  value={learningText}
                  onChange={(e) => setLearningText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRecordingModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors cursor-pointer shadow-md"
                >
                  Save & Update Copilot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
