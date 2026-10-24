"""Leads Agent (Agent #3).

Uses approved Product output to define ICP, search parameters, lead sources,
qualification scoring rubric, and outreach preparation. Strictly forbids
fabricating fake personal contacts or verified emails.
"""

from __future__ import annotations

import json
from typing import Any, Dict, Optional
from agents.base_agent import BaseAgent
from services.gemini_service import GeminiService
from utils.state import AgentName, WorkflowState


class LeadsAgent(BaseAgent):
    """Agent #3: Defines prospect intelligence, ICP criteria, and sourcing playbooks."""

    def __init__(self, gemini_service: Optional[GeminiService] = None):
        super().__init__(
            name=AgentName.LEADS,
            gemini_service=gemini_service,
            description="Defines ICP criteria, lead sourcing channels, and qualification scoring rubric."
        )

    def validate_prerequisites(self, state: WorkflowState) -> tuple[bool, str]:
        """Enforces that Product stage must be approved first."""
        return state.can_run_stage(self.name)

    def execute(self, state: WorkflowState, user_instructions: str = "") -> Dict[str, Any]:
        """Generate targeted plan for finding 20 real leads, sources, queries, qualification criteria, and template."""
        brief = state.brief
        research_output = state.get_stage_output(AgentName.RESEARCH) or {}
        product_output = state.get_stage_output(AgentName.PRODUCT) or {}

        prompt = f"""
Build a real-world lead discovery plan based on the approved Product offer and Research:

BUSINESS BRIEF:
1. What I sell: {brief.what_i_sell}
2. Who it's for: {brief.who_it_is_for}
3. Where they are: {brief.where_customers_are}
4. Budget & time: {brief.budget_and_time}
5. Unfair advantage: {brief.unfair_advantage}
6. 30-Day Goal: {brief.thirty_day_goal}

APPROVED RESEARCH CONTEXT:
- Target Problems: {research_output.get("customer_problems", [])}
- Gap: {research_output.get("gap", "")}

APPROVED PRODUCT OFFER:
{json.dumps(product_output.get("recommended_offer", product_output), indent=2)}

USER INSTRUCTIONS / NOTES:
{user_instructions or "None provided. Produce the exact search plan for 20 real leads, sources, queries, criteria, and lead-sheet template."}
"""

        system_instruction = (
            "You are the LEADS AGENT (Agent #3) of the AI Business Team.\n"
            "Purpose: The reference system does NOT want fake leads.\n"
            "DO NOT generate fictional names, emails, phone numbers, companies, or URLs.\n\n"
            "Produce exactly:\n"
            "1. Exact search plan for finding 20 real leads (step-by-step for the user to execute).\n"
            "2. Public/approved sources the user can use (free/accessible platforms, directories, communities).\n"
            "3. Search queries (exact strings and filters to type into search engines/platforms).\n"
            "4. Lead qualification criteria (must-have signals, nice-to-have, and disqualifiers).\n"
            "5. Lead-sheet template (structure and instructions for recording real leads)."
        )

        schema_description = """
{
  "search_plan_for_20_leads": [
    "Step 1: Exact action for the user to identify first 5 leads",
    "Step 2: Exact action for the user to identify next 10 leads",
    "Step 3: Exact action for verifying and completing the 20 real leads"
  ],
  "public_sources": [
    {
      "source_name": "Platform or directory name (e.g. LinkedIn, Google Maps, Industry Directory)",
      "url_or_access": "How the user accesses it freely/legitimately",
      "why_best": "Why this source holds high-probability buyers for the approved offer"
    }
  ],
  "search_queries": [
    "Exact search query or Boolean filter string 1",
    "Exact search query or Boolean filter string 2",
    "Exact search query or Boolean filter string 3",
    "Exact search query or Boolean filter string 4"
  ],
  "qualification_criteria": {
    "must_have": [
      "Must-have requirement 1 (e.g. company size, visible need)",
      "Must-have requirement 2"
    ],
    "good_to_have": [
      "Favorable secondary indicator 1",
      "Favorable secondary indicator 2"
    ],
    "disqualifiers": [
      "Immediate disqualification flag 1",
      "Immediate disqualification flag 2"
    ]
  },
  "lead_sheet_template": {
    "columns": [
      "Company / Prospect Name",
      "Public Profile / Website URL",
      "Key Contact Title",
      "Observed Pain / Trigger",
      "Fit Score (1-5)",
      "Status (Identified / Contacted / In Dialogue)",
      "Notes"
    ],
    "how_to_use": "Instructions for maintaining this sheet with real human-verified contacts."
  }
}
"""

        return self.gemini.generate_structured_json(
            prompt=prompt,
            system_instruction=system_instruction,
            schema_description=schema_description,
            temperature=0.3,
        )
