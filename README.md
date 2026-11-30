# SwaraRx — Voice-First Clinical Dictation

> **Hackathon Prototype · 30 Nov 2026**
> Speak your consultation → AI extracts clinical cards → Review → Confirm → Print.

---

## ⚡ Quick Start (Docker — no API keys needed)

```bash
git clone https://github.com/<your-username>/swararx.git
cd swararx
cp .env.example .env
docker compose up --build
```

Open **http://localhost:3000** in your browser.

> **Keyless demo mode:** Click **"Load Sample Consultation"** to load a pre-built Arjun Nair fixture with 3 prescriptions and all 4 clinical cards — no microphone, no API keys required.

---

## 🔑 API Keys (for live voice dictation)

Edit `.env` with your real keys:

```env
SARVAM_API_KEY=your_sarvam_key_here        # https://dashboard.sarvam.ai
GROQ_API_KEY=your_groq_key_here            # https://console.groq.com/keys
```

Then restart:

```bash
docker compose down
docker compose up --build
```

The health endpoint confirms key presence:
```
GET http://localhost:8000/api/health
# → {"data": {"sarvam_configured": true, "groq_configured": true, ...}}
```

---

## 🎙️ Workflow

1. **Start session** — click "New Consultation"
2. **Hold Spacebar** (or click mic button) to record audio
3. **Watch partial transcript** stream in real-time via WebSocket
4. **Release** to finalise — Groq extracts 4 clinical cards
5. **Review amber warnings** (all prescriptions show `AMBER_REVIEW` — manual verification required)
6. **Edit fields** inline; voice corrections supported ("change paracetamol to ibuprofen 400 mg")
7. **Confirm & Print** — confirmation locks the document; print opens a clean print sheet

---

## 🏗️ Architecture

```
Browser (React + Vite + TypeScript)
   │  REST (JSON)        WebSocket (binary PCM + JSON events)
   ▼
FastAPI backend (Python 3.12)
   ├── Sarvam Dictate v2  wss://api.sarvam.ai/v2/dictate/ws
   │   model=dictate-v1, codemix, endpointing=manual, 16 kHz mono linear16
   └── Groq  openai/gpt-oss-20b  strict JSON schema extraction
```

**Key safety invariants:**
- Partial transcripts **never** trigger Groq extraction — only `transcript.final`
- Doctor-edited fields (`DOCTOR_EDITED` provenance) are **never** silently overwritten
- All prescription rows emit `AMBER_REVIEW` flags (`CONFIDENCE_UNAVAILABLE`) — no fabricated confidence scores
- Spacebar shortcut is suppressed inside text inputs, textareas, and focused buttons

---

## 🛠️ Local Development (without Docker)

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Run tests:
```bash
python -m pytest -v           # → 32 passed
```

### Frontend

```bash
cd frontend
npm install
npm run dev                   # → http://localhost:5173
npm test                      # → 17 passed
npm run build                 # → dist/ (zero TS errors)
```

---

## 🌐 Live URL

> **https://swararx-frontend.onrender.com**

Backend API: **https://swararx-backend.onrender.com/api/health**

---

## 📁 Project Structure

```
AI_Voice_Dictation/
├── backend/
│   ├── app/
│   │   ├── api/          # routes.py · websocket.py · dependencies.py
│   │   ├── audio/        # audio_converter.py · audio_handler.py
│   │   ├── clinical/     # extractor.py · correction_handler.py · prompts.py
│   │   ├── config/       # settings.py (pydantic-settings)
│   │   ├── demo/         # sample_consultation.json
│   │   ├── providers/    # sarvam_provider.py · groq_provider.py
│   │   ├── session/      # session_manager.py
│   │   └── validation/   # schemas.py · clinical_checks.py
│   ├── tests/            # 32 pytest tests (mocked Sarvam + Groq)
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/   # SpeakButton · Waveform · TranscriptPreview · 4 clinical cards · ConfirmPrintActions
│   │   ├── hooks/        # useAudioRecorder.ts
│   │   ├── pages/        # ConsultationPage.tsx
│   │   ├── services/     # consultationApi.ts · consultationSocket.ts
│   │   └── types/        # consultation.ts
│   ├── src/__tests__/    # 17 vitest tests
│   ├── package.json
│   └── Dockerfile
├── docs/                 # Approved specification documents
├── docker-compose.yml
├── render.yaml
├── .env.example
└── .gitignore
```

---

## 📜 Environment Variables

| Variable | Required | Description |
|---|---|---|
| `SARVAM_API_KEY` | For live voice | From https://dashboard.sarvam.ai |
| `GROQ_API_KEY` | For live voice | From https://console.groq.com/keys |
| `CORS_ORIGINS` | Optional | Default: `http://localhost:3000` |
| `SESSION_TTL_SECONDS` | Optional | Default: `3600` |
| `SARVAM_MODEL` | Optional | Default: `dictate-v1` |
| `GROQ_MODEL` | Optional | Default: `openai/gpt-oss-20b` |

---

## ⚠️ Hackathon Limitations

- **No persistent storage** — sessions are in-memory and lost on restart
- **No authentication** — not for production patient data
- **`CONFIDENCE_UNAVAILABLE`** on all prescriptions — numeric confidence not provided by either AI provider; all require manual review
- **No EMR integration** — print-only output

---

## 📄 License

MIT — Hackathon prototype. Not for clinical use.
