"""Workflow Orchestrator.

Coordinates execution across all 7 specialized agents, strictly enforcing
human approval gates between stages and managing shared state persistence.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from agents.ads_agent import AdsAgent
from agents.base_agent import BaseAgent
from agents.content_agent import ContentAgent
from agents.leads_agent import LeadsAgent
from agents.operations_agent import OperationsAgent
from agents.product_agent import ProductAgent
from agents.research_agent import ResearchAgent
from agents.sales_agent import SalesAgent
from services.gemini_service import GeminiService
from utils.state import AgentName, RealLead, StageStatus, WorkflowState


class ApprovalGateError(PermissionError):
    """Raised when an attempt is made to execute an agent without approved upstream stages."""
    pass


class WorkflowOrchestrator:
    """Master workflow orchestrator managing state, approval gates, and agent execution."""

    PIPELINE_ORDER = [
        AgentName.RESEARCH,
        AgentName.PRODUCT,
        AgentName.LEADS,
        AgentName.CONTENT,
        AgentName.ADS,
        AgentName.SALES,
        AgentName.OPERATIONS,
    ]

    def __init__(
        self,
        state: Optional[WorkflowState] = None,
        gemini_service: Optional[GeminiService] = None,
        data_dir: str | Path = "data",
    ):
        self.state = state or WorkflowState()
        self.gemini = gemini_service or GeminiService()
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)

        # Instantiate pipeline agents
        self.agents: Dict[str, BaseAgent] = {
            AgentName.RESEARCH.value: ResearchAgent(self.gemini),
            AgentName.PRODUCT.value: ProductAgent(self.gemini),
            AgentName.LEADS.value: LeadsAgent(self.gemini),
            AgentName.CONTENT.value: ContentAgent(self.gemini),
            AgentName.ADS.value: AdsAgent(self.gemini),
            AgentName.SALES.value: SalesAgent(self.gemini),
            AgentName.OPERATIONS.value: OperationsAgent(self.gemini),
        }

    def get_agent(self, stage: str | AgentName) -> BaseAgent:
        """Get agent instance by stage name."""
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)
        if stage_str not in self.agents:
            raise KeyError(f"Unknown agent '{stage_str}'. Available: {list(self.agents.keys())}")
        return self.agents[stage_str]

    def can_run_agent(self, stage: str | AgentName) -> tuple[bool, str]:
        """Check whether approval gates permit running this agent."""
        return self.state.can_run_stage(stage)

    def run_agent(
        self,
        stage: str | AgentName,
        user_instructions: str = ""
    ) -> Dict[str, Any]:
        """Execute a specific agent after validating approval gates."""
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)
        allowed, reason = self.can_run_agent(stage_str)
        if not allowed:
            raise ApprovalGateError(
                f"Cannot execute '{stage_str}'. Approval gate blocked: {reason}"
            )

        agent = self.get_agent(stage_str)
        output = agent.run(self.state, user_instructions=user_instructions)
        self.save_state()
        return output

    def approve_stage(
        self,
        stage: str | AgentName,
        notes: str = "",
        reviewer: str = "Human Reviewer"
    ) -> tuple[bool, str]:
        """Approve stage output, opening the gate for downstream agents."""
        success, message = self.state.approve_stage(stage, notes=notes, reviewer=reviewer)
        if success:
            self.save_state()
        return success, message

    def reject_stage(
        self,
        stage: str | AgentName,
        feedback: str,
        reviewer: str = "Human Reviewer"
    ) -> tuple[bool, str]:
        """Reject stage output or request revisions."""
        success, message = self.state.reject_stage(stage, feedback=feedback, reviewer=reviewer)
        if success:
            self.save_state()
        return success, message

    def get_next_runnable_stage(self) -> Optional[AgentName]:
        """Find the next stage in the pipeline ready to run."""
        for stage in self.PIPELINE_ORDER:
            status = self.state.stage_statuses.get(stage.value, StageStatus.PENDING)
            # If it's already approved, proceed to next
            if status == StageStatus.APPROVED:
                continue
            # If completed but unapproved, human review is needed next
            if status == StageStatus.COMPLETED:
                return None  # Waiting for human approval!
            # If pending or needs revision, can it run?
            can_run, _ = self.can_run_agent(stage)
            if can_run:
                return stage
        return None

    def get_pending_approval_stage(self) -> Optional[AgentName]:
        """Find any stage that has completed execution but awaits human approval."""
        for stage in self.PIPELINE_ORDER:
            status = self.state.stage_statuses.get(stage.value, StageStatus.PENDING)
            if status == StageStatus.COMPLETED and not self.state.is_stage_approved(stage):
                return stage
        return None

    def save_state(self, filename: str = "workflow_state.json") -> Path:
        """Persist current workflow state to disk."""
        filepath = self.data_dir / filename
        self.state.save_to_file(filepath)
        return filepath

    def set_real_lead(self, lead: RealLead) -> None:
        """Set the user's first real lead for Agent #6 (Sales Agent)."""
        self.state.set_real_lead(lead)

    def clear_real_lead(self) -> None:
        """Clear the stored real lead."""
        self.state.clear_real_lead()

    def load_state(self, filename: str = "workflow_state.json") -> None:
        """Load state from disk."""
        filepath = self.data_dir / filename
        if filepath.exists():
            self.state = WorkflowState.load_from_file(filepath)

    def generate_final_report_markdown(self) -> str:
        """Compile a comprehensive human-readable Markdown dossier."""
        brief = self.state.brief
        research = self.state.get_stage_output(AgentName.RESEARCH) or {}
        product = self.state.get_stage_output(AgentName.PRODUCT) or {}
        leads = self.state.get_stage_output(AgentName.LEADS) or {}
        content = self.state.get_stage_output(AgentName.CONTENT) or {}
        ads = self.state.get_stage_output(AgentName.ADS) or {}
        sales = self.state.get_stage_output(AgentName.SALES) or {}
        ops = self.state.get_stage_output(AgentName.OPERATIONS) or {}

        md = []
        md.append("# AI Business Team - Executive Go-To-Market Dossier\n")
        md.append("### AI Money-Making Team: 7-Agent Commercial Engine\n")
        md.append("> Formulated by a coordinated team of 7 specialized AI Agents with human approval at every stage.\n")
        md.append("---\n")

        # 1. Executive Summary & Status
        md.append("## 1. Executive Summary & Operations Status Board\n")
        status_board = ops.get("status_board", {})
        md.append(f"- **Workflow Status**: {status_board.get('workflow_status', 'Complete')}")
        md.append(f"- **Quality Rating**: {status_board.get('quality_rating', 'Operational Grade')}")
        md.append(f"- **Executive Verdict**: {status_board.get('executive_verdict', 'Validated for Execution')}\n")

        exec_dossier = ops.get("final_executive_dossier", {})
        if exec_dossier:
            md.append(f"**Executive Dossier**: {exec_dossier.get('summary', '')}\n")
            md.append(f"**Immediate Next Action**: {exec_dossier.get('next_immediate_action', '')}\n")

        # 2. Business Baseline
        md.append("## 2. Business Brief Baseline\n")
        md.append(f"- **What I Sell**: {brief.what_i_sell}")
        md.append(f"- **Target Customer**: {brief.who_it_is_for}")
        md.append(f"- **Channels**: {brief.where_customers_are}")
        md.append(f"- **Budget & Time**: {brief.budget_and_time}")
        md.append(f"- **Unfair Advantage**: {brief.unfair_advantage}")
        md.append(f"- **30-Day Goal**: {brief.thirty_day_goal}\n")

        # 3. Market Research
        md.append("## 3. Market & Competitive Research (Agent #1)\n")
        md.append(f"**Overview**: {research.get('market_overview', 'N/A')}\n")
        audience = research.get("target_audience_insights", {})
        if audience:
            md.append(f"**Primary Profile**: {audience.get('primary_demographic', '')}")
            md.append("**Core Pain Points**:")
            for p in audience.get("core_pain_points", []):
                md.append(f"  - {p}")
            md.append(f"**Readiness to Pay**: {audience.get('readiness_to_pay', '')}\n")

        # 4. Product Strategy
        md.append("## 4. Product Offer & Positioning (Agent #2)\n")
        rec_offer = product.get("recommended_offer", {})
        md.append(f"**Offer Title**: {rec_offer.get('name', 'N/A')}")
        md.append(f"**Positioning**: {rec_offer.get('positioning_statement', 'N/A')}")
        md.append(f"**Problem Solved**: {rec_offer.get('core_problem_solved', 'N/A')}")
        md.append("**Deliverables**:")
        for d in rec_offer.get("deliverables", []):
            md.append(f"  - {d}")
        pricing = rec_offer.get("pricing_framework", {})
        md.append(f"**Pricing Framework**: Starter: {pricing.get('tier_starter', 'N/A')} | Standard: {pricing.get('tier_standard', 'N/A')}\n")

        # 5. Leads & ICP
        md.append("## 5. Ideal Customer Profile & Lead Sourcing (Agent #3)\n")
        icp = leads.get("icp_definition", {})
        md.append(f"- **Target Vertical**: {icp.get('target_industry', 'N/A')}")
        md.append(f"- **Company Size**: {icp.get('company_headcount', 'N/A')} ({icp.get('annual_revenue_band', 'N/A')})")
        md.append(f"- **Decision Makers**: {', '.join(icp.get('key_decision_makers', []))}")
        md.append(f"- **Anti-Fabrication Notice**: {leads.get('anti_fabrication_audit', 'All profiles are structural archetypes.')}\n")

        # 6. Content Engine
        md.append("## 6. Organic Content Engine (Agent #4)\n")
        strat = content.get("content_strategy", {})
        md.append(f"**Core Narrative**: {strat.get('core_narrative', 'N/A')}\n")
        md.append("**7-Day Calendar Sample**:")
        for item in content.get("seven_day_calendar", [])[:3]:
            md.append(f"- **Day {item.get('day')}** ({item.get('format')}): {item.get('hook')}")
        md.append("")

        # 7. Paid Ads Framework
        md.append("## 7. Paid Advertising Testing Protocol (Agent #5)\n")
        for i, c in enumerate(ads.get("concepts", []), 1):
            md.append(f"### Ad Concept {i}: {c.get('name', '')} ({c.get('platform', '')})")
            md.append(f"- **Headline**: {c.get('headline', '')}")
            md.append(f"- **Primary Copy**: {c.get('primary_copy', '')}")
            md.append(f"- **Creative Staging**: {c.get('creative_direction', '')}\n")
        md.append(f"> Note: {ads.get('compliance_safety_notice', 'Manual launch required. No guaranteed ROI.')}\n")

        # 8. Sales Playbook
        md.append("## 8. Consultative Sales Enablement (Agent #6)\n")
        if self.state.has_real_lead():
            lead = self.state.real_lead
            md.append(f"### Target Prospect (User-Provided Lead): {lead.name} ({lead.company})\n")
            md.append(f"- **URL / Profile**: {lead.website_or_profile or lead.profile_or_website_url}")
            md.append(f"- **Prospect Notes**: {lead.observed_pain_point or lead.relevant_info}\n")

        outreach = sales.get("personalized_outreach_message") or sales.get("first_outreach_message")
        if outreach:
            md.append("**Personalized Outreach Message**:")
            md.append(f"```text\n{outreach}\n```\n")
        elif sales.get("cold_outreach_templates"):
            md.append("**Sample Cold Outreach**:")
            for t in sales.get("cold_outreach_templates", [])[:1]:
                md.append(f"```text\nSubject: {t.get('subject_line', 'quick question')}\n\n{t.get('body', '')}\n```\n")

        follow_up = sales.get("follow_up_message")
        if follow_up:
            md.append(f"**Follow-Up Message**:\n```text\n{follow_up}\n```\n")

        objections = sales.get("top_three_objections") or sales.get("discovery_questions")
        if objections:
            md.append("**Objections & Key Angles**:")
            if isinstance(objections, list):
                for obj in objections[:4]:
                    md.append(f"- {obj}")
            elif isinstance(objections, dict):
                for k, v in objections.items():
                    md.append(f"- **{k}**: {v}")
            md.append("")

        # 9. Operations 4-Week Sprint Plan
        md.append("## 9. Operations & Four-Week Sprint Execution Roadmap (Agent #7)\n")
        if ops.get("daily_checklist"):
            md.append("**Daily / Priority Checklist**:")
            daily_chk = ops.get("daily_checklist", {})
            if isinstance(daily_chk, dict):
                for duration, tasks in daily_chk.items():
                    md.append(f"- **{duration.replace('_', ' ').title()}**:")
                    for t in (tasks if isinstance(tasks, list) else [str(tasks)]):
                        md.append(f"  - [ ] {t}")
            elif isinstance(daily_chk, list):
                for item in daily_chk:
                    md.append(f"- [ ] {item}")
            md.append("")
        if ops.get("one_metric_that_matters"):
            omtm = ops.get("one_metric_that_matters")
            if isinstance(omtm, dict):
                md.append(f"**One Metric That Matters**: {omtm.get('metric_name', '')} (Target: {omtm.get('target_30_day_goal', '')})\n")
            else:
                md.append(f"**One Metric That Matters**: {omtm}\n")
        if ops.get("when_to_stop_or_pivot"):
            stop_pivot = ops.get("when_to_stop_or_pivot")
            if isinstance(stop_pivot, dict):
                md.append(f"**Kill Metric**: {stop_pivot.get('kill_metric', '')}")
                md.append(f"**Pivot Recommendation**: {stop_pivot.get('recommended_pivot_direction', '')}\n")
            else:
                md.append(f"**When to Stop or Pivot**: {stop_pivot}\n")
        for week in ops.get("four_week_sprint_plan", []):
            md.append(f"### Week {week.get('week_number')}: {week.get('theme')}")
            md.append(f"**Milestone**: {week.get('core_milestone')}")
            for act in week.get("daily_actions", []):
                md.append(f"- {act}")
            md.append("")

        # 10. Comprehensive 12-Section Final Business Plan
        fbp = ops.get("final_business_plan") or {}
        dossier = ops.get("final_compiled_dossier") or {}
        rec_offer = product.get("recommended_offer") or {}
        audience = research.get("target_audience_insights") or {}

        md.append("## 10. Final Business Plan\n")
        md.append(f"### 1. Business Opportunity\n{fbp.get('business_opportunity') or dossier.get('core_offer_summary') or brief.what_i_sell}\n")
        md.append(f"### 2. Target Customer\n{fbp.get('target_customer') or dossier.get('target_customer_profile') or brief.who_it_is_for}\n")
        md.append(f"### 3. Market Research\n{fbp.get('market_research') or research.get('market_overview') or 'Comprehensive market research validated.'}\n")
        md.append(f"### 4. Recommended Product\n{fbp.get('recommended_product') or rec_offer.get('name') or 'Verified core service/product package.'}\n")
        md.append(f"### 5. Pricing\n{fbp.get('pricing') or dossier.get('pricing_and_unit_economics') or 'Tiered pilot and retainer pricing.'}\n")
        md.append(f"### 6. Lead Generation Strategy\n{fbp.get('lead_generation_strategy') or dossier.get('distribution_engine') or 'Direct prospect targeting.'}\n")
        md.append(f"### 7. Content Strategy\n{fbp.get('content_strategy') or 'Organic content teardowns and authority assets.'}\n")
        md.append(f"### 8. Advertising Strategy\n{fbp.get('advertising_strategy') or 'Lean multi-hook advertising tests.'}\n")
        md.append(f"### 9. Sales Strategy\n{fbp.get('sales_strategy') or dossier.get('sales_workflow') or 'Consultative outreach and objection handling.'}\n")

        thirty_day = fbp.get("thirty_day_action_plan") or dossier.get("thirty_day_action_roadmap") or []
        md.append("### 10. 30-Day Action Plan")
        if isinstance(thirty_day, list):
            for step in thirty_day:
                md.append(f"- {step}")
        else:
            md.append(str(thirty_day))
        md.append("")

        risks = fbp.get("risks") or [
            "Market delivery timing constraint - mitigated by clear sprint scope",
            "Lead response latency - mitigated by multi-touch follow-ups",
            "Scope creep - mitigated by fixed deliverable boundaries"
        ]
        md.append("### 11. Risks")
        for r in risks:
            md.append(f"- {r}")
        md.append("")

        next_steps = fbp.get("next_steps") or [
            f"Step 1: {dossier.get('founder_first_step_today', 'Identify your first 5 real prospects')}",
            "Step 2: Deploy personalized outreach using Sales Agent messaging",
            "Step 3: Secure discovery chats and onboard first pilot client"
        ]
        md.append("### 12. Next Steps")
        for s in next_steps:
            md.append(f"- {s}")
        md.append("")

        # 11. Audit Log
        md.append("## 11. Human Approval Audit Trail\n")
        for rec in self.state.approval_history:
            md.append(f"- **Stage `{rec.stage}`**: {rec.decision.upper()} by {rec.reviewer} on {rec.timestamp} - Notes: {rec.notes or rec.revision_feedback or 'None'}")

        md.append("\n---\n*Generated by AI Business Team. All models powered by Gemini API.*")
        return "\n".join(md)

    def export_dossier(self) -> tuple[Path, Path]:
        """Export both JSON and Markdown representations of the dossier."""
        json_path = self.data_dir / "business_dossier.json"
        md_path = self.data_dir / "business_dossier.md"

        with open(json_path, "w", encoding="utf-8") as f:
            json.dump({
                "brief": self.state.brief.model_dump(),
                "stages": self.state.stage_outputs,
                "approval_history": [r.model_dump() for r in self.state.approval_history],
                "metadata": self.state.metadata
            }, f, indent=2)

        md_content = self.generate_final_report_markdown()
        with open(md_path, "w", encoding="utf-8") as f:
            f.write(md_content)

        return json_path, md_path
