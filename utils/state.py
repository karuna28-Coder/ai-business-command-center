"""Workflow State Management for AI Business Team.

Manages shared state, stage outputs, approval records, and stage gating
across all 7 specialized agents.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class AgentName(str, Enum):
    RESEARCH = "research"
    PRODUCT = "product"
    LEADS = "leads"
    CONTENT = "content"
    ADS = "ads"
    SALES = "sales"
    OPERATIONS = "operations"


class StageStatus(str, Enum):
    PENDING = "pending"
    LOCKED = "locked"
    READY = "ready"
    RUNNING = "running"
    COMPLETED = "completed"
    APPROVED = "approved"
    REJECTED = "rejected"
    NEEDS_REVISION = "needs_revision"


class BusinessBrief(BaseModel):
    """User input defining business baseline, target market, and constraints."""
    what_i_sell: str = Field(
        default="",
        description="The product, service, or solution being offered."
    )
    who_it_is_for: str = Field(
        default="",
        description="Target buyer, industry, company size, or customer archetype."
    )
    where_customers_are: str = Field(
        default="",
        description="Channels, platforms, forums, or communities where customers spend time."
    )
    budget_and_time: str = Field(
        default="",
        description="Available capital, tools, and weekly hours."
    )
    unfair_advantage: str = Field(
        default="",
        description="Specific experience, skills, proprietary assets, or network."
    )
    thirty_day_goal: str = Field(
        default="",
        description="Concrete, measurable target for the first 30 days."
    )

    def __init__(self, **data: Any):
        # Handle field aliases smoothly
        if "business_idea" in data and not data.get("what_i_sell"):
            data["what_i_sell"] = data["business_idea"]
        if "target_customers" in data and not data.get("who_it_is_for"):
            data["who_it_is_for"] = data["target_customers"]
        if "location" in data and not data.get("where_customers_are"):
            data["where_customers_are"] = data["location"]
        if "where_they_are" in data and not data.get("where_customers_are"):
            data["where_customers_are"] = data["where_they_are"]
        if ("budget" in data or "time_available" in data) and not data.get("budget_and_time"):
            b = data.get("budget", "").strip()
            t = data.get("time_available", "").strip()
            if b and t:
                data["budget_and_time"] = f"{b}, {t}"
            elif b:
                data["budget_and_time"] = b
            elif t:
                data["budget_and_time"] = t
        super().__init__(**data)

    @property
    def business_idea(self) -> str:
        return self.what_i_sell

    @property
    def target_customers(self) -> str:
        return self.who_it_is_for

    @property
    def location(self) -> str:
        return self.where_customers_are

    @property
    def where_they_are(self) -> str:
        return self.where_customers_are

    @property
    def budget(self) -> str:
        if "," in self.budget_and_time:
            return self.budget_and_time.split(",", 1)[0].strip()
        return self.budget_and_time

    @property
    def time_available(self) -> str:
        if "," in self.budget_and_time:
            return self.budget_and_time.split(",", 1)[1].strip()
        return ""

    def is_valid(self) -> tuple[bool, str]:
        """Validate if the brief has sufficient input to start research."""
        if not self.what_i_sell.strip():
            return False, "Missing 'what_i_sell': please describe what you are selling or building."
        if not self.who_it_is_for.strip():
            return False, "Missing 'who_it_is_for': please specify target customer or market."
        return True, "Valid brief"


class RealLead(BaseModel):
    """Real lead data supplied by the human operator before outreach."""
    company_or_person_name: str = Field(
        default="",
        description="Company name or prospect name"
    )
    profile_or_website_url: str = Field(
        default="",
        description="Public profile (e.g. LinkedIn) or company website URL"
    )
    relevant_info: str = Field(
        default="",
        description="Observed problem, recent post, or context known about this lead"
    )
    why_fit: str = Field(
        default="",
        description="Why this specific lead is a logical fit for the approved offer"
    )
    name: str = Field(
        default="",
        description="Prospect contact name"
    )
    company: str = Field(
        default="",
        description="Company or brand name"
    )
    title: str = Field(
        default="",
        description="Contact job title"
    )
    website_or_profile: str = Field(
        default="",
        description="Website or public profile URL"
    )
    observed_pain_point: str = Field(
        default="",
        description="Observed pain point or buying trigger"
    )

    def is_provided(self) -> bool:
        has_primary = bool(self.company_or_person_name.strip() or self.profile_or_website_url.strip())
        has_alias = bool(self.name.strip() or self.company.strip() or self.website_or_profile.strip())
        return has_primary or has_alias

    def get_display_name(self) -> str:
        return self.name.strip() or self.company_or_person_name.strip() or self.company.strip() or "Anonymous Lead"

    def get_display_url(self) -> str:
        return self.website_or_profile.strip() or self.profile_or_website_url.strip()

    def get_display_pain(self) -> str:
        return self.observed_pain_point.strip() or self.relevant_info.strip() or self.why_fit.strip()


class ApprovalRecord(BaseModel):
    """Audit log entry for human approval/rejection decisions."""
    stage: str
    decision: str  # 'approved' or 'rejected'
    reviewer: str = "Human Reviewer"
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    notes: Optional[str] = None
    revision_feedback: Optional[str] = None


class WorkflowState(BaseModel):
    """Shared state container holding data across all 7 stages with approval gating."""
    brief: BusinessBrief = Field(default_factory=BusinessBrief)
    optional_research_notes: str = Field(
        default="",
        description="Optional market research notes, links, or documents provided by the user."
    )
    real_lead: Optional[RealLead] = Field(
        default=None,
        description="Real lead provided by the user for qualification and sales personalization."
    )
    stage_statuses: Dict[str, StageStatus] = Field(default_factory=lambda: {
        AgentName.RESEARCH.value: StageStatus.PENDING,
        AgentName.PRODUCT.value: StageStatus.PENDING,
        AgentName.LEADS.value: StageStatus.PENDING,
        AgentName.CONTENT.value: StageStatus.PENDING,
        AgentName.ADS.value: StageStatus.PENDING,
        AgentName.SALES.value: StageStatus.PENDING,
        AgentName.OPERATIONS.value: StageStatus.PENDING,
    })
    approved_stages: List[str] = Field(default_factory=list)
    stage_outputs: Dict[str, Dict[str, Any]] = Field(default_factory=dict)
    approval_history: List[ApprovalRecord] = Field(default_factory=list)
    metadata: Dict[str, Any] = Field(default_factory=lambda: {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "last_updated": datetime.now(timezone.utc).isoformat(),
        "workflow_version": "1.0.0",
    })

    def has_real_lead(self) -> bool:
        """Check whether user has provided real lead info."""
        return self.real_lead is not None and self.real_lead.is_provided()

    def set_real_lead(
        self,
        lead_or_name: str | RealLead,
        profile_or_website_url: str = "",
        relevant_info: str = "",
        why_fit: str = "",
        **kwargs: Any
    ) -> None:
        """Store real lead information provided by the user."""
        if isinstance(lead_or_name, RealLead):
            self.real_lead = lead_or_name
        else:
            self.real_lead = RealLead(
                company_or_person_name=str(lead_or_name).strip(),
                profile_or_website_url=profile_or_website_url.strip(),
                relevant_info=relevant_info.strip(),
                why_fit=why_fit.strip(),
                **kwargs
            )
        self.touch()

    def get_stage_display_state(self, stage: str | AgentName) -> str:
        """Return user-facing state: 'locked', 'ready', 'awaiting_approval', 'approved', 'rejected'."""
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)
        if self.is_stage_approved(stage_str):
            return "approved"
        current_status = self.stage_statuses.get(stage_str, StageStatus.PENDING)
        if current_status in (StageStatus.COMPLETED, StageStatus.RUNNING) and stage_str in self.stage_outputs:
            return "awaiting_approval"
        if current_status in (StageStatus.REJECTED, StageStatus.NEEDS_REVISION):
            return "rejected"
        can_run, _ = self.can_run_stage(stage_str)
        if can_run:
            return "ready"
        return "locked"

    def touch(self) -> None:
        """Update last modified timestamp."""
        self.metadata["last_updated"] = datetime.now(timezone.utc).isoformat()

    def is_stage_approved(self, stage: str | AgentName) -> bool:
        """Check whether a specific stage has been explicitly approved."""
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)
        return stage_str in self.approved_stages

    def get_stage_output(self, stage: str | AgentName) -> Optional[Dict[str, Any]]:
        """Retrieve output dictionary for a stage if available."""
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)
        return self.stage_outputs.get(stage_str)

    def set_stage_output(
        self,
        stage: str | AgentName,
        output: Dict[str, Any],
        status: StageStatus = StageStatus.COMPLETED
    ) -> None:
        """Store the output of an agent run."""
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)
        self.stage_outputs[stage_str] = output
        self.stage_statuses[stage_str] = status
        # If set to completed or needs_revision, ensure it's not prematurely in approved list
        if status != StageStatus.APPROVED and stage_str in self.approved_stages:
            self.approved_stages.remove(stage_str)
        self.touch()

    def approve_stage(
        self,
        stage: str | AgentName,
        notes: str = "",
        reviewer: str = "Human Reviewer"
    ) -> tuple[bool, str]:
        """Approve a stage output, unlocking subsequent stages."""
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)
        if stage_str not in self.stage_outputs:
            return False, f"Cannot approve stage '{stage_str}': no output has been generated yet."

        if stage_str not in self.approved_stages:
            self.approved_stages.append(stage_str)
        self.stage_statuses[stage_str] = StageStatus.APPROVED

        record = ApprovalRecord(
            stage=stage_str,
            decision="approved",
            reviewer=reviewer,
            notes=notes
        )
        self.approval_history.append(record)
        self.touch()
        return True, f"Stage '{stage_str}' has been successfully approved."

    def reject_stage(
        self,
        stage: str | AgentName,
        feedback: str,
        reviewer: str = "Human Reviewer"
    ) -> tuple[bool, str]:
        """Reject stage output or request revisions, locking and clearing downstream stages."""
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)
        self.stage_statuses[stage_str] = StageStatus.NEEDS_REVISION
        if stage_str in self.approved_stages:
            self.approved_stages.remove(stage_str)

        # Invalidate and lock all downstream stages
        pipeline_order = [s.value for s in AgentName]
        if stage_str in pipeline_order:
            idx = pipeline_order.index(stage_str)
            for downstream in pipeline_order[idx + 1:]:
                if downstream in self.approved_stages:
                    self.approved_stages.remove(downstream)
                if downstream in self.stage_outputs:
                    del self.stage_outputs[downstream]
                self.stage_statuses[downstream] = StageStatus.PENDING

        record = ApprovalRecord(
            stage=stage_str,
            decision="rejected",
            reviewer=reviewer,
            revision_feedback=feedback
        )
        self.approval_history.append(record)
        self.touch()
        return True, f"Stage '{stage_str}' marked for revision with feedback: {feedback}"

    def can_run_stage(self, stage: str | AgentName) -> tuple[bool, str]:
        """Strictly enforce approval gates for all stages.

        Stage Rules:
        - Research: Requires valid Business Brief.
        - Product: Requires approved Research.
        - Leads: Requires approved Product.
        - Content: Requires approved Leads.
        - Ads: Requires approved Content.
        - Sales: Requires approved Ads.
        - Operations: Requires approved Sales (or Content+Ads+Sales).
        """
        stage_str = stage.value if isinstance(stage, AgentName) else str(stage)

        if stage_str == AgentName.RESEARCH.value:
            valid, msg = self.brief.is_valid()
            if not valid:
                return False, f"Approval gate locked: Research requires valid Business Brief. {msg}"
            return True, "Ready to run Research"

        if stage_str == AgentName.PRODUCT.value:
            if not self.is_stage_approved(AgentName.RESEARCH):
                return False, (
                    "Approval gate locked: Product Agent cannot run without approved Research output. "
                    "Please review and approve the Research stage first."
                )
            return True, "Ready to run Product"

        if stage_str == AgentName.LEADS.value:
            if not self.is_stage_approved(AgentName.PRODUCT):
                return False, (
                    "Approval gate locked: Leads Agent cannot run without approved Product output. "
                    "Please review and approve the Product stage first."
                )
            return True, "Ready to run Leads"

        if stage_str == AgentName.CONTENT.value:
            if not self.is_stage_approved(AgentName.LEADS):
                return False, (
                    "Approval gate locked: Content Agent cannot run without approved Leads output. "
                    "Please review and approve the Leads stage first."
                )
            return True, "Ready to run Content"

        if stage_str == AgentName.ADS.value:
            if not self.is_stage_approved(AgentName.CONTENT):
                return False, (
                    "Approval gate locked: Ads Agent cannot run without approved Content output. "
                    "Please review and approve the Content stage first."
                )
            return True, "Ready to run Ads"

        if stage_str == AgentName.SALES.value:
            if not self.is_stage_approved(AgentName.ADS):
                return False, (
                    "Approval gate locked: Sales Agent cannot run without approved Ads output. "
                    "Please review and approve the Ads stage first."
                )
            return True, "Ready to run Sales"

        if stage_str == AgentName.OPERATIONS.value:
            if self.is_stage_approved(AgentName.SALES):
                return True, "Ready to run Operations (Final Business Plan)"
            # Also allow initial operations setup if valid business brief is provided before research
            valid, msg = self.brief.is_valid()
            if valid and not self.is_stage_approved(AgentName.RESEARCH):
                return True, "Ready to run Operations (Initial Setup & Team Alignment)"
            if not self.is_stage_approved(AgentName.SALES):
                return False, (
                    "Approval gate locked: Operations Agent requires approved Sales output before synthesizing the final business plan. "
                    "Please review and approve the Sales stage first."
                )
            return True, "Ready to run Operations"

        return False, f"Unknown stage '{stage_str}'"

    def get_progress_summary(self) -> Dict[str, Any]:
        """Return a structured overview of all stages for status tracking."""
        total_stages = len(AgentName)
        approved_count = len(self.approved_stages)
        completed_count = sum(
            1 for s in self.stage_statuses.values()
            if s in (StageStatus.COMPLETED, StageStatus.APPROVED)
        )
        return {
            "total_stages": total_stages,
            "approved_count": approved_count,
            "completed_count": completed_count,
            "completion_percentage": round((approved_count / total_stages) * 100, 1),
            "stages": {
                name.value: {
                    "status": self.stage_statuses.get(name.value, StageStatus.PENDING).value,
                    "is_approved": self.is_stage_approved(name),
                    "has_output": name.value in self.stage_outputs,
                }
                for name in AgentName
            }
        }

    def save_to_file(self, filepath: str | Path) -> None:
        """Persist state to JSON file."""
        path = Path(filepath)
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(self.model_dump_json(indent=2))

    @classmethod
    def load_from_file(cls, filepath: str | Path) -> WorkflowState:
        """Load state from JSON file."""
        path = Path(filepath)
        if not path.exists():
            raise FileNotFoundError(f"State file not found at {path}")
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return cls.model_validate(data)
