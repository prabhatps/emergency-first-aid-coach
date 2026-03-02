"""
Emergency First Aid Coach — FastAPI Backend
Handles WebSocket connections for real-time Gemini Live sessions.
"""

import asyncio
import base64
import json
import logging
import os
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from backend.agents.tools import (
    assess_emergency,
    get_first_aid_protocol,
    analyze_visual_frame,
    escalate_to_emergency_services,
)
from backend.prompts.system_prompt import SYSTEM_PROMPT
from backend.utils.gemini_client import GeminiLiveSession
from backend.utils.logging_config import setup_logging

# Setup logging
setup_logging()
logger = logging.getLogger(__name__)

# Tool dispatcher
TOOL_REGISTRY = {
    "assess_emergency": assess_emergency,
    "get_first_aid_protocol": get_first_aid_protocol,
    "analyze_visual_frame": analyze_visual_frame,
    "escalate_to_emergency_services": escalate_to_emergency_services,
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Emergency First Aid Coach API starting up")
    yield
    logger.info("Emergency First Aid Coach API shutting down")


app = FastAPI(
    title="Emergency First Aid Coach API",
    description="Real-time AI-powered emergency first aid coaching using Gemini Live API",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS - restrict in production
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("ALLOWED_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Health Check ────────────────────────────────────────────────────────────

@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "emergency-first-aid-coach"}


@app.get("/")
async def root():
    return {
        "service": "Emergency First Aid Coach",
        "version": "1.0.0",
        "status": "operational",
    }


# ─── WebSocket Session Handler ────────────────────────────────────────────────

@app.websocket("/ws/session")
async def websocket_session(websocket: WebSocket):
    """
    WebSocket endpoint for real-time emergency coaching sessions.
    
    Message protocol:
    - Client sends: { "type": "audio", "data": "<base64>" }
    - Client sends: { "type": "video_frame", "data": "<base64>" }
    - Client sends: { "type": "text", "data": "<string>" }
    - Server sends: { "type": "audio", "data": "<base64>", "mime_type": "..." }
    - Server sends: { "type": "text", "data": "<string>" }
    - Server sends: { "type": "status", "data": "<string>" }
    - Server sends: { "type": "error", "data": "<string>" }
    """
    await websocket.accept()
    session_id = id(websocket)
    logger.info(f"New WebSocket session: {session_id}")

    gemini_session = GeminiLiveSession(
        system_prompt=SYSTEM_PROMPT,
        model=os.environ.get("GEMINI_MODEL", "gemini-2.0-flash-exp"),
    )

    try:
        await gemini_session.start()
        await websocket.send_json({
            "type": "status",
            "data": "connected",
            "message": "Emergency First Aid Coach is ready. Point your camera at the emergency."
        })

        # Run send and receive concurrently
        async def handle_client_messages():
            """Receive messages from browser and forward to Gemini."""
            try:
                while True:
                    raw = await websocket.receive_text()
                    msg = json.loads(raw)
                    msg_type = msg.get("type")

                    if msg_type == "audio":
                        audio_bytes = base64.b64decode(msg["data"])
                        await gemini_session.send_audio_chunk(audio_bytes)

                    elif msg_type == "video_frame":
                        frame_bytes = base64.b64decode(msg["data"])
                        await gemini_session.send_video_frame(frame_bytes)

                    elif msg_type == "text":
                        await gemini_session.send_text(msg["data"])

                    elif msg_type == "ping":
                        await websocket.send_json({"type": "pong"})

            except WebSocketDisconnect:
                logger.info(f"Client disconnected: {session_id}")
            except Exception as e:
                logger.error(f"Error handling client message: {e}")

        async def handle_gemini_responses():
            """Receive responses from Gemini and forward to browser."""
            try:
                async for response in gemini_session.receive_responses():
                    if response["type"] == "audio":
                        await websocket.send_json({
                            "type": "audio",
                            "data": base64.b64encode(response["data"]).decode(),
                            "mime_type": response.get("mime_type", "audio/pcm"),
                        })

                    elif response["type"] == "text":
                        await websocket.send_json({
                            "type": "text",
                            "data": response["data"],
                        })

                    elif response["type"] == "tool_call":
                        # Execute tool calls and send results back
                        for fc in response["function_calls"]:
                            tool_name = fc["name"]
                            tool_args = fc["args"]
                            tool_id = fc["id"]

                            logger.info(f"Executing tool: {tool_name} with args: {tool_args}")

                            if tool_name in TOOL_REGISTRY:
                                try:
                                    result = TOOL_REGISTRY[tool_name](**tool_args)
                                    await gemini_session.send_tool_response(tool_id, result)

                                    # Notify client of tool execution
                                    await websocket.send_json({
                                        "type": "tool_executed",
                                        "tool": tool_name,
                                        "result": result,
                                    })
                                except Exception as e:
                                    logger.error(f"Tool {tool_name} failed: {e}")
                                    await gemini_session.send_tool_response(
                                        tool_id, {"error": str(e)}
                                    )
                            else:
                                logger.warning(f"Unknown tool: {tool_name}")

                    elif response["type"] == "turn_complete":
                        await websocket.send_json({"type": "turn_complete"})

            except Exception as e:
                logger.error(f"Error handling Gemini response: {e}")
                await websocket.send_json({
                    "type": "error",
                    "data": "An error occurred with the AI session"
                })

        # Run both handlers concurrently
        await asyncio.gather(
            handle_client_messages(),
            handle_gemini_responses(),
            return_exceptions=True,
        )

    except Exception as e:
        logger.error(f"Session {session_id} error: {e}")
        try:
            await websocket.send_json({
                "type": "error",
                "data": f"Session error: {str(e)}"
            })
        except Exception:
            pass
    finally:
        await gemini_session.close()
        logger.info(f"Session {session_id} closed")


# ─── REST endpoints ───────────────────────────────────────────────────────────

@app.get("/api/emergency-types")
async def get_emergency_types():
    """Return supported emergency types for the frontend."""
    return {
        "types": [
            {"id": "choking", "label": "Choking", "icon": "🫁"},
            {"id": "cardiac_arrest", "label": "Cardiac Arrest / Not Breathing", "icon": "❤️"},
            {"id": "bleeding", "label": "Severe Bleeding", "icon": "🩸"},
            {"id": "fall_fracture", "label": "Fall / Fracture", "icon": "🦴"},
            {"id": "burn", "label": "Burns", "icon": "🔥"},
            {"id": "unconscious", "label": "Unconscious / Fainting", "icon": "😵"},
            {"id": "seizure", "label": "Seizure", "icon": "⚡"},
            {"id": "anaphylaxis", "label": "Allergic Reaction", "icon": "🐝"},
        ]
    }
