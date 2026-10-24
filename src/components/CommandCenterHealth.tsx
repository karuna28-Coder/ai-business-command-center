/**
 * COMMAND CENTER HEALTH & STAGE 2.16 EVENT-DRIVEN ARCHITECTURE STATUS PANEL
 */

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Layers,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

export const CommandCenterHealth: React.FC<{ workspaceId?: string }> = ({
  workspaceId = 'real',
}) => {
  const [data, setData] = useState<any>(null);
  const [eventStatus, setEventStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadHealth = async () => {
    setLoading(true);
    try {
      const [sreRes, evtRes] = await Promise.all([
        fetch(`/api/sre/dashboard?workspaceId=${encodeURIComponent(workspaceId)}`).then((r) =>
          r.json()
        ),
        fetch(`/api/events/status?workspaceId=${encodeURIComponent(workspaceId)}`).then((r) =>
          r.json()
        ),
      ]);
      setData(sreRes);
      setEventStatus(evtRes);
    } catch {
      // Ignore transient fetch errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHealth();
  }, [workspaceId]);

  const handleFlushOutbox = async () => {
    await fetch('/api/events/outbox/flush', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
      body: JSON.stringify({ workspaceId }),
    });
    await loadHealth();
  };

  const handleWorkerStep = async () => {
    await fetch('/api/workflows/async/worker-step', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
      body: JSON.stringify({ workspaceId }),
    });
    await loadHealth();
  };

  const handleConsumerState = async (consumerId: string, state: string) => {
    await fetch(`/api/events/consumers/${encodeURIComponent(consumerId)}/state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
      body: JSON.stringify({ state }),
    });
    await loadHealth();
  };

  const handleReplayDlq = async (deadLetterId: string) => {
    await fetch('/api/events/dlq/replay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
      body: JSON.stringify({ workspaceId, deadLetterId }),
    });
    await loadHealth();
  };

  const handleDiscardDlq = async (deadLetterId: string) => {
    await fetch('/api/events/dlq/discard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
      body: JSON.stringify({ deadLetterId, reason: 'Resolved via Operator UI' }),
    });
    await loadHealth();
  };

  const health = eventStatus?.health || data?.eventSystemHealth;
  const metrics = eventStatus?.metrics || data?.eventSystemMetrics;
  const consumers = eventStatus?.consumers || [];
  const deadLetters = eventStatus?.deadLetters || [];
  const asyncJobs = eventStatus?.asyncJobs || [];

  return (
    <div className="space-y-6 bg-slate-900/70 border border-slate-800 rounded-xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">
              Stage 2.16 — Event-Driven Architecture & Async Workflows
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {health?.brokerDisclosure ||
              'Transactional SQLite WAL / PostgreSQL Event Bus & Outbox (No external broker fabricated)'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleFlushOutbox}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" />
            Flush Outbox
          </button>
          <button
            onClick={handleWorkerStep}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" />
            Run Async Worker Step
          </button>
          <button
            onClick={loadHealth}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800">
          <div className="text-xs text-slate-400">Bus Status</div>
          <div className="text-sm font-semibold text-emerald-400 mt-1">
            {health?.status || 'NO_DATA'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Provider: {health?.providerType || 'database_durable'}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800">
          <div className="text-xs text-slate-400">Outbox Depth</div>
          <div className="text-lg font-bold text-white mt-1">
            {metrics?.outboxDepth ?? 0}
          </div>
          <div className="text-[11px] text-slate-500">
            Leased: {metrics?.outboxLeasedCount ?? 0}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800">
          <div className="text-xs text-slate-400">Published / Processed</div>
          <div className="text-lg font-bold text-white mt-1">
            {metrics?.totalPublishedCount ?? 0} / {metrics?.totalProcessedCount ?? 0}
          </div>
          <div className="text-[11px] text-slate-500">
            Class: {metrics?.dataClassification || 'NO_DATA'}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800">
          <div className="text-xs text-slate-400">Consumer Lag</div>
          <div className="text-lg font-bold text-white mt-1">
            {metrics?.consumerLagCount ?? 0}
          </div>
          <div className="text-[11px] text-slate-500">
            Active Consumers: {metrics?.activeConsumersCount ?? 0}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800">
          <div className="text-xs text-slate-400">Async Workflow Queue</div>
          <div className="text-lg font-bold text-indigo-400 mt-1">
            {metrics?.asyncQueueDepth ?? 0}
          </div>
          <div className="text-[11px] text-slate-500">
            Mode: {health?.executionMode || 'LOCAL_SINGLE_NODE'}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800">
          <div className="text-xs text-slate-400">Dead-Letter Queue</div>
          <div
            className={`text-lg font-bold mt-1 ${
              (metrics?.deadLetterCount ?? 0) > 0 ? 'text-amber-400' : 'text-slate-200'
            }`}
          >
            {metrics?.deadLetterCount ?? 0}
          </div>
          <div className="text-[11px] text-slate-500">Quarantined Events</div>
        </div>
      </div>

      {/* Consumers & Async Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-indigo-400" />
            Durable Event Consumers ({consumers.length})
          </h3>
          <div className="space-y-2">
            {consumers.map((c: any) => (
              <div
                key={c.consumerId}
                className="flex items-center justify-between p-2.5 rounded bg-slate-900 border border-slate-800/80 text-xs"
              >
                <div>
                  <div className="font-medium text-slate-200">{c.name}</div>
                  <div className="text-slate-500 text-[11px]">
                    ID: {c.consumerId} • Processed: {c.processedCount} • DLQ: {c.deadLetteredCount}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${
                      c.state === 'ACTIVE'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : 'bg-amber-950 text-amber-400 border border-amber-800'
                    }`}
                  >
                    {c.state}
                  </span>
                  {c.state === 'ACTIVE' ? (
                    <button
                      onClick={() => handleConsumerState(c.consumerId, 'PAUSED')}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                    >
                      Pause
                    </button>
                  ) : (
                    <button
                      onClick={() => handleConsumerState(c.consumerId, 'ACTIVE')}
                      className="px-2 py-1 rounded bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200"
                    >
                      Resume
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
            <Database className="w-4 h-4 text-amber-400" />
            Dead-Letter Quarantine ({deadLetters.length}) & Async Jobs ({asyncJobs.length})
          </h3>
          {deadLetters.length === 0 ? (
            <div className="text-xs text-slate-500 py-3">
              No quarantined dead-letter events in workspace '{workspaceId}'.
            </div>
          ) : (
            <div className="space-y-2 mb-3">
              {deadLetters.slice(0, 4).map((dlq: any) => (
                <div
                  key={dlq.deadLetterId}
                  className="flex items-center justify-between p-2.5 rounded bg-slate-900 border border-amber-900/40 text-xs"
                >
                  <div>
                    <div className="font-medium text-amber-300">
                      {dlq.eventType} ({dlq.status})
                    </div>
                    <div className="text-[11px] text-slate-400">{dlq.lastError}</div>
                  </div>
                  {dlq.status === 'QUARANTINED' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleReplayDlq(dlq.deadLetterId)}
                        className="px-2 py-1 rounded bg-indigo-900/70 hover:bg-indigo-800 text-indigo-200 flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Replay
                      </button>
                      <button
                        onClick={() => handleDiscardDlq(dlq.deadLetterId)}
                        className="px-2 py-1 rounded bg-rose-950 hover:bg-rose-900 text-rose-300 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        Discard
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5 mt-2">
            {asyncJobs.slice(0, 4).map((job: any) => (
              <div
                key={job.jobId}
                className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 text-xs"
              >
                <span className="text-slate-300">
                  {job.jobType} • Stage: <strong>{job.payload?.agentId || 'n/a'}</strong>
                </span>
                <span className="text-slate-400">
                  {job.status} (Attempts: {job.attempts}/{job.maxAttempts})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
