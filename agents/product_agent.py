"""Product Agent (Agent #2).

Uses the Business Brief and approved Research output to evaluate product/service
concepts, formulate the winning offer, deliverables, pricing framework, and validation plan.
"""

from __future__ import annotations

import json
from typing import Any, Dict, Optional
from agents.base_agent import BaseAgent
from services.gemini_service import GeminiService
from utils.state import AgentName, WorkflowState


class ProductAgent(BaseAgent):
    """Agent #2: Synthesizes research into a high-leverage productized offer."""

    def __init__(self, gemini_service: Optional[GeminiService] = None):
        super().__init__(
            name=AgentName.PRODUCT,
            gemini_service=gemini_service,
            description="Designs and packages the recommended offer, deliverables, pricing, and validation plan."
        )

    def validate_prerequisites(self, state: WorkflowState) -> tuple[bool, str]:
        """Enforces that Research must be explicitly approved first."""
        return state.can_run_stage(self.name)

    def execute(self, state: WorkflowState, user_instructions: str = "") -> Dict[str, Any]:
        """Formulate 5 product/service ideas, score them, recommend one, write customer-facing paragraph, and flag 3 [CHECK] items."""
        brief = state.brief
        research_output = state.get_stage_output(AgentName.RESEARCH) or {}

        prompt = f"""
Transform the Business Brief and APPROVED Research into 5 concrete product/service ideas:

BUSINESS BRIEF:
1. What I sell: {brief.what_i_sell}
2. Who it's for: {brief.who_it_is_for}
3. Where they are: {brief.where_customers_are}
4. Budget & time: {brief.budget_and_time}
5. Unfair advantage: {brief.unfair_advantage}
6. 30-Day Goal: {brief.thirty_day_goal}

APPROVED RESEARCH MARKET SNAPSHOT:
{json.dumps(research_output, indent=2)}

USER INSTRUCTIONS / REVISION FEEDBACK:
{user_instructions or "None provided. Produce the 5 product ideas, scoring, recommended offer, customer paragraph, and 3 confirmation items."}
"""

        system_instruction = (
            "You are the PRODUCT AGENT (Agent #2) of the AI Business Team.\n"
            "Input: Business Brief + APPROVED Research output.\n"
            "Deliverables required:\n"
            "1. FIVE possible product/service ideas.\n"
            "   Score each idea from 1 to 5 on:\n"
            "   - Demand (1-5)\n"
            "   - Ease (1-5)\n"
            "   - Profit potential (1-5)\n"
            "   - Fit (1-5)\n"
            "   - Speed (1-5)\n"
            "2. Recommend ONE offer from the five.\n"
            "3. Write the recommended offer as ONE customer-facing paragraph (written directly to the potential customer).\n"
            "4. Give exactly 3 things the user must confirm, each flagged with [CHECK].\n\n"
            "STRICT RULES:\n"
            "- Do not automatically claim that the offer will make money or guarantee results.\n"
            "- Keep wording concise, clear, and beginner-friendly."
        )

        schema_description = """
{
  "ideas": [
    {
      "idea_number": 1,
      "name": "Idea 1 Title",
      "description": "Short 1-2 sentence description of what this product/service is",
      "scores": {
        "demand": 4,
        "ease": 4,
        "profit_potential": 4,
        "fit": 5,
        "speed": 4
      },
      "total_score": 21
    },
    {
      "idea_number": 2,
      "name": "Idea 2 Title",
      "description": "Short description",
      "scores": {
        "demand": 3,
        "ease": 4,
        "profit_potential": 3,
        "fit": 4,
        "speed": 4
      },
      "total_score": 18
    },
    {
      "idea_number": 3,
      "name": "Idea 3 Title",
      "description": "Short description",
      "scores": {
        "demand": 4,
        "ease": 3,
        "profit_potential": 5,
        "fit": 4,
        "speed": 3
      },
      "total_score": 19
    },
    {
      "idea_number": 4,
      "name": "Idea 4 Title",
      "description": "Short description",
      "scores": {
        "demand": 3,
        "ease": 5,
        "profit_potential": 3,
        "fit": 3,
        "speed": 5
      },
      "total_score": 19
    },
    {
      "idea_number": 5,
      "name": "Idea 5 Title",
      "description": "Short description",
      "scores": {
        "demand": 5,
        "ease": 2,
        "profit_potential": 5,
        "fit": 4,
        "speed": 2
      },
      "total_score": 18
    }
  ],
  "recommended_offer": {
    "name": "Winning Offer Name",
    "why_recommended": "Brief explanation of why this offer wins on the criteria",
    "customer_facing_paragraph": "A single customer-facing paragraph explaining the offer directly to the prospective client.",
    "things_to_confirm": [
      "[CHECK] First specific assumption or deliverable user must confirm with real buyers",
      "[CHECK] Second specific capability, price point, or access requirement user must confirm",
      "[CHECK] Third technical, logistical, or timeline requirement user must confirm"
    ]
  }
}
"""

        return self.gemini.generate_structured_json(
            prompt=prompt,
            system_instruction=system_instruction,
            schema_description=schema_description,
            temperature=0.3,
        )
