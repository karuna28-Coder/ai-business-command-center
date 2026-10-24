/**
 * 8-AGENT WORKFLOW DAG DEFINITIONS & TOPOLOGY CONSTANTS
 * Separated from agentOrchestrator.ts to allow browser UI components to import
 * DAG definitions without bundling server-side engines or crypto.
 */

import type { AgentId } from '../types';

export interface WorkflowNodeDefinition {
  id: AgentId;
  label: string;
  dependencies: AgentId[];
  tools: string[];
}

export const WORKFLOW_DAG: Record<AgentId, WorkflowNodeDefinition> = {
  research: {
    id: 'research',
    label: 'Market & ICP Research',
    dependencies: [],
    tools: ['market_sizing_benchmark'],
  },
  product: {
    id: 'product',
    label: 'Product & Pricing Strategy',
    dependencies: ['research'],
    tools: ['calculate_unit_economics'],
  },
  leads: {
    id: 'leads',
    label: 'B2B Lead Intelligence',
    dependencies: ['product'],
    tools: ['score_icp_intent'],
  },
  content: {
    id: 'content',
    label: 'Content & Authority Engine',
    dependencies: ['product'],
    tools: ['market_sizing_benchmark'],
  },
  ads: {
    id: 'ads',
    label: 'Paid Demand & ABM',
    dependencies: ['product'],
    tools: ['calculate_unit_economics'],
  },
  sales: {
    id: 'sales',
    label: 'Sales Playbook & Closing',
    dependencies: ['leads', 'content', 'ads'],
    tools: ['score_icp_intent'],
  },
  operations: {
    id: 'operations',
    label: 'RevOps & Delivery Systems',
    dependencies: ['sales'],
    tools: ['calculate_unit_economics'],
  },
  auditor: {
    id: 'auditor',
    label: 'Executive Risk & ROI Auditor',
    dependencies: ['operations'],
    tools: ['calculate_unit_economics'],
  },
};
