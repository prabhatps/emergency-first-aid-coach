# 🚨 Emergency First Aid Coach

> **AI-powered real-time emergency response agent** — point your camera at an emergency, and a live voice agent guides you through first aid step-by-step, adapting to what it sees.

Built for the [Gemini Live Agent Challenge](https://geminiliveagentchallenge.devpost.com/) · Track: **Live Agents 🗣️**

---

## 🎯 What It Does

Every year, thousands of people die in emergencies because bystanders froze — not because they didn't care, but because they didn't know what to do.

**Emergency First Aid Coach** solves this. Open the app on your phone, point your camera at the emergency, and a calm AI agent:

- **Sees** the situation via your camera in real-time
- **Assesses** the type of emergency (choking, fall, cardiac arrest, bleeding, burns, etc.)
- **Talks you through** the exact steps to take — live, out loud
- **Adapts** its instructions as the situation changes
- **Stays with you** until emergency services arrive
- **Calls for help** by prompting you to dial 911 at the right moment

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    User's Phone/Browser                  │
│  ┌──────────────┐    ┌──────────────┐                   │
│  │  Camera Feed │    │  Microphone  │                   │
│  └──────┬───────┘    └──────┬───────┘                   │
│         └──────────┬────────┘                           │
└──────────────────┬─┴────────────────────────────────────┘
                   │ WebRTC / WebSocket
                   ▼
┌─────────────────────────────────────────────────────────┐
│              Google Cloud Run (Backend)                  │
│                                                          │
│  ┌─────────────────────────────────────────────────┐    │
│  │              FastAPI Application                 │    │
│  │                                                  │    │
│  │  ┌──────────────┐    ┌───────────────────────┐  │    │
│  │  │  ADK Agent   │───▶│  Gemini Live API       │  │    │
│  │  │  Orchestrator│    │  (gemini-2.0-flash-exp)│  │    │
│  │  └──────┬───────┘    └───────────────────────┘  │    │
│  │         │                                        │    │
│  │  ┌──────▼───────────────────────────────────┐   │    │
│  │  │           Agent Tools                    │   │    │
│  │  │  • assess_emergency()                    │   │    │
│  │  │  • get_first_aid_protocol()              │   │    │
│  │  │  • analyze_visual_frame()                │   │    │
│  │  │  • escalate_to_emergency_services()      │   │    │
│  │  └──────────────────────────────────────────┘   │    │
│  └─────────────────────────────────────────────────┘    │
│                                                          │
│  ┌──────────────────┐   ┌──────────────────────────┐    │
│  │  Cloud Logging   │   │  Secret Manager          │    │
│  │  (audit trail)   │   │  (API keys)              │    │
│  └──────────────────┘   └──────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| AI Model | Gemini 2.0 Flash (Live API) |
| Agent Framework | Google ADK (Agent Development Kit) |
| Backend | Python + FastAPI |
| Frontend | React + WebRTC |
| Hosting | Google Cloud Run |
| Secrets | Google Secret Manager |
| Logging | Google Cloud Logging |
| IaC | Terraform + deploy.sh |
| CI/CD | GitHub Actions → Cloud Run |

---

## 🚀 Quick Start (Local Development)

### Prerequisites

- Python 3.11+
- Node.js 18+
- Google Cloud SDK (`gcloud`)
- A Google Cloud project with billing enabled
- Gemini API key

### 1. Clone the repo

```bash
git clone https://github.com/YOUR_USERNAME/emergency-first-aid-coach.git
cd emergency-first-aid-coach
```

### 2. Set up environment variables

```bash
cp .env.example .env
# Edit .env and fill in your values
```

### 3. Install backend dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 4. Install frontend dependencies

```bash
cd frontend
npm install
```

### 5. Run locally

```bash
# Terminal 1 - Backend
cd backend
uvicorn main:app --reload --port 8080

# Terminal 2 - Frontend
cd frontend
npm run dev
```

Open `http://localhost:3000`

---

## ☁️ Cloud Deployment

### Automated (Recommended)

```bash
# One-command deployment to Google Cloud Run
chmod +x infra/deploy.sh
./infra/deploy.sh --project YOUR_GCP_PROJECT_ID --region us-central1
```

### Manual (Terraform)

```bash
cd infra/terraform
terraform init
terraform plan -var="project_id=YOUR_GCP_PROJECT_ID"
terraform apply
```

See [infra/README.md](infra/README.md) for full deployment documentation.

---

## 📁 Project Structure

```
emergency-first-aid-coach/
├── backend/
│   ├── main.py                  # FastAPI app entry point
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── agents/
│   │   ├── first_aid_agent.py   # ADK Agent definition
│   │   └── tools.py             # Agent tools
│   ├── prompts/
│   │   └── system_prompt.py     # Agent system instructions
│   └── utils/
│       ├── gemini_client.py     # Gemini Live API client
│       └── logging_config.py
├── frontend/
│   ├── package.json
│   ├── Dockerfile
│   └── src/
│       ├── App.jsx
│       ├── components/
│       │   ├── CameraView.jsx
│       │   ├── VoiceIndicator.jsx
│       │   ├── EmergencyStatus.jsx
│       │   └── InstructionPanel.jsx
│       └── hooks/
│           ├── useGeminiLive.js
│           └── useCamera.js
├── infra/
│   ├── deploy.sh                # One-click deployment script
│   ├── README.md
│   └── terraform/
│       ├── main.tf
│       ├── variables.tf
│       └── outputs.tf
├── docs/
│   ├── architecture.md
│   └── blog-post.md             # Hackathon blog post
├── .github/
│   └── workflows/
│       └── deploy.yml           # CI/CD pipeline
├── .env.example
├── docker-compose.yml
└── README.md
```

---

## 🧠 How the Agent Works

The agent uses **Google ADK** for orchestration with **Gemini Live API** for real-time multimodal understanding.

### Emergency Detection Flow

```
Camera Frame → Gemini Vision → Emergency Type Classification
                                        │
              ┌─────────────────────────┼──────────────────────┐
              ▼                         ▼                       ▼
        Choking Protocol          CPR Protocol          Bleeding Protocol
              │                         │                       │
              └─────────────────────────┼──────────────────────┘
                                        ▼
                              Live Voice Instructions
                                        │
                              Continuous Frame Analysis
                                        │
                              Adaptive Step Adjustment
```

### Supported Emergencies

- 🫁 **Choking** (adult & infant Heimlich)
- ❤️ **Cardiac Arrest** (CPR guidance)
- 🩸 **Severe Bleeding** (compression & tourniquet)
- 🦴 **Fall / Fracture** (stabilization)
- 🔥 **Burns** (cooling & coverage)
- 😵 **Unconsciousness / Fainting**
- ⚡ **Seizures**
- 🐝 **Allergic Reaction / Anaphylaxis**

---

## ⚠️ Disclaimer

This application is intended to provide **general first aid guidance** in emergencies. It is not a substitute for professional medical advice, diagnosis, or treatment. **Always call emergency services (911) first** when possible. The AI guidance is supplementary support while waiting for professional help.

---

## 📝 Blog Post

Read about how this was built: [docs/blog-post.md](docs/blog-post.md)

*Created for the Gemini Live Agent Challenge — #GeminiLiveAgentChallenge*

---

## 📄 License

MIT License — see [LICENSE](LICENSE)
