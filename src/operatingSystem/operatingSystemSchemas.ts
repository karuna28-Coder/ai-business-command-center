/**
 * PHASE 3.16 — FINAL AI BUSINESS OPERATING SYSTEM SCHEMAS
 * Strict Zod Validation Schemas
 */

import { z } from 'zod';
import { OPERATING_SYSTEM_STAGES } from './operatingSystemTypes';

export const OperatingSystemStageSchema = z.enum([
  'LIVE_DATA',
  'NORMALIZATION',
  'SIGNALS',
  'INTELLIGENCE',
  'KNOWLEDGE_GRAPH',
  'DECISIONS',
  'STRATEGY',
  'SIMULATION',
  'AUTOPILOT',
  'GOVERNANCE',
  'EXECUTION',
  'MEASUREMENT',
  'LEARNING',
  'OPTIMIZATION',
  'CONTINUOUS_GROWTH',
]);

export const RunOperatingSystemCycleSchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  startStage: OperatingSystemStageSchema.optional().default('LIVE_DATA'),
  endStage: OperatingSystemStageSchema.optional().default('CONTINUOUS_GROWTH'),
  autoApprovePermitted: z.boolean().optional().default(false),
  options: z.record(z.unknown()).optional(),
});

export const CrossSystemRecoverySchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  failedSubsystem: z.string().min(1),
  errorDetails: z.string().optional(),
  resetCircuitBreakers: z.boolean().optional().default(true),
  clearEmergencyStop: z.boolean().optional().default(false),
});

export const OperatingSystemCopilotQuerySchema = z.object({
  workspaceId: z.string().min(1).default('real'),
  question: z.string().min(1),
  focusDomain: z.string().optional(),
});
