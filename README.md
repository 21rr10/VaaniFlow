# VaaniFlow

**Multilingual Workplace Intelligence for Indian Teams**

> Built for the Scaler × Wispr Flow Hackathon — Round 2

A voice-first transcription and translation layer that captures multilingual Indian workplace conversations — Hindi, Hinglish, Tamil, Telugu, Marathi, Bengali, and 18 more Indian languages — and makes them searchable and reviewable.

---

## Quick Start (Docker)

```bash
# Clone and start — no API keys required
git clone https://github.com/21rr10/VaaniFlow.git
cd VaaniFlow
docker-compose up --build
```

Open **http://localhost:3000** — the app will be running.

The backend API is at **http://localhost:8000** (Swagger docs at `/docs`).

---

## Local Development

### Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
# Opens at http://localhost:5173
```

### Chrome Extension (Manifest V3)
Transcribe any live browser meeting (Google Meet, Zoom Web, Teams) directly from a Chrome/Edge tab:

1. Clone the repository (or click **Code -> Download ZIP** on GitHub and extract it).
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder.
4. Open a meeting tab, click the **VaaniFlow** extension icon, choose your language and backend (`Live` or `Local`), and click **Start Transcribing Tab**.

---

## Features

### Meetings
- Start/stop microphone recording with explicit permission prompt
- **Live transcription** via Web Speech API (Chrome/Edge)
- **Demo Mode** clearly labeled when browser STT is unavailable
- Supports 22 Indian language codes + Hinglish code-switching
- Timestamps, speaker labels, uncertainty markers `[?]`
- Original text preserved — English translation shown separately
- Inline transcript editing and review

### Slack (Demo Workspace)
- Pre-seeded Hinglish, Hindi, Tamil, Telugu, Marathi, Bengali, Punjabi messages
- Channels: `#general`, `#engineering`, `#sales-india`, `#hr-announcements`
- Multi-person groups: Q4 Planning, Mumbai Office, Design Sprint
- **Zero one-to-one DMs** — excluded at API and query level
- Expandable translations for each message
- Clearly labeled: **"Demo Workspace — not connected to real Slack"**

### Unified Search
- Full-text search across meetings + Slack (DMs always excluded)
- Results show: source, language, speaker/sender, original + translation
- Click result → opens source detail

### Overview Dashboard
- Recent meetings with status badges (Live / Demo / Processing / Completed)
- Language distribution chart across all content
- Integration status panel: API health, Web Speech API, Translation, Wispr Flow hook

---

## Configuration

Copy `.env.example` to `.env` — the app works without any keys.

| Variable | Default | Purpose |
|---|---|---|
| `WISPR_FLOW_API_KEY` | (empty) | Enable Wispr Flow voice/translation |
| `OPENAI_API_KEY` | (empty) | Enable Whisper server-side STT |
| `SLACK_BOT_TOKEN` | (empty) | Connect real Slack workspace |
| `TRANSLATION_PROVIDER` | `mymemory` | `mymemory` \| `wispr_flow` \| `google` |
| `DATABASE_URL` | SQLite | Override for PostgreSQL |

---

## 22 Indian Languages Supported

Hindi · Bengali · Telugu · Marathi · Tamil · Urdu · Gujarati · Kannada · Odia · Malayalam · Punjabi · Assamese · Maithili · Sanskrit · Sindhi · Konkani · Dogri · Kashmiri · Manipuri · Bodo · Santali · Nepali · **Hinglish (code-switching)**

---

## Architecture

```
vaaniflow/
├── backend/              FastAPI + SQLite
│   ├── main.py           App entrypoint
│   ├── models.py         SQLModel data models
│   ├── seed_data.py      22-language demo content
│   └── routes/
│       ├── meetings.py   Meeting & transcript CRUD
│       ├── slack_demo.py Demo Slack messages (no DMs)
│       ├── search.py     Unified full-text search
│       └── translate.py  MyMemory proxy + Wispr Flow hook
├── frontend/             React 18 + Vite + TypeScript
│   └── src/
│       ├── pages/        Overview, Meetings, Slack, Search
│       ├── components/   Sidebar, TranscriptViewer, StatusBar, LanguageBadge
│       ├── hooks/        useSpeechRecognition, useTranslation
│       └── api/          Typed Axios client
├── docker-compose.yml    One-command startup on port 3000
└── .env.example          All optional — no keys required
```

---

## Wispr Flow Integration

The integration hook is built in and ready:
- `src/hooks/useWisprFlow.ts` — documented API surface  
- `backend/routes/translate.py` — `TRANSLATION_PROVIDER=wispr_flow` path  
- Set `WISPR_FLOW_API_KEY` in `.env` to activate
