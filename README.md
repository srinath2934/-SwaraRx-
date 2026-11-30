<p align="center">
  <img src="docs/architecture.png" alt="SwaraRx System Architecture" width="480" />
</p>

<h1 align="center">SwaraRx — Voice-First Clinical Dictation</h1>

<p align="center">
  <strong>Speak your consultation → AI transcribes → Structured clinical cards → Doctor reviews → Confirm → Print</strong>
</p>

<p align="center">
  <a href="https://swararx-frontend.onrender.com"><img src="https://img.shields.io/badge/Live_Demo-swararx--frontend.onrender.com-blue?style=flat-square" alt="Live Demo" /></a>
  <img src="https://img.shields.io/badge/tests-50_passed-brightgreen?style=flat-square" alt="Tests" />
  <img src="https://img.shields.io/badge/LOC-9%2C751-informational?style=flat-square" alt="Lines of Code" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="License" />
</p>

---

## Problem

Doctors in busy Indian OPD clinics see **40–80 patients/day** in 2–4 minute consultations. After each one, they manually type symptoms, prescriptions, dosage, and follow-up into clinic software — a repetitive, error-prone task with complex medical vocabulary (Indian brand names, code-mixed Hindi/Tamil/English speech). SwaraRx replaces that typing with **voice**.

---

## ⚡ Quick Start

```bash
git clone https://github.com/srinath2934/-SwaraRx-.git
cd -SwaraRx-
docker compose up --build
```

Open **http://localhost:3000** — the app starts and shows the main consultation screen **without any API keys**.

> **No-key demo:** Click **"Load Sample Consultation"** to see a fully populated clinical workspace (3 prescriptions, 4 clinical cards) — no microphone, no keys needed.

---

## 🔑 API Keys (for live voice dictation)

Copy the example environment file and add your keys:

```bash
cp .env.example .env
```

```env
SARVAM_API_KEY=your_sarvam_key      # https://dashboard.sarvam.ai
GROQ_API_KEY=your_groq_key          # https://console.groq.com/keys
```

Then restart:

```bash
docker compose down && docker compose up --build
```

Confirm key status:
```
GET http://localhost:8000/api/health
→ {"data": {"sarvam_configured": true, "groq_configured": true, ...}}
```

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph FRONTEND["1. FRONTEND — React + Vite + TypeScript"]
        UI["SwaraRx Consultation Screen"]
        PTT["Push-to-Talk / Spacebar / Ctrl+D"]
        MIC["Microphone + AudioWorkletNode"]
        WAVE["Live Waveform"]
        PREVIEW["Live Transcript Preview"]
        CARDS["Four Clinical Review Cards"]
        EDIT["Manual Editing"]
        CONFIRM["Confirm and Print"]
        DEMO["Load Sample Consultation"]
    end

    subgraph BACKEND["2. BACKEND — FastAPI (Python 3.12)"]
        WSH["WebSocket Handler"]
        ASB["Audio Stream Bridge"]
        DFH["Demo Fixture Handler"]
        CORR["Correction Handler"]
        STATE["Consultation Session State"]
        ORCH["Processing Orchestrator"]
    end

    subgraph SPEECH["3. SPEECH AI — Sarvam Dictate"]
        SR["Speech Recognition"]
        PUNCT["Punctuation and Text Finishing"]
        FINAL["Finalized Transcript"]
    end

    subgraph CLINICAL["4. CLINICAL AI — Groq"]
        EXTRACT["Clinical Field Extraction"]
        CORRECT["Correction Interpretation"]
        JSON["Structured JSON Output"]
    end

    subgraph VALIDATION["5. VALIDATION — Python"]
        PYDANTIC["Pydantic Schema Validation"]
        CHECKS["Missing and Ambiguous Field Checks"]
        REVIEW["Doctor Review State"]
    end

    UI --> PTT --> MIC --> WAVE
    MIC -- "16 kHz PCM binary frames" --> WSH
    WSH --> ASB -- "wss://api.sarvam.ai" --> SR
    SR --> PUNCT --> FINAL
    FINAL -- "transcript.final" --> ORCH
    ORCH --> EXTRACT --> JSON
    CORR --> CORRECT --> JSON
    JSON --> PYDANTIC --> CHECKS --> REVIEW
    REVIEW -- "structured cards" --> CARDS
    CARDS --> EDIT --> CONFIRM
    DEMO --> DFH --> STATE
    PREVIEW -.-> UI
    STATE --> ORCH
```

---

## 🧠 Decision Architecture

The following diagram shows how the system makes key decisions at each stage — what triggers processing, what guards exist, and when the doctor is required to act.

```mermaid
flowchart TD
    START(["Doctor presses Hold to Dictate"])
    MIC_CHECK{"Microphone<br/>permission granted?"}
    PROMPT["Show permission prompt<br/>Return to IDLE"]
    CAPTURE["Capture audio via AudioWorklet<br/>Stream 16 kHz PCM over WebSocket"]
    RELEASE(["Doctor releases button"])
    FRAMES_CHECK{"Audio frames > 0<br/>and peak > 50?"}
    SILENT["Show: 'Microphone audio was silent'<br/>No Sarvam call"]
    SARVAM["Send to Sarvam Dictate<br/>Wait for transcript.final"]
    TRANSCRIPT_CHECK{"Finalized transcript<br/>non-empty?"}
    NO_SPEECH["Show: 'No clear speech detected'<br/>Draft preserved"]
    GROQ["Send transcript to Groq<br/>strict JSON schema extraction"]
    SCHEMA_CHECK{"Pydantic validation<br/>passes?"}
    SCHEMA_FAIL["Return extraction error<br/>Draft preserved"]
    FIELD_CHECKS["Run deterministic field checks<br/>Missing fields → AMBER_REVIEW<br/>Confidence → UNAVAILABLE"]
    CARDS["Render 4 clinical cards<br/>All Rx rows show amber warning"]
    DOCTOR_REVIEW(["Doctor reviews and edits"])
    CONFIRM{"Doctor clicks<br/>Confirm?"}
    LOCK["Lock document snapshot<br/>Enable Print"]

    START --> MIC_CHECK
    MIC_CHECK -- No --> PROMPT
    MIC_CHECK -- Yes --> CAPTURE
    CAPTURE --> RELEASE
    RELEASE --> FRAMES_CHECK
    FRAMES_CHECK -- "No (peak=0)" --> SILENT
    FRAMES_CHECK -- Yes --> SARVAM
    SARVAM --> TRANSCRIPT_CHECK
    TRANSCRIPT_CHECK -- Empty --> NO_SPEECH
    TRANSCRIPT_CHECK -- "Has text" --> GROQ
    GROQ --> SCHEMA_CHECK
    SCHEMA_CHECK -- Fail --> SCHEMA_FAIL
    SCHEMA_CHECK -- Pass --> FIELD_CHECKS
    FIELD_CHECKS --> CARDS
    CARDS --> DOCTOR_REVIEW
    DOCTOR_REVIEW --> CONFIRM
    CONFIRM -- "No (edit more)" --> DOCTOR_REVIEW
    CONFIRM -- Yes --> LOCK

    style SILENT fill:#d32f2f,color:#fff
    style NO_SPEECH fill:#d32f2f,color:#fff
    style SCHEMA_FAIL fill:#d32f2f,color:#fff
    style LOCK fill:#2e7d32,color:#fff
    style FIELD_CHECKS fill:#f57f17,color:#fff
    style CARDS fill:#f57f17,color:#fff
```

---

## 🎙️ User Workflow

| Step | Action | What happens |
|:---:|---|---|
| **1** | Click **"New Consultation"** | Creates a session, connects WebSocket |
| **2** | **Hold Spacebar** / click **Hold to Dictate** / press **Ctrl+D** | Microphone captures audio, waveform animates, partial transcript streams live |
| **3** | **Release** (or press Ctrl+D again) | Audio finalised → Sarvam returns transcript → Groq extracts 4 clinical cards |
| **4** | **Review** amber warnings | All prescriptions show `AMBER_REVIEW` — confidence is not fabricated |
| **5** | **Edit** fields inline or use **voice correction** ("change paracetamol to ibuprofen 400 mg") | Doctor-edited fields are marked `DOCTOR_EDITED` and never silently overwritten |
| **6** | **Confirm & Print** | Document snapshot is locked; print opens a clean clinical sheet |

---

## 🛡️ Clinical Safety Invariants

| Rule | Enforcement |
|---|---|
| **No hallucinated patient data** | Extraction uses `strict: true` JSON schema; missing values stay `null` / `"Not stated"` |
| **No fabricated confidence scores** | All Rx rows show `CONFIDENCE_UNAVAILABLE` + `AMBER_REVIEW`; no fake percentages |
| **No silent overwrites** | Fields with `provenance: DOCTOR_EDITED` are immutable to subsequent AI extraction |
| **Partial transcripts never trigger extraction** | Only `transcript.final` from Sarvam initiates Groq call |
| **Doctor confirmation is mandatory** | Print is disabled until explicit confirmation; stale edits re-lock the document |
| **Spacebar guard** | Push-to-talk is suppressed inside `<input>`, `<textarea>`, and focused `<button>` |

---

## 📁 Project Structure

```
AI_Voice_Dictation/
├── backend/
│   ├── app/
│   │   ├── api/              # routes.py · websocket.py · dependencies.py
│   │   ├── audio/            # audio_converter.py · audio_handler.py
│   │   ├── clinical/         # extractor.py · correction_handler.py · prompts.py
│   │   ├── config/           # settings.py (pydantic-settings)
│   │   ├── demo/             # sample_consultation.json (synthetic fixture)
│   │   ├── providers/        # sarvam_provider.py · groq_provider.py
│   │   ├── session/          # session_manager.py
│   │   └── validation/       # schemas.py · clinical_checks.py
│   ├── tests/                # 32 pytest tests (mocked Sarvam + Groq)
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/       # SpeakButton · Waveform · TranscriptPreview · 4 clinical cards
│   │   ├── hooks/            # useAudioRecorder.ts (AudioWorkletNode + fallback)
│   │   ├── pages/            # ConsultationPage.tsx
│   │   ├── services/         # consultationApi.ts · consultationSocket.ts
│   │   └── types/            # consultation.ts
│   ├── src/__tests__/        # 18 vitest tests
│   ├── package.json
│   └── Dockerfile
├── docs/                     # Architecture diagram + approved specifications
├── docker-compose.yml        # One-command startup
├── render.yaml               # Render.com deployment config
├── .env.example              # All env vars with placeholder values
└── .gitignore
```

---

## 📜 Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `SARVAM_API_KEY` | For live voice | — | Sarvam AI Dictate key |
| `GROQ_API_KEY` | For live voice | — | Groq inference key |
| `SARVAM_MODEL` | No | `dictate-v1` | Sarvam model snapshot |
| `SARVAM_MODE` | No | `codemix` | Language mode (codemix/en-IN) |
| `GROQ_MODEL` | No | `openai/gpt-oss-20b` | Groq model for extraction |
| `CORS_ORIGINS` | No | `http://localhost:3000` | Allowed CORS origins |
| `SESSION_TTL_MINUTES` | No | `60` | In-memory session TTL |
| `PORT` | No | `8000` | Backend listen port |

---

## 🛠️ Local Development (without Docker)

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
python -m pytest -v               # → 32 passed
```

### Frontend

```bash
cd frontend
npm install
npm run dev                       # → http://localhost:5173
npm test -- --run                 # → 18 passed
npm run build                    # → dist/ (zero TS errors)
```

---

## 🌐 Live Demo

| Service | URL |
|---|---|
| **Frontend** | [swararx-frontend.onrender.com](https://swararx-frontend.onrender.com) |
| **Backend Health** | [swararx-backend.onrender.com/api/health](https://swararx-backend.onrender.com/api/health) |

---

## 🔧 Key Technology Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Speech-to-text provider | **Sarvam Dictate v2** (`dictate-v1`, `codemix`) | Best-in-class Indian English + Hinglish/Tanglish code-mixed recognition |
| Clinical extraction | **Groq** (`openai/gpt-oss-20b`, `strict: true` JSON schema) | Low latency, structured output with strict schema enforcement |
| Audio capture | **AudioWorkletNode** (ScriptProcessorNode fallback) | Off-main-thread, low-latency, reliable across Chrome/Brave/Edge |
| Audio format | 16 kHz mono signed 16-bit PCM | Sarvam Dictate native format; resampled in-browser from device sample rate |
| Session state | In-memory (no database) | Prototype scope — no persistence by design |
| Architecture | Modular monolith (no microservices) | Simplicity for hackathon; clean module boundaries for future split |

---

## ⚠️ Hackathon Scope Limitations

- **No persistent storage** — sessions are in-memory and lost on restart
- **No authentication** — not for production patient data
- **`CONFIDENCE_UNAVAILABLE`** on all prescriptions — no AI provider returns calibrated field confidence; all require manual doctor review
- **No EMR integration** — print/PDF output only
- **Synthetic demo data only** — real-patient use is blocked pending provider DPA/privacy review

---

## 📄 License

MIT — Hackathon prototype. **Not for clinical use.**
