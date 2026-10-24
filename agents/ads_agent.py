"""Ads Agent (Agent #5).

Uses approved Product, Leads, and Content information to generate 3 ad concepts,
platform audience targeting, a 7-day testing protocol, budget framework, and measurement metrics.
Explicitly avoids guaranteeing results and requires manual ad deployment.
"""

from __future__ import annotations

import json
from typing import Any, Dict, Optional
from agents.base_agent import BaseAgent
from services.gemini_service import GeminiService
from utils.state import AgentName, WorkflowState


class AdsAgent(BaseAgent):
    """Agent #5: Generates targeted paid-acquisition testing frameworks."""

    def __init__(self, gemini_service: Optional[GeminiService] = None):
        super().__init__(
            name=AgentName.ADS,
            gemini_service=gemini_service,
            description="Creates 3 tested ad concepts, audience targeting, 7-day testing protocol, and budget matrix."
        )

    def validate_prerequisites(self, state: WorkflowState) -> tuple[bool, str]:
        """Enforces that Content stage must be approved first."""
        return state.can_run_stage(self.name)

    def execute(self, state: WorkflowState, user_instructions: str = "") -> Dict[str, Any]:
        """Generate 3 ad concepts with Hook, Copy, Headline, Visual concept, Targeting, 7-day testing plan, and [CHECK] tags."""
        brief = state.brief
        research_output = state.get_stage_output(AgentName.RESEARCH) or {}
        product_output = state.get_stage_output(AgentName.PRODUCT) or {}
        leads_output = state.get_stage_output(AgentName.LEADS) or {}
        content_output = state.get_stage_output(AgentName.CONTENT) or {}

        prompt = f"""
Design a lean 3-concept paid advertising framework and 7-day testing plan:

BUSINESS BRIEF:
1. What I sell: {brief.what_i_sell}
2. Who it's for: {brief.who_it_is_for}
3. Where they are: {brief.where_customers_are}
4. Budget & time: {brief.budget_and_time}
5. Unfair advantage: {brief.unfair_advantage}
6. 30-Day Goal: {brief.thirty_day_goal}

APPROVED RESEARCH GAP:
{research_output.get("gap", "")}

APPROVED PRODUCT OFFER:
{json.dumps(product_output.get("recommended_offer", product_output), indent=2)}

APPROVED LEADS ICP & SOURCES:
{json.dumps(leads_output.get("public_sources", leads_output), indent=2)}

APPROVED CONTENT PILLARS & HOOKS:
{json.dumps(content_output.get("five_alternative_hooks", content_output), indent=2)}

USER INSTRUCTIONS:
{user_instructions or "None provided. Produce the 3 ad concepts and 7-day test plan according to reference specifications."}
"""

        system_instruction = (
            "You are the ADS AGENT (Agent #5) of the AI Business Team.\n"
            "Input: Business Brief + APPROVED Research + APPROVED Product + APPROVED Leads + APPROVED Content.\n"
            "Produce:\n"
            "1. THREE ad concepts. For each concept, include:\n"
            "   - Hook (scroll-stopping hook)\n"
            "   - Copy (ad body copy)\n"
            "   - Headline (punchy headline)\n"
            "   - Visual concept (creative image, video, or diagram direction)\n"
            "   - Targeting (who to target: platform, demographic, interests/keywords)\n"
            "2. 7-Day Testing Plan (practical day-by-day protocol for a lean test budget).\n\n"
            "STRICT RULES:\n"
            "- Flag every unprovable claim or assumption with [CHECK].\n"
            "- Do NOT promise or guarantee results or revenue.\n"
            "- Keep wording concise and beginner-friendly."
        )

        schema_description = """
{
  "ad_concepts": [
    {
      "concept_number": 1,
      "concept_name": "Concept 1 Title / Angle (e.g. Problem-Solution)",
      "hook": "Opening hook line",
      "copy": "Full ad copy text. Flag any unprovable claim with [CHECK].",
      "headline": "Ad headline",
      "visual_concept": "Visual description (e.g. split-screen screenshot, simple text-on-screen, whiteboard diagram)",
      "targeting": "Audience targeting parameters (platform, audience size, job titles/interests)"
    },
    {
      "concept_number": 2,
      "concept_name": "Concept 2 Title / Angle (e.g. Contrarian / Myth-Buster)",
      "hook": "Opening hook line",
      "copy": "Full ad copy text with [CHECK] on unprovable claims.",
      "headline": "Ad headline",
      "visual_concept": "Visual description",
      "targeting": "Audience targeting parameters"
    },
    {
      "concept_number": 3,
      "concept_name": "Concept 3 Title / Angle (e.g. Direct Offer / Speed to Value)",
      "hook": "Opening hook line",
      "copy": "Full ad copy text with [CHECK] on unprovable claims.",
      "headline": "Ad headline",
      "visual_concept": "Visual description",
      "targeting": "Audience targeting parameters"
    }
  ],
  "seven_day_testing_plan": [
    {
      "day_range": "Day 1-2",
      "action": "Launch all 3 concepts at $10-$20/day per concept",
      "metric_to_watch": "Click-Through Rate (CTR) and Cost Per Click (CPC)"
    },
    {
      "day_range": "Day 3-4",
      "action": "Identify the lowest performing ad and pause it. Reallocate budget to top 2.",
      "metric_to_watch": "Engagement and landing page visit quality"
    },
    {
      "day_range": "Day 5-6",
      "action": "Test 2 hook variations on the winning concept.",
      "metric_to_watch": "Conversion or lead inquiry rate"
    },
    {
      "day_range": "Day 7",
      "action": "Final review of cost per response. Decide whether to proceed with manual sales conversations.",
      "metric_to_watch": "Overall lead quality and cost per qualified conversation"
    }
  ],
  "testing_budget_recommendation": "Lean initial budget recommendation (e.g. $100-$200 total for 7 days)",
  "unprovable_claims_to_verify": [
    "[CHECK] List of claims in ad copy that must be verified by the user before publishing"
  ]
}
"""

        return self.gemini.generate_structured_json(
            prompt=prompt,
            system_instruction=system_instruction,
            schema_description=schema_description,
            temperature=0.3,
        )
