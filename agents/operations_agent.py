"""Operations Agent (Agent #7).

Coordinates the complete multi-agent business team: creates the status board,
audits workflow completeness, flags missing information, establishes the 30-day
weekly sprint execution plan, runs quality checks, and compiles the final business dossier.
"""

from __future__ import annotations

import json
from typing import Any, Dict, Optional
from agents.base_agent import BaseAgent
from services.gemini_service import GeminiService
from utils.state import AgentName, WorkflowState


class OperationsAgent(BaseAgent):
    """Agent #7: Executive coordinator and master operational orchestrator."""

    def __init__(self, gemini_service: Optional[GeminiService] = None):
        super().__init__(
            name=AgentName.OPERATIONS,
            gemini_service=gemini_service,
            description="Coordinates team execution, quality audits, weekly sprint plans, and master dossier synthesis."
        )

    def validate_prerequisites(self, state: WorkflowState) -> tuple[bool, str]:
        """Enforces that Sales stage must be approved first."""
        return state.can_run_stage(self.name)

    def execute(self, state: WorkflowState, user_instructions: str = "") -> Dict[str, Any]:
        """Synthesize all approved prior agent outputs into Daily Checklist (30/60/120m), One Metric, Kill Metric, and Compiled Dossier."""
        brief = state.brief
        all_approved_stages = {
            agent.value: state.get_stage_output(agent)
            for agent in [
                AgentName.RESEARCH,
                AgentName.PRODUCT,
                AgentName.LEADS,
                AgentName.CONTENT,
                AgentName.ADS,
                AgentName.SALES,
            ]
            if state.is_stage_approved(agent)
        }

        prompt = f"""
Synthesize the complete business operations engine from the Business Brief and ALL APPROVED outputs:

BUSINESS BRIEF:
1. What I sell: {brief.what_i_sell}
2. Who it's for: {brief.who_it_is_for}
3. Where they are: {brief.where_customers_are}
4. Budget & time: {brief.budget_and_time}
5. Unfair advantage: {brief.unfair_advantage}
6. 30-Day Goal: {brief.thirty_day_goal}

APPROVED PREVIOUS AGENT OUTPUTS:
{json.dumps(all_approved_stages, indent=2)}

USER INSTRUCTIONS / ADJUSTMENTS:
{user_instructions or "Synthesize into Daily Checklist (30/60/120 min), One Metric, Kill Metric, and Final Compiled Dossier."}
"""

        system_instruction = (
            "You are the OPERATIONS AGENT (Agent #7), Chief Operating Officer of the AI Business Team.\n"
            "Input: Business Brief + APPROVED outputs from ALL previous agents.\n"
            "Produce:\n"
            "1. Daily Checklist broken down by available time:\n"
            "   - 30 minutes: Highest-leverage minimum daily tasks.\n"
            "   - 60 minutes: Standard daily routine.\n"
            "   - 120 minutes: Full accelerated daily routine.\n"
            "2. One metric that matters: The single north star metric for the next 30 days.\n"
            "3. When to stop or pivot: The exact kill metric (threshold under which the founder must pivot or stop).\n"
            "4. Final compiled DOSSIER & COMPLETE 12-SECTION FINAL BUSINESS PLAN:\n"
            "   1. Business Opportunity\n"
            "   2. Target Customer\n"
            "   3. Market Research\n"
            "   4. Recommended Product\n"
            "   5. Pricing\n"
            "   6. Lead Generation Strategy\n"
            "   7. Content Strategy\n"
            "   8. Advertising Strategy\n"
            "   9. Sales Strategy\n"
            "   10. 30-Day Action Plan\n"
            "   11. Risks\n"
            "   12. Next Steps\n\n"
            "STRICT RULES:\n"
            "- Ground the execution in the founder's stated time & budget constraints.\n"
            "- Never fabricate statistics or guarantee revenue."
        )

        schema_description = """
{
  "daily_checklist": {
    "thirty_minutes": [
      "Task 1 (e.g. 5 minutes): Review new replies and qualified leads",
      "Task 2 (e.g. 15 minutes): Send 3-5 personalized messages to qualified leads",
      "Task 3 (e.g. 10 minutes): Publish 1 prepared social post or engage with 3 target accounts"
    ],
    "sixty_minutes": [
      "Task 1 (15 minutes): Lead identification & qualification into sheet",
      "Task 2 (25 minutes): Send 7-10 personalized outreach messages + follow-ups",
      "Task 3 (20 minutes): Publish daily post, engage with prospect comments, and update metrics"
    ],
    "one_hundred_twenty_minutes": [
      "Task 1 (30 minutes): In-depth prospect research & pipeline maintenance",
      "Task 2 (45 minutes): High-touch outreach, discovery calls, and active sales follow-ups",
      "Task 3 (30 minutes): Record 1 short video script or batch write content",
      "Task 4 (15 minutes): Daily metrics audit against the One Metric that Matters"
    ]
  },
  "one_metric_that_matters": {
    "metric_name": "The Single North Star Metric (e.g. Qualified Sales Conversations Held)",
    "target_30_day_goal": "Realistic numerical target (e.g. 15 completed discovery chats)",
    "why_this_metric": "Why focusing exclusively on this metric drives revenue and validates the offer"
  },
  "when_to_stop_or_pivot": {
    "kill_metric": "Exact threshold (e.g. If after 60 personalized outreaches you receive fewer than 2 responses...)",
    "what_to_evaluate": "The 3 diagnostic questions if the kill metric is hit (Offer problem vs ICP problem vs Messaging problem)",
    "recommended_pivot_direction": "First adjustment to make before abandoning the project"
  },
  "final_business_plan": {
    "business_opportunity": "Detailed breakdown of the commercial gap, market timing, and profit potential",
    "target_customer": "Target persona, company profile, buying triggers, and where they congregate",
    "market_research": "Verified industry trends, competitor landscape, customer friction, and demand signals",
    "recommended_product": "Core offer deliverable, scope, methodology, and positioning",
    "pricing": "Tiered pricing framework, pilot terms, and unit economics rationale",
    "lead_generation_strategy": "Search protocols, directories, qualifying criteria, and prospect discovery steps",
    "content_strategy": "Core messaging angles, hook formulas, 7-day distribution calendar, and nurture sequences",
    "advertising_strategy": "Lean testing concepts, platform targeting, budget allocation, and decision rules",
    "sales_strategy": "Consultative 1-to-1 outreach, follow-up cadence, discovery questions, and objection handling",
    "thirty_day_action_plan": [
      "Week 1: Setup, verified lead list creation, and initial outreach",
      "Week 2: Follow-up loops, content publishing, and low-budget ad testing",
      "Week 3: Discovery calls, offer validation, and closing pilot clients",
      "Week 4: Client onboarding, initial delivery, and case study collection"
    ],
    "risks": [
      "Risk 1: Operational or market bottleneck and mitigation",
      "Risk 2: Customer acquisition constraint and mitigation",
      "Risk 3: Resource/time constraint and mitigation"
    ],
    "next_steps": [
      "Step 1: Immediate action item for today",
      "Step 2: Key milestone for day 3",
      "Step 3: Key milestone for day 7"
    ]
  },
  "final_compiled_dossier": {
    "business_title": "Title of the Business",
    "core_offer_summary": "1-2 paragraph executive summary of the verified offer",
    "target_customer_profile": "Clear summary of who buys and where they hang out",
    "pricing_and_unit_economics": "Recommended pricing structure and deliverable scope",
    "distribution_engine": "Summary of organic content, paid ads testing, and direct outreach channels",
    "sales_workflow": "Summary of qualification, outreach cadence, and objection handling",
    "thirty_day_action_roadmap": [
      "Week 1: Exact milestone",
      "Week 2: Exact milestone",
      "Week 3: Exact milestone",
      "Week 4: Exact milestone"
    ],
    "founder_first_step_today": "The exact single action the user should complete immediately today"
  }
}
"""

        return self.gemini.generate_structured_json(
            prompt=prompt,
            system_instruction=system_instruction,
            schema_description=schema_description,
            temperature=0.3,
        )
