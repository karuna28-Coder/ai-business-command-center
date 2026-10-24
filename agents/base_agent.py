"""Base Agent Class.

All specialized agents inherit from this base class, ensuring consistent
prerequisite checking, Gemini invocation, and execution auditing.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, Dict, Optional
from services.gemini_service import GeminiService
from utils.state import AgentName, StageStatus, WorkflowState


class BaseAgent(ABC):
    """Abstract base class for all 7 specialized agents."""

    def __init__(
        self,
        name: AgentName,
        gemini_service: Optional[GeminiService] = None,
        description: str = ""
    ):
        self.name = name
        self.description = description
        self.gemini = gemini_service or GeminiService()

    @abstractmethod
    def validate_prerequisites(self, state: WorkflowState) -> tuple[bool, str]:
        """Verify that all required upstream outputs exist and are approved."""
        pass

    @abstractmethod
    def execute(self, state: WorkflowState, user_instructions: str = "") -> Dict[str, Any]:
        """Perform agent core task and return structured output."""
        pass

    def run(
        self,
        state: WorkflowState,
        user_instructions: str = "",
        auto_record_state: bool = True
    ) -> Dict[str, Any]:
        """Full execution lifecycle including prerequisite check and state recording."""
        valid, reason = self.validate_prerequisites(state)
        if not valid:
            raise PermissionError(
                f"Agent '{self.name.value}' blocked by approval gate: {reason}"
            )

        # Mark as running in state
        if auto_record_state:
            state.stage_statuses[self.name.value] = StageStatus.RUNNING
            state.touch()

        try:
            output = self.execute(state, user_instructions=user_instructions)
            if auto_record_state:
                state.set_stage_output(self.name.value, output, status=StageStatus.COMPLETED)
            return output
        except Exception as e:
            if auto_record_state:
                state.stage_statuses[self.name.value] = StageStatus.NEEDS_REVISION
                state.touch()
            raise RuntimeError(f"Agent '{self.name.value}' failed during execution: {e}") from e
