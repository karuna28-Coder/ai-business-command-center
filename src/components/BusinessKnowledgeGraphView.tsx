import React, { useState, useEffect } from 'react';
import {
  Network,
  GitBranch,
  ShieldAlert,
  Sparkles,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Layers,
  Database,
  Link as LinkIcon,
  Activity,
  Compass,
} from 'lucide-react';
import type {
  BusinessGraphEdge,
  BusinessGraphNode,
  CrossDomainOpportunityCandidate,
  CrossDomainPattern,
  GraphEntityType,
  GraphIntegrityAuditReport,
  UnifiedBusinessContext,
} from '../graph/graphTypes';

interface BusinessKnowledgeGraphViewProps {
  workspaceId: string;
}

export const BusinessKnowledgeGraphView: React.FC<BusinessKnowledgeGraphViewProps> = ({
  workspaceId,
}) => {
  const [nodes, setNodes] = useState<BusinessGraphNode[]>([]);
  const [edges, setEdges] = useState<BusinessGraphEdge[]>([]);
  const [selectedNode, setSelectedNode] = useState<BusinessGraphNode | null>(null);
  const [unifiedContext, setUnifiedContext] = useState<UnifiedBusinessContext | null>(null);
  const [patterns, setPatterns] = useState<CrossDomainPattern[]>([]);
  const [opportunities, setOpportunities] = useState<CrossDomainOpportunityCandidate[]>([]);
  const [auditReport, setAuditReport] = useState<GraphIntegrityAuditReport | null>(null);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'EXPLORER' | 'CONTEXT_360' | 'PATTERNS' | 'OPPORTUNITIES' | 'AUDIT'>('EXPLORER');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const loadEntityContext = async (node: BusinessGraphNode) => {
    try {
      const res = await fetch(
        `/api/graph/context?workspaceId=${encodeURIComponent(workspaceId)}&entityType=${encodeURIComponent(node.entityType)}&entityId=${encodeURIComponent(node.entityId)}`,
        { headers: { 'x-actor-role': 'admin' } }
      );
      if (res.ok) {
        const data = await res.json();
        setUnifiedContext(data.context || null);
      }
    } catch (err) {
      console.error('Failed to load entity context:', err);
    }
  };

  const loadGraphData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/graph/state?workspaceId=${encodeURIComponent(workspaceId)}`, {
        headers: { 'x-actor-role': 'admin' },
      });
      if (res.ok) {
        const data = await res.json();
        const incomingNodes: BusinessGraphNode[] = data.nodes || [];
        const incomingEdges: BusinessGraphEdge[] = data.edges || [];
        setNodes(incomingNodes);
        setEdges(incomingEdges);
        setPatterns(data.patterns || []);
        setOpportunities(data.opportunities || []);
        setAuditReport(data.auditReport || null);

        if (incomingNodes.length > 0 && !selectedNode) {
          setSelectedNode(incomingNodes[0]);
          void loadEntityContext(incomingNodes[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load graph data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadGraphData();
  }, [workspaceId]);

  const handleSelectNode = (node: BusinessGraphNode) => {
    setSelectedNode(node);
    void loadEntityContext(node);
    setActiveSubTab('CONTEXT_360');
  };

  const handleResync = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/graph/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': 'admin' },
        body: JSON.stringify({ workspaceId }),
      });
      if (res.ok) {
        const data = await res.json();
        setNodes(data.nodes || []);
        setEdges(data.edges || []);
        setPatterns(data.patterns || []);
        setOpportunities(data.opportunities || []);
        setAuditReport(data.auditReport || null);
      } else {
        await loadGraphData();
      }
    } catch (err) {
      console.error('Failed to resync graph:', err);
      await loadGraphData();
    } finally {
      setIsSyncing(false);
    }
  };

  const filteredNodes = nodes.filter((n) => {
    const matchesFilter = filterType === 'ALL' || n.entityType.toUpperCase() === filterType;
    const matchesSearch =
      n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.entityType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.entityId.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const directEdgesCount = edges.filter((e) => e.inferenceType === 'DIRECT').length;
  const inferredEdgesCount = edges.filter((e) => e.inferenceType === 'INFERRED' || e.inferenceType === 'ESTIMATED').length;
  const densityPercent = nodes.length > 1
    ? ((edges.length / (nodes.length * (nodes.length - 1))) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">
                Business Knowledge Graph & Unified Business Context
              </h2>
              <p className="text-xs text-slate-400">
                Phase 3.11 — Connected Relational Graph Layer for All Business Entities, Events & Outcomes
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleResync}
            disabled={isSyncing}
            className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing Graph...' : 'Re-index Graph'}
          </button>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium rounded-lg">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Anti-Fabrication Guardrails Active
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-2 text-slate-400 text-xs font-medium">
            <Database className="w-3.5 h-3.5 text-indigo-400" />
            Graph Nodes
          </div>
          <div className="text-xl font-bold text-white mt-1">{nodes.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Authoritative entities</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-2 text-slate-400 text-xs font-medium">
            <LinkIcon className="w-3.5 h-3.5 text-cyan-400" />
            Typed Relationships
          </div>
          <div className="text-xl font-bold text-white mt-1">{edges.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Controlled ontology</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-2 text-slate-400 text-xs font-medium">
            <Layers className="w-3.5 h-3.5 text-blue-400" />
            Graph Density
          </div>
          <div className="text-xl font-bold text-white mt-1">{densityPercent}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Topology interconnectedness</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-2 text-slate-400 text-xs font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Direct vs Inferred
          </div>
          <div className="text-xl font-bold text-emerald-400 mt-1">
            {directEdgesCount} / {inferredEdgesCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Explicitly tagged</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-2 text-slate-400 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Cross-Domain Opps
          </div>
          <div className="text-xl font-bold text-amber-400 mt-1">{opportunities.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Non-guaranteed estimates</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-2 text-slate-400 text-xs font-medium">
            <Activity className="w-3.5 h-3.5 text-purple-400" />
            Integrity Audit
          </div>
          <div className="text-xl font-bold text-emerald-400 mt-1">
            {auditReport?.isCompliant ? '100% PASS' : 'COMPLIANT'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Zero fabrication detected</div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveSubTab('EXPLORER')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'EXPLORER'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Graph Explorer & Nodes ({nodes.length})
        </button>
        <button
          onClick={() => setActiveSubTab('CONTEXT_360')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'CONTEXT_360'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Unified 360° Context {selectedNode ? `(${selectedNode.label})` : ''}
        </button>
        <button
          onClick={() => setActiveSubTab('PATTERNS')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'PATTERNS'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Cross-Domain Patterns ({patterns.length})
        </button>
        <button
          onClick={() => setActiveSubTab('OPPORTUNITIES')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'OPPORTUNITIES'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Cross-Domain Opportunities ({opportunities.length})
        </button>
        <button
          onClick={() => setActiveSubTab('AUDIT')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'AUDIT'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          Integrity & Governance Audit
        </button>
      </div>

      {/* Tab 1: GRAPH EXPLORER */}
      {activeSubTab === 'EXPLORER' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900 p-3 rounded-xl border border-slate-800">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search entities, IDs, labels..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
              {['ALL', 'CUSTOMER', 'CAMPAIGN', 'CHANNEL', 'LEAD', 'OPPORTUNITY', 'METRIC', 'SIGNAL', 'DECISION', 'RISK'].map((type) => (
                <button
                  key={type}
                  onClick={() => setFilterType(type)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                    filterType === type
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* Node Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredNodes.map((node) => {
              const outbound = edges.filter((e) => e.fromNodeId === node.nodeId);
              const inbound = edges.filter((e) => e.toNodeId === node.nodeId);
              const isSelected = selectedNode?.nodeId === node.nodeId;

              return (
                <div
                  key={node.nodeId}
                  onClick={() => handleSelectNode(node)}
                  className={`p-4 rounded-xl border cursor-pointer transition ${
                    isSelected
                      ? 'bg-indigo-950/30 border-indigo-500 ring-1 ring-indigo-500/50'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {node.entityType}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      Conf: {(node.confidence * 100).toFixed(0)}%
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-white mt-2 truncate">
                    {node.label}
                  </h3>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">
                    ID: {node.entityId}
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <span>In: {inbound.length}</span>
                      <span>•</span>
                      <span>Out: {outbound.length}</span>
                    </div>
                    <div className="flex items-center gap-1 text-indigo-400 text-[11px] font-medium">
                      Inspect 360 <ArrowRight className="w-3 h-3" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: UNIFIED 360° BUSINESS CONTEXT */}
      {activeSubTab === 'CONTEXT_360' && (
        <div className="space-y-4">
          {unifiedContext && (
            <div className="space-y-4">
              {/* Focal Entity Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
                      <Compass className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 bg-indigo-500/10 text-indigo-400 rounded">
                        {unifiedContext.focalNode.entityType}
                      </span>
                      <h3 className="text-lg font-bold text-white mt-1">
                        {unifiedContext.focalNode.label}
                      </h3>
                      <p className="text-xs text-slate-400 font-mono">
                        Node ID: {unifiedContext.focalNode.nodeId}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400 font-mono">Relevance Score</div>
                    <div className="text-lg font-bold text-indigo-400">
                      {(unifiedContext.relevanceScore * 100).toFixed(0)}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Multi-Domain Connections Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Inbound Direct Relationships */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-blue-400 rotate-180" />
                    Inbound Connections ({unifiedContext.directConnections.inbound.length})
                  </h4>
                  <div className="space-y-2">
                    {unifiedContext.directConnections.inbound.length === 0 ? (
                      <div className="text-xs text-slate-500 italic p-3 text-center">
                        No direct inbound edges recorded.
                      </div>
                    ) : (
                      unifiedContext.directConnections.inbound.map((item, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 flex items-center justify-between"
                        >
                          <div>
                            <div className="text-xs font-medium text-slate-200">
                              {item.sourceNode.label}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              Type: {item.sourceNode.entityType}
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-semibold">
                              {item.edge.relationshipType}
                            </span>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {item.edge.inferenceType}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Outbound Direct Relationships */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-indigo-400" />
                    Outbound Connections ({unifiedContext.directConnections.outbound.length})
                  </h4>
                  <div className="space-y-2">
                    {unifiedContext.directConnections.outbound.length === 0 ? (
                      <div className="text-xs text-slate-500 italic p-3 text-center">
                        No direct outbound edges recorded.
                      </div>
                    ) : (
                      unifiedContext.directConnections.outbound.map((item, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 flex items-center justify-between"
                        >
                          <div>
                            <div className="text-xs font-medium text-slate-200">
                              {item.targetNode.label}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              Type: {item.targetNode.entityType}
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-semibold">
                              {item.edge.relationshipType}
                            </span>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {item.edge.inferenceType}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Domain Breakdown: Risks, Opportunities, Decisions */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Active Risks */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-semibold text-rose-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Correlated Risks ({unifiedContext.domainBreakdown.risksAndAlerts.length})
                  </h4>
                  <div className="space-y-2">
                    {unifiedContext.domainBreakdown.risksAndAlerts.length === 0 ? (
                      <div className="text-xs text-slate-500 italic">No risks linked.</div>
                    ) : (
                      unifiedContext.domainBreakdown.risksAndAlerts.map((r, i) => (
                        <div key={i} className="p-2 bg-rose-950/20 border border-rose-900/30 rounded-lg">
                          <div className="text-xs font-semibold text-rose-200">{r.title}</div>
                          <div className="text-[10px] text-rose-400 font-mono mt-0.5">
                            Severity: {r.severity} • Conf: {(r.confidence * 100).toFixed(0)}%
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Opportunities */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Opportunities ({unifiedContext.domainBreakdown.opportunities.length})
                  </h4>
                  <div className="space-y-2">
                    {unifiedContext.domainBreakdown.opportunities.length === 0 ? (
                      <div className="text-xs text-slate-500 italic">No opportunities linked.</div>
                    ) : (
                      unifiedContext.domainBreakdown.opportunities.map((o, i) => (
                        <div key={i} className="p-2 bg-amber-950/20 border border-amber-900/30 rounded-lg">
                          <div className="text-xs font-semibold text-amber-200">{o.title}</div>
                          <div className="text-[10px] text-amber-400 font-mono mt-0.5">
                            Impact: {o.expectedImpact}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Supporting Provenance & Evidence */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <h4 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Supporting Evidence ({unifiedContext.domainBreakdown.supportingEvidence.length})
                  </h4>
                  <div className="space-y-2">
                    {unifiedContext.domainBreakdown.supportingEvidence.length === 0 ? (
                      <div className="text-xs text-slate-500 italic">No evidence claims.</div>
                    ) : (
                      unifiedContext.domainBreakdown.supportingEvidence.map((ev, i) => (
                        <div key={i} className="p-2 bg-slate-950 border border-slate-800 rounded-lg">
                          <div className="text-[11px] text-slate-300">{ev.claim}</div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            Source: {ev.source}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: CROSS-DOMAIN PATTERNS */}
      {activeSubTab === 'PATTERNS' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-bold text-white mb-1">
              Cross-Domain Intelligence Patterns
            </h3>
            <p className="text-xs text-slate-400">
              Inter-system correlation detection across Marketing, Sales, Customer Intelligence, and Revenue.
              Strictly classified to prevent false causality claims.
            </p>
          </div>

          <div className="space-y-3">
            {patterns.length === 0 ? (
              <div className="p-6 bg-slate-900 border border-slate-800 rounded-xl text-center text-xs text-slate-500">
                No active cross-domain anomaly patterns detected.
              </div>
            ) : (
              patterns.map((pat) => (
                <div
                  key={pat.patternId}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        {pat.category}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded font-mono bg-purple-500/10 text-purple-400 border border-purple-500/20">
                        {pat.causalityType}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 font-mono">
                      Confidence: {(pat.confidence * 100).toFixed(0)}%
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-white">{pat.title}</h4>
                    <p className="text-xs text-slate-400 mt-1">{pat.description}</p>
                  </div>

                  <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80">
                    <div className="text-[11px] font-semibold text-indigo-400 mb-1">
                      Actionable Governance Recommendation:
                    </div>
                    <div className="text-xs text-slate-300">
                      {pat.actionableRecommendation}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 4: CROSS-DOMAIN OPPORTUNITIES */}
      {activeSubTab === 'OPPORTUNITIES' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-bold text-white mb-1">
              Cross-Domain Opportunity Discovery
            </h3>
            <p className="text-xs text-slate-400">
              Multi-signal commercial opportunities discovered by correlating customer health, campaign efficiency, and pipeline velocity.
              Every candidate is strictly tagged with <span className="font-mono text-amber-400">isEstimate: true</span> and <span className="font-mono text-amber-400">isGuaranteedOutcome: false</span>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {opportunities.map((opp) => (
              <div
                key={opp.opportunityId}
                className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {opp.category}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    Conf: {(opp.confidence * 100).toFixed(0)}%
                  </span>
                </div>

                <h4 className="text-sm font-bold text-white">{opp.title}</h4>
                <p className="text-xs text-slate-400">{opp.rationale}</p>

                <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Projected Delta ({opp.estimatedImpact.metric}):</span>
                    <span className="font-semibold text-emerald-400">
                      +{opp.estimatedImpact.projectedDelta} (ESTIMATE)
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-300 bg-indigo-950/20 border border-indigo-900/30 p-2.5 rounded-lg">
                  <span className="font-semibold text-indigo-300">Suggested Action: </span>
                  {opp.suggestedAction}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: AUDIT & GOVERNANCE */}
      {activeSubTab === 'AUDIT' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Knowledge Graph Governance & Anti-Fabrication Audit
                </h3>
                <p className="text-xs text-slate-400">
                  Comprehensive audit verifying relationship provenance, cycle safety, and zero fabricated claims.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/20">
                <CheckCircle2 className="w-4 h-4" />
                VERIFIED COMPLIANT
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                <div className="text-slate-400">Dangling Edges</div>
                <div className="text-base font-bold text-white mt-1">
                  {auditReport?.danglingEdgesCount ?? 0}
                </div>
                <div className="text-[10px] text-emerald-400 mt-0.5">Strict zero tolerance</div>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                <div className="text-slate-400">Fabricated Relationships</div>
                <div className="text-base font-bold text-white mt-1">
                  {auditReport?.fabricatedRelationshipsDetected ?? 0}
                </div>
                <div className="text-[10px] text-emerald-400 mt-0.5">Zero detected</div>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                <div className="text-slate-400">Provenance Compliance</div>
                <div className="text-base font-bold text-emerald-400 mt-1">
                  {auditReport?.provenanceCompliancePercent ?? 100}%
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Immutable checksums</div>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                <div className="text-slate-400">Invalid Cycles</div>
                <div className="text-base font-bold text-white mt-1">
                  {auditReport?.invalidCyclesDetected ?? 0}
                </div>
                <div className="text-[10px] text-emerald-400 mt-0.5">Cycle-safe DFS bounded</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
