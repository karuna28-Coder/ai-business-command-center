import React, { useEffect, useState } from 'react';
import { Shield, Terminal, RefreshCw, Layers } from 'lucide-react';
import type { AgentId, BusinessPersistentState } from './types';
import { createInitialBusinessState } from './types';
import {
  approveWorkflowStageApi,
  executeWorkflowStageApi,
  fetchWorkspaceState,
  rejectWorkflowStageApi,
} from './services/geminiService';
import { BusinessIntelligenceView } from './components/BusinessIntelligenceView';

export function App() {
  const [workspaceId, setWorkspaceId] = useState<'real' | 'demo'>('real');
  const [state, setState] = useState<BusinessPersistentState>(() =>
    createInitialBusinessState('real')
  );
  const [busyAgent, setBusyAgent] = useState<AgentId | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadState = async (ws: string = workspaceId) => {
    try {
      const data = await fetchWorkspaceState(ws);
      if (data?.state) {
        setState(data.state);
      }
    } catch {
      // Keep local fallback state if offline
    }
  };

  useEffect(() => {
    void loadState(workspaceId);
  }, [workspaceId]);

  const handleExecuteStage = async (agentId: AgentId, mode: 'SYNC' | 'QUEUED') => {
    setBusyAgent(agentId);
    setStatusBanner(null);
    try {
      const res = await executeWorkflowStageApi({
        workspaceId,
        agentId,
        executionMode: mode,
      });
      if (res.updatedState) {
        setState(res.updatedState);
      } else {
        await loadState(workspaceId);
      }
      setStatusBanner(
        mode === 'QUEUED'
          ? `Enqueued stage '${agentId}' as async job (${res.job?.jobId}). Use Observability tab to run worker step.`
          : `Executed stage '${agentId}' — approval status is PENDING human review.`
      );
    } catch (err: any) {
      setStatusBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAgent(null);
    }
  };

  const handleApproveStage = async (agentId: AgentId) => {
    setStatusBanner(null);
    try {
      const res = await approveWorkflowStageApi({
        workspaceId,
        agentId,
        notes: `Approved via Command Center UI`,
      });
      if (res.persisted?.state) {
        setState(res.persisted.state);
      } else {
        await loadState(workspaceId);
      }
      setStatusBanner(`Approved stage '${agentId}'. Downstream stages unlocked.`);
    } catch (err: any) {
      setStatusBanner(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRejectStage = async (agentId: AgentId) => {
    setStatusBanner(null);
    try {
      const res = await rejectWorkflowStageApi({
        workspaceId,
        agentId,
        reason: 'Rejected by operator for refinement',
      });
      if (res.persisted?.state) {
        setState(res.persisted.state);
      } else {
        await loadState(workspaceId);
      }
      setStatusBanner(`Rejected stage '${agentId}' and invalidated downstream stages.`);
    } catch (err: any) {
      setStatusBanner(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Terminal className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                NexusOS — AI Business Command Center
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                  Phase 3.7 Business Autonomy & Continuous Growth Engine
                </span>
              </h1>
              <p className="text-xs text-slate-400">
                {state.brief?.businessName || state.brief?.name} • {state.brief?.industry}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-lg bg-slate-950 p-1 border border-slate-800 text-xs">
              <button
                onClick={() => setWorkspaceId('real')}
                className={`px-3 py-1 rounded-md font-medium ${
                  workspaceId === 'real'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Real Workspace
              </button>
              <button
                onClick={() => setWorkspaceId('demo')}
                className={`px-3 py-1 rounded-md font-medium ${
                  workspaceId === 'demo'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Demo Workspace
              </button>
            </div>

            <button
              onClick={() => loadState(workspaceId)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync State
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {statusBanner && (
          <div className="p-3.5 rounded-xl bg-indigo-950/70 border border-indigo-800 text-xs text-indigo-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>{statusBanner}</span>
            </div>
            <button
              onClick={() => setStatusBanner(null)}
              className="text-indigo-400 hover:text-indigo-200 font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        <BusinessIntelligenceView
          workspaceId={workspaceId}
          state={state}
          onExecuteStage={handleExecuteStage}
          onApproveStage={handleApproveStage}
          onRejectStage={handleRejectStage}
          busyAgent={busyAgent}
        />
      </main>
    </div>
  );
}

export default App;
