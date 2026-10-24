import React, { useState } from 'react';
import { ExperimentItem, CommandView } from '../types';
import { TrustBadge } from './TrustBadge';
import { 
  FlaskConical, 
  Plus, 
  Play, 
  CheckCircle2, 
  RotateCcw, 
  AlertTriangle, 
  Trash2, 
  TrendingUp, 
  Calendar, 
  ArrowRight,
  HelpCircle
} from 'lucide-react';

interface ExperimentLabProps {
  experiments: ExperimentItem[];
  onAddExperiment: (exp: ExperimentItem) => void;
  onUpdateExperiment: (id: string, updates: Partial<ExperimentItem>) => void;
  onDeleteExperiment: (id: string) => void;
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const ExperimentLabView: React.FC<ExperimentLabProps> = ({
  experiments,
  onAddExperiment,
  onUpdateExperiment,
  onDeleteExperiment,
  onSelectView,
  onShowToast,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [newExp, setNewExp] = useState<Partial<ExperimentItem>>({
    title: '',
    hypothesis: '',
    test: '',
    metric: '',
    targetValue: '',
    durationDays: 7,
    status: 'DRAFT',
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExp.title || !newExp.hypothesis) {
      onShowToast('Validation Error', 'Title and hypothesis are required.', 'warning');
      return;
    }

    const created: ExperimentItem = {
      id: `exp-${Date.now()}`,
      title: newExp.title.trim(),
      hypothesis: newExp.hypothesis.trim(),
      test: newExp.test?.trim() || 'Direct outreach to target prospects',
      metric: newExp.metric?.trim() || 'Qualified response rate',
      targetValue: newExp.targetValue?.trim() || '15%',
      durationDays: Number(newExp.durationDays) || 7,
      startDate: new Date().toISOString().split('T')[0],
      status: 'RUNNING',
    };

    onAddExperiment(created);
    setIsCreating(false);
    setNewExp({
      title: '',
      hypothesis: '',
      test: '',
      metric: '',
      targetValue: '',
      durationDays: 7,
      status: 'DRAFT',
    });
    onShowToast('Experiment Started', `Running test: "${created.title}"`, 'success');
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-purple-400" />
              AI Business Experiment Lab
            </h1>
            <TrustBadge type="REAL CRM DATA" />
          </div>
          <p className="text-xs text-slate-400">
            Formulate hypotheses, stage real micro-tests, record actual customer response, and decide whether to Continue, Pivot, or Stop.
          </p>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Business Experiment
        </button>
      </div>

      {/* Safety Notice */}
      <div className="p-4 rounded-xl bg-slate-900 border border-purple-500/20 flex items-start gap-3 text-xs text-purple-200">
        <HelpCircle className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
        <div>
          <strong className="font-semibold text-purple-100">Anti-Fabrication Principle: </strong>
          The Experiment Lab never invents positive conversion metrics or mock revenue. You test assumptions with real human prospects, record actual results, and make evidence-backed strategic decisions.
        </div>
      </div>

      {/* Creation Modal / Inline Drawer */}
      {isCreating && (
        <form onSubmit={handleCreate} className="p-6 rounded-2xl bg-slate-900 border border-slate-750 space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-purple-400" />
              Stage a New Business Experiment
            </h3>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Experiment Title
              </label>
              <input
                type="text"
                placeholder="e.g., Cold LinkedIn DM vs Email Teardown Offer"
                value={newExp.title}
                onChange={(e) => setNewExp({ ...newExp, title: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-750 rounded-xl text-slate-100 focus:outline-none focus:border-purple-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Duration & Target Metric
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={newExp.durationDays}
                  onChange={(e) => setNewExp({ ...newExp, durationDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-750 rounded-xl text-slate-100 focus:outline-none focus:border-purple-500"
                  placeholder="Days (e.g. 7)"
                />
                <input
                  type="text"
                  placeholder="Target (e.g. 3 sales calls)"
                  value={newExp.targetValue}
                  onChange={(e) => setNewExp({ ...newExp, targetValue: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-750 rounded-xl text-slate-100 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Hypothesis (What do you believe to be true?)
              </label>
              <textarea
                rows={2}
                placeholder="e.g., Founders will agree to a 15-minute diagnostic call if offered a free 3-minute video workflow teardown upfront."
                value={newExp.hypothesis}
                onChange={(e) => setNewExp({ ...newExp, hypothesis: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-750 rounded-xl text-slate-100 focus:outline-none focus:border-purple-500"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Concrete Test Procedure (What exact action will you take?)
              </label>
              <input
                type="text"
                placeholder="e.g., Send personalized video audits to 20 verified Shopify owners in the CRM."
                value={newExp.test}
                onChange={(e) => setNewExp({ ...newExp, test: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-750 rounded-xl text-slate-100 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-4 py-2 text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-colors"
            >
              Launch Experiment
            </button>
          </div>
        </form>
      )}

      {/* Experiment Cards Grid */}
      {experiments.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <FlaskConical className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-200">No Experiments Running</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Validate risky assumptions before writing code or spending marketing dollars. Formulate a hypothesis and test it against verified prospects.
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold transition-colors"
          >
            Create First Experiment
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {experiments.map((exp) => {
            const isRunning = exp.status === 'RUNNING';
            const isConcluded = exp.status === 'CONCLUDED';

            return (
              <div
                key={exp.id}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-100">{exp.title}</h3>
                        {exp.isDemo && <TrustBadge type="DEMO DATA" />}
                      </div>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        Started {exp.startDate} • {exp.durationDays}-Day Window
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold rounded-md ${
                          isRunning
                            ? 'bg-blue-500/10 text-blue-300 border border-blue-500/20'
                            : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                        }`}
                      >
                        {exp.status}
                      </span>
                      <button
                        onClick={() => onDeleteExperiment(exp.id)}
                        className="text-slate-500 hover:text-rose-400 p-1 rounded"
                        title="Delete Experiment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Hypothesis Box */}
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-purple-400">
                      Hypothesis
                    </span>
                    <p className="text-xs text-slate-300 italic">"{exp.hypothesis}"</p>
                  </div>

                  {/* Test & Target */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-850 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">Execution Test</span>
                      <span className="text-slate-200 font-medium text-[11px]">{exp.test}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-850 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">Target Metric</span>
                      <span className="text-emerald-400 font-mono font-semibold text-[11px]">
                        {exp.targetValue}
                      </span>
                    </div>
                  </div>

                  {/* Actual Results Section */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-300">
                      Actual Observed Result
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Enter real findings from customer conversations..."
                      value={exp.actualResult || ''}
                      onChange={(e) => onUpdateExperiment(exp.id, { actualResult: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>

                {/* Decision Trigger */}
                <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">Decision:</span>
                    {exp.decision ? (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                          exp.decision === 'CONTINUE'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : exp.decision === 'PIVOT'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {exp.decision}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 italic">Pending Results</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        onUpdateExperiment(exp.id, { decision: 'CONTINUE', status: 'CONCLUDED' });
                        onShowToast('Decision Recorded', 'Experiment marked as: CONTINUE', 'success');
                      }}
                      className="px-2.5 py-1 text-[10px] font-semibold rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 transition-colors"
                    >
                      Continue
                    </button>
                    <button
                      onClick={() => {
                        onUpdateExperiment(exp.id, { decision: 'PIVOT', status: 'CONCLUDED' });
                        onShowToast('Decision Recorded', 'Experiment marked as: PIVOT', 'warning');
                      }}
                      className="px-2.5 py-1 text-[10px] font-semibold rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 transition-colors"
                    >
                      Pivot
                    </button>
                    <button
                      onClick={() => {
                        onUpdateExperiment(exp.id, { decision: 'STOP', status: 'CONCLUDED' });
                        onShowToast('Decision Recorded', 'Experiment marked as: STOP', 'info');
                      }}
                      className="px-2.5 py-1 text-[10px] font-semibold rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 transition-colors"
                    >
                      Stop
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
