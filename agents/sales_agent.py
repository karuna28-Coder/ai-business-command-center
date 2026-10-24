"""Sales Agent (Agent #6).

Uses approved Product, Leads, Content, and Ads information to generate personalized
outreach templates, multi-touch follow-ups, discovery questions, objection handling matrices,
and consultative closing scripts. Strictly marks drafts as unsent.
"""

from __future__ import annotations

import json
from typing import Any, Dict, Optional
from agents.base_agent import BaseAgent
from services.gemini_service import GeminiService
from utils.state import AgentName, WorkflowState


class SalesAgent(BaseAgent):
    """Agent #6: Produces consultative sales collateral and outreach playbooks."""

    def __init__(self, gemini_service: Optional[GeminiService] = None):
        super().__init__(
            name=AgentName.SALES,
            gemini_service=gemini_service,
            description="Generates cold outreach copy, discovery questions, objection responses, and closing scripts."
        )

    def validate_prerequisites(self, state: WorkflowState) -> tuple[bool, str]:
        """Enforces that Ads stage must be approved first."""
        return state.can_run_stage(self.name)

    def execute(self, state: WorkflowState, user_instructions: str = "") -> Dict[str, Any]:
        """Generate personalized outreach for the first real lead, or prompt user if not provided yet."""
        brief = state.brief
        product_output = state.get_stage_output(AgentName.PRODUCT) or {}

        # Check if user has provided a real lead
        if not state.has_real_lead():
            return {
                "status": "WAITING FOR FIRST REAL LEAD",
                "message": (
                    "WAITING FOR FIRST REAL LEAD: The reference system requires a real lead before the Sales Agent "
                    "can craft personalized outreach. Please provide the first real lead's details in the Lead Input section."
                ),
                "instructions_on_what_to_paste": [
                    "Company or Individual Name: Who you are targeting.",
                    "Profile or Website URL: LinkedIn profile, company site, or job posting URL.",
                    "Relevant Information: Notes on what they do, current tools, pain points, or recent company events.",
                    "Why They Might Be a Fit: Why your approved offer solves an active challenge for them."
                ],
                "lead_qualification_checklist": [
                    "Do they clearly match the target customer defined in the approved Product stage?",
                    "Is there a verifiable human decision-maker or verified business entity?",
                    "Is there a publicly visible trigger or operational bottleneck that your offer addresses?",
                    "Do they have the budget capacity and decision authority to hire you?",
                    "Are they free from immediate disqualifiers (e.g. wrong region, in-house team, conflicting tech)?"
                ],
                "outreach_template": {
                    "structure": "Observation of specific trigger -> Insight on bottleneck -> Low-friction permission question",
                    "sample_framework": (
                        "Hi {{first_name}},\n\n"
                        "Saw {{specific_observation_or_post}} regarding {{trigger_topic}}.\n\n"
                        "Most {{industry_role}}s we talk to find that {{common_pain_point}} slows down {{core_metric}}.\n\n"
                        "We recently built a simple way to {{approved_offer_benefit}} without {{major_hassle}}.\n\n"
                        "Open to checking out a 60-second summary?"
                    )
                }
            }

        # Real lead is present - execute full qualification and personalized outreach
        real_lead = state.real_lead

        prompt = f"""
The user has provided a real lead. Qualify this prospect and write personalized sales outreach:

BUSINESS BRIEF:
1. What I sell: {brief.what_i_sell}
2. Who it's for: {brief.who_it_is_for}
3. Where they are: {brief.where_customers_are}
4. Budget & time: {brief.budget_and_time}
5. Unfair advantage: {brief.unfair_advantage}
6. 30-Day Goal: {brief.thirty_day_goal}

APPROVED PRODUCT OFFER:
{json.dumps(product_output.get("recommended_offer", product_output), indent=2)}

REAL LEAD PROVIDED BY USER:
- Company / Person Name: {real_lead.get_display_name()}
- Profile / Website URL: {real_lead.get_display_url() or 'None provided'}
- Relevant Info & Context: {real_lead.get_display_pain() or 'None provided'}
- Why User Thinks Fit: {real_lead.why_fit or 'None provided'}

USER INSTRUCTIONS / REVISIONS:
{user_instructions or 'None provided. Qualify this lead, write personalized outreach, follow-up, top 3 objections, and 1 [CHECK] warning.'}
"""

        system_instruction = (
            "You are the SALES AGENT (Agent #6) of the AI Business Team.\n"
            "The user has provided their first REAL LEAD.\n"
            "Produce:\n"
            "1. Qualify the lead: assessment of fit against the approved offer.\n"
            "2. Personalized outreach message: customized specifically to this lead's context, company, and pain points.\n"
            "3. Follow-up message: a polite, value-driven second touchpoint.\n"
            "4. Objection handling for the TOP 3 objections this specific lead is likely to have.\n"
            "5. Exactly ONE warning about assumptions: flagged with [CHECK].\n\n"
            "STRICT RULES:\n"
            "- Never claim the message was automatically sent.\n"
            "- Do not invent facts about the lead that were not provided.\n"
            "- Flag any unverified assumption with [CHECK]."
        )

        schema_description = """
{
  "status": "LEAD_QUALIFIED_AND_CUSTOMIZED",
  "lead_qualification": {
    "lead_name": "Lead / Company name",
    "fit_rating": "High Fit / Moderate Fit / Review Needed",
    "qualification_rationale": "Why this real lead is or is not an ideal buyer for the approved offer",
    "key_leverage_points": [
      "Specific angle or context hook to mention in conversation"
    ]
  },
  "personalized_outreach_message": {
    "channel": "LinkedIn / Email / Direct Message",
    "subject_line": "Subject line (if email)",
    "message_body": "Complete, personalized outreach message ready for the user to review and manually send",
    "call_to_action": "Low-friction closing question"
  },
  "follow_up_message": {
    "timing": "3-4 days after initial outreach",
    "subject_line": "Re: Subject line",
    "message_body": "Polite, value-oriented follow-up message ready for review"
  },
  "top_three_objections": [
    {
      "objection": "Likely objection 1 from this prospect",
      "recommended_response": "Specific, consultative response addressing the concern"
    },
    {
      "objection": "Likely objection 2 from this prospect",
      "recommended_response": "Specific, consultative response addressing the concern"
    },
    {
      "objection": "Likely objection 3 from this prospect",
      "recommended_response": "Specific, consultative response addressing the concern"
    }
  ],
  "assumptions_warning": "[CHECK] Exactly one critical assumption made about this lead that the user must verify before hitting send."
}
"""

        return self.gemini.generate_structured_json(
            prompt=prompt,
            system_instruction=system_instruction,
            schema_description=schema_description,
            temperature=0.3,
        )
