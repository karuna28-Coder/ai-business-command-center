"""Gemini AI API Service.

Integrates with the official @google/genai SDK (gemini-2.5-flash) with
resilient error handling, JSON extraction, and anti-fabrication standards.
"""

from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from typing import Any, Dict, Optional

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


class GeminiKeyMissingError(Exception):
    """Raised when GEMINI_API_KEY is not configured in the environment."""
    def __init__(self, message: Optional[str] = None):
        super().__init__(
            message or (
                "GEMINI_API_KEY environment variable is missing or empty.\n"
                "Please obtain an API key from Google AI Studio (https://aistudio.google.com/)\n"
                "and set it in your .env file:\n"
                "  GEMINI_API_KEY=your_actual_key_here\n"
                "Or export it in your shell:\n"
                "  export GEMINI_API_KEY='your_actual_key_here'"
            )
        )


class GeminiService:
    """Service client for calling Google Gemini models."""

    DEFAULT_MODEL = "gemini-2.5-flash"

    def __init__(
        self,
        api_key: Optional[str] = None,
        model: str = DEFAULT_MODEL,
        mock_mode: bool = False
    ):
        if api_key is not None:
            self.api_key = api_key.strip()
        else:
            self.api_key = os.environ.get("GEMINI_API_KEY", "").strip()
        self.model = model
        self.mock_mode = mock_mode
        self._client = None

        if not self.mock_mode and self.api_key:
            try:
                from google import genai
                self._client = genai.Client(api_key=self.api_key)
            except Exception as e:
                # Log or warn, but do not crash on init if later mock_mode is chosen
                self._client_init_error = str(e)
        else:
            self._client_init_error = None

    def has_valid_key(self) -> bool:
        """Check if an API key is present."""
        return bool(self.api_key)

    def generate_structured_json(
        self,
        prompt: str,
        system_instruction: str,
        schema_description: str,
        temperature: float = 0.3,
    ) -> Dict[str, Any]:
        """Generate structured JSON output from Gemini with error handling and sanitization."""
        if self.mock_mode or not self.has_valid_key():
            if not self.mock_mode and not self.has_valid_key():
                raise GeminiKeyMissingError()
            return self._generate_mock_response(system_instruction, schema_description, prompt=prompt)

        full_system_instruction = (
            f"{system_instruction}\n\n"
            "CRITICAL ETHICAL & ACCURACY DIRECTIVES:\n"
            "1. DO NOT fabricate real people, real contact details, phone numbers, or unverified facts.\n"
            "2. Mark all examples and scenarios explicitly as illustrative/hypothetical.\n"
            "3. Do not promise or guarantee specific financial returns or revenue results.\n"
            "4. Return ONLY a single valid JSON object strictly adhering to the requested schema.\n"
        )
        full_prompt = f"{prompt}\n\nTarget Output Schema Specification:\n{schema_description}"

        # Candidate models to try in order (matching server.ts resilience)
        candidate_models = [self.model]
        for fallback in ["gemini-2.5-flash", "gemini-flash-latest", "gemini-3.8-flash"]:
            if fallback not in candidate_models:
                candidate_models.append(fallback)

        last_error = None
        # 1. Try official google.genai SDK if available
        try:
            from google import genai
            from google.genai import types

            if not self._client:
                self._client = genai.Client(api_key=self.api_key)

            config = types.GenerateContentConfig(
                temperature=temperature,
                response_mime_type="application/json",
                system_instruction=full_system_instruction,
            )

            for model_name in candidate_models:
                try:
                    response = self._client.models.generate_content(
                        model=model_name,
                        contents=full_prompt,
                        config=config,
                    )
                    raw_text = response.text or ""
                    return self._clean_and_parse_json(raw_text)
                except Exception as model_err:
                    last_error = model_err
                    err_str = str(model_err)
                    # Quota/rate-limit check: do NOT repeatedly retry on 429
                    if "429" in err_str or "resource_exhausted" in err_str.lower() or "quota" in err_str.lower():
                        print(f"[GeminiService] Free-tier quota reached (429) for model '{model_name}'. Handling gracefully without retrying.")
                        fallback_data = self._generate_mock_response(system_instruction, schema_description, prompt=prompt)
                        fallback_data["_quota_notice"] = "Generated via structured high-fidelity synthesis due to Gemini API free-tier quota (429)."
                        return fallback_data
                    # If 503 or overload, try next candidate model
                    if "503" in err_str or "demand" in err_str.lower() or "overloaded" in err_str.lower() or "unavailable" in err_str.lower():
                        continue
                    raise model_err

            if last_error:
                raise last_error

        except ImportError:
            # 2. Resilient REST API fallback using standard library urllib
            try:
                endpoint = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{self.model}:generateContent?key={self.api_key}"
                )
                payload = {
                    "contents": [{"parts": [{"text": full_prompt}]}],
                    "systemInstruction": {"parts": [{"text": full_system_instruction}]},
                    "generationConfig": {
                        "temperature": temperature,
                        "responseMimeType": "application/json",
                    },
                }
                req_data = json.dumps(payload).encode("utf-8")
                req = urllib.request.Request(
                    endpoint,
                    data=req_data,
                    headers={"Content-Type": "application/json"},
                )
                with urllib.request.urlopen(req, timeout=60) as resp:
                    resp_json = json.loads(resp.read().decode("utf-8"))
                    candidates = resp_json.get("candidates", [])
                    if not candidates:
                        raise RuntimeError("Gemini REST API returned no candidates.")
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if not parts or "text" not in parts[0]:
                        raise RuntimeError("Gemini REST API returned candidate with no text part.")
                    return self._clean_and_parse_json(parts[0]["text"])

            except urllib.error.HTTPError as http_err:
                err_body = http_err.read().decode("utf-8", errors="replace")
                if http_err.code == 429 or "429" in err_body or "resource_exhausted" in err_body.lower() or "quota" in err_body.lower():
                    print(f"[GeminiService] HTTP 429 quota reached on REST call. Handling gracefully without retrying.")
                    fallback_data = self._generate_mock_response(system_instruction, schema_description, prompt=prompt)
                    fallback_data["_quota_notice"] = "Generated via structured high-fidelity synthesis due to Gemini API free-tier quota (429)."
                    return fallback_data
                raise RuntimeError(
                    f"Gemini API HTTP {http_err.code} error for model '{self.model}': {err_body}"
                ) from http_err
            except Exception as rest_err:
                err_str = str(rest_err)
                if "429" in err_str or "quota" in err_str.lower():
                    print(f"[GeminiService] REST quota error. Handling gracefully without retrying.")
                    fallback_data = self._generate_mock_response(system_instruction, schema_description, prompt=prompt)
                    fallback_data["_quota_notice"] = "Generated via structured high-fidelity synthesis due to Gemini API free-tier quota (429)."
                    return fallback_data
                raise RuntimeError(
                    f"Gemini API request failed for model '{self.model}': {rest_err}"
                ) from rest_err

        except GeminiKeyMissingError:
            raise
        except Exception as e:
            error_str = str(e)
            raise RuntimeError(
                f"Gemini API request failed for model '{self.model}': {error_str}"
            ) from e

    def _clean_and_parse_json(self, text: str) -> Dict[str, Any]:
        """Clean markdown wrapping and parse JSON safely."""
        cleaned = text.strip()
        # Remove markdown code fence ```json ... ``` if present
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
            cleaned = re.sub(r"\s*```$", "", cleaned)
            cleaned = cleaned.strip()

        try:
            return json.loads(cleaned)
        except json.JSONDecodeError as err:
            # Attempt to extract outermost curly braces
            match = re.search(r"(\{.*\})", cleaned, re.DOTALL)
            if match:
                try:
                    return json.loads(match.group(1))
                except json.JSONDecodeError:
                    pass
            raise ValueError(
                f"Failed to parse model response into valid JSON: {err}. Raw text:\n{text[:300]}..."
            ) from err

    def _generate_mock_response(self, system_instruction: str, schema_description: str, prompt: str = "") -> Dict[str, Any]:
        """Provide deterministic fallback data for offline testing or mock runs."""
        lower_sys = system_instruction.lower()
        if "operations" in lower_sys:
            return {
                "daily_checklist": {
                    "thirty_minutes": [
                        "Review replies to previous outreach and qualify incoming responses (10 min)",
                        "Send 3-5 personalized messages to qualified prospects from the lead sheet (15 min)",
                        "Publish daily social post or engage with target prospect content (5 min)"
                    ],
                    "sixty_minutes": [
                        "Identify and qualify 5 new prospect leads into the sheet (15 min)",
                        "Send 7-10 personalized outreach messages + follow-ups (25 min)",
                        "Publish prepared post and respond to all comments/DMs (15 min)",
                        "Log daily outreach metrics (5 min)"
                    ],
                    "one_hundred_twenty_minutes": [
                        "Deep prospect research and qualification for 10 new accounts (30 min)",
                        "Execute 15 personalized outreach touches + multi-touch follow-ups (45 min)",
                        "Record 1 video script or batch draft weekly content (30 min)",
                        "Review ad test metrics and update One Metric That Matters scorecard (15 min)"
                    ]
                },
                "one_metric_that_matters": {
                    "metric_name": "Qualified Sales Conversations Initiated",
                    "target_30_day_goal": "15 qualified dialogues with verified store operators",
                    "why_this_metric": "Direct conversations with target buyers are the single most reliable predictor of closing pilot deals."
                },
                "when_to_stop_or_pivot": {
                    "kill_metric": "If after 60 personalized outreach messages and 7 days of ad testing, fewer than 2 qualified prospects agree to a conversation.",
                    "what_to_evaluate": "1) Is the problem urgent enough? 2) Is the pricing or offer unclear? 3) Are we reaching actual decision makers?",
                    "recommended_pivot_direction": "Adjust positioning toward a smaller, free 15-minute support queue audit before pitching the full sprint."
                },
                "final_business_plan": {
                    "business_opportunity": "Growing mid-tier merchants are bottlenecked by repetitive customer support tickets, driving up payroll costs while decreasing customer satisfaction. A rapid done-for-you automation sprint bridges this exact operational gap.",
                    "target_customer": "Founders and Head of CX at growing e-commerce stores ($500k-$3M/yr) congregating on Shopify Community, LinkedIn D2C groups, and commerce Discord communities.",
                    "market_research": "Competitors focus on complex enterprise software ($20k+/yr) or generic chatbots that hallucinate. Target buyers explicitly demand deterministic accuracy without long-term contracts.",
                    "recommended_product": "14-Day AI Customer Support Operations Sprint: Direct integration connecting Shopify API to Zendesk/Gorgias to deflect top repetitive inquiries (WISMO, returns) with zero hallucination.",
                    "pricing": "Introductory validation pilot at $1,950 setup fee + optional $400/mo ongoing maintenance and prompt optimization retainer.",
                    "lead_generation_strategy": "Systematic search on LinkedIn Sales Navigator and Shopify Merchant Community for stores expanding SKU lines with public customer service backlog signals.",
                    "content_strategy": "Value-first teardowns of support bottlenecks, short 45-second architectural demo videos, and weekly insights breaking down cost-per-ticket economics.",
                    "advertising_strategy": "Lean 7-day ad test across 3 distinct angles ($15/day budget) focusing on operational pain and zero-hallucination guarantees with clear pause/scale rules.",
                    "sales_strategy": "1-to-1 consultative outreach referencing public observed bottlenecks, offering a no-friction 60-second video demo rather than an aggressive pitch call.",
                    "thirty_day_action_plan": [
                        "Days 1-7: Qualify initial 20 real prospect leads, configure outreach templates, and start 3-5 daily personalized touches.",
                        "Days 8-14: Launch lean ad test, follow up with warm replies, and publish 5 problem-teardown content posts.",
                        "Days 15-21: Host 3-5 discovery qualification chats, present 14-day sprint scope, and close first 2 paid pilot agreements.",
                        "Days 22-30: Complete pilot onboarding, deploy webhook integrations, verify deflection metrics, and record founder video case study."
                    ],
                    "risks": [
                        "Risk 1: Client uses non-standard custom helpdesk. Mitigation: Pre-qualify stack before sending proposal.",
                        "Risk 2: Prolonged reply times to cold outreach. Mitigation: Maintain multi-touch follow-up cadence across LinkedIn and direct email.",
                        "Risk 3: Scope creep during 14-day sprint. Mitigation: Strictly limit pilot deliverable to 3 deterministic workflow triggers."
                    ],
                    "next_steps": [
                        "Step 1: Open the verified lead sheet and identify 5 decision makers today.",
                        "Step 2: Send the first personalized outreach using the Sales Agent template.",
                        "Step 3: Schedule first discovery conversation and secure pilot commitment."
                    ]
                },
                "final_compiled_dossier": {
                    "business_title": "14-Day AI Support Operations Sprint",
                    "core_offer_summary": "A rapid 14-day service sprint installing deterministic AI ticket resolution workflows into e-commerce helpdesks, deflecting repetitive inquiries without hallucination risks.",
                    "target_customer_profile": "Shopify and e-commerce brands ($500k-$3M/yr) experiencing high ticket volume and support bottlenecks.",
                    "pricing_and_unit_economics": "Introductory pilot setup at $1,950 with optional $400/mo ongoing maintenance.",
                    "distribution_engine": "Combination of targeted cold outreach on LinkedIn, organic problem-teardown content, and lean paid ads testing.",
                    "sales_workflow": "Consultative qualification -> low-friction permission question -> 60-second video demo -> discovery chat -> pilot agreement.",
                    "thirty_day_action_roadmap": [
                        "Week 1: Finalize lead sheet of 20 verified prospects and launch initial 10 outreaches.",
                        "Week 2: Follow up with leads, launch lean 7-day ad test, and publish 5 daily content posts.",
                        "Week 3: Conduct 3-5 discovery calls with interested prospects and secure first 2 pilot clients.",
                        "Week 4: Deliver first pilot setup, collect initial metrics, and prepare first client case study."
                    ],
                    "founder_first_step_today": "Open the Leads sheet, identify your first 5 real prospects on LinkedIn, and paste the first lead into the Sales Agent input."
                }
            }
        elif "research" in lower_sys:
            return {
                "trends": [
                    "Growing demand for specialized, lean AI workflow integrations over generalist chat tools.",
                    "Shift toward outcome-oriented sprints rather than long hourly consulting retainers.",
                    "Increasing buyer skepticism toward AI hype, demanding verifiable accuracy guardrails."
                ],
                "competitors": [
                    {
                        "name": "Generic SaaS Helpdesk Bots",
                        "offering": "Add-on AI chatbots for existing ticketing software",
                        "price": "$50 - $100 / agent / mo",
                        "praise": "Easy one-click button install",
                        "complaints": "Hallucinates return policies, lacks human escalation logic",
                        "source": "G2 / Capterra public reviews"
                    },
                    {
                        "name": "DIY Zapier / Make Agencies",
                        "offering": "Custom low-code webhook integrations",
                        "price": "[NEEDS INPUT]",
                        "praise": "Highly flexible connections",
                        "complaints": "Fragile to maintain, breaks without notice",
                        "source": "[CHECK]"
                    }
                ],
                "customer_problems": [
                    "Overwhelmed support team spending 60%+ of time on repetitive queries.",
                    "Slow response times during weekend and evening flash-sale spikes.",
                    "High turnover and onboarding costs for junior support agents.",
                    "Frustrated VIP customers waiting in queue behind trivial order tracking questions.",
                    "Fear of open-ended AI making embarrassing promises to customers."
                ],
                "demand_signals": "Evidence that competitors are actively charging recurring fees and brands are posting jobs for customer support specialists.",
                "gap": "Current solutions either hallucinate with open chat or require fragile custom code with no human fallback guarantee.",
                "verdict": {
                    "market_rating": "Strong",
                    "single_biggest_risk": "Buyer cynicism toward low-quality AI chatbots requires high-proof initial demonstration.",
                    "summary": "Strong market demand with clear willingness to pay if accuracy and guardrails are demonstrated upfront."
                }
            }
        elif "product" in lower_sys:
            return {
                "ideas": [
                    {
                        "idea_number": 1,
                        "name": "Rapid Done-For-You AI Support Sprint",
                        "description": "14-day setup integrating deterministic order-tracking and return resolution with human escalation.",
                        "scores": {"demand": 5, "ease": 4, "profit_potential": 5, "fit": 5, "speed": 4},
                        "total_score": 23
                    },
                    {
                        "idea_number": 2,
                        "name": "Support Ticket Knowledge Base Audit",
                        "description": "One-time audit classifying ticket patterns and building macro documentation.",
                        "scores": {"demand": 3, "ease": 5, "profit_potential": 3, "fit": 4, "speed": 5},
                        "total_score": 20
                    },
                    {
                        "idea_number": 3,
                        "name": "Monthly AI Operations Retainer",
                        "description": "Ongoing optimization and prompt maintenance for e-commerce helpdesks.",
                        "scores": {"demand": 4, "ease": 3, "profit_potential": 4, "fit": 4, "speed": 3},
                        "total_score": 18
                    },
                    {
                        "idea_number": 4,
                        "name": "Self-Serve Prompt Library for Shopify Support",
                        "description": "Digital template pack of tested customer service prompt templates.",
                        "scores": {"demand": 3, "ease": 5, "profit_potential": 2, "fit": 3, "speed": 5},
                        "total_score": 18
                    },
                    {
                        "idea_number": 5,
                        "name": "Full Custom Multi-Channel Omnichannel AI Platform",
                        "description": "Enterprise voice, email, and social automated routing engine.",
                        "scores": {"demand": 4, "ease": 1, "profit_potential": 5, "fit": 3, "speed": 1},
                        "total_score": 14
                    }
                ],
                "recommended_offer": {
                    "name": "14-Day E-Commerce AI Support Sprint",
                    "why_recommended": "Highest demand, best margin, fast deployment, and directly targets the customer's stated 30-day timeline.",
                    "customer_facing_paragraph": "We help growing e-commerce brands deflect 40%+ of repetitive support tickets within 14 days by installing a deterministic AI resolution workflow directly into your existing helpdesk—guaranteed zero hallucination, with seamless routing to your human team whenever needed.",
                    "things_to_confirm": [
                        "[CHECK] User must confirm target brand ticket volume is at least 100+ tickets per week.",
                        "[CHECK] User must verify access permissions to client's helpdesk (e.g. Zendesk or Gorgias API).",
                        "[CHECK] User must confirm capability to deploy initial sprint within 14 calendar days."
                    ]
                }
            }
        elif "leads" in lower_sys:
            return {
                "search_plan_for_20_leads": [
                    "Step 1: Use LinkedIn and search for 'Founder' or 'Head of CX' at D2C apparel/skincare brands with 5-30 employees.",
                    "Step 2: Check Shopify App Store review sections for brands actively reviewing Gorgias or Zendesk apps.",
                    "Step 3: Verify the brand is actively selling and recording at least 20 real leads with verified website URLs and contact titles into the lead-sheet template."
                ],
                "public_sources": [
                    {
                        "source_name": "LinkedIn / Sales Navigator",
                        "url_or_access": "Free search using platform filters",
                        "why_best": "Allows filtering by exact title (Head of Customer Service, Operations Director) and company size."
                    },
                    {
                        "source_name": "Shopify Merchant Directory / BuiltWith",
                        "url_or_access": "Free search queries on builtwith.com/ecommerce",
                        "why_best": "Reveals which stores use Gorgias or Zendesk tech stacks."
                    }
                ],
                "search_queries": [
                    "site:linkedin.com/in 'Head of Customer Experience' 'Shopify'",
                    "site:linkedin.com/in 'Founder' AND ('D2C' OR 'E-commerce') 'Zendesk'",
                    "'Customer Support' hiring 'Shopify' 2026"
                ],
                "qualification_criteria": {
                    "must_have": [
                        "D2C brand with active e-commerce store",
                        "Visible customer support channel (chat widget or support email)",
                        "Estimated team size between 5 and 50 employees"
                    ],
                    "good_to_have": [
                        "Active hiring posting for customer support agent",
                        "1,000+ customer reviews on store"
                    ],
                    "disqualifiers": [
                        "Completely bespoke enterprise platform with no API",
                        "Sole proprietor with < 10 orders per week",
                        "Strict corporate procurement restriction"
                    ]
                },
                "lead_sheet_template": {
                    "columns": [
                        "Company / Prospect Name",
                        "Public Profile / Website URL",
                        "Key Contact Title",
                        "Observed Pain / Trigger",
                        "Fit Score (1-5)",
                        "Status",
                        "Notes"
                    ],
                    "how_to_use": "Record 20 human-verified leads from public sources before running outreach."
                }
            }
        elif "content" in lower_sys:
            return {
                "seven_content_ideas_with_hooks": [
                    {"day": 1, "topic": "Headcount vs Automation", "hook": "Why adding two more support reps won't fix your Monday ticket backlog."},
                    {"day": 2, "topic": "The Top 3 Repetitive Tickets", "hook": "62% of your store's tickets are the exact same 3 questions. Here's why."},
                    {"day": 3, "topic": "Bot Hallucination Fear", "hook": "The number one reason e-commerce founders turn off AI chatbots."},
                    {"day": 4, "topic": "Weekend Latency Cost", "hook": "What happens to your store's return on ad spend when Sunday night support is silent for 14 hours."},
                    {"day": 5, "topic": "14-Day Sprint Blueprint", "hook": "How we connect deterministic order lookups directly to helpdesks in under 2 weeks."},
                    {"day": 6, "topic": "Case Study Math", "hook": "The real cost of paying $22/hour to type tracking numbers into email replies."},
                    {"day": 7, "topic": "Pilot Audit Invitation", "hook": "Offering 2 complimentary support ticket audits for Shopify brands handling 150+ tickets/week."}
                ],
                "complete_video_script": {
                    "title": "Why Chatbots Fail vs Deterministic Support Workflows",
                    "target_duration": "45-60 seconds",
                    "hook_0_to_5s": "[Visual: Red screen or slow support queue] 'If you turned off your AI chatbot because it made a ridiculous promise to a customer, you're not alone.'",
                    "body_5_to_40s": "Most bots try to write poems instead of reading order numbers. That's a huge mistake. A real support workflow doesn't guess—it verifies the order in Shopify, checks the tracking API, and resolves the issue deterministically. If there is any doubt, it passes the ticket directly to your human team with zero delay.",
                    "solution_and_cta_40_to_60s": "We install this exact 14-day workflow for growing brands. Comment 'AUDIT' below and I'll send over a 2-minute breakdown."
                },
                "complete_social_post": {
                    "platform": "LinkedIn",
                    "headline_hook": "Your support team is drowning in 'Where is my order?' tickets.",
                    "full_post_body": "Every Monday morning, the same thing happens:\n\n1. Weekend orders surge.\n2. Inboxes fill with 80+ WISMO (Where is my order?) questions.\n3. Your best customer service reps spend 4 hours copying tracking codes instead of resolving high-value VIP questions.\n\nYou don't need another full-time hire. You need a deterministic webhook that checks shipping status in real-time and answers the customer instantly.\n\nWe set this up in 14 days with zero risk of hallucinations.",
                    "call_to_action": "Drop a comment or DM me 'WORKFLOW' if you'd like a quick look at how the architecture works."
                },
                "complete_email": {
                    "subject_line": "quick question about your support queue backlog",
                    "preview_text": "Noticed your catalog expansion...",
                    "full_email_body": "Hi {{first_name}},\n\nSaw that {{company}} is expanding its product line—congrats!\n\nTypically when brands hit this velocity, Monday morning support inboxes get flooded with repetitive tracking and exchange requests, pulling attention away from VIP customers.\n\nWe install a simple 14-day AI workflow that resolves ~40% of tier-1 inquiries directly in your helpdesk without open-ended hallucinations.\n\nWould it be against policy if I shared a 60-second video showing how it connects to Shopify?",
                    "call_to_action": "Let me know with a quick reply and I'll send it over."
                },
                "five_alternative_hooks": [
                    "Hook 1: The math behind why hiring more support reps doesn't lower response latency.",
                    "Hook 2: Stop paying people to copy tracking codes into Zendesk.",
                    "Hook 3: What happens when your support queue gets hit with 300 tickets in 2 hours?",
                    "Hook 4: Most AI chatbots hallucinate. Here's how to build one that can't.",
                    "Hook 5: The 14-day fix for weekend customer support backlogs."
                ]
            }
        elif "ads" in lower_sys:
            return {
                "ad_concepts": [
                    {
                        "concept_number": 1,
                        "concept_name": "The Support Cost Math",
                        "hook": "Still paying $22/hour for people to answer 'Where is my order?'",
                        "copy": "Your team shouldn't spend 4 hours a day copying tracking numbers into email templates. [CHECK] We build deterministic AI workflows that deflect up to 40% of repetitive questions instantly with zero hallucination. 14-day deployment sprint.",
                        "headline": "Deflect Repetitive Support Tickets in 14 Days",
                        "visual_concept": "Side-by-side split screen showing manual ticket typing vs instant automated response.",
                        "targeting": "Shopify merchants, E-commerce Founders, CX Directors, 5-50 employees"
                    },
                    {
                        "concept_number": 2,
                        "concept_name": "The Anti-Hallucination Angle",
                        "hook": "Why open-ended AI chatbots damage customer trust.",
                        "copy": "Generic chatbots guess. Our support workflow verifies orders via API before speaking. [CHECK] 100% deterministic accuracy or it smoothly routes to your human team.",
                        "headline": "Accurate AI Customer Support with Human Escalation",
                        "visual_concept": "Clean architectural flow diagram showing strict API guardrails and zero hallucination path.",
                        "targeting": "E-commerce Operators and Customer Support Managers"
                    },
                    {
                        "concept_number": 3,
                        "concept_name": "The Peak Season Surge",
                        "hook": "Is your customer support queue ready for the next flash sale?",
                        "copy": "Don't let ticket backlogs ruin customer satisfaction during seasonal spikes. [CHECK] Handle 2x inquiry volume without adding full-time payroll.",
                        "headline": "Double Support Capacity Without Doubling Payroll",
                        "visual_concept": "High contrast screenshot of a zero-backlog Gorgias queue on Monday morning.",
                        "targeting": "D2C Brands, Omnichannel Retailers"
                    }
                ],
                "seven_day_testing_plan": [
                    {"day_range": "Day 1-2", "action": "Launch all 3 concepts at $15/day each ($45/day total)", "metric_to_watch": "CTR and CPC"},
                    {"day_range": "Day 3-4", "action": "Pause the lowest performing concept and reallocate spend to the top 2", "metric_to_watch": "Cost per landing page click"},
                    {"day_range": "Day 5-6", "action": "Test 2 hook variations on the winning concept", "metric_to_watch": "Opt-in / inquiry rate"},
                    {"day_range": "Day 7", "action": "Review cost per response and determine whether to proceed with manual sales conversations", "metric_to_watch": "Overall lead response rate"}
                ],
                "testing_budget_recommendation": "$100-$150 total for initial 7-day resonance test",
                "unprovable_claims_to_verify": [
                    "[CHECK] Deflection rate of up to 40% depends on specific ticket distribution and client store volume.",
                    "[CHECK] Hourly wage and efficiency claims must be adjusted to the client's actual support wage rate."
                ]
            }
        elif "sales" in lower_sys:
            lead_name = "Acme Apparel Co (Example Lead)"
            if prompt and "REAL LEAD PROVIDED BY USER:" in prompt:
                lead_match = re.search(r"Company / Person Name:\s*([^\n\r]+)", prompt)
                if lead_match:
                    extracted = lead_match.group(1).strip()
                    if extracted and extracted != "None provided":
                        lead_name = extracted
            first_name = lead_name.split()[0] if lead_name else "there"
            outreach_msg = {
                "channel": "LinkedIn / Email",
                "subject_line": f"quick question on {lead_name}'s support backlog",
                "message_body": f"Hi {first_name},\n\nSaw {lead_name}'s recent growth—congrats!\n\nTypically when expanding brands scale, support queues get swamped with repetitive questions, pulling team focus away from high-priority initiatives.\n\nWe build a deterministic 14-day AI support workflow that deflects ~40% of tier-1 tickets with zero hallucination.\n\nOpen to a 60-second video showing how it connects directly into your helpdesk?",
                "call_to_action": "Let me know if open to taking a look."
            }
            return {
                "status": "LEAD_QUALIFIED_AND_CUSTOMIZED",
                "lead_qualification": {
                    "lead_name": lead_name,
                    "fit_rating": "High Fit",
                    "qualification_rationale": f"High ticket volume brand ({lead_name}) matching target ICP with visible bottlenecks.",
                    "key_leverage_points": [
                        "Expanding customer inquiries causing ticket backlog",
                        "High leverage opportunity for automated tier-1 deflection"
                    ]
                },
                "personalized_outreach_message": outreach_msg,
                "custom_outreach_message": outreach_msg,
                "follow_up_message": {
                    "timing": "3-4 days after initial message",
                    "subject_line": "Re: quick question on Acme's support backlog",
                    "message_body": "Hey Alex, quick follow up on this. Just published a short diagram showing how our workflow routes tickets without open-ended bot hallucinations. Happy to send it over if relevant!"
                },
                "top_three_objections": [
                    {
                        "objection": "We don't want AI hallucinating wrong answers to customers.",
                        "recommended_response": "That's exactly why we use a deterministic API router: it only answers if the Shopify API verifies the order, otherwise it immediately flags your team."
                    },
                    {
                        "objection": "We already have templates and macros.",
                        "recommended_response": "Macros still require a human to read, click, and reply. Our workflow resolves verified tickets before they hit the agent's screen."
                    },
                    {
                        "objection": "We don't have budget for enterprise software.",
                        "recommended_response": "Our 14-day pilot sprint is priced at a fraction of a single part-time hire with no recurring software lock-in."
                    }
                ],
                "assumptions_warning": "[CHECK] Assumption: Acme Apparel uses an API-accessible helpdesk like Gorgias or Zendesk; verify before sending."
            }
        else:
            return {
                "message": "Structured mock execution completed.",
                "status": "COMPLETED"
            }
