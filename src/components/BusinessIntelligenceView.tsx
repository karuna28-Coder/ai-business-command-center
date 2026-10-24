/**
 * BUSINESS INTELLIGENCE, DAG WORKFLOW & STAGE APPROVAL VIEW
 */

import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  Sparkles,
  RefreshCw,
  Eye,
  Activity,
} from 'lucide-react';
import type { AgentId, BusinessPersistentState } from '../types';
import { WORKFLOW_DAG } from '../utils/workflowDag';
import { CommandCenterHealth } from './CommandCenterHealth';
import { ExternalIntegrationsPanel } from './ExternalIntegrationsPanel';
import { ExecutionExperimentLoopPanel } from './ExecutionExperimentLoopPanel';
import { DecisionIntelligencePanel } from './DecisionIntelligencePanel';
import { OperationsControlCenterView } from './OperationsControlCenterView';
import { AutonomousStrategyCenterView } from './AutonomousStrategyCenterView';
import { BusinessAutonomyGrowthView } from './BusinessAutonomyGrowthView';
import { RevenueIntelligenceCenterView } from './RevenueIntelligenceCenterView';
import { CustomerIntelligenceCenterView } from './CustomerIntelligenceCenterView';
import { MarketingSalesIntelligenceCenterView } from './MarketingSalesIntelligenceCenterView';
import { BusinessKnowledgeGraphView } from './BusinessKnowledgeGraphView';
import { BusinessSimulationView } from './BusinessSimulationView';
import { AutopilotCenterView } from './AutopilotCenterView';
import { ExecutiveCenterView } from './ExecutiveCenterView';
import { GovernanceCenterView } from './GovernanceCenterView';
import { UnifiedOperatingSystemView } from './UnifiedOperatingSystemView';
import { AdvancedIntelligenceView } from './AdvancedIntelligenceView';
import { PredictiveIntelligenceView } from './PredictiveIntelligenceView';
import { MultiAgentCollaborationView } from './MultiAgentCollaborationView';

interface Props {
  workspaceId: string;
  state: BusinessPersistentState;
  onExecuteStage: (agentId: AgentId, mode: 'SYNC' | 'QUEUED') => Promise<void>;
  onApproveStage: (agentId: AgentId) => Promise<void>;
  onRejectStage: (agentId: AgentId) => Promise<void>;
  busyAgent: AgentId | null;
}

export const BusinessIntelligenceView: React.FC<Props> = ({
  workspaceId,
  state,
  onExecuteStage,
  onApproveStage,
  onRejectStage,
  busyAgent,
}) => {
  const [selectedAgent, setSelectedAgent] = useState<AgentId>('research');
  const [activeTab, setActiveTab] = useState<
    | 'multi_agent_collaboration'
    | 'predictive_intelligence'
    | 'advanced_intelligence'
    | 'operating_system'
    | 'governance'
    | 'executive_ai'
    | 'autopilot'
    | 'simulation_engine'
    | 'knowledge_graph'
    | 'marketing_intelligence'
    | 'customer_intelligence'
    | 'revenue_intelligence'
    | 'autonomy_growth'
    | 'strategy_engine'
    | 'control_plane'
    | 'workflow'
    | 'operations'
    | 'integrations'
    | 'execution'
    | 'decision'
    | 'observability'
  >('operating_system');

  useEffect(() => {
    // Keep selectedAgent valid
  }, [selectedAgent]);

  const stages = Object.values(WORKFLOW_DAG);
  const currentOutput = state.outputs?.[selectedAgent];
  const currentApproval = state.approvals?.[selectedAgent];

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('multi_agent_collaboration')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'multi_agent_collaboration'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-900/30'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Multi-Agent Collaboration (Phase 4.2)
        </button>
        <button
          onClick={() => setActiveTab('predictive_intelligence')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'predictive_intelligence'
              ? 'bg-gradient-to-r from-indigo-600 to-cyan-600 text-white shadow-lg shadow-indigo-900/30'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Predictive Intelligence (Phase 4.1)
        </button>
        <button
          onClick={() => setActiveTab('advanced_intelligence')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'advanced_intelligence'
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-900/30'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Advanced Intelligence (Phase 4.0)
        </button>
        <button
          onClick={() => setActiveTab('operating_system')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'operating_system'
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-900/30'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          AI Operating System (Phase 3.16 Final)
        </button>
        <button
          onClick={() => setActiveTab('governance')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${activeTab === 'governance' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-slate-200'}`}
        >
          Governance Center (Phase 3.15)
        </button>
        <button
          onClick={() => setActiveTab('executive_ai')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'executive_ai'
              ? 'bg-blue-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Executive AI Center (Phase 3.14)
        </button>
        <button
          onClick={() => setActiveTab('autopilot')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'autopilot'
              ? 'bg-purple-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          AI Business Autopilot (Phase 3.13)
        </button>
        <button
          onClick={() => setActiveTab('simulation_engine')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'simulation_engine'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          What-If Simulator & Scenarios (Phase 3.12)
        </button>
        <button
          onClick={() => setActiveTab('knowledge_graph')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'knowledge_graph'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Business Knowledge Graph (Phase 3.11)
        </button>
        <button
          onClick={() => setActiveTab('marketing_intelligence')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'marketing_intelligence'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Marketing & Sales Intelligence (Phase 3.10)
        </button>
        <button
          onClick={() => setActiveTab('customer_intelligence')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'customer_intelligence'
              ? 'bg-blue-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Customer Intelligence & Retention (Phase 3.9)
        </button>
        <button
          onClick={() => setActiveTab('revenue_intelligence')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'revenue_intelligence'
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Revenue & Financial Intelligence (Phase 3.8)
        </button>
        <button
          onClick={() => setActiveTab('autonomy_growth')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'autonomy_growth'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Autonomy & Continuous Growth Engine (Phase 3.7)
        </button>
        <button
          onClick={() => setActiveTab('strategy_engine')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'strategy_engine'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Autonomous Strategy Engine (Phase 3.6)
        </button>
        <button
          onClick={() => setActiveTab('control_plane')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'control_plane'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Real-Time Operations Control Plane (Phase 3.5)
        </button>
        <button
          onClick={() => setActiveTab('workflow')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'workflow'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          8-Agent DAG Workflow & Approval Gates
        </button>
        <button
          onClick={() => setActiveTab('operations')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'operations'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          CRM Leads, Tasks & Experiments
        </button>
        <button
          onClick={() => setActiveTab('integrations')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'integrations'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Live External Integrations & Data Platform (Phase 3.4)
        </button>
        <button
          onClick={() => setActiveTab('execution')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'execution'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Execution & Experiment Loop (Phase 3.2)
        </button>
        <button
          onClick={() => setActiveTab('decision')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'decision'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Decision Intelligence (Phase 3.3)
        </button>
        <button
          onClick={() => setActiveTab('observability')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
            activeTab === 'observability'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Event Bus, Outbox, SRE & Cluster Health
        </button>
      </div>

      {activeTab === 'multi_agent_collaboration' && (
        <MultiAgentCollaborationView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}
      {activeTab === 'predictive_intelligence' && (
        <PredictiveIntelligenceView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}
      {activeTab === 'advanced_intelligence' && (
        <AdvancedIntelligenceView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}
      {activeTab === 'operating_system' && (
        <UnifiedOperatingSystemView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'governance' && (
        <GovernanceCenterView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'executive_ai' && (
        <ExecutiveCenterView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'autopilot' && (
        <AutopilotCenterView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'simulation_engine' && (
        <BusinessSimulationView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'knowledge_graph' && (
        <BusinessKnowledgeGraphView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'marketing_intelligence' && (
        <MarketingSalesIntelligenceCenterView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'customer_intelligence' && (
        <CustomerIntelligenceCenterView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'revenue_intelligence' && (
        <RevenueIntelligenceCenterView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'autonomy_growth' && (
        <BusinessAutonomyGrowthView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'strategy_engine' && (
        <AutonomousStrategyCenterView
          workspaceId={workspaceId === 'demo' ? 'demo' : 'real'}
        />
      )}

      {activeTab === 'control_plane' && (
        <OperationsControlCenterView workspaceId={workspaceId} userRole="admin" />
      )}

      {activeTab === 'integrations' && (
        <ExternalIntegrationsPanel workspaceId={workspaceId} />
      )}

      {activeTab === 'execution' && (
        <ExecutionExperimentLoopPanel workspaceId={workspaceId} role="admin" />
      )}

      {activeTab === 'decision' && (
        <DecisionIntelligencePanel workspaceId={workspaceId} role="admin" />
      )}

      {activeTab === 'observability' && <CommandCenterHealth workspaceId={workspaceId} />}

      {activeTab === 'operations' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">
              Qualified Leads ({state.leads?.length || 0})
            </h3>
            <div className="space-y-3">
              {(state.leads || []).map((lead) => (
                <div
                  key={lead.id}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                >
                  <div className="flex justify-between font-semibold text-slate-100">
                    <span>{lead.companyName}</span>
                    <span className="text-emerald-400">Score: {lead.score}</span>
                  </div>
                  <div className="text-slate-400 mt-1">
                    {lead.contactName} • {lead.role}
                  </div>
                  <div className="text-slate-500 mt-1">Next: {lead.nextAction}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">
              Execution Tasks ({state.tasks?.length || 0})
            </h3>
            <div className="space-y-3">
              {(state.tasks || []).map((task) => (
                <div
                  key={task.id}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                >
                  <div className="font-semibold text-slate-100">{task.title}</div>
                  <div className="text-slate-400 mt-1">
                    Owner: {task.owner} • Priority: {task.priority.toUpperCase()}
                  </div>
                  <div className="text-indigo-400 mt-1">Impact: {task.kpiImpact}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">
              Growth Experiments ({state.experiments?.length || 0})
            </h3>
            <div className="space-y-3">
              {(state.experiments || []).map((exp) => (
                <div
                  key={exp.id}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                >
                  <div className="font-semibold text-slate-100">{exp.name}</div>
                  <div className="text-slate-400 mt-1">{exp.hypothesis}</div>
                  <div className="text-emerald-400 mt-1">
                    Expected Lift: {exp.expectedLift} ({exp.confidenceScore}% conf.)
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'workflow' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left column: 8-Agent DAG list */}
          <div className="lg:col-span-5 space-y-2.5">
            {stages.map((node) => {
              const approval = state.approvals?.[node.id];
              const hasOutput = Boolean(state.outputs?.[node.id]);
              const isSelected = selectedAgent === node.id;
              const isBusy = busyAgent === node.id;

              return (
                <div
                  key={node.id}
                  onClick={() => setSelectedAgent(node.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition ${
                    isSelected
                      ? 'bg-indigo-950/50 border-indigo-500/80'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-white flex items-center gap-2">
                        <span>{node.label}</span>
                        {approval?.status === 'approved' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        )}
                        {approval?.status === 'pending' && (
                          <Clock className="w-4 h-4 text-amber-400" />
                        )}
                        {(approval?.status === 'rejected' ||
                          approval?.status === 'invalidated') && (
                          <XCircle className="w-4 h-4 text-rose-400" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Deps: {node.dependencies.length ? node.dependencies.join(', ') : 'None (Root)'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void onExecuteStage(node.id, 'SYNC');
                        }}
                        disabled={isBusy}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-medium text-white flex items-center gap-1"
                      >
                        {isBusy ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                        {hasOutput ? 'Re-Run' : 'Run'}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void onExecuteStage(node.id, 'QUEUED');
                        }}
                        disabled={isBusy}
                        title="Enqueue Asynchronous Job"
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200"
                      >
                        Async
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right column: Selected Stage Output & Human Approval Gate */}
          <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  {WORKFLOW_DAG[selectedAgent].label}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Approval Status:{' '}
                  <span className="font-semibold uppercase text-slate-200">
                    {currentApproval?.status || 'not_started'}
                  </span>
                </p>
              </div>

              {currentOutput && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onApproveStage(selectedAgent)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Gate
                  </button>
                  <button
                    onClick={() => onRejectStage(selectedAgent)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              )}
            </div>

            {!currentOutput ? (
              <div className="py-12 text-center text-sm text-slate-400">
                <Eye className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                Stage <strong>{selectedAgent}</strong> has not been executed yet. Click{' '}
                <strong>Run</strong> or <strong>Async</strong> after approving upstream dependencies.
              </div>
            ) : (
              <div className="space-y-4 mt-4 text-xs">
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 font-medium mb-1">Executive Summary</div>
                  <div className="text-slate-100 text-sm">{currentOutput.summary}</div>
                </div>

                {Array.isArray(currentOutput.keyFindings) && (
                  <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-slate-400 font-medium mb-2">Key Validated Findings</div>
                    <ul className="list-disc list-inside space-y-1 text-slate-200">
                      {currentOutput.keyFindings.map((f: string, idx: number) => (
                        <li key={idx}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {Array.isArray(currentOutput.recommendations) && (
                  <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-slate-400 font-medium mb-2">Strategic Recommendations</div>
                    <ul className="list-disc list-inside space-y-1 text-emerald-300">
                      {currentOutput.recommendations.map((r: string, idx: number) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
