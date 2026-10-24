/**
 * CLIENT API & WORKFLOW SERVICE
 */

import type { AgentId, BusinessPersistentState } from '../types';

export async function fetchWorkspaceState(workspaceId = 'real'): Promise<{
  workspaceId: string;
  state: BusinessPersistentState;
  version: number;
}> {
  const res = await fetch(`/api/state?workspaceId=${encodeURIComponent(workspaceId)}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch workspace state: ${res.status}`);
  }
  return res.json();
}

export async function executeWorkflowStageApi(params: {
  workspaceId?: string;
  agentId: AgentId;
  executionMode?: 'SYNC' | 'QUEUED' | 'BACKGROUND';
  customInstruction?: string;
}) {
  const res = await fetch('/api/workflows/async/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
    body: JSON.stringify({
      workspaceId: params.workspaceId || 'real',
      agentId: params.agentId,
      executionMode: params.executionMode || 'SYNC',
      customInstruction: params.customInstruction,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Execution failed (${res.status})`);
  }
  return data;
}

export async function approveWorkflowStageApi(params: {
  workspaceId?: string;
  agentId: AgentId;
  notes?: string;
}) {
  const res = await fetch('/api/workflows/approve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
    body: JSON.stringify({
      workspaceId: params.workspaceId || 'real',
      agentId: params.agentId,
      notes: params.notes,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Approval failed (${res.status})`);
  }
  return data;
}

export async function rejectWorkflowStageApi(params: {
  workspaceId?: string;
  agentId: AgentId;
  reason: string;
}) {
  const res = await fetch('/api/workflows/reject', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
    body: JSON.stringify({
      workspaceId: params.workspaceId || 'real',
      agentId: params.agentId,
      reason: params.reason,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Rejection failed (${res.status})`);
  }
  return data;
}
