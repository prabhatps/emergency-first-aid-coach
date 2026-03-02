"""
Gemini Live API client for real-time multimodal streaming.
Handles WebSocket connections, audio/video streaming, and response processing.
"""

import asyncio
import base64
import json
import logging
import os
from typing import AsyncGenerator, Optional

import google.generativeai as genai
from google.generativeai.types import content_types

logger = logging.getLogger(__name__)


def configure_gemini():
    """Configure the Gemini client with API key."""
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY environment variable not set")
    genai.configure(api_key=api_key)
    logger.info("Gemini client configured")


class GeminiLiveSession:
    """
    Manages a real-time Gemini Live API session for emergency coaching.
    Handles bidirectional audio/video streaming.
    """

    def __init__(self, system_prompt: str, model: str = "gemini-2.0-flash-exp"):
        self.model = model
        self.system_prompt = system_prompt
        self.session = None
        self.is_active = False

    async def start(self):
        """Initialize the Gemini Live session."""
        configure_gemini()
        
        config = {
            "generation_config": {
                "response_modalities": ["AUDIO", "TEXT"],
                "speech_config": {
                    "voice_config": {
                        "prebuilt_voice_config": {
                            # Calm, clear voice for emergency coaching
                            "voice_name": "Aoede"
                        }
                    }
                },
            },
            "system_instruction": self.system_prompt,
        }

        client = genai.Client()
        self.session = await client.aio.live.connect(
            model=self.model,
            config=config,
        )
        self.is_active = True
        logger.info(f"Gemini Live session started with model {self.model}")

    async def send_audio_chunk(self, audio_data: bytes, mime_type: str = "audio/pcm"):
        """Send an audio chunk to the live session."""
        if not self.is_active or not self.session:
            raise RuntimeError("Session not active")
        
        await self.session.send(
            input={
                "realtime_input": {
                    "media_chunks": [
                        {
                            "data": base64.b64encode(audio_data).decode(),
                            "mime_type": mime_type,
                        }
                    ]
                }
            }
        )

    async def send_video_frame(self, frame_data: bytes, mime_type: str = "image/jpeg"):
        """Send a video frame to the live session for visual analysis."""
        if not self.is_active or not self.session:
            raise RuntimeError("Session not active")
        
        await self.session.send(
            input={
                "realtime_input": {
                    "media_chunks": [
                        {
                            "data": base64.b64encode(frame_data).decode(),
                            "mime_type": mime_type,
                        }
                    ]
                }
            }
        )

    async def send_text(self, text: str):
        """Send a text message to the session."""
        if not self.is_active or not self.session:
            raise RuntimeError("Session not active")
        
        await self.session.send(input=text, end_of_turn=True)

    async def receive_responses(self) -> AsyncGenerator[dict, None]:
        """
        Async generator that yields responses from Gemini Live.
        Yields dicts with type ('audio', 'text', 'tool_call') and data.
        """
        if not self.is_active or not self.session:
            raise RuntimeError("Session not active")
        
        async for response in self.session.receive():
            if response.server_content:
                content = response.server_content
                
                if content.model_turn:
                    for part in content.model_turn.parts:
                        if part.inline_data:
                            # Audio response
                            yield {
                                "type": "audio",
                                "data": part.inline_data.data,
                                "mime_type": part.inline_data.mime_type,
                            }
                        elif part.text:
                            # Text response
                            yield {
                                "type": "text",
                                "data": part.text,
                            }
                
                if content.turn_complete:
                    yield {"type": "turn_complete"}
                    
            elif response.tool_call:
                # Tool call from the agent
                yield {
                    "type": "tool_call",
                    "function_calls": [
                        {
                            "name": fc.name,
                            "args": dict(fc.args),
                            "id": fc.id,
                        }
                        for fc in response.tool_call.function_calls
                    ]
                }

    async def send_tool_response(self, tool_call_id: str, result: dict):
        """Send a tool execution result back to the model."""
        if not self.is_active or not self.session:
            raise RuntimeError("Session not active")
        
        await self.session.send(
            input={
                "tool_response": {
                    "function_responses": [
                        {
                            "id": tool_call_id,
                            "response": {"result": result},
                        }
                    ]
                }
            }
        )

    async def close(self):
        """Close the live session."""
        if self.session:
            await self.session.close()
        self.is_active = False
        logger.info("Gemini Live session closed")
