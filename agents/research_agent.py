"""Research Agent (Agent #1).

Researches user's business idea/problem, target market, competitors,
macro/micro trends, customer pain points, and validation opportunities.
"""

from __future__ import annotations

from typing import Any, Dict, Optional
from agents.base_agent import BaseAgent
from services.gemini_service import GeminiService
from utils.state import AgentName, WorkflowState


class ResearchAgent(BaseAgent):
    """Agent #1: Conducts comprehensive market and problem-space research."""

    def __init__(self, gemini_service: Optional[GeminiService] = None):
        super().__init__(
            name=AgentName.RESEARCH,
            gemini_service=gemini_service,
            description="Analyzes problem space, market demand, competitors, and customer pain points."
        )

    def validate_prerequisites(self, state: WorkflowState) -> tuple[bool, str]:
        """Research only requires a valid business brief."""
        return state.can_run_stage(self.name)

    def execute(self, state: WorkflowState, user_instructions: str = "") -> Dict[str, Any]:
        """Execute market research based on the business brief and optional research materials."""
        brief = state.brief
        optional_material = state.optional_research_notes or ""

        prompt = f"""
Understand the market before building anything. Produce a concise MARKET SNAPSHOT for:

BUSINESS BRIEF:
1. What I sell: {brief.what_i_sell}
2. Who it's for: {brief.who_it_is_for}
3. Where they are: {brief.where_customers_are}
4. My budget & time: {brief.budget_and_time}
5. My unfair advantage: {brief.unfair_advantage}
6. Goal for the next 30 days: {brief.thirty_day_goal}

OPTIONAL RESEARCH MATERIAL / USER NOTES:
{optional_material or "None provided by user."}

USER REVISION INSTRUCTIONS:
{user_instructions or "None provided. Conduct full initial market research."}
"""

        system_instruction = (
            "You are the RESEARCH AGENT (Agent #1) of the AI Business Team.\n"
            "Purpose: Understand the market before building anything.\n"
            "Output must be a concise MARKET SNAPSHOT containing:\n"
            "1. TRENDS: 3 things changing in the market.\n"
            "2. COMPETITORS: Up to 5 competitors (what they offer, price if known, praise, complaints, source).\n"
            "3. CUSTOMER PROBLEMS: Top 5 customer pains.\n"
            "4. DEMAND SIGNALS: Evidence people are already paying to solve the problem, or evidence demand is weak.\n"
            "5. GAP: One sentence describing what is not being done well.\n"
            "6. VERDICT: Strong / Medium / Weak market + single biggest risk.\n\n"
            "STRICT RULES:\n"
            "- Never invent facts.\n"
            "- Never invent competitors.\n"
            "- Never invent prices.\n"
            "- Never invent customer quotes.\n"
            "- Missing information must be [NEEDS INPUT].\n"
            "- Anything requiring user verification must be [CHECK].\n"
            "- Keep output beginner-friendly and concise."
        )

        schema_description = """
{
  "trends": [
    "Trend 1: 1st thing changing in the market",
    "Trend 2: 2nd thing changing in the market",
    "Trend 3: 3rd thing changing in the market"
  ],
  "competitors": [
    {
      "name": "Competitor name (or [NEEDS INPUT] if none known)",
      "offering": "What they offer",
      "price": "Price if known, or [NEEDS INPUT]",
      "praise": "What customers praise, or [CHECK]",
      "complaints": "What customers complain about, or [CHECK]",
      "source": "Source URL or platform if available, or [NEEDS INPUT]"
    }
  ],
  "customer_problems": [
    "Pain 1: 1st major customer pain point",
    "Pain 2: 2nd major customer pain point",
    "Pain 3: 3rd major customer pain point",
    "Pain 4: 4th major customer pain point",
    "Pain 5: 5th major customer pain point"
  ],
  "demand_signals": "Evidence people are already paying to solve the problem, or evidence that demand is weak",
  "gap": "One sentence describing what is not being done well in the current market.",
  "verdict": {
    "market_rating": "Strong / Medium / Weak",
    "single_biggest_risk": "The single biggest risk facing this concept",
    "summary": "Brief beginner-friendly verdict explanation"
  }
}
"""

        return self.gemini.generate_structured_json(
            prompt=prompt,
            system_instruction=system_instruction,
            schema_description=schema_description,
            temperature=0.3,
        )
