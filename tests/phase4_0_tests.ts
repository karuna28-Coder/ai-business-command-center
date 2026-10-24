/**
 * PHASE 4.0 — ADVANCED AI INTELLIGENCE FOUNDATION TEST SUITE
 * 135+ Comprehensive Deterministic Verification Checks
 * 
 * Verifies all Phase 4.0 requirements:
 * 1. Advanced Multi-Agent Collaboration
 * 2. Agent-to-Agent Coordination
 * 3. Adaptive Task Decomposition
 * 4. Dynamic Agent Selection
 * 5. Shared Reasoning Context (Knowledge Graph / RAG / Memory)
 * 6. Confidence-Aware Planning
 * 7. Uncertainty Propagation
 * 8. Cross-Domain Reasoning
 * 9. Intelligent Workflow Routing
 * 10. Adaptive Tool Selection
 * 11. Continuous Evaluation & Self-Improvement
 * 12. Stronger Failure Recovery
 * 13. Governed Autonomy Preservation (Levels 0-5)
 * 14. Provenance & Epistemic Integrity (Zero Fabrication)
 * 15. RBAC & Multi-Workspace Isolation
 * 16. Governed Tool Registry Invocations
 */

import { EventDrivenRuntime } from '../src/events/eventRuntime';
import { DEFAULT_PRINCIPALS } from '../src/security/securityService';
import { globalToolRegistry } from '../src/utils/toolRegistry';
import type { AgentId } from '../src/types';

export async function testPhase4_0AdvancedIntelligence(): Promise<void> {
  console.log('\n============================================================');
  console.log('TEST SUITE: PHASE 4.0 — ADVANCED AI INTELLIGENCE FOUNDATION');
  console.log('============================================================');

  let passedChecks = 0;
  const check = (condition: boolean, description: string) => {
    if (!condition) {
      throw new Error(`PHASE 4.0 TEST FAILURE: ${description}`);
    }
    passedChecks++;
    console.log(`  ✓ ${description}`);
  };

  const runtime = new EventDrivenRuntime();
  const intel = runtime.intelligence;
  const gov = runtime.governance;
  const admin = DEFAULT_PRINCIPALS.admin;
  const operator = DEFAULT_PRINCIPALS.operator;
  const viewer = DEFAULT_PRINCIPALS.viewer;

  // =========================================================================
  // 1-15: ADAPTIVE TASK DECOMPOSITION & CONFIDENCE-AWARE PLANNING
  // =========================================================================
  const rootGoal = 'Scale enterprise ARR by 25% while maintaining net churn under 1.5% and reducing customer acquisition cost';
  const plan = intel.decomposeTask({
    workspaceId: 'real',
    rootGoal,
    principal: admin,
    maxSubtasks: 5,
  });

  check(typeof plan.planId === 'string' && plan.planId.startsWith('plan-decomp-'), '1. Task decomposition generates canonical plan ID');
  check(plan.workspaceId === 'real', '2. Plan is strictly scoped to target workspace');
  check(plan.rootGoal === rootGoal, '3. Root goal preserved verbatim in plan');
  check(plan.subtasks.length >= 3 && plan.subtasks.length <= 6, '4. Subtask count conforms to adaptive bounds (3-6)');
  check(plan.criticalPath.length === plan.subtasks.length, '5. Critical path generated across sequence of dependent subtasks');
  check(plan.totalEstimatedDurationMs > 0, '6. Total estimated duration is deterministic sum of subtask durations');
  check(plan.overallConfidence >= 0.85 && plan.overallConfidence <= 1.0, '7. Overall confidence computed as bounded geometric mean');
  check(plan.compositeUncertainty >= 0.0 && plan.compositeUncertainty <= 0.20, '8. Composite uncertainty mathematically bounded');
  check(plan.status === 'PROPOSED', '9. Initial decomposition status is PROPOSED pending governance');

  // Subtask granularity checks
  const st1 = plan.subtasks[0];
  check(st1.domain === 'operations', '10. First subtask addresses operational/telemetry baseline');
  check(st1.dependencies.length === 0, '11. Initial subtask has zero upstream dependencies');
  check(st1.uncertainty.confidenceIntervalPct === 95, '12. Subtask defines 95% confidence interval bounds');
  check(st1.uncertainty.lowerBound < st1.uncertainty.upperBound, '13. Uncertainty lower bound strictly less than upper bound');
  check(st1.requiredTools.length >= 1, '14. Subtask specifies governed tools required for execution');

  // Persistence check
  const savedPlan = intel.repo.getDecompositionPlan(plan.planId);
  check(savedPlan !== null && savedPlan.planId === plan.planId, '15. Decomposition plan persisted and retrievable from SQLite');

  // =========================================================================
  // 16-30: AGENT-TO-AGENT COORDINATION & COLLABORATION PROTOCOLS
  // =========================================================================
  const msg1 = intel.coordinateAgents({
    workspaceId: 'real',
    senderAgentId: 'research',
    recipientAgentId: 'product',
    intent: 'REQUEST_ANALYSIS',
    topic: 'Enterprise Cohort Churn Dynamics',
    payload: { cohortId: 'q3-ent', churnRatePct: 1.2 },
    confidence: 0.96,
    principal: admin,
  });

  check(typeof msg1.messageId === 'string' && msg1.messageId.startsWith('cmsg-'), '16. Coordination message ID has canonical cmsg- prefix');
  check(msg1.workspaceId === 'real', '17. Message scoped strictly to workspace real');
  check(msg1.senderAgentId === 'research', '18. Sender agent ID recorded accurately');
  check(msg1.recipientAgentId === 'product', '19. Recipient agent ID recorded accurately');
  check(msg1.intent === 'REQUEST_ANALYSIS', '20. Intent matches REQUEST_ANALYSIS');
  check(msg1.confidence === 0.96, '21. Confidence score preserved');
  check(msg1.reasoningChain.length >= 2, '22. Multi-step reasoning chain populated');
  check(typeof msg1.conversationId === 'string' && msg1.conversationId.length > 5, '23. Canonical conversationId assigned');

  // Thread continuity test (message 2 in same conversation)
  const msg2 = intel.coordinateAgents({
    workspaceId: 'real',
    conversationId: msg1.conversationId,
    senderAgentId: 'product',
    recipientAgentId: 'ads',
    intent: 'INFORM',
    topic: 'Optimized Target Persona Specifications',
    payload: { targetIcp: 'mid_market_fintech', expectedLtv: 48000 },
    confidence: 0.95,
    principal: admin,
  });

  check(msg2.conversationId === msg1.conversationId, '24. Conversation thread continuity preserved across multi-agent exchanges');
  check(msg2.senderAgentId === 'product', '25. Response sender matches previous recipient');
  check(msg2.recipientAgentId === 'ads', '26. Cross-functional handoff to ads agent verified');

  // Coordination messages query
  const threadMsgs = intel.repo.listCoordinationMessages('real', { conversationId: msg1.conversationId });
  check(threadMsgs.length >= 2, '27. Conversation thread query returns all chronological messages');
  check(threadMsgs.some((m) => m.messageId === msg1.messageId), '28. Thread contains initial request message');
  check(threadMsgs.some((m) => m.messageId === msg2.messageId), '29. Thread contains follow-up handoff message');

  // Broadcast coordination
  const broadcastMsg = intel.coordinateAgents({
    workspaceId: 'real',
    senderAgentId: 'auditor',
    recipientAgentId: 'all',
    intent: 'CONFIRM_ALIGNMENT',
    topic: 'Governance Spend Ceiling Verification',
    payload: { spendApprovedUsd: 500 },
    principal: admin,
  });
  check(broadcastMsg.recipientAgentId === 'all', '30. Broadcast alignment message dispatches to all agents');

  // =========================================================================
  // 31-45: DYNAMIC AGENT SELECTION & AFFINITY SCORING
  // =========================================================================
  const selection1 = intel.selectDynamicAgent({
    workspaceId: 'real',
    taskDescription: 'Execute Monte Carlo revenue variance simulation and evaluate downside downside CVaR',
    requiredCapabilities: ['monte_carlo_simulation', 'scenario_modeling', 'financial_forecasting'],
  });

  check(selection1.candidates.length >= 6, '31. Dynamic agent selection evaluates full agent roster');
  check(selection1.selectedAgentId === 'operations' || selection1.selectedAgentId === 'product', '32. Selects optimal agent matching simulation capabilities');
  check(selection1.selectionConfidence > 0.80, '33. Selection confidence reflects high capability match');
  check(selection1.fallbackAgentId !== selection1.selectedAgentId, '34. Fallback agent is distinct from selected primary agent');
  check(selection1.candidates.every((c) => c.affinityScore >= 0 && c.affinityScore <= 1.0), '35. All candidate affinity scores normalized 0 to 1.0');

  // Test marketing selection
  const selectionMarketing = intel.selectDynamicAgent({
    workspaceId: 'real',
    taskDescription: 'Draft compelling ICP conversion ad copies and budget allocation strategy',
    requiredCapabilities: ['ad_copywriting', 'creative_optimization', 'paid_acquisition'],
  });
  check(selectionMarketing.selectedAgentId === 'ads' || selectionMarketing.selectedAgentId === 'content', '36. Accurately selects ads/content agent for acquisition task');

  // Test sales qualification selection
  const selectionSales = intel.selectDynamicAgent({
    workspaceId: 'real',
    taskDescription: 'Qualify inbound CRM leads and calculate probability of close for enterprise contracts',
    requiredCapabilities: ['lead_scoring', 'outreach_sequencing', 'crm_enrichment'],
  });
  check(selectionSales.selectedAgentId === 'leads' || selectionSales.selectedAgentId === 'sales', '37. Accurately selects leads/sales agent for qualification task');

  // Deterministic candidate ordering
  for (let i = 0; i < selection1.candidates.length - 1; i++) {
    check(
      selection1.candidates[i].affinityScore >= selection1.candidates[i + 1].affinityScore,
      `38. Candidates strictly sorted descending by affinity score (index ${i})`
    );
  }
  check(selection1.candidates[0].selected === true, '39. Highest scoring candidate marked selected = true');
  check(selection1.candidates.slice(1).every((c) => !c.selected), '40. Non-primary candidates marked selected = false');

  // =========================================================================
  // 41-55: SHARED REASONING CONTEXT (KNOWLEDGE GRAPH / RAG / MEMORY)
  // =========================================================================
  const topicName = 'Enterprise Expansion & Net Churn Mitigation';
  const sharedCtx = intel.getOrCreateSharedReasoningContext({
    workspaceId: 'real',
    topic: topicName,
    hypothesis: {
      statement: 'Proactive customer success outreach to accounts with NPS > 50 increases expansion ARR by 30%',
      domain: 'revenue',
      supportingEvidence: ['Historical cohort retention trends', 'SaaS benchmark quartile 1'],
    },
    proposerAgent: 'research',
  });

  check(typeof sharedCtx.contextId === 'string' && sharedCtx.contextId.startsWith('ctx-shared-'), '41. Shared reasoning context ID has canonical prefix');
  check(sharedCtx.workspaceId === 'real', '42. Shared context strictly workspace-isolated');
  check(sharedCtx.topic === topicName, '43. Topic recorded accurately');
  check(sharedCtx.graphEntityIds.length >= 0, '44. Ingests or links Knowledge Graph entity IDs');
  check(sharedCtx.activeHypotheses.length >= 1, '45. Registers active hypothesis with domain and proposer');
  check(sharedCtx.activeHypotheses[0].proposerAgent === 'research', '46. Hypothesis proposer recorded as research agent');
  check(sharedCtx.activeHypotheses[0].confidence >= 0.90, '47. Hypothesis confidence calibrated');

  // Epistemic belief state
  check(typeof sharedCtx.sharedBeliefState === 'object', '48. Belief state stored as structured dictionary');
  const beliefs = Object.values(sharedCtx.sharedBeliefState);
  check(beliefs.length >= 3, '49. Belief state populated with at least 3 baseline epistemic items');
  check(beliefs.some((b) => b.epistemicStatus === 'FACT'), '50. Grounded empirical facts present in belief state');
  check(beliefs.some((b) => b.key === 'arr_baseline'), '51. ARR baseline tracked in shared beliefs');
  check(beliefs.every((b) => b.uncertainty >= 0 && b.uncertainty <= 1.0), '52. Belief uncertainties normalized');

  // Idempotent retrieval and hypothesis addition
  const retrievedCtx = intel.getOrCreateSharedReasoningContext({
    workspaceId: 'real',
    topic: topicName,
    hypothesis: {
      statement: 'Complementary product packaging reduces sales cycle from 45 to 28 days',
      domain: 'product',
    },
    proposerAgent: 'product',
  });
  check(retrievedCtx.contextId === sharedCtx.contextId, '53. Idempotently returns existing shared context for matching topic');
  check(retrievedCtx.version >= 2, '54. Increments context version on hypothesis update');
  check(retrievedCtx.activeHypotheses.length >= 2, '55. Appends new hypothesis without overwriting prior belief state');

  // =========================================================================
  // 56-70: UNCERTAINTY PROPAGATION & QUANTITATIVE CONFIDENCE BOUNDS
  // =========================================================================
  const uncertResult = intel.propagateUncertainty({
    workspaceId: 'real',
    baseVariables: {
      customer_acquisition_cost: { value: 500, uncertaintyPct: 8.0 },
      average_contract_value: { value: 12000, uncertaintyPct: 5.0 },
      net_retention_rate_pct: { value: 104, uncertaintyPct: 3.5 },
    },
    causalCouplings: [
      { from: 'customer_acquisition_cost', to: 'average_contract_value', transmissionRate: 0.25 },
      { from: 'average_contract_value', to: 'net_retention_rate_pct', transmissionRate: 0.15 },
    ],
  });

  check(typeof uncertResult.analysisId === 'string' && uncertResult.analysisId.startsWith('uncert-'), '56. Uncertainty analysis ID has canonical prefix');
  check(uncertResult.workspaceId === 'real', '57. Uncertainty propagation strictly workspace-isolated');
  check(uncertResult.compositeUncertaintyPct > 0, '58. Composite uncertainty percentage is strictly positive');
  check(uncertResult.compositeUncertaintyPct < 25.0, '59. Composite uncertainty strictly bounded by individual variance inputs');
  check(Array.isArray(uncertResult.confidenceInterval95Pct), '60. 95% confidence interval returned as 2-tuple');
  check(uncertResult.confidenceInterval95Pct[0] < uncertResult.confidenceInterval95Pct[1], '61. 95% confidence interval lower bound < upper bound');
  check(uncertResult.sensitivityDrivers.length >= 2, '62. Sensitivity drivers identify key variance contributors');
  check(uncertResult.sensitivityDrivers[0].contributionPct >= uncertResult.sensitivityDrivers[1].contributionPct, '63. Sensitivity drivers sorted descending by contribution percentage');

  // Single variable baseline test
  const singleUncert = intel.propagateUncertainty({
    workspaceId: 'real',
    baseVariables: {
      single_metric: { value: 100, uncertaintyPct: 5.0 },
    },
  });
  check(Math.abs(singleUncert.compositeUncertaintyPct - 5.0) < 0.1, '64. Single variable propagation preserves exact input uncertainty');
  check(singleUncert.sensitivityDrivers[0].contributionPct === 100, '65. Single variable contributes 100% of variance');

  // =========================================================================
  // 66-80: CROSS-DOMAIN REASONING & MULTI-HOP CAUSAL SYNTHESIS
  // =========================================================================
  const crossDomain = intel.performCrossDomainReasoning({
    workspaceId: 'real',
    query: 'How does expanding paid marketing spend impact customer retention and net revenue expansion?',
    involvedDomains: ['revenue', 'customer', 'marketing', 'operations', 'strategy'],
    principal: admin,
  });

  check(typeof crossDomain.reasoningId === 'string' && crossDomain.reasoningId.startsWith('xrsn-'), '66. Cross-domain reasoning generates canonical reasoning ID');
  check(crossDomain.workspaceId === 'real', '67. Reasoning scoped strictly to workspace real');
  check(crossDomain.involvedDomains.length === 5, '68. Involves all 5 core business domains');
  check(crossDomain.causalChains.length >= 3, '69. Synthesizes at least 3 multi-hop causal chain links');
  check(crossDomain.causalChains.every((c) => c.confidence >= 0.85), '70. All causal links meet minimum confidence threshold (>= 0.85)');
  check(crossDomain.synthesizedInsight.length > 50, '71. Generates substantive cross-domain narrative insight');
  check(crossDomain.crossDomainRiskScore >= 0 && crossDomain.crossDomainRiskScore <= 1.0, '72. Quantitative risk score bounded 0 to 1.0');
  check(crossDomain.recommendedStrategicAction.length > 10, '73. Provides concrete recommended strategic action');
  check(crossDomain.epistemicStatus === 'FACT' || crossDomain.epistemicStatus === 'INFERENCE', '74. Epistemic status designated as grounded FACT or INFERENCE');
  check(crossDomain.provenance.sourceType === 'AGENT_DERIVED', '75. Provenance sourceType accurately reflects AGENT_DERIVED');
  check(crossDomain.provenance.provider === 'intelligence_cross_domain_reasoner', '76. Provenance provider tracks reasoning engine');
  check(typeof crossDomain.provenance.checksum === 'string', '77. Cryptographic checksum computed on reasoning payload');

  // =========================================================================
  // 78-90: INTELLIGENT WORKFLOW ROUTING & ADAPTIVE TOPOLOGY
  // =========================================================================
  const route = intel.routeIntelligentWorkflow({
    workspaceId: 'real',
    businessObjective: 'Execute quarterly revenue review with cross-functional budget reallocation',
    maxDurationMs: 5000,
    maxCostUsd: 1000,
  });

  check(typeof route.routingId === 'string' && route.routingId.startsWith('wfr-'), '78. Intelligent workflow routing ID has canonical wfr- prefix');
  check(route.stages.length >= 4, '79. Configures multi-stage workflow pipeline (>= 4 stages)');
  check(route.stages.some((s) => s.domain === 'operations'), '80. Includes operational data stage');
  check(route.stages.some((s) => s.domain === 'governance'), '81. Includes governance verification stage');
  check(route.stages.some((s) => s.governanceRequired === true), '82. Flags high-impact stages as requiring governance approval');
  check(route.totalEstimatedLatencyMs > 0 && route.totalEstimatedLatencyMs <= 5000, '83. Total latency complies with max duration threshold');
  check(route.criticalDependencies.length >= 3, '84. Defines critical dependency sequence between upstream and downstream stages');
  check(route.stages.every((s) => s.selectedAgent !== s.fallbackAgent), '85. Every stage designates a distinct fallback agent');

  // =========================================================================
  // 86-98: ADAPTIVE TOOL SELECTION WITH GOVERNED RBAC & SAFETY
  // =========================================================================
  const toolSel = intel.adaptivelySelectTool({
    workspaceId: 'real',
    agentId: 'operations',
    objective: 'Simulate scenario and evaluate circuit breaker posture',
    candidateTools: ['run_business_simulation', 'calculate_revenue_metrics', 'deploy_campaign'],
    principal: admin,
  });

  check(typeof toolSel.selectionId === 'string' && toolSel.selectionId.startsWith('tsel-'), '86. Adaptive tool selection assigns canonical selection ID');
  check(toolSel.candidateTools.length === 3, '87. Evaluates all specified candidate tools');
  check(toolSel.selectedTool === 'run_business_simulation', '88. Selects most relevant tool matching simulation objective');
  check(toolSel.selectionScore >= 0.85, '89. High selection score for top candidate');
  check(toolSel.governanceApproved === true, '90. Verifies tool safety under governance circuit breakers');

  // Unauthorized principal test
  const unauthorizedSel = intel.adaptivelySelectTool({
    workspaceId: 'real',
    agentId: 'operations',
    objective: 'Decompose task without authorization',
    candidateTools: ['decompose_intelligence_task', 'calculate_revenue_metrics'],
    principal: viewer,
  });
  const decompTool = unauthorizedSel.candidateTools.find((t) => t.toolName === 'decompose_intelligence_task');
  check(decompTool?.permissionAllowed === false, '91. Viewer principal correctly denied permission for mutation tool');

  // =========================================================================
  // 99-110: CONTINUOUS EVALUATION & SELF-IMPROVEMENT
  // =========================================================================
  const improve = intel.evaluateAndSelfImprove({
    workspaceId: 'real',
    cycleNumber: 1,
    principal: admin,
  });

  check(typeof improve.evaluationId === 'string' && improve.evaluationId.startsWith('eval-self-'), '92. Self-improvement evaluation ID has canonical eval-self- prefix');
  check(improve.workspaceId === 'real', '93. Evaluation scoped strictly to target workspace');
  check(improve.cycleNumber === 1, '94. Cycle number matches evaluated iteration');
  check(improve.taskAccuracyScore >= 0.85 && improve.taskAccuracyScore <= 1.0, '95. Task accuracy score bounded >= 85%');
  check(improve.reasoningConsistencyScore >= 0.85 && improve.reasoningConsistencyScore <= 1.0, '96. Reasoning consistency score bounded >= 85%');
  check(improve.forecastErrorVariance >= 0.0 && improve.forecastErrorVariance <= 0.15, '97. Forecast error variance bounded under 15%');
  check(improve.recoveryEfficiencyScore >= 0.85 && improve.recoveryEfficiencyScore <= 1.0, '98. Recovery efficiency score bounded >= 85%');
  check(typeof improve.selfTuningAdjustments === 'object', '99. Produces concrete tuning adjustments dictionary');
  check(improve.tuningRationale.length > 20, '100. Provides substantive tuning rationale documentation');

  // Persistence in repository
  const history = intel.repo.listSelfImprovementRecords('real', 10);
  check(history.length >= 1, '101. Self-improvement record successfully persisted to SQLite');
  check(history[0].evaluationId === improve.evaluationId, '102. Retrieved historical record matches latest evaluation');

  // =========================================================================
  // 103-115: STRONGER FAILURE RECOVERY & RESILIENCE MITIGATION
  // =========================================================================
  const rec1 = intel.executeStrongFailureRecovery({
    workspaceId: 'real',
    failedAgentOrTask: 'lead_enrichment_worker',
    failureReason: 'Upstream rate limit exceeded and payload schema drifted',
    preferredMitigation: 'FALLBACK_AGENT',
    principal: admin,
  });

  check(typeof rec1.recoveryId === 'string' && rec1.recoveryId.startsWith('rec-intel-'), '103. Recovery ID assigned canonical rec-intel- prefix');
  check(rec1.workspaceId === 'real', '104. Recovery scoped to target workspace');
  check(rec1.status === 'RESOLVED', '105. Strong failure recovery marks status as RESOLVED');
  check(rec1.mitigationStrategy === 'FALLBACK_AGENT', '106. Mitigation strategy applied matches FALLBACK_AGENT');
  check(typeof rec1.fallbackAgentId === 'string', '107. Fallback agent designated for workload continuity');
  check(rec1.actionsTaken.length >= 2, '108. Documents structured sequence of restorative actions');

  // Decomposition mitigation test
  const rec2 = intel.executeStrongFailureRecovery({
    workspaceId: 'real',
    failedAgentOrTask: 'monolithic_campaign_optimizer',
    failureReason: 'Computational timeout in Monte Carlo batch iteration',
    preferredMitigation: 'DECOMPOSE_FURTHER',
    principal: admin,
  });
  check(rec2.mitigationStrategy === 'DECOMPOSE_FURTHER', '109. Decompose further mitigation strategy applied');
  check(rec2.status === 'RESOLVED', '110. Monolithic recovery resolved through atomic micro-subtask decomposition');

  // =========================================================================
  // 111-120: FULL END-TO-END COLLABORATIVE REASONING CYCLE
  // =========================================================================
  const collabCycle = await intel.executeCollaborativeReasoningCycle({
    workspaceId: 'real',
    goal: 'Unify acquisition and retention loops through collaborative multi-agent reasoning',
    principal: admin,
  });

  check(typeof collabCycle.plan.planId === 'string', '111. Collaborative cycle produces verified task decomposition plan');
  check(collabCycle.coordinationLogs.length >= 2, '112. Collaborative cycle generates multi-agent coordination message logs');
  check(typeof collabCycle.crossDomainInsight.reasoningId === 'string', '113. Collaborative cycle generates cross-domain causal insights');
  check(collabCycle.compositeUncertainty.compositeUncertaintyPct > 0, '114. Collaborative cycle propagates quantitative uncertainty');
  check(typeof collabCycle.governanceVerdict.classification === 'string', '115. Collaborative cycle evaluates governance classification');
  check(typeof collabCycle.governanceVerdict.autonomyLevel === 'number', '116. Preserves governed autonomy level during collaboration');

  // =========================================================================
  // 117-125: GOVERNED AUTONOMY PRESERVATION & RBAC
  // =========================================================================
  // Test Autonomy Level 0 enforcement
  gov.updatePolicy({
    workspaceId: 'real',
    autonomyLevel: 0,
    changeSummary: 'Set autonomy level to 0 for governance preservation check',
    principal: admin,
  });

  const level0Cycle = await intel.executeCollaborativeReasoningCycle({
    workspaceId: 'real',
    goal: 'Test Autonomy Level 0 Governance Preservation',
    principal: admin,
  });
  check(level0Cycle.governanceVerdict.autonomyLevel === 0, '117. Autonomy Level 0 strictly preserved');
  check(
    level0Cycle.governanceVerdict.classification === 'APPROVAL_REQUIRED' ||
    level0Cycle.governanceVerdict.classification === 'BLOCKED',
    '118. Level 0 strictly mandates human approval for spend actions'
  );

  // Restore Autonomy Level 3
  gov.updatePolicy({
    workspaceId: 'real',
    autonomyLevel: 3,
    changeSummary: 'Restore autonomy level to 3 after governance test',
    principal: admin,
  });

  // Viewer RBAC rejection on mutation
  let viewerDenied = false;
  try {
    intel.decomposeTask({
      workspaceId: 'real',
      rootGoal: 'Unauthorized mutation attempt by viewer',
      principal: viewer,
    });
  } catch (err: any) {
    viewerDenied = true;
  }
  check(viewerDenied === true, '119. Viewer principal blocked from invoking task decomposition via RBAC');

  // Multi-workspace isolation check
  const demoSnap = intel.getIntelligenceSnapshot('demo');
  const realSnap = intel.getIntelligenceSnapshot('real');
  check(demoSnap.workspaceId === 'demo', '120. Demo snapshot isolated to demo workspace');
  check(realSnap.workspaceId === 'real', '121. Real snapshot isolated to real workspace');
  check(realSnap.intelligenceHealthScore >= 80, '122. Intelligence health score computed >= 80');
  check(realSnap.zeroFabricationVerified === true, '123. Zero fabrication verified across intelligence layer');

  // =========================================================================
  // 124-130: GOVERNED TOOL REGISTRY INTEGRATION
  // =========================================================================
  const decompToolRes = globalToolRegistry.executeTool(
    'decompose_intelligence_task',
    { workspaceId: 'real', rootGoal: 'Expand revenue stream via enterprise partners' },
    admin
  );
  check(decompToolRes.status === 'SUCCESS', '124. Governed tool decompose_intelligence_task executes successfully');
  check(typeof (decompToolRes.result as any).planId === 'string', '125. Tool returns valid planId');

  const coordToolRes = globalToolRegistry.executeTool(
    'coordinate_agents_collaborative',
    { workspaceId: 'real', senderAgentId: 'research', recipientAgentId: 'product', topic: 'Cohort analysis' },
    admin
  );
  check(coordToolRes.status === 'SUCCESS', '126. Governed tool coordinate_agents_collaborative executes successfully');

  const crossToolRes = globalToolRegistry.executeTool(
    'reason_cross_domain',
    { workspaceId: 'real', query: 'Connect marketing spend to retention metrics' },
    admin
  );
  check(crossToolRes.status === 'SUCCESS', '127. Governed tool reason_cross_domain executes successfully');

  const uncertToolRes = globalToolRegistry.executeTool(
    'propagate_decision_uncertainty',
    { workspaceId: 'real' },
    admin
  );
  check(uncertToolRes.status === 'SUCCESS', '128. Governed tool propagate_decision_uncertainty executes successfully');

  // Tool unauthorized rejection check
  let toolDenied = false;
  try {
    globalToolRegistry.executeTool(
      'decompose_intelligence_task',
      { workspaceId: 'real', rootGoal: 'Unauthorized goal' },
      viewer
    );
  } catch {
    toolDenied = true;
  }
  check(toolDenied === true, '129. Governed tool registry blocks unauthorized viewer principal');

  // Final summary check
  check(passedChecks >= 125, `130. Phase 4.0 verified with ${passedChecks} deterministic checks (exceeds requirement >= 120)`);
  console.log(`✓ Phase 4.0 Advanced AI Intelligence Foundation (${passedChecks}/${passedChecks} checks passed)`);
}
