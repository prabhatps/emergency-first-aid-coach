"""
Emergency First Aid Coach — ADK Agent Definition
Uses Google ADK with Gemini Live API for real-time multimodal emergency coaching.
"""

import logging
from google.adk.agents import Agent
from google.adk.tools import FunctionTool

from backend.agents.tools import (
    assess_emergency,
    get_first_aid_protocol,
    analyze_visual_frame,
    escalate_to_emergency_services,
)
from backend.prompts.system_prompt import SYSTEM_PROMPT

logger = logging.getLogger(__name__)


def create_first_aid_agent() -> Agent:
    """
    Create and configure the Emergency First Aid Coach ADK Agent.
    
    Returns:
        Configured ADK Agent ready for live sessions
    """
    tools = [
        FunctionTool(func=assess_emergency),
        FunctionTool(func=get_first_aid_protocol),
        FunctionTool(func=analyze_visual_frame),
        FunctionTool(func=escalate_to_emergency_services),
    ]

    agent = Agent(
        name="emergency_first_aid_coach",
        model="gemini-2.0-flash-exp",
        description=(
            "A real-time emergency first aid coaching agent that uses live video "
            "and audio to guide users through medical emergencies step-by-step."
        ),
        instruction=SYSTEM_PROMPT,
        tools=tools,
    )

    logger.info("Emergency First Aid Coach agent created successfully")
    return agent


# Singleton agent instance
first_aid_agent = create_first_aid_agent()
