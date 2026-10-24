/**
 * STAGE 2.12 & 2.13 — ZOD VALIDATION SCHEMAS FOR PRODUCTION DATA LAYER
 */

import { z } from 'zod';
import { ApiAgentIdSchema as CanonicalAgentIdSchema } from '../utils/apiValidation';

export const WorkspaceRoleSchema = z.enum(['owner', 'admin', 'operator', 'viewer']);
export const WorkspaceTypeSchema = z.enum(['real', 'demo', 'demo_eval_sandbox']);

export const PaginationParamsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
  cursor: z.string().max(256).optional(),
});

export const AuthenticatedPrincipalSchema = z.object({
  userId: z.string().min(1).max(128),
  email: z.string().min(3).max(256),
  role: WorkspaceRoleSchema,
  workspaceId: z.string().min(1).max(128),
  isDemoMode: z.boolean(),
  isEvaluationSandbox: z.boolean(),
  authenticatedAt: z.string().min(1),
  rolesByWorkspace: z.record(z.string(), WorkspaceRoleSchema).optional(),
});

export type AuthenticatedPrincipal = z.infer<typeof AuthenticatedPrincipalSchema>;

export const StageApprovalTransactionRequestSchema = z.object({
  workspaceId: z.string().min(1).max(128),
  workflowId: z.string().min(1).max(128).optional(),
  stage: CanonicalAgentIdSchema,
  status: z.enum(['pending', 'approved', 'rejected', 'needs_revision']),
  notes: z.string().max(2000).optional(),
  expectedApprovalVersion: z.number().int().min(0).optional(),
  expectedStateVersion: z.number().int().min(0).optional(),
  idempotencyKey: z.string().min(1).max(256).optional(),
});

export const DatabaseRetentionPolicySchema = z.object({
  maxObservabilityTracesPerWorkspace: z.number().int().min(5).max(10000).default(200),
  maxRecoveryEventsPerWorkspace: z.number().int().min(5).max(10000).default(250),
  maxAuditEventsPerWorkspace: z.number().int().min(10).max(50000).default(500),
  maxEvaluationRuns: z.number().int().min(5).max(5000).default(100),
  maxCompletedWorkflowsPerWorkspace: z.number().int().min(5).max(5000).default(50),
  pruneExpiredMemories: z.boolean().default(true),
});

export const WorkspaceExportPackageSchema = z.object({
  exportVersion: z.number().int().min(1),
  exportedAt: z.string().min(1),
  exportedByUserId: z.string().min(1),
  checksumSha256: z.string().min(16),
  workspace: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    workspaceType: WorkspaceTypeSchema,
    ownerUserId: z.string().min(1),
    isDemo: z.boolean(),
    version: z.number().int().min(1),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  }),
  businessState: z.any().nullable(),
  workflows: z.array(z.any()),
  approvals: z.array(z.any()),
  leads: z.array(z.any()),
  tasks: z.array(z.any()),
  experiments: z.array(z.any()),
  decisions: z.array(z.any()),
  memories: z.array(z.any()),
  ragDocuments: z.array(z.any()),
});
