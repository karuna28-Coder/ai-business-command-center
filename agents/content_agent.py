"""Content Agent (Agent #4).

Uses approved Product and Leads information to generate a structured 7-day content
plan, short-form scripts, long-form thought leadership, email nurture sequence, hooks, and CTAs.
"""

from __future__ import annotations

import json
from typing import Any, Dict, Optional
from agents.base_agent import BaseAgent
from services.gemini_service import GeminiService
from utils.state import AgentName, WorkflowState


class ContentAgent(BaseAgent):
    """Agent #4: Creates organic content engine, educational assets, and nurture copy."""

    def __init__(self, gemini_service: Optional[GeminiService] = None):
        super().__init__(
            name=AgentName.CONTENT,
            gemini_service=gemini_service,
            description="Generates 7-day content calendar, short-form scripts, long-form guides, and email sequences."
        )

    def validate_prerequisites(self, state: WorkflowState) -> tuple[bool, str]:
        """Enforces that Leads stage must be approved first."""
        return state.can_run_stage(self.name)

    def execute(self, state: WorkflowState, user_instructions: str = "") -> Dict[str, Any]:
        """Generate 7 content ideas with hooks, 1 video script, 1 social post, 1 email, and 5 alternative hooks."""
        brief = state.brief
        research_output = state.get_stage_output(AgentName.RESEARCH) or {}
        product_output = state.get_stage_output(AgentName.PRODUCT) or {}
        leads_output = state.get_stage_output(AgentName.LEADS) or {}

        prompt = f"""
Produce organic content assets specific to the approved offer and target audience:

BUSINESS BRIEF:
1. What I sell: {brief.what_i_sell}
2. Who it's for: {brief.who_it_is_for}
3. Where they are: {brief.where_customers_are}
4. Budget & time: {brief.budget_and_time}
5. Unfair advantage: {brief.unfair_advantage}
6. 30-Day Goal: {brief.thirty_day_goal}

APPROVED RESEARCH GAP & PAINS:
- Customer Problems: {research_output.get("customer_problems", [])}
- Gap: {research_output.get("gap", "")}

APPROVED PRODUCT OFFER:
{json.dumps(product_output.get("recommended_offer", product_output), indent=2)}

APPROVED LEADS STRATEGY:
- Search Queries: {leads_output.get("search_queries", [])}
- Qualification: {leads_output.get("qualification_criteria", {})}

USER INSTRUCTIONS / REVISIONS:
{user_instructions or "None provided. Produce the 5 exact content deliverables specified."}
"""

        system_instruction = (
            "You are the CONTENT AGENT (Agent #4) of the AI Business Team.\n"
            "Input: Business Brief + APPROVED Research + APPROVED Product + APPROVED Leads strategy.\n"
            "Produce exactly the 5 deliverables described in the reference:\n"
            "1. 7 content ideas with hooks (actionable daily concepts for the target buyer).\n"
            "2. 1 complete video script (ready to film short-form video 30-60 seconds with timestamps).\n"
            "3. 1 complete social post (ready to copy and publish text post with hook and CTA).\n"
            "4. 1 complete email (ready to send broadcast or nurture email with subject line).\n"
            "5. 5 alternative hooks (high-impact opening hooks for testing).\n\n"
            "Content must be specific to the user's approved offer."
        )

        schema_description = """
{
  "seven_content_ideas_with_hooks": [
    {"day": 1, "topic": "Topic 1", "hook": "Attention-grabbing hook 1"},
    {"day": 2, "topic": "Topic 2", "hook": "Attention-grabbing hook 2"},
    {"day": 3, "topic": "Topic 3", "hook": "Attention-grabbing hook 3"},
    {"day": 4, "topic": "Topic 4", "hook": "Attention-grabbing hook 4"},
    {"day": 5, "topic": "Topic 5", "hook": "Attention-grabbing hook 5"},
    {"day": 6, "topic": "Topic 6", "hook": "Attention-grabbing hook 6"},
    {"day": 7, "topic": "Topic 7", "hook": "Attention-grabbing hook 7"}
  ],
  "complete_video_script": {
    "title": "Title of video script",
    "target_duration": "45-60 seconds",
    "hook_0_to_5s": "Spoken opening hook + visual cue",
    "body_5_to_40s": "Core problem discussion, relatable scenario, and realization",
    "solution_and_cta_40_to_60s": "How the approved offer solves it + clear spoken call-to-action"
  },
  "complete_social_post": {
    "platform": "LinkedIn / X / Instagram",
    "headline_hook": "Scroll-stopping first line",
    "full_post_body": "Complete, ready-to-copy post body formatted with line breaks",
    "call_to_action": "Clear closing question or next step"
  },
  "complete_email": {
    "subject_line": "Subject line with high open likelihood",
    "preview_text": "Short preview snippet",
    "full_email_body": "Complete, ready-to-send email body addressed directly to prospect",
    "call_to_action": "Exact low-friction link or reply ask"
  },
  "five_alternative_hooks": [
    "Hook 1: Contrarian or question angle",
    "Hook 2: Relatable pain point angle",
    "Hook 3: Cost-of-inaction angle",
    "Hook 4: Before-and-after contrast angle",
    "Hook 5: Direct curiosity or myth-busting angle"
  ]
}
"""

        return self.gemini.generate_structured_json(
            prompt=prompt,
            system_instruction=system_instruction,
            schema_description=schema_description,
            temperature=0.35,
        )
