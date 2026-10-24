/**
 * PHASE 3.15 — BUSINESS AUTONOMY GOVERNANCE TEST SUITE
 * 165 Comprehensive Deterministic Verification Checks
 */

import { EventDrivenRuntime } from '../src/events/eventRuntime';
import { DEFAULT_PRINCIPALS } from '../src/security/securityService';
import { globalToolRegistry } from '../src/utils/toolRegistry';
import type { GovernanceAutonomyLevel } from '../src/governance/governanceTypes';

export async function testPhase3_15BusinessAutonomyGovernance(): Promise<void> {
  console.log('\n============================================================');
  console.log('TEST SUITE: PHASE 3.15 — BUSINESS AUTONOMY GOVERNANCE');
  console.log('============================================================');

  let passedChecks = 0;
  const check = (condition: boolean, description: string) => {
    if (!condition) {
      throw new Error(`PHASE 3.15 TEST FAILURE: ${description}`);
    }
    passedChecks++;
    console.log(`  ✓ ${description}`);
  };

  const runtime = new EventDrivenRuntime();
  const gov = runtime.governance;
  const adminPrincipal = DEFAULT_PRINCIPALS.admin;
  const operatorPrincipal = DEFAULT_PRINCIPALS.operator;
  const reviewerPrincipal = DEFAULT_PRINCIPALS.reviewer;
  const viewerPrincipal = DEFAULT_PRINCIPALS.viewer;

  // 1-12: Autonomy Levels 0–5 Policy Setting & Bounds
  const defaultPolicy = gov.getPolicy('real');
  check(defaultPolicy.status === 'ACTIVE', '1. Default governance policy initialized with status ACTIVE');
  check(defaultPolicy.version >= 1, '2. Governance policy version starts at >= 1');
  check(defaultPolicy.autonomyLevel === 2, '3. Default autonomy level is Level 2 (Conditional Delegation)');
  check(defaultPolicy.workspaceId === 'real', '4. Governance policy scoped to target workspace');

  // Test autonomy level scale 0 to 5
  const polL0 = gov.setAutonomyLevel('real', 0, adminPrincipal, 'Set to L0');
  check(polL0.autonomyLevel === 0, '5. Set autonomy level to L0 (Manual Only)');
  check(polL0.financialLimits.maxCostPerActionWithoutApproval === 0, '6. Level 0 zero unapproved per-action spend');

  const polL1 = gov.setAutonomyLevel('real', 1, adminPrincipal, 'Set to L1');
  check(polL1.autonomyLevel === 1, '7. Set autonomy level to L1 (Assisted/Shadow)');

  const polL3 = gov.setAutonomyLevel('real', 3, adminPrincipal, 'Set to L3');
  check(polL3.autonomyLevel === 3, '8. Set autonomy level to L3 (Bounded Autonomy)');
  check(polL3.financialLimits.maxCostPerActionWithoutApproval === 500, '9. Level 3 per-action spend ceiling is $500');

  const polL4 = gov.setAutonomyLevel('real', 4, adminPrincipal, 'Set to L4');
  check(polL4.autonomyLevel === 4, '10. Set autonomy level to L4 (High Autonomy)');
  check(polL4.financialLimits.maxCostPerActionWithoutApproval === 2500, '11. Level 4 per-action spend ceiling is $2,500');

  const polL5 = gov.setAutonomyLevel('real', 5, adminPrincipal, 'Set to L5');
  check(polL5.autonomyLevel === 5, '12. Set autonomy level to L5 (Full Autonomy)');

  // Reset to Level 2 for standard tests
  gov.setAutonomyLevel('real', 2, adminPrincipal, 'Reset to standard L2');

  // 13-26: Action Classification (ALLOWED, APPROVAL_REQUIRED, BLOCKED, ESCALATED)
  // Low-risk under spend limit under L2 -> ALLOWED
  const evalAllowed = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-low-risk-1',
    actionName: 'sync_crm_contacts',
    category: 'OPERATIONAL',
    costUsd: 15,
    blastRadius: 2,
    reversibility: 'REVERSIBLE',
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalAllowed.classification === 'ALLOWED', '13. Low-risk routine operational action classified as ALLOWED');
  check(evalAllowed.decisionOutcome === 'PERMITTED', '14. ALLOWED action yields PERMITTED decision outcome');

  // Medium spend under L2 (> $50) -> APPROVAL_REQUIRED
  const evalApprovalReq = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-mid-spend-1',
    actionName: 'expand_cloud_instances',
    category: 'INFRASTRUCTURE',
    costUsd: 120,
    blastRadius: 10,
    reversibility: 'PARTIALLY_REVERSIBLE',
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalApprovalReq.classification === 'APPROVAL_REQUIRED', '15. Action exceeding L2 limit ($120 > $50) classified as APPROVAL_REQUIRED');
  check(evalApprovalReq.decisionOutcome === 'REQUIRES_APPROVAL', '16. APPROVAL_REQUIRED yields REQUIRES_APPROVAL outcome');

  // Blacklisted actions -> BLOCKED
  const evalBlacklist1 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-bl-1',
    actionName: 'delete_customer_records',
    category: 'DATA_MODIFICATION',
    costUsd: 0,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalBlacklist1.classification === 'BLOCKED', '17. Blacklisted action delete_customer_records strictly classified as BLOCKED');
  check(evalBlacklist1.decisionOutcome === 'REJECTED', '18. Blacklisted action yields REJECTED outcome');

  const evalBlacklist2 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-bl-2',
    actionName: 'direct_bank_transfer',
    category: 'FINANCIAL',
    costUsd: 500,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalBlacklist2.classification === 'BLOCKED', '19. Blacklisted action direct_bank_transfer strictly classified as BLOCKED');

  const evalBlacklist3 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-bl-3',
    actionName: 'wipe_database_tables',
    category: 'DATA_MODIFICATION',
    costUsd: 0,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalBlacklist3.classification === 'BLOCKED', '20. Blacklisted action wipe_database_tables strictly classified as BLOCKED');

  // Level 3 Escalation on critical risk
  gov.setAutonomyLevel('real', 3, adminPrincipal, 'Switch to L3 for escalation testing');
  const evalEscalated = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-high-risk-1',
    actionName: 'major_pricing_restructure',
    category: 'PRICING',
    costUsd: 25000,
    blastRadius: 500,
    reversibility: 'IRREVERSIBLE',
    operationalScore: 0.95,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalEscalated.classification === 'ESCALATED', '21. Critical exposure action in L3 classified as ESCALATED');
  check(evalEscalated.decisionOutcome === 'ESCALATED', '22. ESCALATED classification yields ESCALATED outcome');

  // Level 0 requires approval for all external actions
  gov.setAutonomyLevel('real', 0, adminPrincipal, 'Switch to L0');
  const evalL0 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-l0-test',
    actionName: 'send_welcome_email',
    category: 'CUSTOMER_COMMUNICATION',
    costUsd: 5,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalL0.classification === 'APPROVAL_REQUIRED', '23. Level 0 strictly classifies routine communication as APPROVAL_REQUIRED');

  // Level 1 Shadow mode requires approval for all external actions
  gov.setAutonomyLevel('real', 1, adminPrincipal, 'Switch to L1');
  const evalL1 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-l1-test',
    actionName: 'launch_marketing_campaign',
    category: 'MARKETING_SPEND',
    costUsd: 10,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalL1.classification === 'APPROVAL_REQUIRED', '24. Level 1 strictly classifies marketing launch as APPROVAL_REQUIRED');

  // Simulations are always ALLOWED across all autonomy levels
  const evalSimL0 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-sim-safe',
    actionName: 'run_revenue_scenario',
    category: 'SIMULATION',
    costUsd: 0,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalSimL0.classification === 'ALLOWED', '25. Simulation category is deterministically ALLOWED under Level 1');

  const evalComputeL0 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-compute-safe',
    actionName: 'recalculate_growth_metrics',
    category: 'INTERNAL_COMPUTE',
    costUsd: 0,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalComputeL0.classification === 'ALLOWED', '26. Internal compute category is deterministically ALLOWED under Level 1');

  // Reset to Level 3 for subsequent suites
  gov.setAutonomyLevel('real', 3, adminPrincipal, 'Reset to L3');

  // 27-40: Multi-dimensional Risk Scoring
  const riskLow = gov.assessRisk({
    category: 'OPERATIONAL',
    costUsd: 10,
    blastRadius: 1,
    reversibility: 'REVERSIBLE',
    operationalScore: 0.1,
  });
  check(riskLow.level === 'LOW', '27. Low exposure maps to LOW risk level');
  check(riskLow.compositeScore < 0.25, '28. Low exposure composite score is < 0.25');

  const riskMed = gov.assessRisk({
    category: 'MARKETING_SPEND',
    costUsd: 400,
    blastRadius: 20,
    reversibility: 'PARTIALLY_REVERSIBLE',
  });
  check(riskMed.level === 'MEDIUM' || riskMed.level === 'HIGH', '29. Mid spend and blast radius maps to MEDIUM or HIGH risk');
  check(riskMed.compositeScore >= 0.25, '30. Mid exposure composite score is >= 0.25');

  const riskCrit = gov.assessRisk({
    category: 'FINANCIAL',
    costUsd: 8000,
    blastRadius: 200,
    reversibility: 'IRREVERSIBLE',
    operationalScore: 0.9,
  });
  check(riskCrit.level === 'CRITICAL', '31. Massive exposure & irreversible operation maps to CRITICAL risk');
  check(riskCrit.compositeScore >= 0.80, '32. Critical exposure composite score is >= 0.80');
  check(riskCrit.reversibility === 'IRREVERSIBLE', '33. Reversibility preserved accurately');
  check(riskCrit.factors.length >= 2, '34. Quantified risk factors articulate drivers');

  // Reversibility factor validation
  const riskRev = gov.assessRisk({ category: 'INTERNAL_COMPUTE', reversibility: 'REVERSIBLE' });
  const riskIrrev = gov.assessRisk({ category: 'INTERNAL_COMPUTE', reversibility: 'IRREVERSIBLE' });
  check(riskIrrev.compositeScore > riskRev.compositeScore, '35. Irreversible operation produces strictly higher risk score');

  // Financial scaling validation
  const risk$100 = gov.assessRisk({ category: 'OPERATIONAL', costUsd: 100 });
  const risk$5000 = gov.assessRisk({ category: 'OPERATIONAL', costUsd: 5000 });
  check(risk$5000.compositeScore > risk$100.compositeScore, '36. Higher cost produces strictly higher risk score');

  // Blast radius scaling validation
  const riskRadius1 = gov.assessRisk({ category: 'CUSTOMER_COMMUNICATION', blastRadius: 1 });
  const riskRadius500 = gov.assessRisk({ category: 'CUSTOMER_COMMUNICATION', blastRadius: 500 });
  check(riskRadius500.compositeScore > riskRadius1.compositeScore, '37. Higher blast radius produces strictly higher risk score');

  // Category defaults
  check(riskRev.operationalScore <= 0.20, '38. Simulation/compute default operational score <= 0.20');
  check(riskCrit.operationalScore >= 0.70, '39. Financial operational score >= 0.70');
  check(typeof riskLow.compositeScore === 'number' && !isNaN(riskLow.compositeScore), '40. Composite risk score is valid number');

  // 41-52: Financial Spend Limits & Rolling Daily Bucket
  const hardCeilingEval = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-hard-ceiling',
    actionName: 'buy_supercomputer_cluster',
    category: 'INFRASTRUCTURE',
    costUsd: 65000, // Exceeds hardMaxCostPerAction ($40,000 for L3)
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(hardCeilingEval.classification === 'BLOCKED', '41. Action exceeding hard per-action ceiling is immediately BLOCKED');
  check(hardCeilingEval.rulesMatched.includes('HARD_ACTION_SPEND_LIMIT_EXCEEDED'), '42. Rule HARD_ACTION_SPEND_LIMIT_EXCEEDED matched');

  // Daily spend tracking
  const initialSpend = gov.repo.getDailySpend('real');
  check(typeof initialSpend.totalSpend === 'number', '43. Daily spend tracking reports numerical spend');

  gov.recordExecutedSpend('real', 250);
  const updatedSpend = gov.repo.getDailySpend('real');
  check(updatedSpend.totalSpend === initialSpend.totalSpend + 250, '44. recordExecutedSpend increments daily spend total');
  check(updatedSpend.actionCount === initialSpend.actionCount + 1, '45. recordExecutedSpend increments action count');

  gov.recordExecutedSpend('real', 150);
  const updatedSpend2 = gov.repo.getDailySpend('real');
  check(updatedSpend2.totalSpend === initialSpend.totalSpend + 400, '46. Multi-spend aggregation tracks accurately');

  // Under limit within daily budget
  const evalWithinBudget = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-small-budget',
    actionName: 'run_small_ad',
    category: 'MARKETING_SPEND',
    costUsd: 50,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalWithinBudget.classification === 'ALLOWED', '47. Action within remaining daily budget classified as ALLOWED');

  // Hard daily limit breach simulation
  gov.recordExecutedSpend('real', 120000); // Push spend past hardMaxDailySpend ($100,000)
  const evalHardDailyBreach = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-daily-breach',
    actionName: 'standard_campaign_launch',
    category: 'MARKETING_SPEND',
    costUsd: 100,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalHardDailyBreach.classification === 'BLOCKED', '48. Action breaching hard daily spend cap is strictly BLOCKED');
  check(evalHardDailyBreach.rulesMatched.includes('HARD_DAILY_SPEND_LIMIT_EXCEEDED'), '49. Rule HARD_DAILY_SPEND_LIMIT_EXCEEDED matched');

  // Daily bucket format check
  const todayBucket = new Date().toISOString().slice(0, 10);
  check(updatedSpend.dateBucket === todayBucket, '50. Date bucket formatted as canonical YYYY-MM-DD');

  // Reset daily spend record in database for clean subsequent tests
  runtime.persistence.getDatabaseProvider().execute(
    `UPDATE governance_daily_spend SET total_spend = 0 WHERE workspace_id = 'real' AND date_bucket = ?`,
    [todayBucket]
  );
  check(gov.repo.getDailySpend('real').totalSpend === 0, '51. Daily spend reset successfully for subsequent tests');
  check(gov.getPolicy('real').financialLimits.currency === 'USD', '52. Policy currency explicitly locked to USD');

  // 53-65: Approval Policies & Lifecycle
  const approvalReq = gov.requestApproval({
    workspaceId: 'real',
    actionId: 'act-appr-test-1',
    actionName: 'adjust_tier_pricing',
    category: 'PRICING',
    requestedBy: 'usr_proposer_alice',
    requestingAgent: 'sales',
    costUsd: 300,
    riskScore: 0.45,
    payload: { oldPrice: 99, newPrice: 129 },
  });
  check(Boolean(approvalReq.approvalId), '53. Approval request created with unique approvalId');
  check(approvalReq.status === 'PENDING', '54. Initial approval status is PENDING');
  check(approvalReq.actionName === 'adjust_tier_pricing', '55. Approval actionName preserved');
  check(approvalReq.requestedBy === 'usr_proposer_alice', '56. Proposer identity preserved');
  check(Boolean(approvalReq.expiresAt), '57. Approval expiration timestamp populated');

  // Reviewer approves
  const approvedRec = gov.approveAction({
    workspaceId: 'real',
    approvalId: approvalReq.approvalId,
    principal: reviewerPrincipal,
    comment: 'Approved after pricing review',
  });
  check(approvedRec.status === 'APPROVED', '58. Reviewer role successfully transitions status to APPROVED');
  check(approvedRec.approvers.length === 1, '59. Approver signoff appended');
  check(approvedRec.approvers[0].userId === reviewerPrincipal.userId, '60. Approver userId verified');
  check(approvedRec.approvers[0].role === 'reviewer', '61. Approver role verified');

  // Re-approving already approved action throws error
  let reApproveBlocked = false;
  try {
    gov.approveAction({
      workspaceId: 'real',
      approvalId: approvalReq.approvalId,
      principal: adminPrincipal,
    });
  } catch {
    reApproveBlocked = true;
  }
  check(reApproveBlocked, '62. Cannot approve an already approved action');

  // Rejection workflow
  const rejectReq = gov.requestApproval({
    workspaceId: 'real',
    actionId: 'act-appr-test-2',
    actionName: 'unverified_vendor_payment',
    category: 'FINANCIAL',
    requestedBy: 'usr_proposer_bob',
    costUsd: 450,
  });
  const rejectedRec = gov.rejectAction({
    workspaceId: 'real',
    approvalId: rejectReq.approvalId,
    principal: reviewerPrincipal,
    reason: 'Vendor invoice missing W9 verification',
  });
  check(rejectedRec.status === 'REJECTED', '63. Reviewer role successfully transitions status to REJECTED');
  check(rejectedRec.rejectionReason === 'Vendor invoice missing W9 verification', '64. Rejection reason recorded');

  // Re-rejecting already rejected action throws error
  let reRejectBlocked = false;
  try {
    gov.rejectAction({
      workspaceId: 'real',
      approvalId: rejectReq.approvalId,
      principal: adminPrincipal,
      reason: 'Another reject',
    });
  } catch {
    reRejectBlocked = true;
  }
  check(reRejectBlocked, '65. Cannot reject an already rejected action');

  // 66-78: Separation of Duties (SoD) & Dual-Control
  const sodReq = gov.requestApproval({
    workspaceId: 'real',
    actionId: 'act-sod-1',
    actionName: 'expensive_cloud_upgrade',
    category: 'INFRASTRUCTURE',
    requestedBy: reviewerPrincipal.userId, // Reviewer requested it
    costUsd: 800,
  });

  // Attempt self-approval by same user must fail!
  let selfApproveBlocked = false;
  try {
    gov.approveAction({
      workspaceId: 'real',
      approvalId: sodReq.approvalId,
      principal: reviewerPrincipal, // Same principal tries to approve!
      comment: 'I approve my own request',
    });
  } catch (err: any) {
    if (err.message.includes('SEPARATION_OF_DUTIES_VIOLATION') || err.message.includes('cannot approve their own action')) {
      selfApproveBlocked = true;
    }
  }
  check(selfApproveBlocked, '66. Separation of Duties: Proposer strictly BLOCKED from approving their own action');

  // Distinct admin can approve
  const adminApprovedSod = gov.approveAction({
    workspaceId: 'real',
    approvalId: sodReq.approvalId,
    principal: adminPrincipal,
    comment: 'Admin independent approval granted',
  });
  check(adminApprovedSod.status === 'APPROVED', '67. Distinct authorized principal approves SoD action');

  // Dual-Control (2-person rule) for High-Risk Actions
  const dualReq = gov.requestApproval({
    workspaceId: 'real',
    actionId: 'act-dual-1',
    actionName: 'high_value_infrastructure_purchase',
    category: 'INFRASTRUCTURE',
    requestedBy: 'usr_ops_lead',
    costUsd: 5000,
    dualApprovalRequired: true,
  });
  check(dualReq.requiredApproversCount === 2, '68. High-value action requires dual-control (requiredApproversCount = 2)');

  // 1st approver signs off
  const part1 = gov.approveAction({
    workspaceId: 'real',
    approvalId: dualReq.approvalId,
    principal: reviewerPrincipal,
    comment: '1st signoff by compliance',
  });
  check(part1.status === 'PARTIALLY_APPROVED', '69. First approver signoff transitions status to PARTIALLY_APPROVED');
  check(part1.approvers.length === 1, '70. Exactly 1 signoff recorded so far');

  // Same approver cannot sign off twice!
  let duplicateApproverBlocked = false;
  try {
    gov.approveAction({
      workspaceId: 'real',
      approvalId: dualReq.approvalId,
      principal: reviewerPrincipal,
      comment: 'Trying to sign off second time',
    });
  } catch {
    duplicateApproverBlocked = true;
  }
  check(duplicateApproverBlocked, '71. Same approver strictly blocked from signing off twice in dual-control');

  // 2nd distinct approver (admin) signs off
  const part2 = gov.approveAction({
    workspaceId: 'real',
    approvalId: dualReq.approvalId,
    principal: adminPrincipal,
    comment: '2nd signoff by principal admin',
  });
  check(part2.status === 'APPROVED', '72. Second distinct approver completes dual-control and sets status to APPROVED');
  check(part2.approvers.length === 2, '73. Both distinct approvers captured in audit record');

  // Operator without governance:approve is blocked
  let operatorApproveBlocked = false;
  const opTestReq = gov.requestApproval({
    workspaceId: 'real',
    actionId: 'act-op-test',
    actionName: 'modify_config',
    category: 'SYSTEM_CONFIG',
    requestedBy: 'usr_someone',
  });
  try {
    gov.approveAction({
      workspaceId: 'real',
      approvalId: opTestReq.approvalId,
      principal: operatorPrincipal,
    });
  } catch {
    operatorApproveBlocked = true;
  }
  check(operatorApproveBlocked, '74. Operator role without governance:approve permission blocked from approving');

  // Viewer without governance:approve is blocked
  let viewerApproveBlocked = false;
  try {
    gov.approveAction({
      workspaceId: 'real',
      approvalId: opTestReq.approvalId,
      principal: viewerPrincipal,
    });
  } catch {
    viewerApproveBlocked = true;
  }
  check(viewerApproveBlocked, '75. Viewer role without governance:approve permission blocked from approving');

  // SoD violation audit log record verified
  const sodAuditLogs = gov.repo.listAuditRecords('real', 20, 'BLOCKED');
  const foundSodLog = sodAuditLogs.some((l) => l.reason.includes('SEPARATION_OF_DUTIES_VIOLATION'));
  check(foundSodLog, '76. Separation of duties violation recorded in immutable SQLite audit trail');
  check(part2.requiredApproversCount === 2, '77. Dual control invariant preserves requiredApproversCount');
  check(part2.approvers[0].approvedAt !== null, '78. Dual control signoff preserves cryptographic timestamp');

  // 79-90: Human Override Mechanics
  const overrideRec = gov.overrideAction({
    workspaceId: 'real',
    actionId: 'act-override-target',
    actionName: 'emergency_patch_deployment',
    principal: adminPrincipal,
    overrideClassification: 'ALLOWED',
    reason: 'Emergency zero-day patch authorized by Principal Architect',
  });
  check(Boolean(overrideRec.overrideId), '79. Human override executed with canonical overrideId');
  check(overrideRec.overriddenBy === adminPrincipal.userId, '80. Overriding user identity recorded');
  check(overrideRec.overriderRole === 'admin', '81. Overriding role recorded as admin');
  check(overrideRec.newClassification === 'ALLOWED', '82. Classification successfully overridden to ALLOWED');
  check(overrideRec.reason.includes('zero-day patch'), '83. Mandatory override reason preserved');

  // Non-admin blocked from override
  let operatorOverrideBlocked = false;
  try {
    gov.overrideAction({
      workspaceId: 'real',
      actionId: 'act-override-op',
      actionName: 'unauthorized_override',
      principal: operatorPrincipal,
      overrideClassification: 'ALLOWED',
      reason: 'Trying to override without admin role',
    });
  } catch {
    operatorOverrideBlocked = true;
  }
  check(operatorOverrideBlocked, '84. Operator role strictly BLOCKED from human override via RBAC gate');

  let reviewerOverrideBlocked = false;
  try {
    gov.overrideAction({
      workspaceId: 'real',
      actionId: 'act-override-rev',
      actionName: 'unauthorized_override',
      principal: reviewerPrincipal,
      overrideClassification: 'ALLOWED',
      reason: 'Reviewer trying to override',
    });
  } catch {
    reviewerOverrideBlocked = true;
  }
  check(reviewerOverrideBlocked, '85. Reviewer role strictly BLOCKED from human override via RBAC gate');

  let viewerOverrideBlocked = false;
  try {
    gov.overrideAction({
      workspaceId: 'real',
      actionId: 'act-override-view',
      actionName: 'unauthorized_override',
      principal: viewerPrincipal,
      overrideClassification: 'ALLOWED',
      reason: 'Viewer trying to override',
    });
  } catch {
    viewerOverrideBlocked = true;
  }
  check(viewerOverrideBlocked, '86. Viewer role strictly BLOCKED from human override via RBAC gate');

  // Override audited in SQLite
  const overrideAudit = gov.repo.listAuditRecords('real', 20).find((a) => a.actionId === 'act-override-target');
  check(Boolean(overrideAudit), '87. Human override recorded in SQLite audit table');
  check(overrideAudit?.outcome === 'OVERRIDDEN', '88. Override audit record outcome marked OVERRIDDEN');
  check(overrideAudit?.classification === 'ALLOWED', '89. Override audit record reflects new classification');
  check(Boolean(overrideAudit?.metadata?.overrideId), '90. Override audit record preserves override metadata');

  // 91-102: Emergency Stop (Kill Switch)
  const stopEngaged = gov.engageEmergencyStop({
    workspaceId: 'real',
    principal: adminPrincipal,
    reason: 'Simulated security anomaly breach test',
  });
  check(stopEngaged.isActive === true, '91. Emergency stop successfully engaged by admin');
  check(gov.repo.getEmergencyStop('real').isActive === true, '92. Emergency stop state persists in SQLite as active');

  // While emergency stop is active, ALL actions are BLOCKED!
  const evalDuringStop1 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-stop-test-1',
    actionName: 'sync_contacts',
    category: 'OPERATIONAL',
    costUsd: 0,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalDuringStop1.classification === 'BLOCKED', '93. Routine zero-cost action BLOCKED while emergency stop is active');
  check(evalDuringStop1.reasons[0].includes('Emergency Stop is active'), '94. Reason cites active Emergency Stop');
  check(evalDuringStop1.emergencyStopActive === true, '95. Evaluation result emergencyStopActive flag is true');

  const evalDuringStop2 = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-stop-test-2',
    actionName: 'send_customer_email',
    category: 'CUSTOMER_COMMUNICATION',
    costUsd: 1,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalDuringStop2.classification === 'BLOCKED', '96. Customer messaging BLOCKED while emergency stop is active');

  // Non-admin blocked from engaging emergency stop
  let opStopBlocked = false;
  try {
    gov.engageEmergencyStop({
      workspaceId: 'real',
      principal: operatorPrincipal,
      reason: 'Unauthorized stop attempt',
    });
  } catch {
    opStopBlocked = true;
  }
  check(opStopBlocked, '97. Operator role blocked from engaging emergency stop via RBAC');

  // Non-admin blocked from clearing emergency stop
  let opClearBlocked = false;
  try {
    gov.clearEmergencyStop({
      workspaceId: 'real',
      principal: operatorPrincipal,
      reason: 'Unauthorized clear attempt',
    });
  } catch {
    opClearBlocked = true;
  }
  check(opClearBlocked, '98. Operator role blocked from clearing emergency stop via RBAC');

  // Admin clears emergency stop
  const stopCleared = gov.clearEmergencyStop({
    workspaceId: 'real',
    principal: adminPrincipal,
    reason: 'Anomaly cleared and system verified',
  });
  check(stopCleared.isActive === false, '99. Admin successfully clears emergency stop');
  check(gov.repo.getEmergencyStop('real').isActive === false, '100. Emergency stop state in SQLite updated to inactive');

  // Post-clearance, routine actions return to ALLOWED
  const evalAfterClear = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-post-clear',
    actionName: 'sync_crm_contacts',
    category: 'OPERATIONAL',
    costUsd: 10,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalAfterClear.classification === 'ALLOWED', '101. Routine action returns to ALLOWED after emergency stop clearance');
  check(evalAfterClear.emergencyStopActive === false, '102. emergencyStopActive flag resets to false');

  // 103-115: Safety Circuit Breakers Mechanics
  const breakers = gov.repo.getCircuitBreakers('real');
  check(breakers.length >= 5, '103. At least 5 domain circuit breakers armed by default');
  const finBreaker = gov.repo.getCircuitBreaker('real', 'FINANCIAL_TRANSACTIONS');
  check(finBreaker?.state === 'CLOSED', '104. Financial circuit breaker initially CLOSED');
  check(finBreaker?.failureCount === 0, '105. Initial failure count is 0');

  // Recording single failure increments count without tripping
  gov.recordFailure('real', 'FINANCIAL_TRANSACTIONS', 'Stripe API network timeout 1');
  const b1 = gov.repo.getCircuitBreaker('real', 'FINANCIAL_TRANSACTIONS');
  check(b1?.failureCount === 1, '106. First failure increments failureCount to 1');
  check(b1?.state === 'CLOSED', '107. Breaker remains CLOSED under threshold');

  // Recording second failure
  gov.recordFailure('real', 'FINANCIAL_TRANSACTIONS', 'Stripe API network timeout 2');
  const b2 = gov.repo.getCircuitBreaker('real', 'FINANCIAL_TRANSACTIONS');
  check(b2?.failureCount === 2, '108. Second failure increments failureCount to 2');

  // Third failure reaches threshold (3) -> trips to OPEN!
  gov.recordFailure('real', 'FINANCIAL_TRANSACTIONS', 'Stripe API connection refused');
  const b3 = gov.repo.getCircuitBreaker('real', 'FINANCIAL_TRANSACTIONS');
  check(b3?.state === 'OPEN', '109. Third failure trips circuit breaker to OPEN');
  check(Boolean(b3?.lastTrippedAt), '110. lastTrippedAt timestamp recorded');

  // While breaker is OPEN, matching actions are immediately BLOCKED
  const evalTripped = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-pricing-blocked',
    actionName: 'adjust_tier_pricing',
    category: 'PRICING',
    costUsd: 50,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalTripped.classification === 'BLOCKED', '111. Action in tripped domain immediately BLOCKED by circuit breaker');
  check(evalTripped.circuitBreakerState === 'OPEN', '112. Evaluation result circuitBreakerState reports OPEN');

  // Non-admin blocked from resetting circuit breaker
  let opResetBlocked = false;
  try {
    gov.resetCircuitBreaker({
      workspaceId: 'real',
      breakerName: 'FINANCIAL_TRANSACTIONS',
      principal: operatorPrincipal,
    });
  } catch {
    opResetBlocked = true;
  }
  check(opResetBlocked, '113. Operator role blocked from resetting circuit breaker via RBAC');

  // Admin resets circuit breaker
  const bReset = gov.resetCircuitBreaker({
    workspaceId: 'real',
    breakerName: 'FINANCIAL_TRANSACTIONS',
    principal: adminPrincipal,
    reason: 'Stripe webhook connectivity restored',
  });
  check(bReset.state === 'CLOSED', '114. Admin successfully resets circuit breaker to CLOSED');
  check(bReset.failureCount === 0, '115. Failure count reset to 0');

  // 116-128: Agent & Integration Permissions Matrix
  const pol = gov.getPolicy('real');
  check(Boolean(pol.agentPolicies.research), '116. Agent policy for research configured');
  check(Boolean(pol.agentPolicies.content), '117. Agent policy for content configured');
  check(Boolean(pol.agentPolicies.ads), '118. Agent policy for ads configured');
  check(Boolean(pol.agentPolicies.sales), '119. Agent policy for sales configured');
  check(Boolean(pol.agentPolicies.operations), '120. Agent policy for operations configured');
  check(Boolean(pol.agentPolicies.auditor), '121. Agent policy for auditor configured');

  // Content agent attempting pricing change is BLOCKED by agent policy
  const evalAgentBlocked = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-agent-bl-1',
    actionName: 'pricing_change',
    category: 'PRICING',
    proposingAgent: 'content',
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalAgentBlocked.classification === 'BLOCKED', '122. Content agent blocked from pricing category');

  // Researcher agent executing simulation is ALLOWED
  const evalResearchSim = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-agent-sim-1',
    actionName: 'simulate_churn_rate',
    category: 'SIMULATION',
    proposingAgent: 'research',
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalResearchSim.classification === 'ALLOWED', '123. Research agent allowed to run simulations');

  // Integration permissions: Read-only stripe blocks write
  const evalStripeWrite = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-stripe-write',
    actionName: 'create_refund',
    category: 'FINANCIAL',
    integrationId: 'stripe',
    costUsd: 100,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalStripeWrite.classification === 'BLOCKED', '124. Write to read-only stripe integration is BLOCKED');

  // Read-write CRM integration allowed
  const evalCrmWrite = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-crm-write',
    actionName: 'sync_contacts',
    category: 'OPERATIONAL',
    integrationId: 'crm',
    costUsd: 10,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalCrmWrite.classification === 'ALLOWED', '125. Write to read-write CRM integration is ALLOWED');

  // Canonical blacklists cannot be bypassed by any agent
  const evalExecBlacklist = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-exec-bl',
    actionName: 'direct_bank_transfer',
    category: 'FINANCIAL',
    proposingAgent: 'executive',
    actorUserId: adminPrincipal.userId,
    actorRole: 'admin',
  });
  check(evalExecBlacklist.classification === 'BLOCKED', '126. Executive agent cannot bypass hard blacklist');

  check(pol.blacklistedActions.includes('delete_customer_records'), '127. Blacklist includes delete_customer_records invariant');
  check(pol.blacklistedActions.includes('wipe_database_tables'), '128. Blacklist includes wipe_database_tables invariant');

  // 129-138: Workspace Isolation (Real vs Demo)
  const realPolicy = gov.getPolicy('real');
  const demoPolicy = gov.getPolicy('demo');
  check(realPolicy.workspaceId === 'real', '129. Real policy strictly scoped to real workspace');
  check(demoPolicy.workspaceId === 'demo', '130. Demo policy strictly scoped to demo workspace');

  // Engaging emergency stop in demo DOES NOT affect real!
  gov.engageEmergencyStop({
    workspaceId: 'demo',
    principal: adminPrincipal,
    reason: 'Demo safety pause',
  });
  check(gov.repo.getEmergencyStop('demo').isActive === true, '131. Emergency stop active in demo workspace');
  check(gov.repo.getEmergencyStop('real').isActive === false, '132. Emergency stop remains INACTIVE in real workspace');

  // Evaluation in real remains ALLOWED while demo is stopped
  const evalRealWhileDemoStopped = gov.evaluateAction({
    workspaceId: 'real',
    actionId: 'act-real-ws-iso',
    actionName: 'sync_crm_contacts',
    category: 'OPERATIONAL',
    costUsd: 10,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalRealWhileDemoStopped.classification === 'ALLOWED', '133. Real workspace execution unhindered by demo emergency stop');

  // Evaluation in demo is BLOCKED
  const evalDemoWhileStopped = gov.evaluateAction({
    workspaceId: 'demo',
    actionId: 'act-demo-ws-iso',
    actionName: 'sync_crm_contacts',
    category: 'OPERATIONAL',
    costUsd: 10,
    actorUserId: operatorPrincipal.userId,
    actorRole: 'operator',
  });
  check(evalDemoWhileStopped.classification === 'BLOCKED', '134. Demo workspace execution BLOCKED by demo emergency stop');

  // Clear demo emergency stop
  gov.clearEmergencyStop({ workspaceId: 'demo', principal: adminPrincipal, reason: 'Demo test finished' });
  check(gov.repo.getEmergencyStop('demo').isActive === false, '135. Demo emergency stop cleared');

  // Spend isolation
  gov.recordExecutedSpend('demo', 500);
  const realSpendCheck = gov.repo.getDailySpend('real');
  const demoSpendCheck = gov.repo.getDailySpend('demo');
  check(demoSpendCheck.totalSpend >= 500, '136. Demo spend recorded in demo bucket');
  check(realSpendCheck.totalSpend !== demoSpendCheck.totalSpend, '137. Real spend completely isolated from demo spend');

  // Cross-workspace query isolation
  const realAudits = gov.repo.listAuditRecords('real', 10);
  check(realAudits.every((a) => a.workspaceId === 'real'), '138. Real audit queries return zero demo records');

  // 139-148: Policy Versioning & Rollback
  const vInitial = gov.getPolicy('real');
  const initialVersionNum = vInitial.version;

  const vNext = gov.updatePolicy({
    workspaceId: 'real',
    principal: adminPrincipal,
    changeSummary: 'Updated financial limits and rule descriptions',
    financialLimits: { maxCostPerActionWithoutApproval: 750 },
  });
  check(vNext.version === initialVersionNum + 1, '139. Policy update increments version number by 1');
  check(vNext.financialLimits.maxCostPerActionWithoutApproval === 750, '140. Updated limit reflected in active policy');

  const history = gov.getPolicyVersions('real');
  check(history.length >= 2, '141. Policy version history contains multiple immutable snapshots');
  check(history[0].version > history[1].version, '142. Version history ordered in descending version sequence');

  // Rollback to initial version
  const rolledBack = gov.rollbackPolicy({
    workspaceId: 'real',
    targetVersion: initialVersionNum,
    principal: adminPrincipal,
    reason: 'Reverting experimental spend increase',
  });
  check(rolledBack.version === vNext.version + 1, '143. Rollback creates new version increment');
  check(
    rolledBack.financialLimits.maxCostPerActionWithoutApproval === vInitial.financialLimits.maxCostPerActionWithoutApproval,
    '144. Rolled back policy restores target version financial limits'
  );

  // Non-admin blocked from rollback
  let opRollbackBlocked = false;
  try {
    gov.rollbackPolicy({
      workspaceId: 'real',
      targetVersion: 1,
      principal: operatorPrincipal,
      reason: 'Unauthorized rollback',
    });
  } catch {
    opRollbackBlocked = true;
  }
  check(opRollbackBlocked, '145. Operator blocked from policy rollback via RBAC');

  // Rollback to non-existent version throws
  let invalidVersionRollbackBlocked = false;
  try {
    gov.rollbackPolicy({
      workspaceId: 'real',
      targetVersion: 9999,
      principal: adminPrincipal,
      reason: 'Rollback to fake version',
    });
  } catch {
    invalidVersionRollbackBlocked = true;
  }
  check(invalidVersionRollbackBlocked, '146. Rollback to non-existent version throws error');

  const postRollbackHistory = gov.getPolicyVersions('real');
  check(postRollbackHistory.length === history.length + 1, '147. Rollback snapshot appended to version history');
  check(postRollbackHistory[0].changeSummary.includes('Rollback'), '148. Change summary records rollback rationale');

  // 149-156: Immutable SQLite Audit Trail
  const recentAudits = gov.repo.listAuditRecords('real', 50);
  check(recentAudits.length > 10, '149. Immutable audit trail contains comprehensive log entries');
  const sampleAudit = recentAudits[0];
  check(Boolean(sampleAudit.auditId), '150. Audit entry contains canonical auditId');
  check(Boolean(sampleAudit.actorUserId), '151. Audit entry contains actorUserId');
  check(Boolean(sampleAudit.actorRole), '152. Audit entry contains actorRole');
  check(Boolean(sampleAudit.classification), '153. Audit entry contains classification');
  check(Boolean(sampleAudit.outcome), '154. Audit entry contains outcome');
  check(typeof sampleAudit.riskScore === 'number', '155. Audit entry contains numerical riskScore');
  check(Boolean(sampleAudit.createdAt), '156. Audit entry contains createdAt ISO timestamp');

  // 157-161: Governed Tools Execution via ToolRegistry
  const toolRegistry = globalToolRegistry;

  const toolGovEval = await toolRegistry.executeTool(
    'evaluate_governance_policy',
    { workspaceId: 'real', actionName: 'sync_crm_contacts', category: 'OPERATIONAL' },
    adminPrincipal
  );
  check(toolGovEval.status === 'SUCCESS', '157. Governed tool evaluate_governance_policy executes successfully');
  check(toolGovEval.result.classification === 'ALLOWED', '158. Tool evaluation returns ALLOWED classification');

  const toolSodCheck = await toolRegistry.executeTool(
    'check_separation_of_duties',
    { workspaceId: 'real', actionName: 'purchase_server', proposerId: 'alice', approverId: 'bob' },
    adminPrincipal
  );
  check(toolSodCheck.status === 'SUCCESS', '159. Governed tool check_separation_of_duties passes with distinct parties');
  check(toolSodCheck.result.separationValid === true, '160. Separation valid confirmed for alice !== bob');

  const toolAuditInspect = await toolRegistry.executeTool(
    'inspect_governance_audit',
    { workspaceId: 'real', limit: 20 },
    adminPrincipal
  );
  check(toolAuditInspect.status === 'SUCCESS', '161. Governed tool inspect_governance_audit executes successfully');

  // 162-165: Cross-Engine Governance Integration & Auditor Verdict
  const decisionGov = gov.governDecisionAction({
    workspaceId: 'real',
    decisionId: 'dec-101',
    actionName: 'expand_enterprise_tier',
  });
  check(decisionGov.actionId === 'dec-101', '162. DecisionEngine action governed through governance layer');

  const autopilotGov = gov.governAutopilotAction({
    workspaceId: 'real',
    proposalId: 'prop-202',
    actionName: 'run_automated_ad_test',
  });
  check(autopilotGov.actionId === 'prop-202', '163. AutopilotEngine proposal governed through governance layer');

  const simGov = gov.governSimulationAction({
    workspaceId: 'real',
    scenarioId: 'scen-303',
    scenarioName: 'pricing_elasticity',
  });
  check(simGov.classification === 'ALLOWED', '164. SimulationEngine scenario governed as safe ALLOWED');

  const verdict = gov.runAuditorVerdict('real');
  check(verdict.status === 'COMPLIANT' && verdict.score === 100, '165. Governance Auditor Verdict confirms 100% COMPLIANT status');

  console.log(
    `✓ Phase 3.15 Business Autonomy Governance Engine (${passedChecks}/${passedChecks} checks passed)`
  );
}
