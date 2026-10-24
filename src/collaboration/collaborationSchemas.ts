/**
 * PHASE 4.2 — ADVANCED MULTI-AGENT COLLABORATION SCHEMAS
 * Zod validation schemas for sessions, parallel DAG execution,
 * handoffs, conflict resolution, and Auditor validation.
 */

import { z } from 'zod';

export const CreateCollaborationSessionSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  goal: z.string().min(5),
  protocol: z
    .enum([
      'SEQUENTIAL',
      'PARALLEL_FANOUT',
      'CONSENSUS',
      'PEER_REVIEW',
      'COMPETITIVE_DEBATE',
      'HIERARCHICAL',
    ])
    .optional()
    .default('PARALLEL_FANOUT'),
  maxParallelWorkers: z.number().int().min(1).max(8).optional().default(4),
  budgetLimitUsd: z.number().nonnegative().optional().default(1500),
});

export const QueryCollaborationSessionsSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  status: z
    .enum([
      'INITIALIZING',
      'DECOMPOSED',
      'EXECUTING',
      'RESOLVING_CONFLICTS',
      'AUDITOR_REVIEW',
      'COMPLETED',
      'FAILED',
    ])
    .optional(),
  limit: z.number().int().min(1).max(50).optional().default(10),
});

export const ExecuteHandoffSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  sessionId: z.string().min(5),
  fromAgent: z.enum([
    'research',
    'product',
    'leads',
    'content',
    'ads',
    'sales',
    'operations',
    'auditor',
  ]),
  toAgent: z.enum([
    'research',
    'product',
    'leads',
    'content',
    'ads',
    'sales',
    'operations',
    'auditor',
  ]),
  subtaskId: z.string().min(3),
  acceptanceCriteria: z.array(z.string()).min(1),
  payload: z.record(z.unknown()),
});

export const ResolveConflictSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  sessionId: z.string().min(5),
  topic: z.string().min(3),
  agentA: z.enum([
    'research',
    'product',
    'leads',
    'content',
    'ads',
    'sales',
    'operations',
    'auditor',
  ]),
  claimA: z.string().min(3),
  confidenceA: z.number().min(0).max(1),
  agentB: z.enum([
    'research',
    'product',
    'leads',
    'content',
    'ads',
    'sales',
    'operations',
    'auditor',
  ]),
  claimB: z.string().min(3),
  confidenceB: z.number().min(0).max(1),
  resolutionStrategy: z
    .enum([
      'CONSENSUS_WEIGHTED',
      'AUDITOR_OVERRIDE',
      'HIGHEST_CONFIDENCE',
      'EXECUTIVE_ESCALATION',
    ])
    .optional()
    .default('CONSENSUS_WEIGHTED'),
});

export const AuditSessionSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  sessionId: z.string().min(5),
});
