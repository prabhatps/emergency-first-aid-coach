# Building a Real-Time Emergency First Aid Coach with Gemini Live API and Google Cloud

*I created this piece of content for the purposes of entering the Gemini Live Agent Challenge. #GeminiLiveAgentChallenge*

---

## The Problem That Inspired This

Every year, millions of people witness emergencies — a coworker choking, a family member collapsing, a stranger who's fallen — and freeze. Not because they don't care. Because they don't know what to do.

Bystander CPR can double or triple survival rates after cardiac arrest. The difference between a controlled bleed and a fatal one is often a matter of 2-3 minutes of correct pressure. Yet the average person has never been trained, and in a crisis, remembering a 5-year-old first aid certification is nearly impossible.

What if your phone could be your emergency coach?

That's the question that led to building the **Emergency First Aid Coach** — a real-time AI agent that sees the emergency through your camera, understands the situation, and talks you through exactly what to do.

---

## Why Gemini Live API?

Traditional chatbots are the wrong tool for emergencies. You don't have time to type. You need two hands free. You need the AI to *see* what's happening, not just read your description.

The **Gemini Live API** is perfect for this use case because it provides:

1. **Real-time bidirectional audio** — the agent hears you and speaks back naturally, with interruption support
2. **Live video/image input** — the agent can analyze camera frames to understand what it sees
3. **Low latency** — critical when seconds matter
4. **Natural conversation** — the agent adapts as you speak, not just when you finish a sentence

This isn't a chatbot. It's a live AI partner.

---

## Architecture Overview

The system has three main layers:

### 1. Frontend (React + WebRTC)
A mobile-optimized React app that:
- Requests camera and microphone permissions
- Shows a full-screen camera view (so the user keeps the phone pointed at the emergency)
- Sends audio chunks (PCM via AudioWorklet) to the backend over WebSocket
- Captures video frames every 2 seconds and sends as JPEG
- Plays back audio responses from the agent in real-time

### 2. Backend (FastAPI + Google ADK)
A Python FastAPI server that:
- Manages WebSocket connections from clients
- Creates a `GeminiLiveSession` for each user
- Uses **Google ADK** to define the agent with its tools and system prompt
- Routes audio/video from the client to Gemini Live API
- Executes tool calls when the agent requests them
- Streams audio/text responses back to the client

### 3. Infrastructure (Google Cloud)
- **Cloud Run** — scales to zero, handles WebSocket connections with 3600s timeout
- **Secret Manager** — securely stores the Gemini API key (never in code)
- **Cloud Logging** — full audit trail of all sessions
- **Artifact Registry** — stores container images

---

## The Agent Design

The hardest part of this project was designing the agent's behavior. An emergency coach needs to balance:

- **Speed** — get instructions out fast
- **Clarity** — no medical jargon
- **Adaptability** — what happens when the situation changes?
- **Emotional intelligence** — the user is panicking

### System Prompt Philosophy

The system prompt defines four core personality traits: **calm, clear, compassionate, decisive**. Every instruction follows a pattern:

1. Acknowledge what the agent sees ("I can see she's not breathing")
2. Direct the user's next single action ("Place your hands on the center of her chest")
3. Watch the camera for confirmation or change
4. Adapt if needed

The prompt includes complete protocols for 8 emergency types — choking (adult and infant), cardiac arrest, severe bleeding, fractures, burns, seizures, and anaphylaxis.

### Agent Tools

The ADK agent has four tools:

```python
assess_emergency(description, visual_context, victim_age_estimate)
get_first_aid_protocol(emergency_type, step_number)
analyze_visual_frame(frame_description, current_protocol, current_step)
escalate_to_emergency_services(location, emergency_type, victim_condition)
```

The `analyze_visual_frame` tool is what makes the agent adaptive — it watches camera frames and detects changes like cyanosis (blue lips), vomiting, improvement in breathing, or EMS arrival, then adjusts its instructions accordingly.

---

## Technical Challenges

### WebSocket + WebRTC on Cloud Run
Cloud Run doesn't natively support persistent WebSocket connections well. The key was setting `--timeout=3600` on the Cloud Run service, which allows long-running connections. For production, Cloud Run with HTTP/2 handles WebSocket upgrades correctly.

### Audio Pipeline
Gemini Live API expects 16kHz PCM audio. The browser's default AudioContext runs at 44.1kHz or 48kHz. We use an `AudioWorkletNode` with a custom processor to capture at 16kHz and convert Float32 samples to Int16 PCM before sending.

For audio playback, the agent's responses come back as 24kHz PCM, which we convert back to Float32 for the browser's AudioContext.

### Video Frame Rate
Sending video frames too frequently overwhelms the connection and Gemini's context window. We settled on one frame every 2 seconds — enough for the agent to track what's happening without flooding the stream.

---

## Deployment — Infrastructure as Code

All infrastructure is defined as code using both Terraform and a bash deployment script. Running:

```bash
./infra/deploy.sh --project YOUR_PROJECT_ID
```

This single command:
1. Enables all required GCP APIs
2. Creates a Secret Manager secret for the Gemini API key (prompted securely)
3. Builds and pushes the Docker image to GCR
4. Deploys to Cloud Run with all environment variables and secret references
5. Outputs the service URL

The Terraform configuration in `infra/terraform/` gives full infrastructure-as-code reproducibility.

---

## What Makes This Different

Most first aid apps are static — you look up "what to do for choking" and get a text article. That's useless in a crisis.

The Emergency First Aid Coach is:

- **Hands-free** — you talk to it, it talks back
- **Vision-aware** — it sees the patient, not just reads your description
- **Adaptive** — it changes instructions when the situation changes
- **Calm** — its designed voice and phrasing is tuned to reduce panic
- **Always there** — no training required, no certification needed

---

## Future Improvements

- **Location detection** — auto-send GPS coordinates to the 911 guidance
- **Multi-language support** — Gemini Live supports multiple languages natively
- **AED guidance** — detect AED devices in the camera frame
- **Injury severity scoring** — use vision to estimate severity for triage
- **Post-incident report** — generate a PDF log of everything that happened for EMS handoff

---

## Try It Yourself

The full source code is available at: [github.com/YOUR_USERNAME/emergency-first-aid-coach](https://github.com/YOUR_USERNAME/emergency-first-aid-coach)

Deploy it in one command:
```bash
./infra/deploy.sh --project YOUR_GCP_PROJECT_ID
```

---

*Built with Gemini Live API, Google ADK, and Google Cloud Run for the Gemini Live Agent Challenge.*

*I created this piece of content for the purposes of entering the Gemini Live Agent Challenge. #GeminiLiveAgentChallenge*
