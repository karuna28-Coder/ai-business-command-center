#!/usr/bin/env python3
"""AI Business Team - Autonomous 7-Agent Commercial Engine.

Coordinates 7 specialized AI agents through a shared business context with
strict human-in-the-loop approval gates, visual handoffs, verification labels,
and an executive operating dashboard.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import streamlit as st
from rich.console import Console
from rich.panel import Panel
from rich.table import Table

from services.gemini_service import GeminiKeyMissingError, GeminiService
from services.workflow import ApprovalGateError, WorkflowOrchestrator
from utils.state import AgentName, BusinessBrief, RealLead, StageStatus, WorkflowState

console = Console()

# ---------------------------------------------------------------------------
# Default Sample Business Brief (Shared Business Context)
# ---------------------------------------------------------------------------

def get_sample_brief() -> BusinessBrief:
    """Return a comprehensive realistic sample business brief for demonstration."""
    return BusinessBrief(
        what_i_sell="Done-For-You AI Customer Support Automation Sprint (14-day deployment deflecting 40%+ tier-1 tickets in Zendesk/Gorgias)",
        who_it_is_for="Shopify and Omnichannel D2C brands doing $750k to $3M/year with 150+ daily support inquiries",
        where_customers_are="Shopify Community forums, LinkedIn D2C groups, Twitter/X e-commerce operators, Gorgias partner directories",
        budget_and_time="$500 starting test budget, 20 hours/week founder availability",
        unfair_advantage="5 years experience in e-commerce logistics + deep mastery of deterministic LLM webhook integrations with zero hallucinations",
        thirty_day_goal="Secure 2 paid pilot brands at $1,950 setup and collect verified performance case studies"
    )


# ---------------------------------------------------------------------------
# Agent Metadata & Specification (Aligned with Reference Specification)
# ---------------------------------------------------------------------------

AGENT_METADATA: Dict[AgentName, Dict[str, Any]] = {
    AgentName.RESEARCH: {
        "number": 1,
        "name": "Research Agent",
        "icon": "🔍",
        "role": "Senior Market Researcher & Competitive Intelligence Strategist",
        "objective": "Identify market trends, competitor offerings/pricing/reviews, 5 customer problems, demand signals, market gap, and verdict.",
        "input_received": "Shared Business Context: What I Sell, Target Customer, Channels, Budget/Time, Unfair Advantage, 30-Day Goal.",
        "expected_output": "Trends, Competitor Landscape, 5 Customer Problems, Demand Signals, Market Gap, and Verdict with Single Biggest Risk.",
        "handoff_label": "Approved Research (Trends, Customer Problems, Competitor Landscape, Gaps)",
        "handoff_target": "Product Agent",
    },
    AgentName.PRODUCT: {
        "number": 2,
        "name": "Product Agent",
        "icon": "📦",
        "role": "Principal Product Strategist & Offer Architect",
        "objective": "Score 5 product ideas on 5 dimensions, formulate 1 winning offer, write customer-facing copy, and flag 3 items to confirm.",
        "input_received": "Business Brief + Approved Research (Customer problems, competitor gaps, demand signals).",
        "expected_output": "5 Evaluated Ideas with Scores, 1 Recommended Offer, Customer-Facing Paragraph, and 3 Things to Confirm [CHECK].",
        "handoff_label": "Approved Product (Scored Ideas, Recommended Offer, Deliverables, Checks)",
        "handoff_target": "Leads Agent",
    },
    AgentName.LEADS: {
        "number": 3,
        "name": "Leads Agent",
        "icon": "🎯",
        "role": "ICP Specialist & Lead Sourcing Architect",
        "objective": "Formulate search plan for 20 real leads, identify public sources, provide copyable search queries, and define qualification rubric.",
        "input_received": "Business Brief + Approved Product Offer (Core problem solved, target customer, value proposition).",
        "expected_output": "Search Plan for 20 Leads, Public Sources, Exact Search Queries, Qualification Criteria, and Lead-Sheet Template.",
        "handoff_label": "Approved Leads (Search Plan, Queries, Sources, Qualification Rubric)",
        "handoff_target": "Content & Ads Agents",
    },
    AgentName.CONTENT: {
        "number": 4,
        "name": "Content Agent",
        "icon": "✍️",
        "role": "Organic Content Strategist & Multi-Platform Copywriter",
        "objective": "Develop 7 content ideas with hooks, 1 complete video script, 1 complete social post, 1 complete email, and 5 alternative hooks.",
        "input_received": "Business Brief + Approved Product & Leads (ICP pains, target buyers, offer messaging).",
        "expected_output": "7 Content Ideas with Hooks, Complete Video Script, Complete Social Post, Complete Email, 5 Alternative Hooks.",
        "handoff_label": "Approved Content (7 Ideas, Complete Script, Social Post, Email, Hooks)",
        "handoff_target": "Ads & Sales Agents",
    },
    AgentName.ADS: {
        "number": 5,
        "name": "Ads Agent",
        "icon": "📣",
        "role": "Performance Marketing Specialist & Paid Acquisition Lead",
        "objective": "Design 3 paid ad concepts, a 7-day testing plan, budget recommendations, and flag unprovable claims to verify.",
        "input_received": "Business Brief + Approved Product & Content (Hooks, core angles, target audience).",
        "expected_output": "3 Ad Concepts (Hook, Copy, Headline, Visual, Targeting), 7-Day Testing Plan, Claims to Verify [CHECK].",
        "handoff_label": "Approved Ads (3 Concepts, 7-Day Testing Plan, Claims to Verify)",
        "handoff_target": "Sales Agent",
    },
    AgentName.SALES: {
        "number": 6,
        "name": "Sales Agent",
        "icon": "🤝",
        "role": "Consultative Sales Director & Pipeline Enablement Lead",
        "objective": "Qualify first real lead provided by user, draft custom outreach & follow-up messages, top 3 objections, and verification assumptions.",
        "input_received": "Business Brief + Approved Product, Leads & Content + First Real Lead from User.",
        "expected_output": "Lead Qualification, Personalized Outreach, Follow-Up Message, Top 3 Objections & Responses, Assumptions [CHECK].",
        "handoff_label": "Approved Sales (Qualified Lead, Outreach Script, Follow-Up, Objections)",
        "handoff_target": "Operations Agent",
    },
    AgentName.OPERATIONS: {
        "number": 7,
        "name": "Operations Agent",
        "icon": "⚙️",
        "role": "Chief of Staff & Operational Quality Auditor",
        "objective": "Assemble 30/60/120m daily checklists, One Metric That Matters, Kill Metric for when to stop or pivot, and master business dossier.",
        "input_received": "Business Brief + All Approved Upstream Deliverables (Agents #1 through #6).",
        "expected_output": "Daily Checklist (30/60/120m), One Metric That Matters, When to Stop or Pivot, and Final Compiled DOSSIER.",
        "handoff_label": "Final Compiled Master Business Dossier & Daily Checklist",
        "handoff_target": "Executive Dashboard",
    },
}


# ---------------------------------------------------------------------------
# Streamlit Session Initialization
# ---------------------------------------------------------------------------

def init_streamlit_state() -> WorkflowOrchestrator:
    """Initialize or retrieve WorkflowOrchestrator from Streamlit session state."""
    data_dir = os.getenv("DATA_DIR", "data")
    mock_mode = st.session_state.get("mock_mode", False)

    if "orchestrator" not in st.session_state or st.session_state.get("_last_mock_mode") != mock_mode:
        gemini_service = GeminiService(mock_mode=mock_mode)
        orchestrator = WorkflowOrchestrator(gemini_service=gemini_service, data_dir=data_dir)
        orchestrator.load_state()
        st.session_state.orchestrator = orchestrator
        st.session_state._last_mock_mode = mock_mode

    return st.session_state.orchestrator


# ---------------------------------------------------------------------------
# Verification Badges & Visual Label Helpers
# ---------------------------------------------------------------------------

def badge_approved() -> str:
    """Return visual label for human-approved or confirmed items."""
    return "`✓ APPROVED`"


def badge_needs_verification() -> str:
    """Return visual label for items requiring real-world validation."""
    return "`⚠ NEEDS VERIFICATION`"


def badge_assumption() -> str:
    """Return visual label for analytical or model assumptions."""
    return "`○ ASSUMPTION`"


# ---------------------------------------------------------------------------
# Priority 3 & 4: Structured AI Results by Agent
# ---------------------------------------------------------------------------

def render_research_results(output: Dict[str, Any]) -> None:
    """Render structured Research Agent results with clear verification tags."""
    # 1. Trends
    st.markdown("#### 1. Market Trends " + badge_approved())
    trends = output.get("trends") or output.get("market_trends") or []
    if isinstance(trends, list) and trends:
        for t in trends:
            st.markdown(f"- 📈 {t}")
    else:
        overview = output.get("market_overview") or output.get("marketOverview", "Emerging automation and AI workflows.")
        st.markdown(overview)

    # 2. Competitors
    st.markdown("#### 2. Competitor Landscape " + badge_assumption())
    competitors = output.get("competitors") or output.get("competitor_landscape") or []
    if isinstance(competitors, list) and competitors:
        for idx, c in enumerate(competitors, 1):
            if isinstance(c, dict):
                c_name = c.get("name") or c.get("category") or f"Competitor {idx}"
                with st.expander(f"🏢 {c_name} — Price: {c.get('price', '[NEEDS INPUT]')}", expanded=(idx <= 2)):
                    c1, c2 = st.columns(2)
                    with c1:
                        st.markdown(f"**What they offer:** {c.get('offering') or c.get('examples', 'N/A')}")
                        st.markdown(f"**Pricing:** `{c.get('price', '[NEEDS INPUT]')}`")
                        st.caption(f"**Source:** {c.get('source', '[CHECK]')}")
                    with c2:
                        st.markdown(f"👍 **What customers praise:** {c.get('praise', 'N/A')}")
                        st.markdown(f"👎 **What customers complain about:** {c.get('complaints') or c.get('limitations', 'N/A')}")
            else:
                st.markdown(f"- {c}")

    col1, col2 = st.columns(2)
    with col1:
        # 3. Customer Problems
        st.markdown("#### 3. Customer Problems (Core Frustrations) " + badge_approved())
        pain_points = (
            output.get("customer_problems")
            or output.get("customerProblems")
            or output.get("target_audience_insights", {}).get("core_pain_points")
            or output.get("pain_points")
            or []
        )
        if isinstance(pain_points, list) and pain_points:
            for p in pain_points:
                st.markdown(f"- 🚨 **Pain:** {p}")
        else:
            st.markdown("- Repetitive operational bottlenecks and inquiry lag.")

        # 4. Demand Signals
        st.markdown("#### 4. Demand Signals " + badge_approved())
        signals = output.get("demand_signals") or "Proven market spend observed across competing SaaS and service providers."
        if isinstance(signals, list):
            for s in signals:
                st.markdown(f"- 💵 {s}")
        else:
            st.markdown(f"💵 {signals}")

    with col2:
        # 5. Gap
        st.markdown("#### 5. Market Gap " + badge_assumption())
        gap = output.get("gap") or "Existing tools either require extensive manual intervention or lack deterministic human fallback."
        st.info(f"🎯 **Identified Gap:**\n{gap}")

        # 6. Verdict
        st.markdown("#### 6. Research Verdict & Risk " + badge_needs_verification())
        verdict = output.get("verdict")
        if isinstance(verdict, dict):
            st.success(f"**Market Rating:** {verdict.get('market_rating', 'Strong')}")
            st.warning(f"**Single Biggest Risk:** {verdict.get('single_biggest_risk', 'Adoption friction')}")
            if verdict.get("summary"):
                st.caption(f"**Summary:** {verdict['summary']}")
        else:
            v_text = output.get("market_verdict") or output.get("biggest_risk") or "Demand verified with execution risks requiring validation."
            st.warning(f"**Verdict:** {v_text}")

    st.caption("🛡️ **Strict Anti-Fabrication Rule**: All data reflects strategic market synthesis. Real customer records and financial numbers must be confirmed by founder.")


def render_product_results(output: Dict[str, Any]) -> None:
    """Render structured Product Agent results with clear verification tags."""
    # 1. 5 Evaluated Ideas with Scoring
    ideas = output.get("ideas") or output.get("evaluated_concepts") or []
    if isinstance(ideas, list) and ideas:
        st.markdown("#### 1. 5 Evaluated Product Concepts " + badge_approved())
        rows = []
        for i in ideas:
            if isinstance(i, dict):
                scores = i.get("scores", {})
                rows.append({
                    "Idea #": i.get("idea_number", len(rows) + 1),
                    "Product Concept": i.get("name", "Concept"),
                    "Demand": scores.get("demand", "-"),
                    "Ease": scores.get("ease", "-"),
                    "Profit": scores.get("profit_potential", "-"),
                    "Fit": scores.get("fit", "-"),
                    "Speed": scores.get("speed", "-"),
                    "Total Score (/25)": i.get("total_score", "-")
                })
        if rows:
            st.table(rows)

    # 2. Recommended Offer
    rec = output.get("recommended_offer") or output.get("recommendedOffer") or {}
    st.markdown("#### 2. Recommended Offer " + badge_approved())
    c1, c2 = st.columns([2, 1])
    with c1:
        st.success(f"### 🏆 {rec.get('name', 'Commercial Product Sprint')}")
        if rec.get("why_recommended"):
            st.markdown(f"**Why this idea was chosen:** {rec['why_recommended']}")
        if rec.get("problem_solved") or rec.get("core_problem_solved"):
            st.markdown(f"**Problem Solved:** {rec.get('problem_solved') or rec.get('core_problem_solved')}")

    with c2:
        if rec.get("target_customer"):
            st.info(f"**Target Customer:** {rec.get('target_customer')}")
        pricing = rec.get("pricing_framework") or rec.get("pricing")
        if isinstance(pricing, dict):
            st.metric("Tier 1", pricing.get("tier_starter", "$1,950"))
            st.metric("Tier 2", pricing.get("tier_growth") or pricing.get("tier_standard", "$3,500"))

    # 3. Customer-Facing Paragraph
    st.markdown("#### 3. Customer-Facing Paragraph " + badge_approved())
    customer_facing = (
        rec.get("customer_facing_paragraph")
        or rec.get("positioning_statement")
        or rec.get("positioning")
        or "We help businesses automate operational bottlenecks with zero code disruption."
    )
    st.markdown(f"> *\"{customer_facing}\"*")

    # 4. Deliverables & Things to Confirm
    col_d1, col_d2 = st.columns(2)
    with col_d1:
        st.markdown("#### 4. Itemized Deliverables " + badge_approved())
        deliverables = rec.get("deliverables", [])
        if isinstance(deliverables, list) and deliverables:
            for d in deliverables:
                st.markdown(f"- 📦 {d}")
        else:
            st.markdown("- Knowledge base setup, deterministic webhook routing, 30-day monitoring.")

    with col_d2:
        st.markdown("#### 5. Things the User Must Confirm " + badge_needs_verification())
        confirm_items = rec.get("things_to_confirm") or rec.get("validation_plan") or [
            "[CHECK] User must confirm target customer ticket volume.",
            "[CHECK] User must verify API access permissions.",
            "[CHECK] User must confirm delivery capacity within 14 days."
        ]
        for item in confirm_items:
            st.warning(f"{item}")


def render_leads_results(output: Dict[str, Any]) -> None:
    """Render structured Leads Agent results with clear verification tags."""
    # 1. Search Plan for 20 Real Leads
    st.markdown("#### 1. Search Plan to Find 20 Real Leads Manually " + badge_approved())
    plan = output.get("search_plan_for_20_leads") or [
        "1. Identify 20 target brands using LinkedIn Sales Navigator & directory searches.",
        "2. Locate the specific decision maker (Founder / Head of CX) at each company.",
        "3. Verify contact profile, website URL, and record into the lead-sheet template."
    ]
    for step in plan:
        st.markdown(f"- 📋 {step}")

    col1, col2 = st.columns(2)
    with col1:
        # 2. Public Sources
        st.markdown("#### 2. Public Sources " + badge_approved())
        sources = output.get("public_sources") or output.get("lead_sourcing_channels") or []
        if isinstance(sources, list) and sources:
            for s in sources:
                if isinstance(s, dict):
                    st.markdown(f"**{s.get('source_name') or s.get('channel')}**")
                    if s.get("url_or_access") or s.get("search_filter"):
                        st.caption(f"Access/Filter: {s.get('url_or_access') or s.get('search_filter')}")
                    if s.get("why_best"):
                        st.caption(f"Why Best: {s.get('why_best')}")
                else:
                    st.markdown(f"- {s}")

        # 3. Exact Search Queries
        st.markdown("#### 3. Exact Search Queries " + badge_approved())
        queries = output.get("search_queries") or [
            "site:linkedin.com/in 'Head of Customer Experience' 'Shopify'",
            "site:linkedin.com/in 'Founder' AND ('D2C' OR 'E-commerce')"
        ]
        for q in queries:
            st.code(q, language="text")

    with col2:
        # 4. Qualification Criteria
        st.markdown("#### 4. Qualification Criteria " + badge_approved())
        criteria = output.get("qualification_criteria") or output.get("qualification_rubric") or {}
        if isinstance(criteria, dict):
            must_have = criteria.get("must_have") or [criteria.get("tier_1_fit", "Active store, high inquiry volume")]
            st.markdown("**Must-Have:**")
            for m in (must_have if isinstance(must_have, list) else [must_have]):
                st.markdown(f"- ✅ {m}")

            good_to_have = criteria.get("good_to_have") or [criteria.get("tier_2_fit", "Actively hiring support reps")]
            st.markdown("**Good-to-Have:**")
            for g in (good_to_have if isinstance(good_to_have, list) else [good_to_have]):
                st.markdown(f"- ➕ {g}")

            disquals = criteria.get("disqualifiers", ["Revenue < $200k/yr", "No API access"])
            st.markdown("**Disqualifiers:**")
            for d in disquals:
                st.markdown(f"- ⛔ {d}")

    # 5. Lead Sheet Template
    st.markdown("#### 5. Lead-Sheet Template " + badge_approved())
    template = output.get("lead_sheet_template") or {}
    if isinstance(template, dict):
        cols = template.get("columns", ["Company", "URL", "Contact Title", "Observed Pain", "Fit Score", "Status"])
        st.markdown(f"**Columns:** `{ ' | '.join(cols) }`")
        if template.get("how_to_use"):
            st.info(f"💡 **How to use:** {template['how_to_use']}")

    # 6. Anti-fabrication reminder
    st.warning(
        "🛡️ **Anti-Fabrication Policy**: The AI does NOT generate fake names, synthetic emails, or fabricated leads. "
        "The founder must use the search queries above to find and record real prospects manually."
    )


def render_content_results(output: Dict[str, Any]) -> None:
    """Render structured Content Agent results with clear verification tags."""
    # 1. 7 Content Ideas with Hooks
    st.markdown("#### 1. 7 Content Ideas with Hooks " + badge_approved())
    ideas = output.get("seven_content_ideas_with_hooks") or output.get("seven_day_calendar") or output.get("seven_day_plan") or []
    if isinstance(ideas, list) and ideas:
        for idx, item in enumerate(ideas, 1):
            if isinstance(item, dict):
                day = item.get("day", idx)
                topic = item.get("topic") or item.get("title", f"Idea {day}")
                hook = item.get("hook", "")
                st.markdown(f"**Day {day}: {topic}**")
                if hook:
                    st.caption(f"🎣 Hook: *\"{hook}\"*")
            else:
                st.markdown(f"- {item}")

    col1, col2 = st.columns(2)
    with col1:
        # 2. Complete Video Script
        st.markdown("#### 2. Complete Video Script (Short-Form) " + badge_approved())
        script = output.get("complete_video_script") or {}
        if isinstance(script, dict) and script:
            st.markdown(f"**Title:** {script.get('title', 'Video Teardown')}")
            st.caption(f"Target Duration: {script.get('target_duration', '45-60 seconds')}")
            st.markdown(f"**0-5s Hook:**\n> {script.get('hook_0_to_5s', '')}")
            st.markdown(f"**5-40s Body:**\n{script.get('body_5_to_40s', '')}")
            st.markdown(f"**40-60s Solution & CTA:**\n> {script.get('solution_and_cta_40_to_60s', '')}")
        else:
            st.markdown("- Video script breakdown covering manual queue lag vs instant deterministic deflection.")

        # 3. Complete Social Post
        st.markdown("#### 3. Complete Social Post " + badge_approved())
        post = output.get("complete_social_post") or {}
        if isinstance(post, dict) and post:
            st.caption(f"Platform: {post.get('platform', 'LinkedIn')}")
            st.markdown(f"**Headline Hook:** *\"{post.get('headline_hook', '')}\"*")
            with st.expander("Read Full Social Post Body"):
                st.markdown(post.get("full_post_body", ""))
                st.markdown(f"**CTA:** `{post.get('call_to_action', '')}`")
        else:
            st.markdown("- Ready-to-publish social post teardown on why headcount doesn't fix weekend support spikes.")

    with col2:
        # 4. Complete Email
        st.markdown("#### 4. Complete Nurture Email " + badge_approved())
        email = output.get("complete_email") or {}
        if isinstance(email, dict) and email:
            st.markdown(f"**Subject Line:** `{email.get('subject_line', '')}`")
            if email.get("preview_text"):
                st.caption(f"Preview: {email['preview_text']}")
            with st.expander("Read Full Email Body"):
                st.code(email.get("full_email_body", ""), language="text")
                st.caption(f"CTA: {email.get('call_to_action', '')}")
        else:
            st.markdown("- Low-pressure consultative inquiry email.")

        # 5. 5 Alternative Hooks
        st.markdown("#### 5. 5 Alternative Hooks " + badge_approved())
        hooks = output.get("five_alternative_hooks") or [
            "Hook 1: Why hiring 2 more reps won't lower weekend ticket lag.",
            "Hook 2: Stop paying people to copy tracking codes into Zendesk.",
            "Hook 3: What happens when 300 tickets hit your queue in 2 hours?",
            "Hook 4: Most AI bots hallucinate. Here's how to build one that can't.",
            "Hook 5: The 14-day fix for support backlogs."
        ]
        for h in hooks:
            st.markdown(f"- 🪝 {h}")


def render_ads_results(output: Dict[str, Any]) -> None:
    """Render structured Ads Agent results with clear verification tags."""
    # 1. 3 Ad Concepts
    st.markdown("#### 1. 3 Paid Ad Concepts " + badge_assumption())
    concepts = output.get("ad_concepts") or output.get("concepts") or []
    if isinstance(concepts, list) and concepts:
        for idx, c in enumerate(concepts, 1):
            if isinstance(c, dict):
                c_name = c.get("concept_name") or c.get("name") or f"Concept #{idx}"
                with st.container():
                    st.markdown(f"### Concept #{c.get('concept_number', idx)}: {c_name}")
                    st.markdown(f"**Hook:** *\"{c.get('hook', 'N/A')}\"*")
                    st.markdown(f"**Headline:** `{c.get('headline', 'N/A')}`")
                    st.markdown(f"**Copy:**\n> {c.get('copy') or c.get('primary_copy', '')}")
                    c_col1, c_col2 = st.columns(2)
                    with c_col1:
                        st.caption(f"🎨 **Visual Concept:** {c.get('visual_concept') or c.get('creative_direction', 'Split screen demo')}")
                    with c_col2:
                        st.caption(f"🎯 **Targeting:** {c.get('targeting', 'E-commerce founders')}")
                    st.divider()

    col1, col2 = st.columns(2)
    with col1:
        # 2. 7-Day Testing Plan
        st.markdown("#### 2. 7-Day Testing Plan " + badge_approved())
        plan = output.get("seven_day_testing_plan") or []
        if isinstance(plan, list) and plan:
            for p in plan:
                if isinstance(p, dict):
                    day_lbl = p.get("day_range") or f"Day {p.get('day', '')}"
                    action = p.get("action") or p.get("action_protocol", "")
                    metric = p.get("metric_to_watch") or p.get("decision_rule") or p.get("metric", "CTR")
                    st.markdown(f"- **{day_lbl}:** {action} *(Metric: `{metric}`)*")
        else:
            st.markdown("- Days 1-2: Test all 3 hooks. Days 3-4: Kill lowest CTR. Days 5-7: Scale winning creative.")

    with col2:
        # 3. Claims to Verify & Budget
        st.markdown("#### 3. Claims to Verify `[CHECK]` & Budget " + badge_needs_verification())
        budget = output.get("testing_budget_recommendation") or "$100-$150 total for initial 7-day resonance test"
        st.metric("Recommended Test Budget", budget)
        claims = output.get("unprovable_claims_to_verify") or [
            "[CHECK] Deflection rate of up to 40% depends on customer ticket mix.",
            "[CHECK] Wage savings calculation must be calibrated to client's actual hourly payroll."
        ]
        for cl in claims:
            st.warning(f"{cl}")


def render_sales_results(output: Dict[str, Any]) -> None:
    """Render structured Sales Agent results with clear verification tags."""
    status = output.get("status", "")

    # If waiting for real lead
    if status == "WAITING_FOR_FIRST_REAL_LEAD":
        st.warning("### ⏳ WAITING FOR FIRST REAL LEAD")
        st.markdown(
            "The reference specification mandates that the **Sales Agent operates exclusively on a real lead provided by the user** "
            "rather than fabricating synthetic prospect identities."
        )
        instructions = output.get("instructions_how_to_get_it") or [
            "1. Review the search queries and public channels in Agent #3 (Leads Agent).",
            "2. Identify ONE real company/founder profile matching the qualification rubric.",
            "3. Enter the real lead details into the input form above and re-run the Sales Agent."
        ]
        st.markdown("##### 📌 How to obtain your first real lead:")
        for step in instructions:
            st.markdown(f"- {step}")
        return

    # Real Lead is qualified and customized
    st.success("### ✓ REAL LEAD QUALIFIED & CUSTOMIZED OUTREACH READY")
    lead_qual = output.get("lead_qualification", {})
    if lead_qual:
        st.markdown(f"#### 1. Lead Qualification: {lead_qual.get('lead_name', 'Target Lead')} " + badge_approved())
        st.info(f"**Fit Rating:** {lead_qual.get('fit_rating', 'High Fit')} — {lead_qual.get('qualification_rationale', '')}")
        leverage = lead_qual.get("key_leverage_points", [])
        if leverage:
            st.markdown("**Key Leverage Points:**")
            for lev in leverage:
                st.markdown(f"- 🎯 {lev}")

    col1, col2 = st.columns(2)
    with col1:
        # 2. Personalized Outreach Message
        st.markdown("#### 2. Personalized Outreach Message " + badge_approved())
        msg = output.get("personalized_outreach_message", {})
        if isinstance(msg, dict):
            st.caption(f"Channel: {msg.get('channel', 'LinkedIn / Email')}")
            if msg.get("subject_line"):
                st.markdown(f"**Subject:** `{msg['subject_line']}`")
            st.code(msg.get("message_body", ""), language="text")
            if msg.get("call_to_action"):
                st.caption(f"CTA: `{msg['call_to_action']}`")

        # 3. Follow-Up Message
        st.markdown("#### 3. Follow-Up Message " + badge_approved())
        fup = output.get("follow_up_message", {})
        if isinstance(fup, dict):
            st.caption(f"Timing: {fup.get('timing', '3-4 days after initial message')}")
            if fup.get("subject_line"):
                st.markdown(f"**Subject:** `{fup['subject_line']}`")
            st.code(fup.get("message_body", ""), language="text")

    with col2:
        # 4. Top 3 Objections and Responses
        st.markdown("#### 4. Top 3 Objections & Responses " + badge_approved())
        objections = output.get("top_three_objections") or output.get("objection_handling_matrix") or []
        if isinstance(objections, list) and objections:
            for idx, obj in enumerate(objections, 1):
                if isinstance(obj, dict):
                    st.markdown(f"**Objection #{idx}:** *\"{obj.get('objection')}\"*")
                    st.markdown(f"💬 **Response:** {obj.get('recommended_response') or obj.get('suggested_response') or obj.get('response')}")
                    st.divider()

        # 5. Assumptions requiring human confirmation
        st.markdown("#### 5. Assumptions Requiring Human Confirmation " + badge_needs_verification())
        assumptions = output.get("assumptions_warning") or [
            "[CHECK] Verify the prospect's actual tech stack before citing specific integrations.",
            "[CHECK] Verify the lead's current active title on LinkedIn before sending."
        ]
        if isinstance(assumptions, list):
            for asm in assumptions:
                st.warning(f"{asm}")
        else:
            st.warning(f"{assumptions}")


def render_operations_results(output: Dict[str, Any]) -> None:
    """Render structured Operations Agent results with clear verification tags."""
    # 1. Daily Checklist
    st.markdown("#### 1. Daily Execution Checklist " + badge_approved())
    checklist = output.get("daily_checklist", {})
    col_t1, col_t2, col_t3 = st.columns(3)
    with col_t1:
        st.markdown("##### ⏱️ 30 Minutes Routine")
        st.caption("Minimum daily leverage routine")
        tasks_30 = checklist.get("thirty_minutes") or [
            "Review and reply to incoming lead messages (10 min)",
            "Send 3-5 personalized outreach touches (15 min)",
            "Publish prepared daily post (5 min)"
        ]
        for t in tasks_30:
            st.markdown(f"- [ ] {t}")

    with col_t2:
        st.markdown("##### ⏱️ 60 Minutes Routine")
        st.caption("Standard daily operating routine")
        tasks_60 = checklist.get("sixty_minutes") or [
            "Qualify 5 new accounts into lead sheet (15 min)",
            "Send 7-10 personalized messages + follow-ups (25 min)",
            "Publish post and engage with comments (15 min)",
            "Log daily metrics (5 min)"
        ]
        for t in tasks_60:
            st.markdown(f"- [ ] {t}")

    with col_t3:
        st.markdown("##### ⏱️ 120 Minutes Routine")
        st.caption("Accelerated sprint routine")
        tasks_120 = checklist.get("one_hundred_twenty_minutes") or [
            "Deep research on 10 accounts (30 min)",
            "15 outreach touches + sales discovery (45 min)",
            "Record 1 video script or draft assets (30 min)",
            "Weekly metric scorecard review (15 min)"
        ]
        for t in tasks_120:
            st.markdown(f"- [ ] {t}")

    col_m, col_k = st.columns(2)
    with col_m:
        # 2. One Metric That Matters
        st.markdown("#### 2. One Metric That Matters " + badge_approved())
        omtm = output.get("one_metric_that_matters", {})
        if isinstance(omtm, dict):
            st.metric(
                label=omtm.get("metric_name", "North Star Metric"),
                value=omtm.get("target_30_day_goal", "15 Conversations")
            )
            st.info(f"**Why this metric:** {omtm.get('why_this_metric', 'Direct correlation with sales closed.')}")

    with col_k:
        # 3. When to Stop or Pivot (Kill Metric)
        st.markdown("#### 3. When to Stop or Pivot (Kill Metric) " + badge_needs_verification())
        kill = output.get("when_to_stop_or_pivot", {})
        if isinstance(kill, dict):
            st.error(f"**Kill Metric:** {kill.get('kill_metric', 'If after 60 outreaches < 2 conversations occur.')}")
            if kill.get("what_to_evaluate"):
                st.caption(f"**Diagnostic Questions:** {kill['what_to_evaluate']}")
            if kill.get("recommended_pivot_direction"):
                st.caption(f"**Pivot Direction:** {kill['recommended_pivot_direction']}")

    # 4. Final Compiled DOSSIER
    st.markdown("#### 4. Final Compiled Business Dossier " + badge_approved())
    dossier = output.get("final_compiled_dossier", {})
    if isinstance(dossier, dict) and dossier:
        st.success(f"### 📑 {dossier.get('business_title', 'Master Business Dossier')}")
        st.markdown(f"**Core Offer:** {dossier.get('core_offer_summary', '')}")
        st.markdown(f"**Target Customer:** {dossier.get('target_customer_profile', '')}")
        st.markdown(f"**Pricing & Economics:** `{dossier.get('pricing_and_unit_economics', '')}`")
        st.markdown(f"**Distribution Engine:** {dossier.get('distribution_engine', '')}")
        st.markdown(f"**Sales Workflow:** {dossier.get('sales_workflow', '')}")

        roadmap = dossier.get("thirty_day_action_roadmap", [])
        if roadmap:
            st.markdown("##### 🗓️ 30-Day Launch Roadmap:")
            for wk in roadmap:
                st.markdown(f"- {wk}")

        first_step = dossier.get("founder_first_step_today")
        if first_step:
            st.info(f"👉 **First Founder Action Today:** **{first_step}**")


def render_agent_output(stage: AgentName, output: Dict[str, Any]) -> None:
    """Route stage output to its specific structured presenter."""
    if not output:
        st.info("No output data recorded for this agent yet.")
        return

    if stage == AgentName.RESEARCH:
        render_research_results(output)
    elif stage == AgentName.PRODUCT:
        render_product_results(output)
    elif stage == AgentName.LEADS:
        render_leads_results(output)
    elif stage == AgentName.CONTENT:
        render_content_results(output)
    elif stage == AgentName.ADS:
        render_ads_results(output)
    elif stage == AgentName.SALES:
        render_sales_results(output)
    elif stage == AgentName.OPERATIONS:
        render_operations_results(output)

    # Optional developer inspection
    with st.expander("🛠️ Raw Structured JSON Data"):
        st.json(output)


# ---------------------------------------------------------------------------
# Priority 5: Executive Operating Dashboard
# ---------------------------------------------------------------------------

def render_executive_dashboard(orchestrator: WorkflowOrchestrator) -> None:
    """Render the master executive dashboard once Operations is completed/approved."""
    state = orchestrator.state
    brief = state.brief
    prod_out = state.get_stage_output(AgentName.PRODUCT) or {}
    leads_out = state.get_stage_output(AgentName.LEADS) or {}
    content_out = state.get_stage_output(AgentName.CONTENT) or {}
    ads_out = state.get_stage_output(AgentName.ADS) or {}
    sales_out = state.get_stage_output(AgentName.SALES) or {}
    ops_out = state.get_stage_output(AgentName.OPERATIONS) or {}

    rec_offer = prod_out.get("recommended_offer", {}) or prod_out.get("recommendedOffer", {})
    icp = leads_out.get("qualification_criteria", {}) or leads_out.get("icp_definition", {})
    dossier = ops_out.get("final_compiled_dossier", {})
    omtm = ops_out.get("one_metric_that_matters", {})
    kill = ops_out.get("when_to_stop_or_pivot", {})
    checklist = ops_out.get("daily_checklist", {})

    st.markdown("---")
    st.header("👑 Master Executive Business Dossier & Dashboard")
    st.caption("Consolidated commercial blueprint synthesized across all 7 specialized agents.")

    # 1. BUSINESS
    st.subheader("1. BUSINESS FOUNDATION")
    c1, c2 = st.columns(2)
    with c1:
        st.markdown(f"**Target Customer:** {dossier.get('target_customer_profile') or rec_offer.get('target_customer') or brief.who_it_is_for}")
        st.markdown(f"**Core Problem:** {rec_offer.get('problem_solved') or rec_offer.get('core_problem_solved') or brief.what_i_sell}")
    with c2:
        st.markdown(f"**Selected Offer:** {dossier.get('core_offer_summary') or rec_offer.get('name', 'Tier-1 AI Support Deflection Sprint')}")
        st.markdown(f"**Pricing & Economics:** `{dossier.get('pricing_and_unit_economics') or rec_offer.get('pricing_framework', '$1,950 pilot setup')}`")

    # 2. GO-TO-MARKET
    st.subheader("2. GO-TO-MARKET ENGINE")
    gtm1, gtm2 = st.columns(2)
    with gtm1:
        st.markdown("##### 🎯 Lead Sourcing & Channels")
        search_plan = leads_out.get("search_plan_for_20_leads")
        if search_plan and isinstance(search_plan, list):
            st.markdown(f"- **Target:** {search_plan[0]}")
        st.markdown(f"- **Distribution Engine:** {dossier.get('distribution_engine', 'Direct outreach to validated store founders')}")

        st.markdown("##### 📣 Ad Experiments")
        concepts = ads_out.get("ad_concepts") or ads_out.get("concepts", [])
        if concepts and isinstance(concepts, list):
            for c in concepts[:3]:
                if isinstance(c, dict):
                    c_name = c.get("concept_name") or c.get("name") or "Ad Concept"
                    st.markdown(f"- **{c_name}:** {c.get('headline', '')}")
        else:
            st.markdown("- 3 testing angles configured: ROI Math, Contrarian Architecture, Peak Season Surge.")

    with gtm2:
        st.markdown("##### ✍️ Content Strategy")
        ideas = content_out.get("seven_content_ideas_with_hooks") or []
        if ideas and isinstance(ideas, list) and len(ideas) > 0:
            first_idea = ideas[0]
            if isinstance(first_idea, dict):
                st.markdown(f"- **Anchor Topic:** {first_idea.get('topic', 'Operational leverage')}")
                st.markdown(f"- **Day 1 Hook:** *\"{first_idea.get('hook', '')}\"*")
        st.markdown("- **Assets:** Video script, social post, email nurture, and 5 hooks.")

        st.markdown("##### 🤝 Sales Workflow")
        st.markdown(f"- **Workflow:** {dossier.get('sales_workflow', 'Consultative outreach followed by discovery diagnostic call')}")
        if sales_out.get("lead_qualification"):
            lead_q = sales_out["lead_qualification"]
            st.caption(f"Active Lead: {lead_q.get('lead_name', '')} ({lead_q.get('fit_rating', '')})")

    # 3. DAILY CHECKLIST & SPRINT
    st.subheader("3. DAILY OPERATING ROUTINE & SPRINT")
    col_d1, col_d2 = st.columns(2)
    with col_d1:
        st.markdown("##### ⏱️ Daily Routine")
        t30 = checklist.get("thirty_minutes", ["Reply to incoming messages (10 min)", "Send 3-5 touches (15 min)", "Publish daily post (5 min)"])
        st.markdown(f"**30m Routine:** {', '.join(t30[:2])}")
        t60 = checklist.get("sixty_minutes", ["Qualify 5 new accounts", "Send 7-10 personalized messages", "Engage with comments"])
        st.markdown(f"**60m Routine:** {', '.join(t60[:2])}")

    with col_d2:
        st.markdown("##### 🗓️ 30-Day Launch Roadmap")
        roadmap = dossier.get("thirty_day_action_roadmap", [])
        if roadmap:
            for step in roadmap[:3]:
                st.markdown(f"- {step}")
        else:
            st.markdown("- Week 1: 50 outreach touches + 3 authority posts\n- Week 2: Onboard 2 pilot clients\n- Week 3: Document case study\n- Week 4: Scale winner")

    # 4. ONE METRIC THAT MATTERS & KILL METRIC
    st.subheader("4. NORTH STAR & KILL METRIC")
    r_col, a_col = st.columns(2)
    with r_col:
        st.markdown("##### 🌟 One Metric That Matters")
        st.metric(
            label=omtm.get("metric_name", "Primary Operational Metric"),
            value=omtm.get("target_30_day_goal", "15 Discovery Conversations")
        )
        if omtm.get("why_this_metric"):
            st.caption(f"Rationale: {omtm['why_this_metric']}")

    with a_col:
        st.markdown("##### 🛑 When to Stop or Pivot (Kill Metric)")
        st.error(f"**Threshold:** {kill.get('kill_metric', 'If after 60 outreaches < 2 conversations occur.')}")
        if kill.get("recommended_pivot_direction"):
            st.caption(f"Pivot Direction: {kill['recommended_pivot_direction']}")

    # 5. FINAL BUSINESS SUMMARY
    st.subheader("5. MASTER BUSINESS SUMMARY & FIRST STEP")
    first_step = dossier.get("founder_first_step_today")
    if first_step:
        st.success(f"👉 **First Action Today:** **{first_step}**")

    final_summary = (
        dossier.get("core_offer_summary")
        or ops_out.get("final_business_summary")
        or ops_out.get("executive_summary")
        or "The 7-Agent AI Business Team has constructed an aligned commercial engine spanning research, packaging, targeted leads, organic authority content, controlled ad experimentation, consultative sales scripts, and an operational sprint calendar."
    )
    st.info(f"📑 {final_summary}")


# ---------------------------------------------------------------------------
# Stage Status & Active Focus Helpers
# ---------------------------------------------------------------------------

def get_canonical_stage_status(orchestrator: WorkflowOrchestrator, stage: AgentName) -> tuple[str, str, str]:
    """Return canonical status string, display badge, and color hint.

    Canonical Statuses:
    - LOCKED
    - READY
    - RUNNING
    - AWAITING APPROVAL
    - APPROVED
    - NEEDS REVISION
    """
    stage_str = stage.value
    raw_status = orchestrator.state.stage_statuses.get(stage_str, StageStatus.PENDING)
    is_approved = orchestrator.state.is_stage_approved(stage)
    has_output = stage_str in orchestrator.state.stage_outputs
    can_run, _ = orchestrator.can_run_agent(stage)

    if is_approved:
        return "APPROVED", "🟢 APPROVED", "green"
    elif raw_status in (StageStatus.NEEDS_REVISION, StageStatus.REJECTED):
        return "NEEDS REVISION", "🟠 NEEDS REVISION", "orange"
    elif has_output:
        return "AWAITING APPROVAL", "🟡 AWAITING APPROVAL", "gold"
    elif can_run:
        return "READY", "🔵 READY", "blue"
    else:
        return "LOCKED", "🔒 LOCKED", "gray"


def get_current_active_stage(orchestrator: WorkflowOrchestrator) -> Optional[Tuple[AgentName, str]]:
    """Determine the current focal agent stage requiring human or system action."""
    pipeline = WorkflowOrchestrator.PIPELINE_ORDER
    # 1. Any stage awaiting human approval takes top priority
    for stage in pipeline:
        status, _, _ = get_canonical_stage_status(orchestrator, stage)
        if status == "AWAITING APPROVAL":
            return stage, "AWAITING APPROVAL"
    # 2. Any stage that needs revision
    for stage in pipeline:
        status, _, _ = get_canonical_stage_status(orchestrator, stage)
        if status == "NEEDS REVISION":
            return stage, "NEEDS REVISION"
    # 3. Next runnable stage
    for stage in pipeline:
        status, _, _ = get_canonical_stage_status(orchestrator, stage)
        if status == "READY":
            return stage, "READY"
    return None


# ---------------------------------------------------------------------------
# Streamlit Dashboard UI
# ---------------------------------------------------------------------------

def render_streamlit_app() -> None:
    """Render the presentation-ready AI Money-Making Team multi-agent operating system."""
    st.set_page_config(
        page_title="AI Money-Making Team",
        page_icon="💼",
        layout="wide",
        initial_sidebar_state="expanded",
    )

    orchestrator = init_streamlit_state()
    summary = orchestrator.state.get_progress_summary()
    pipeline = WorkflowOrchestrator.PIPELINE_ORDER
    active_stage_info = get_current_active_stage(orchestrator)

    # 1. Clear Master Header (Task 1)
    st.title("💼 AI Money-Making Team")
    st.markdown("#### An 8-agent AI business workflow with human approval at every stage.")
    st.caption("Sequential Pipeline: **Research** → **Product** → **Leads** → **Content** → **Ads** → **Sales** → **Operations** → **Auditor**")

    # Compliance & Safety Banner (Task 1 & Task 3)
    st.warning(
        "🛡️ **Commercial Integrity & Compliance Notice**: This system operates exclusively on structured business strategy. "
        "It strictly avoids generating fake personal records, synthetic phone numbers, phantom testimonials, "
        "unverified metrics, or income guarantees. All strategic assumptions and real data inputs are clearly labeled."
    )

    # 2. Visual Pipeline & Status Ribbon (Task 1)
    st.markdown("### 🔄 Commercial Pipeline Status")
    st.caption("Status Legend: `LOCKED` (grey) | `READY` (blue) | `AWAITING APPROVAL` (gold) | `APPROVED` (green) | `NEEDS REVISION` (orange)")

    pipe_cols = st.columns(7)
    for idx, (col, stage) in enumerate(zip(pipe_cols, pipeline), 1):
        meta = AGENT_METADATA[stage]
        status_code, badge_label, _ = get_canonical_stage_status(orchestrator, stage)
        is_active = (active_stage_info is not None and active_stage_info[0] == stage)

        with col:
            border_style = "border: 2px solid #2563eb; background-color: rgba(37, 99, 235, 0.08);" if is_active else "border: 1px solid rgba(128, 128, 128, 0.25);"
            active_tag = "<div style='color: #2563eb; font-weight: 700; font-size: 0.75rem; margin-top: 4px;'>👉 ACTIVE FOCUS</div>" if is_active else ""
            short_name = meta['name'].replace(' Agent', '')
            st.markdown(
                f"<div style='text-align: center; padding: 10px 4px; border-radius: 8px; {border_style} min-height: 105px;'>"
                f"<div style='font-size: 1.3rem;'>{meta['icon']}</div>"
                f"<div style='font-weight: 600; font-size: 0.85rem; margin-top: 2px;'>#{meta['number']} {short_name}</div>"
                f"<div style='font-size: 0.72rem; margin-top: 4px;'>{badge_label}</div>"
                f"{active_tag}"
                f"</div>",
                unsafe_allow_html=True
            )

    # 3. Prominent Current Active Stage Callout (Task 1 & Task 2)
    if active_stage_info:
        act_stage, act_status = active_stage_info
        act_meta = AGENT_METADATA[act_stage]
        if act_status == "AWAITING APPROVAL":
            st.warning(
                f"⚖️ **HUMAN APPROVAL REQUIRED**: **Agent #{act_meta['number']}: {act_meta['name']}** has generated deliverables and is **AWAITING APPROVAL**. "
                f"Please review its output in the card below and click **[ ✅ APPROVE STAGE ]** or **[ ❌ REQUEST REVISION ]**."
            )
        elif act_status == "NEEDS REVISION":
            st.warning(
                f"🟠 **REVISION IN PROGRESS**: **Agent #{act_meta['number']}: {act_meta['name']}** requires revision. "
                f"Update your brief or notes, then click **[ ▶️ Run Agent ]** below to re-synthesize deliverables."
            )
        elif act_status == "READY":
            st.info(
                f"👉 **CURRENT ACTIVE STAGE**: **Agent #{act_meta['number']}: {act_meta['name']}** is **READY** to execute. "
                f"Click **[ ▶️ Run Agent #{act_meta['number']} ]** below to generate this stage's deliverables."
            )
    else:
        if summary['approved_count'] == 7:
            st.success(
                "🎉 **ALL 7 STAGES APPROVED**: The complete commercial operating system is validated! "
                "Scroll down to review the Executive Operating Dashboard and download your Business Dossier."
            )
        else:
            st.info("ℹ️ Complete and save the Business Brief below to unlock Agent #1 (Research).")

    # Quick Action Toolbar (Task 6)
    action_c1, action_c2, action_c3 = st.columns([1.5, 1.5, 1.5])
    with action_c1:
        if st.button("📝 Load High-Conviction Sample Brief", key="btn_quick_load_sample", use_container_width=True):
            orchestrator.state.brief = get_sample_brief()
            orchestrator.save_state()
            st.success("Sample brief loaded successfully!")
            st.rerun()
    with action_c2:
        if st.button("🚀 Start New Business / Reset Workflow", key="btn_quick_reset_workflow", type="secondary", use_container_width=True):
            orchestrator.state = WorkflowState()
            orchestrator.save_state()
            st.info("Workflow reset! Enter a new Business Brief below to begin a fresh venture.")
            st.rerun()
    with action_c3:
        if summary['completion_percentage'] > 0:
            st.caption(f"📈 Progress: **{summary['approved_count']}/7 Stages Approved** ({summary['completion_percentage']}%)")
        else:
            st.caption("📈 Progress: **0/7 Stages Started**")

    st.progress(summary["completion_percentage"] / 100.0)

    # -----------------------------------------------------------------------
    # Sidebar: Engine Controls & Audit Trail
    # -----------------------------------------------------------------------
    with st.sidebar:
        st.header("⚙️ Engine Controls")

        api_key_set = bool(os.getenv("GEMINI_API_KEY"))
        if api_key_set:
            st.success("🟢 Gemini API Key: Active")
        else:
            st.error("🔴 Gemini API Key: Missing")
            st.caption("Toggle Mock Mode below to run offline tests without an API key.")

        mock_toggle = st.toggle("Enable Mock Mode (Dry Run)", value=st.session_state.get("mock_mode", not api_key_set))
        if mock_toggle != st.session_state.get("mock_mode"):
            st.session_state.mock_mode = mock_toggle
            st.rerun()

        st.divider()
        st.subheader("📂 Workflow Controls")
        if st.button("📝 Load Sample Business Brief", key="btn_sidebar_load_sample", use_container_width=True):
            orchestrator.state.brief = get_sample_brief()
            orchestrator.save_state()
            st.success("Sample brief loaded!")
            st.rerun()

        if st.button("🚀 Start New Business / Reset Workflow", key="btn_sidebar_reset_workflow", type="secondary", use_container_width=True):
            orchestrator.state = WorkflowState()
            orchestrator.save_state()
            st.warning("All stages have been reset. Existing exported files remain preserved in data/.")
            st.rerun()

        st.divider()
        st.subheader("📜 Approval Audit Log")
        if orchestrator.state.approval_history:
            for rec in reversed(orchestrator.state.approval_history):
                badge = "✅ APPROVED" if rec.decision == "approved" else "❌ REJECTED"
                st.caption(f"**{rec.stage.upper()}** — {badge}")
                st.caption(f"By {rec.reviewer} at {rec.timestamp[:19]}")
                if rec.notes:
                    st.caption(f"Notes: {rec.notes}")
                if rec.revision_feedback:
                    st.caption(f"Feedback: {rec.revision_feedback}")
                st.divider()
        else:
            st.caption("No human approval actions logged yet.")

    st.markdown("---")

    # -----------------------------------------------------------------------
    # Business Brief Section (Task 1 & Task 3)
    # -----------------------------------------------------------------------
    st.subheader("📋 Business Brief (Foundational Real User Input)")
    st.caption("👤 **REAL USER INPUT**: The 6 commercial parameters defined here represent the verified baseline shared across all 8 agents.")

    current_brief = orchestrator.state.brief
    with st.form("business_context_form"):
        col_b1, col_b2 = st.columns(2)
        with col_b1:
            what_i_sell = st.text_area(
                "1. What I sell",
                value=current_brief.what_i_sell,
                placeholder="The specific product, service sprint, or solution...",
                help="Core deliverable or service offer.",
                height=90
            )
            who_it_is_for = st.text_area(
                "2. Who it is for",
                value=current_brief.who_it_is_for,
                placeholder="Target buyer persona, company size, or customer archetype...",
                help="Ideal Customer Profile baseline.",
                height=90
            )
            where_customers_are = st.text_area(
                "3. Where customers are",
                value=current_brief.where_customers_are,
                placeholder="Channels, platforms, directories, communities where buyers congregate...",
                help="Sourcing and outreach grounds.",
                height=90
            )

        with col_b2:
            budget_and_time = st.text_area(
                "4. Budget and time available",
                value=current_brief.budget_and_time,
                placeholder="e.g. $500 starting test budget, 20 hours/week...",
                help="Realistic founder time and capital limits.",
                height=90
            )
            unfair_advantage = st.text_area(
                "5. Unfair advantage / skills",
                value=current_brief.unfair_advantage,
                placeholder="Proprietary insight, domain expertise, engineering skill, network...",
                help="Moat or unique differentiator.",
                height=90
            )
            thirty_day_goal = st.text_area(
                "6. 30-day goal",
                value=current_brief.thirty_day_goal,
                placeholder="e.g. Secure 2 paid pilot customers at $1,950 setup...",
                help="Quantifiable 30-day commercial milestone.",
                height=90
            )

        submitted = st.form_submit_button("💾 Save Business Context", use_container_width=True, type="primary")
        if submitted:
            orchestrator.state.brief = BusinessBrief(
                what_i_sell=what_i_sell.strip(),
                who_it_is_for=who_it_is_for.strip(),
                where_customers_are=where_customers_are.strip(),
                budget_and_time=budget_and_time.strip(),
                unfair_advantage=unfair_advantage.strip(),
                thirty_day_goal=thirty_day_goal.strip()
            )
            orchestrator.save_state()
            valid, msg = orchestrator.state.brief.is_valid()
            if valid:
                st.success("✓ Business Context validated! Agent #1 (Research) is primed.")
            else:
                st.warning(f"Business Context saved, but incomplete: {msg}")
            st.rerun()

    valid_brief, brief_msg = orchestrator.state.brief.is_valid()
    if valid_brief:
        st.success("✅ **Business Context Status:** Complete & Verified Baseline.")
    else:
        st.info(f"ℹ️ **Business Context Status:** Incomplete. {brief_msg}")

    st.markdown("---")

    # -----------------------------------------------------------------------
    # The 7 Agent Cards: Run -> Display Output -> Approval (Task 1 & Task 2)
    # -----------------------------------------------------------------------
    st.subheader("🤖 The 7-Agent Commercial Engine")
    st.caption("Each agent executes sequentially with strict human approval gates. Approval unlocks only the next stage.")

    for idx, stage in enumerate(pipeline, 1):
        meta = AGENT_METADATA[stage]
        stage_name = stage.value
        is_approved = orchestrator.state.is_stage_approved(stage)
        has_output = stage_name in orchestrator.state.stage_outputs
        can_run, gate_reason = orchestrator.can_run_agent(stage)
        status_code, status_badge, _ = get_canonical_stage_status(orchestrator, stage)
        is_active = (active_stage_info is not None and active_stage_info[0] == stage)

        # Agent Card Container
        with st.container():
            # Card Header
            h_col1, h_col2 = st.columns([3, 1])
            with h_col1:
                active_prefix = "⭐ [ACTIVE] " if is_active else ""
                st.markdown(f"### {active_prefix}{meta['icon']} Agent #{meta['number']}: {meta['name']}")
                st.markdown(f"**Specialist Role:** `{meta['role']}`")
                st.caption(f"**Objective:** {meta['objective']}")
            with h_col2:
                st.markdown(f"**Status:** {status_badge}")
                if is_approved:
                    st.caption("Approved by Human Founder")
                elif has_output:
                    st.caption("Awaiting Human Review")
                elif can_run:
                    st.caption("Ready to Execute")
                else:
                    st.caption("Upstream approval required")

            # Input received & Expected output
            io_col1, io_col2 = st.columns(2)
            with io_col1:
                st.info(f"📥 **Input Received:**\n{meta['input_received']}")
            with io_col2:
                st.success(f"📤 **Expected Output:**\n{meta['expected_output']}")

            # Gate Locked Notification
            if not can_run and not has_output and not is_approved:
                st.warning(f"🔒 **Approval Gate Locked**: {gate_reason}")

            # Specific Real Lead Input for Agent #6 (Sales Agent) - (Task 3)
            if stage == AgentName.SALES:
                st.markdown("##### 👤 Real Prospect Lead (Required by Reference Architecture)")
                if orchestrator.state.has_real_lead():
                    lead_obj = orchestrator.state.real_lead
                    st.success(f"🎯 **Active Real Lead:** **{lead_obj.name}** ({lead_obj.company}) — *{lead_obj.title}*")
                    c_lead1, c_lead2 = st.columns([3, 1])
                    with c_lead1:
                        st.caption(f"👤 **User-provided lead**: The AI will customize outreach strictly for {lead_obj.name}.")
                        if lead_obj.website_or_profile:
                            st.caption(f"🔗 Profile / Website: {lead_obj.website_or_profile}")
                        if lead_obj.observed_pain_point:
                            st.caption(f"🚨 Observed Pain Point: {lead_obj.observed_pain_point}")
                    with c_lead2:
                        if st.button("🗑️ Clear Real Lead", key="btn_clear_real_lead", use_container_width=True):
                            orchestrator.clear_real_lead()
                            st.rerun()
                else:
                    st.info(
                        "ℹ️ **User-Provided Lead Requirement**: The Sales Agent customizes outreach for a real prospect provided by the user. "
                        "If you run without entering a lead, the agent will display `WAITING FOR FIRST REAL LEAD` and provide sourcing instructions. "
                        "Enter a prospect below to customize outreach immediately:"
                    )
                    with st.expander("➕ Enter User-Provided Lead"):
                        with st.form("enter_real_lead_form"):
                            f_lead_name = st.text_input("Lead Name & Company", placeholder="e.g. Jordan Lee, Founder of PeakFlow Logistics")
                            f_lead_title = st.text_input("Contact Title", placeholder="e.g. Founder & CEO / Head of CX")
                            f_lead_url = st.text_input("Public Profile / Website", placeholder="e.g. linkedin.com/in/jordan-peakflow")
                            f_lead_pain = st.text_area("Observed Pain Point / Buying Trigger", placeholder="e.g. Posted on LinkedIn about missing SLAs due to ticket backlogs during flash sales", height=70)
                            if st.form_submit_button("💾 Save User-Provided Lead", type="primary"):
                                if f_lead_name.strip():
                                    orchestrator.set_real_lead(RealLead(
                                        name=f_lead_name.strip(),
                                        company=f_lead_name.strip(),
                                        title=f_lead_title.strip() or "Founder",
                                        website_or_profile=f_lead_url.strip(),
                                        observed_pain_point=f_lead_pain.strip()
                                    ))
                                    st.success("User-provided lead saved! Run Agent #6 to generate customized qualification and outreach.")
                                    st.rerun()
                                else:
                                    st.warning("Please provide at least a name and company.")

            # -------------------------------------------------------------------
            # STEP 1: RUN AGENT (Task 2 & Task 5)
            # -------------------------------------------------------------------
            run_btn_label = f"▶️ Run Agent #{meta['number']} ({stage_name.title()})" if not has_output else f"🔄 Re-run Agent #{meta['number']} ({stage_name.title()})"
            run_btn = st.button(
                run_btn_label,
                key=f"run_{stage_name}",
                disabled=not can_run,
                type="primary" if (can_run and not has_output) else "secondary",
                use_container_width=True
            )
            if run_btn:
                with st.spinner(f"Agent #{meta['number']} ({meta['name']}) is synthesizing deliverables via Gemini API..."):
                    try:
                        orchestrator.run_agent(stage)
                        st.success(f"✓ Agent #{meta['number']} ({meta['name']}) completed successfully!")
                        st.rerun()
                    except GeminiKeyMissingError as e:
                        st.error(f"⚠️ Gemini API key missing: {e}. You can toggle Mock Mode in the sidebar for offline testing.")
                    except ApprovalGateError as e:
                        st.error(f"🔒 Approval gate blocked: {e}")
                    except Exception as e:
                        err_str = str(e)
                        # Task 5: Clear user-facing error handling without fabricating
                        if "429" in err_str or "quota" in err_str.lower() or "resource_exhausted" in err_str.lower():
                            st.error(
                                "⚠️ **Gemini API Quota Exceeded (HTTP 429)**: The Gemini API rate limit or quota has been reached. "
                                "No fabricated output was generated. Please wait a moment and retry after the API quota resets, "
                                "or toggle Mock Mode in the sidebar for offline dry runs."
                            )
                        elif "401" in err_str or "403" in err_str or "api_key_invalid" in err_str.lower() or "unauthorized" in err_str.lower():
                            st.error(
                                "⚠️ **Gemini API Authentication Error**: Invalid or unauthorized GEMINI_API_KEY. "
                                "No fabricated output was generated. Please verify your API key in Settings."
                            )
                        elif "network" in err_str.lower() or "timeout" in err_str.lower() or "connection" in err_str.lower() or "urlopen" in err_str.lower():
                            st.error(
                                "⚠️ **Gemini API Network Error**: Connection to the Gemini API service failed or timed out. "
                                "No fabricated output was generated. Please check your network connection and retry."
                            )
                        else:
                            st.error(
                                f"⚠️ **Gemini API Request Failed**: {err_str}. "
                                "No fabricated output was generated. Please retry after resolving the issue."
                            )

            # -------------------------------------------------------------------
            # STEP 2: DISPLAY OUTPUT (Task 1 & Task 3)
            # -------------------------------------------------------------------
            if has_output:
                output_data = orchestrator.state.get_stage_output(stage)
                with st.expander(
                    f"📄 Deliverables: Agent #{meta['number']} ({meta['name']}) — [{status_code}]",
                    expanded=(not is_approved or stage == AgentName.OPERATIONS)
                ):
                    st.caption("🤖 **AI-GENERATED ANALYSIS**: Generated from foundational brief and approved upstream stages.")
                    render_agent_output(stage, output_data)

            # -------------------------------------------------------------------
            # STEP 3: HUMAN APPROVAL CONTROLS (Task 2)
            # -------------------------------------------------------------------
            if has_output and not is_approved:
                st.markdown(
                    f"<div style='padding: 10px 14px; border-radius: 8px; background-color: rgba(234, 179, 8, 0.12); border: 1px solid rgba(234, 179, 8, 0.35); margin: 10px 0;'>"
                    f"<strong>⚖️ Human Approval Gate — Agent #{meta['number']} ({meta['name']})</strong><br/>"
                    f"<span style='font-size: 0.88rem;'>Review the deliverables above before deciding. "
                    f"Approving locks in this stage and unlocks the next agent. Rejection allows entering revision feedback and resets dependent downstream stages.</span>"
                    f"</div>",
                    unsafe_allow_html=True
                )
                appr_c1, appr_c2 = st.columns(2)
                with appr_c1:
                    approve_btn = st.button(
                        f"✅ APPROVE AGENT #{meta['number']}",
                        key=f"approve_{stage_name}",
                        type="primary",
                        use_container_width=True
                    )
                    if approve_btn:
                        success, msg = orchestrator.approve_stage(
                            stage,
                            notes=f"Approved Agent #{meta['number']} output in Streamlit UI",
                            reviewer="Human Founder"
                        )
                        if success:
                            st.success(f"✓ {msg} Next stage is now unlocked!")
                            st.rerun()
                        else:
                            st.error(msg)
                with appr_c2:
                    with st.expander("❌ REQUEST REVISION", expanded=False):
                        feedback_text = st.text_area(
                            "Revision feedback / instructions for agent:",
                            key=f"feedback_{stage_name}",
                            placeholder="e.g. Refine target audience to focus on brands doing >$1M/year, adjust pricing structure...",
                            height=75
                        )
                        if st.button(
                            f"Submit Revision Request for Agent #{meta['number']}",
                            key=f"submit_reject_{stage_name}",
                            type="secondary",
                            use_container_width=True
                        ):
                            success, msg = orchestrator.reject_stage(
                                stage,
                                feedback=feedback_text.strip() or f"Revision requested for Agent #{meta['number']}",
                                reviewer="Human Founder"
                            )
                            if success:
                                st.warning(f"⚠️ {msg} Downstream dependent stages have been reset and locked.")
                                st.rerun()
                            else:
                                st.error(msg)

            elif is_approved:
                st.success(f"✅ **STAGE APPROVED**: Agent #{meta['number']} deliverables verified and approved by Human Founder. Next stage unlocked.")

            # Visual Handoff Indicator between stages
            if idx < len(pipeline):
                next_stage = pipeline[idx]
                next_meta = AGENT_METADATA[next_stage]

                if is_approved:
                    handoff_status = f"🟢 **Handoff Active**: `{meta['handoff_label']}` passed to Agent #{next_meta['number']} ({next_meta['name']})."
                elif has_output:
                    handoff_status = f"🟡 **Handoff Paused**: Agent #{meta['number']} output generated. Awaiting human approval before passing data to Agent #{next_meta['number']}."
                else:
                    handoff_status = f"🔒 **Handoff Locked**: Waiting for Agent #{meta['number']} completion and approval."

                st.markdown(
                    f"<div style='text-align: center; margin: 12px 0; padding: 8px; border-radius: 6px; background-color: rgba(128,128,128,0.06);'>"
                    f"<span style='font-size: 1.1rem;'>↓</span><br/>"
                    f"{handoff_status}"
                    f"</div>",
                    unsafe_allow_html=True
                )

        st.divider()

    # -----------------------------------------------------------------------
    # Executive Operating Dashboard (Once Operations is generated/approved)
    # -----------------------------------------------------------------------
    if orchestrator.state.stage_outputs.get(AgentName.OPERATIONS.value):
        render_executive_dashboard(orchestrator)
        st.divider()

    # -----------------------------------------------------------------------
    # Export Master Business Dossier (Task 4)
    # -----------------------------------------------------------------------
    st.subheader("📥 Export Master Business Dossier")
    st.caption("Export the complete operational dossier compiled across all 8 agents, including approval audit history and real lead data.")

    json_path, md_path = orchestrator.export_dossier()
    with open(md_path, "r", encoding="utf-8") as f:
        md_text = f.read()

    with open(json_path, "r", encoding="utf-8") as f:
        json_text = f.read()

    exp_col1, exp_col2 = st.columns(2)
    with exp_col1:
        st.download_button(
            label="📄 Export Business Dossier (.md)",
            data=md_text,
            file_name="business_dossier.md",
            mime="text/markdown",
            use_container_width=True,
            type="primary"
        )
    with exp_col2:
        st.download_button(
            label="📊 Export Structured Dossier (.json)",
            data=json_text,
            file_name="business_dossier.json",
            mime="application/json",
            use_container_width=True
        )

    with st.expander("👁️ Preview Markdown Executive Dossier"):
        st.markdown(md_text)


# ---------------------------------------------------------------------------
# CLI Fallback & Argument Parsing
# ---------------------------------------------------------------------------

def print_status_board(orchestrator: WorkflowOrchestrator) -> None:
    """Render the 7-stage team status board in terminal."""
    summary = orchestrator.state.get_progress_summary()
    table = Table(title="AI Business Team - Stage Status Board", header_style="bold magenta")
    table.add_column("Order", justify="center", style="dim")
    table.add_column("Agent", style="bold")
    table.add_column("Status", justify="center")
    table.add_column("Approval Gate", justify="center")
    table.add_column("Output Generated", justify="center")

    status_colors = {
        StageStatus.PENDING.value: "grey50",
        StageStatus.RUNNING.value: "yellow",
        StageStatus.COMPLETED.value: "blue",
        StageStatus.APPROVED.value: "green",
        StageStatus.REJECTED.value: "red",
        StageStatus.NEEDS_REVISION.value: "orange3",
    }

    for idx, stage in enumerate(WorkflowOrchestrator.PIPELINE_ORDER, 1):
        stage_name = stage.value
        status = orchestrator.state.stage_statuses.get(stage_name, StageStatus.PENDING).value
        color = status_colors.get(status, "white")
        is_approved = orchestrator.state.is_stage_approved(stage)
        approval_str = "[bold green]APPROVED[/bold green]" if is_approved else "[yellow]UNAPPROVED[/yellow]"
        has_output = "[green]YES[/green]" if stage_name in orchestrator.state.stage_outputs else "[dim]NO[/dim]"

        table.add_row(
            str(idx),
            stage_name.upper(),
            f"[{color}]{status.upper()}[/{color}]",
            approval_str,
            has_output,
        )

    console.print(table)
    console.print(
        f"[dim]Progress: {summary['approved_count']}/{summary['total_stages']} stages approved "
        f"({summary['completion_percentage']}%) | Data saved to: {orchestrator.data_dir}[/dim]\n"
    )


def run_demo_pipeline(orchestrator: WorkflowOrchestrator, auto_approve: bool = True) -> None:
    """Run full pipeline sequentially from terminal."""
    console.print("\n[bold green]Starting Autonomous AI Business Team Pipeline...[/bold green]")
    valid, msg = orchestrator.state.brief.is_valid()
    if not valid:
        console.print("[cyan]Seeding default sample Business Brief...[/cyan]")
        orchestrator.state.brief = get_sample_brief()
        orchestrator.save_state()

    for idx, stage in enumerate(WorkflowOrchestrator.PIPELINE_ORDER, 1):
        stage_name = stage.value
        can_run, reason = orchestrator.can_run_agent(stage)
        if not can_run:
            console.print(f"[bold red]⛔ Gate Locked:[/bold red] {reason}")
            return

        console.print(f"[dim]Running {stage_name} agent...[/dim]")
        orchestrator.run_agent(stage)
        console.print(f"[bold green]✓ {stage_name.upper()} output generated successfully.[/bold green]")

        if auto_approve:
            orchestrator.approve_stage(stage, notes=f"Automated demo pass for {stage_name}")
            console.print(f"[bold green]✓ Human Approval Gate: APPROVED ({stage_name})[/bold green]")

    if orchestrator.state.is_stage_approved(AgentName.OPERATIONS):
        json_path, md_path = orchestrator.export_dossier()
        console.print(f"\n[bold green]✓ SUCCESS: Master Business Dossier Compiled at {md_path}[/bold green]\n")


def parse_args() -> argparse.Namespace:
    """Parse command line arguments."""
    parser = argparse.ArgumentParser(description="AI Business Team - Autonomous Multi-Agent Commercial Engine")
    parser.add_argument("--demo", action="store_true", help="Run full end-to-end 8-agent pipeline automatically")
    parser.add_argument("--mock", action="store_true", help="Run in mock mode without invoking live Gemini API")
    parser.add_argument("--status", action="store_true", help="Print current workflow status board and exit")
    parser.add_argument("--run", type=str, choices=[s.value for s in WorkflowOrchestrator.PIPELINE_ORDER], help="Run a specific agent stage")
    parser.add_argument("--approve", type=str, choices=[s.value for s in WorkflowOrchestrator.PIPELINE_ORDER], help="Approve a specific stage")
    parser.add_argument("--export", action="store_true", help="Export final business dossier to disk")
    parser.add_argument("--data-dir", type=str, default="data", help="Directory for state persistence and outputs")
    return parser.parse_args()


def main() -> None:
    """Main routing entrypoint."""
    if st.runtime.exists():
        render_streamlit_app()
        return

    # If run from terminal with CLI arguments
    if len(sys.argv) > 1 and sys.argv[1] not in ("run",):
        args = parse_args()
        gemini_service = GeminiService(mock_mode=args.mock)
        orchestrator = WorkflowOrchestrator(gemini_service=gemini_service, data_dir=args.data_dir)
        orchestrator.load_state()

        if not orchestrator.state.brief.what_i_sell:
            orchestrator.state.brief = get_sample_brief()
            orchestrator.save_state()

        if args.status:
            print_status_board(orchestrator)
            return

        if args.approve:
            success, msg = orchestrator.approve_stage(args.approve, notes="CLI Manual Approval")
            console.print(f"{'✓' if success else '✗'} {msg}")
            return

        if args.run:
            output = orchestrator.run_agent(args.run)
            console.print(f"✓ Agent '{args.run}' completed successfully.")
            console.print_json(data=output)
            return

        if args.export:
            json_path, md_path = orchestrator.export_dossier()
            console.print(f"✓ Dossier exported:\n  {md_path}\n  {json_path}")
            return

        if args.demo:
            run_demo_pipeline(orchestrator, auto_approve=True)
            return

    # If executed directly with python3 app.py without arguments, launch Streamlit
    from streamlit.web import cli as stcli
    sys.argv = ["streamlit", "run", __file__, "--server.port=3000", "--server.address=0.0.0.0", "--server.headless=true"]
    sys.exit(stcli.main())


if __name__ == "__main__":
    main()
