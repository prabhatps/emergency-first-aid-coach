# Architecture Documentation

## System Overview

The Emergency First Aid Coach is a real-time AI-powered emergency response system that uses Gemini Live API for multimodal interaction (voice + vision) through a mobile browser interface.

## Component Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         User's Mobile Device                         │
│                                                                       │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────────────┐   │
│  │   Camera    │  │  Microphone  │  │   Speaker / Earpiece     │   │
│  │  (Video)    │  │   (Audio)    │  │   (Agent Voice Output)   │   │
│  └──────┬──────┘  └──────┬───────┘  └───────────────┬──────────┘   │
│         │                │                           ▲              │
│  ┌──────▼────────────────▼───────────────────────────┴──────────┐  │
│  │                    React Frontend App                          │  │
│  │                                                                │  │
│  │  • Captures video frames (JPEG, 640x480, every 2s)           │  │
│  │  • Captures audio (PCM 16kHz via AudioWorklet)               │  │
│  │  • Plays audio response (PCM 24kHz → Float32)                │  │
│  │  • Shows camera fullscreen + UI overlay                       │  │
│  │  • Quick action buttons (Call 911, Not Responding, etc.)      │  │
│  └──────────────────────────────┬─────────────────────────────┘   │
└─────────────────────────────────┼────────────────────────────────────┘
                                  │ WebSocket (wss://)
                                  │ JSON messages:
                                  │   Client → Server: audio, video_frame, text
                                  │   Server → Client: audio, text, tool_executed
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Google Cloud Run (Backend)                         │
│                                                                       │
│  ┌────────────────────────────────────────────────────────────┐     │
│  │                  FastAPI Application                         │     │
│  │                                                              │     │
│  │  WebSocket Handler (/ws/session)                            │     │
│  │    ├── handle_client_messages()  ─── receives from browser  │     │
│  │    └── handle_gemini_responses() ─── sends to browser       │     │
│  │                                                              │     │
│  │  ┌──────────────────────────────────────────────────────┐   │     │
│  │  │              GeminiLiveSession                        │   │     │
│  │  │                                                        │   │     │
│  │  │  • Manages connection to Gemini Live API              │   │     │
│  │  │  • Streams audio/video to Gemini                      │   │     │
│  │  │  • Receives audio/text/tool_call responses            │   │     │
│  │  │  • Handles tool execution                             │   │     │
│  │  └──────────────────────┬───────────────────────────────┘   │     │
│  │                         │                                    │     │
│  │  ┌──────────────────────▼───────────────────────────────┐   │     │
│  │  │              ADK Agent (first_aid_agent)               │   │     │
│  │  │                                                        │   │     │
│  │  │  Model: gemini-2.0-flash-exp                         │   │     │
│  │  │  Tools:                                               │   │     │
│  │  │    • assess_emergency()                               │   │     │
│  │  │    • get_first_aid_protocol()                         │   │     │
│  │  │    • analyze_visual_frame()                           │   │     │
│  │  │    • escalate_to_emergency_services()                 │   │     │
│  │  └──────────────────────────────────────────────────────┘   │     │
│  └────────────────────────────────────────────────────────────┘     │
│                                                                       │
│  ┌──────────────────┐  ┌───────────────────┐  ┌─────────────────┐  │
│  │  Secret Manager  │  │  Cloud Logging    │  │  Cloud Build    │  │
│  │  (GEMINI_API_KEY)│  │  (Audit trail)    │  │  (CI/CD)        │  │
│  └──────────────────┘  └───────────────────┘  └─────────────────┘  │
└────────────────────────────────────────┬────────────────────────────┘
                                         │ HTTPS / Gemini Live API
                                         ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Google Gemini Live API                             │
│                    (gemini-2.0-flash-exp)                             │
│                                                                       │
│  • Receives: audio stream (16kHz PCM), video frames (JPEG)          │
│  • Generates: audio stream (24kHz PCM), text, tool_calls            │
│  • Real-time bidirectional — interruption-aware                      │
└─────────────────────────────────────────────────────────────────────┘
```

## Data Flow — Active Emergency Session

```
1. User opens app → camera + mic permissions requested
2. User taps "START EMERGENCY SESSION"
3. WebSocket connection opens to /ws/session
4. Backend creates GeminiLiveSession with SYSTEM_PROMPT
5. Agent greets: "Emergency First Aid Coach ready. Point your camera at the emergency."

During session (concurrent loops):
  Loop A (client → Gemini):
    - AudioWorklet captures mic at 16kHz
    - Sends PCM chunks every 100ms as base64 JSON
    - Canvas captures video frame every 2s as JPEG base64

  Loop B (Gemini → client):
    - Audio responses played via AudioContext at 24kHz
    - Text responses shown in instruction panel
    - Tool calls executed locally, results sent back to Gemini

6. User describes emergency OR Gemini detects from video
7. assess_emergency() tool called → emergency type identified
8. Protocol begins: step-by-step voice instructions
9. analyze_visual_frame() called periodically → adaptive adjustments
10. EMS arrives → session ends gracefully
```

## Security Considerations

- Gemini API key stored in **Secret Manager** — never in environment directly or source code
- Cloud Run service account has **minimum required permissions**
- No patient data persisted (sessions are ephemeral)
- HTTPS/WSS enforced on Cloud Run (automatic)
- CORS restricted to known frontend origins in production

## Scalability

Cloud Run scales automatically:
- Min instances: 0 (cost-efficient)
- Max instances: 10 (adjustable)
- Each instance handles multiple WebSocket connections via asyncio
- Session state is in-memory per WebSocket (no shared state needed)
