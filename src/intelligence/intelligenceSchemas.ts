/**
 * PHASE 4.0 — ADVANCED AI INTELLIGENCE SCHEMAS
 * Zod validation schemas for all Phase 4.0 intelligence inputs, outputs, and API payloads.
 */

import { z } from 'zod';

export const DecomposeTaskSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  rootGoal: z.string().min(5),
  focusDomain: z.enum(['revenue', 'customer', 'marketing', 'operations', 'strategy', 'cross_domain']).optional(),
  maxSubtasks: z.number().int().min(1).max(20).optional().default(6),
});

export const CoordinateAgentsSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  conversationId: z.string().optional(),
  senderAgentId: z.enum(['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor']),
  recipientAgentId: z.enum(['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor', 'all']),
  intent: z.enum([
    'INFORM',
    'REQUEST_ANALYSIS',
    'PROPOSE_CROSS_DOMAIN_ACTION',
    'CHALLENGE_HYPOTHESIS',
    'CONFIRM_ALIGNMENT',
    'ESCALATE_TO_HUMAN',
  ]),
  topic: z.string().min(3),
  payload: z.record(z.unknown()).default({}),
  confidence: z.number().min(0).max(1).optional().default(0.95),
  sharedContextRef: z.string().optional(),
});

export const SelectDynamicAgentSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  taskDescription: z.string().min(5),
  taskCategory: z.string().optional().default('general_analysis'),
  requiredCapabilities: z.array(z.string()).min(1),
});

export const SharedReasoningContextSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  topic: z.string().min(3),
  seedEntityIds: z.array(z.string()).optional(),
  hypothesis: z
    .object({
      statement: z.string().min(5),
      domain: z.string(),
      supportingEvidence: z.array(z.string()).optional(),
    })
    .optional(),
});

export const CrossDomainReasoningSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  query: z.string().min(5),
  involvedDomains: z
    .array(z.enum(['revenue', 'customer', 'marketing', 'operations', 'strategy']))
    .optional(),
});

export const UncertaintyPropagationSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  baseVariables: z.record(
    z.object({
      value: z.number(),
      uncertaintyPct: z.number().min(0).max(100),
    })
  ),
  causalCouplings: z
    .array(
      z.object({
        from: z.string(),
        to: z.string(),
        transmissionRate: z.number(),
      })
    )
    .optional(),
});

export const RouteWorkflowSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  businessObjective: z.string().min(5),
  maxDurationMs: z.number().optional(),
  maxCostUsd: z.number().optional(),
});

export const AdaptiveToolSelectionSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  agentId: z.enum(['research', 'product', 'leads', 'content', 'ads', 'sales', 'operations', 'auditor']),
  objective: z.string().min(3),
  candidateTools: z.array(z.string()).optional(),
});

export const SelfImprovementSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  cycleNumber: z.number().int().min(1).optional(),
});

export const IntelligenceRecoverySchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  failedAgentOrTask: z.string().min(2),
  failureReason: z.string().min(3),
  preferredMitigation: z.enum(['RE_ROUTE', 'DECOMPOSE_FURTHER', 'ESCALATE_HUMAN', 'FALLBACK_AGENT']).optional(),
});

export const CollaborativeCycleSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  goal: z.string().min(5),
});
