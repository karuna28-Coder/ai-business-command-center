"""Tests for AI Business Team Workflow and Approval Gates.

Validates all 8 agents, state mutations, strict approval gate enforcement,
and executive report generation.
"""

import os
from pathlib import Path
import pytest

from agents import (
    AdsAgent,
    ContentAgent,
    LeadsAgent,
    OperationsAgent,
    ProductAgent,
    ResearchAgent,
    SalesAgent,
)
from services.gemini_service import GeminiKeyMissingError, GeminiService
from services.workflow import ApprovalGateError, WorkflowOrchestrator
from utils.state import AgentName, BusinessBrief, StageStatus, WorkflowState


def test_all_seven_agents_instantiation():
    """Verify that all 7 specialized agents can be instantiated with appropriate names."""
    mock_gemini = GeminiService(mock_mode=True)

    research = ResearchAgent(mock_gemini)
    product = ProductAgent(mock_gemini)
    leads = LeadsAgent(mock_gemini)
    content = ContentAgent(mock_gemini)
    ads = AdsAgent(mock_gemini)
    sales = SalesAgent(mock_gemini)
    operations = OperationsAgent(mock_gemini)

    assert research.name == AgentName.RESEARCH
    assert product.name == AgentName.PRODUCT
    assert leads.name == AgentName.LEADS
    assert content.name == AgentName.CONTENT
    assert ads.name == AgentName.ADS
    assert sales.name == AgentName.SALES
    assert operations.name == AgentName.OPERATIONS

    orchestrator = WorkflowOrchestrator(gemini_service=mock_gemini)
    assert len(orchestrator.agents) == 7
    for name in AgentName:
        assert name.value in orchestrator.agents


def test_business_brief_validation():
    """Test validation constraints on the business brief."""
    empty_brief = BusinessBrief()
    valid, msg = empty_brief.is_valid()
    assert not valid
    assert "what_i_sell" in msg

    partial_brief = BusinessBrief(what_i_sell="AI Customer Support")
    valid, msg = partial_brief.is_valid()
    assert not valid
    assert "who_it_is_for" in msg

    complete_brief = BusinessBrief(
        what_i_sell="AI Support Workflow",
        who_it_is_for="Shopify D2C Store Owners",
        where_customers_are="LinkedIn, Shopify Community",
        budget_and_time="$500, 10 hrs/week",
        unfair_advantage="E-commerce operations background",
        thirty_day_goal="Land 2 pilots"
    )
    valid, msg = complete_brief.is_valid()
    assert valid


def test_strict_approval_gate_enforcement(tmp_path):
    """Test that downstream agents are blocked unless upstream outputs are explicitly approved."""
    mock_gemini = GeminiService(mock_mode=True)
    orchestrator = WorkflowOrchestrator(gemini_service=mock_gemini, data_dir=tmp_path)
    orchestrator.state.brief = BusinessBrief(
        what_i_sell="Automated Lead Triage",
        who_it_is_for="B2B Agencies"
    )

    # 1. Product cannot run before Research runs and gets approved
    can_run, reason = orchestrator.can_run_agent(AgentName.PRODUCT)
    assert not can_run
    assert "Product Agent cannot run without approved Research output" in reason

    with pytest.raises(ApprovalGateError):
        orchestrator.run_agent(AgentName.PRODUCT)

    # 2. Run Research
    orchestrator.run_agent(AgentName.RESEARCH)
    assert orchestrator.state.stage_statuses[AgentName.RESEARCH.value] == StageStatus.COMPLETED

    # Research output exists, BUT is unapproved: Product MUST STILL BE BLOCKED
    assert not orchestrator.state.is_stage_approved(AgentName.RESEARCH)
    can_run, reason = orchestrator.can_run_agent(AgentName.PRODUCT)
    assert not can_run
    with pytest.raises(ApprovalGateError):
        orchestrator.run_agent(AgentName.PRODUCT)

    # 3. Approve Research -> Gate unlocks for Product
    approved, msg = orchestrator.approve_stage(AgentName.RESEARCH, notes="Research is thorough")
    assert approved
    assert orchestrator.state.is_stage_approved(AgentName.RESEARCH)

    can_run, _ = orchestrator.can_run_agent(AgentName.PRODUCT)
    assert can_run

    # 4. Leads is still blocked because Product is not approved
    can_run, reason = orchestrator.can_run_agent(AgentName.LEADS)
    assert not can_run
    assert "Leads Agent cannot run without approved Product output" in reason


def test_approval_and_rejection_lifecycle(tmp_path):
    """Verify approve and reject audit trail and state transitions."""
    mock_gemini = GeminiService(mock_mode=True)
    orchestrator = WorkflowOrchestrator(gemini_service=mock_gemini, data_dir=tmp_path)
    orchestrator.state.brief = BusinessBrief(what_i_sell="Analytics tool", who_it_is_for="SaaS founders")

    orchestrator.run_agent(AgentName.RESEARCH)
    assert orchestrator.state.stage_statuses[AgentName.RESEARCH.value] == StageStatus.COMPLETED

    # Reject / Request revision
    rejected, msg = orchestrator.reject_stage(
        AgentName.RESEARCH,
        feedback="Add more focus on low-end competitors",
        reviewer="Alex Founder"
    )
    assert rejected
    assert orchestrator.state.stage_statuses[AgentName.RESEARCH.value] == StageStatus.NEEDS_REVISION
    assert not orchestrator.state.is_stage_approved(AgentName.RESEARCH)
    assert len(orchestrator.state.approval_history) == 1
    assert orchestrator.state.approval_history[0].decision == "rejected"
    assert orchestrator.state.approval_history[0].revision_feedback == "Add more focus on low-end competitors"

    # Re-run and approve
    orchestrator.run_agent(AgentName.RESEARCH, user_instructions="Focus on low-end competitors")
    approved, msg = orchestrator.approve_stage(
        AgentName.RESEARCH,
        notes="Revisions accepted",
        reviewer="Alex Founder"
    )
    assert approved
    assert orchestrator.state.is_stage_approved(AgentName.RESEARCH)
    assert len(orchestrator.state.approval_history) == 2
    assert orchestrator.state.approval_history[1].decision == "approved"


def test_full_pipeline_mock_execution(tmp_path):
    """Test full 8-agent sequential pipeline execution with gates and dossier export."""
    mock_gemini = GeminiService(mock_mode=True)
    orchestrator = WorkflowOrchestrator(gemini_service=mock_gemini, data_dir=tmp_path)
    orchestrator.state.brief = BusinessBrief(
        what_i_sell="Done-For-You AI Customer Support Automation Sprint",
        who_it_is_for="Shopify Brands ($1M-$3M/yr)",
        where_customers_are="Shopify Community, LinkedIn",
        budget_and_time="$500, 20 hrs/week",
        unfair_advantage="Logistics engineering background",
        thirty_day_goal="Land 2 pilots"
    )

    for stage in WorkflowOrchestrator.PIPELINE_ORDER:
        can_run, reason = orchestrator.can_run_agent(stage)
        assert can_run, f"Stage {stage.value} should be runnable, but got: {reason}"
        output = orchestrator.run_agent(stage)
        assert isinstance(output, dict)
        assert len(output) > 0

        # Human approves stage
        approved, _ = orchestrator.approve_stage(stage, notes=f"Approved {stage.value}")
        assert approved

    # Check progress summary
    summary = orchestrator.state.get_progress_summary()
    assert summary["approved_count"] == 7
    assert summary["completion_percentage"] == 100.0

    # Export and verify files
    json_path, md_path = orchestrator.export_dossier()
    assert json_path.exists()
    assert md_path.exists()

    md_content = md_path.read_text(encoding="utf-8")
    assert "AI Business Team - Executive Go-To-Market Dossier" in md_content
    assert "Market & Competitive Research" in md_content
    assert "Product Offer & Positioning" in md_content
    assert "Ideal Customer Profile & Lead Sourcing" in md_content
    assert "Organic Content Engine" in md_content
    assert "Paid Advertising Testing Protocol" in md_content
    assert "Consultative Sales Enablement" in md_content
    assert "Four-Week Sprint Execution Roadmap" in md_content


def test_missing_api_key_raises_helpful_error():
    """Verify that GeminiService cleanly raises GeminiKeyMissingError when no key is set."""
    # Ensure key is empty
    service = GeminiService(api_key="", mock_mode=False)
    with pytest.raises(GeminiKeyMissingError) as exc_info:
        service.generate_structured_json(
            prompt="test",
            system_instruction="test",
            schema_description="{}"
        )
    assert "GEMINI_API_KEY environment variable is missing" in str(exc_info.value)


def test_sales_agent_real_lead_behavior(tmp_path):
    """Verify that Sales Agent adheres to the reference mandate:
    1. Returns 'WAITING FOR FIRST REAL LEAD' when user has not entered a lead.
    2. Processes and qualifies real lead when provided by user.
    """
    mock_gemini = GeminiService(mock_mode=True)
    orchestrator = WorkflowOrchestrator(gemini_service=mock_gemini, data_dir=tmp_path)
    orchestrator.state.brief = BusinessBrief(
        what_i_sell="AI Customer Support Automation",
        who_it_is_for="Shopify D2C Brands"
    )

    # Approve stages 1-5 so Sales can run
    for s in [AgentName.RESEARCH, AgentName.PRODUCT, AgentName.LEADS, AgentName.CONTENT, AgentName.ADS]:
        orchestrator.run_agent(s)
        orchestrator.approve_stage(s)

    # Case 1: No real lead set -> WAITING FOR FIRST REAL LEAD
    assert not orchestrator.state.has_real_lead()
    output_no_lead = orchestrator.run_agent(AgentName.SALES)
    assert output_no_lead.get("status") == "WAITING FOR FIRST REAL LEAD"
    assert "instructions_on_what_to_paste" in output_no_lead
    assert "outreach_template" in output_no_lead

    # Case 2: User sets real lead -> customized qualification & outreach
    from utils.state import RealLead
    orchestrator.set_real_lead(RealLead(
        name="Elena Rostova",
        company="Nordic Botanicals",
        title="Founder & CEO",
        website_or_profile="https://linkedin.com/in/elena-nordic",
        observed_pain_point="Complained about 48-hour Zendesk ticket delays during weekend launches"
    ))
    assert orchestrator.state.has_real_lead()

    output_with_lead = orchestrator.run_agent(AgentName.SALES)
    assert "lead_qualification" in output_with_lead
    assert output_with_lead["lead_qualification"]["lead_name"] == "Elena Rostova"
    assert "Elena" in output_with_lead["custom_outreach_message"]["message_body"]


def test_operations_agent_deliverables_schema(tmp_path):
    """Verify that Operations Agent outputs the 4 exact reference deliverables:
    1. Daily Checklist (30/60/120 min)
    2. One Metric That Matters
    3. When to Stop or Pivot (Kill Metric)
    4. Final Compiled Dossier
    """
    mock_gemini = GeminiService(mock_mode=True)
    orchestrator = WorkflowOrchestrator(gemini_service=mock_gemini, data_dir=tmp_path)
    orchestrator.state.brief = BusinessBrief(
        what_i_sell="AI Customer Support Automation",
        who_it_is_for="Shopify D2C Brands"
    )

    for s in WorkflowOrchestrator.PIPELINE_ORDER:
        orchestrator.run_agent(s)
        orchestrator.approve_stage(s)

    ops_output = orchestrator.state.get_stage_output(AgentName.OPERATIONS)
    assert "daily_checklist" in ops_output
    assert "thirty_minutes" in ops_output["daily_checklist"]
    assert "sixty_minutes" in ops_output["daily_checklist"]
    assert "one_hundred_twenty_minutes" in ops_output["daily_checklist"]

    assert "one_metric_that_matters" in ops_output
    assert "metric_name" in ops_output["one_metric_that_matters"]
    assert "target_30_day_goal" in ops_output["one_metric_that_matters"]

    assert "when_to_stop_or_pivot" in ops_output
    assert "kill_metric" in ops_output["when_to_stop_or_pivot"]

    assert "final_compiled_dossier" in ops_output
    assert "thirty_day_action_roadmap" in ops_output["final_compiled_dossier"]

    assert "final_business_plan" in ops_output
    fbp = ops_output["final_business_plan"]
    assert "business_opportunity" in fbp
    assert "target_customer" in fbp
    assert "market_research" in fbp
    assert "recommended_product" in fbp
    assert "pricing" in fbp
    assert "lead_generation_strategy" in fbp
    assert "content_strategy" in fbp
    assert "advertising_strategy" in fbp
    assert "sales_strategy" in fbp
    assert "thirty_day_action_plan" in fbp
    assert "risks" in fbp
    assert "next_steps" in fbp

    # Test export dossier functionality
    json_path, md_path = orchestrator.export_dossier()
    assert json_path.exists()
    assert md_path.exists()
    md_content = md_path.read_text(encoding="utf-8")
    assert "Final Business Plan" in md_content
    assert "1. Business Opportunity" in md_content
    assert "12. Next Steps" in md_content


