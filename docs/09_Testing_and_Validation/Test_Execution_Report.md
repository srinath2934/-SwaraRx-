# Test Execution Report

- **Date:** 2026-11-30
- **Environment:** Windows 11 (Python 3.12.6, Node 24.22.3, Docker 29.2.1) + Render (`swararx-backend`, `swararx-frontend`)

## Executed Checks & Observed Results

| Check | Command / Target | Result | Notes |
|---|---|---|---|
| Backend unit & API/WS suite | `python -m pytest -v` (`backend/`) | **PASS — 32 passed** (0.59s) | Mocked Sarvam/Groq deterministic tests across 5 test modules. |
| Frontend unit & safety suite | `npm test -- --run` (`frontend/`) | **PASS — 17 passed** (3.06s) | 3 Vitest suites (`ClinicalCards`, `ConfirmAndPrint`, `ConsultationPage`). |
| Frontend typecheck & build | `npm run build` (`tsc -b && vite build`) | **PASS — 0 errors** (1.62s) | Emits `frontend/dist/`. |
| Live Sarvam Dictate v2 (real TTS audio) | `test_sarvam_real_speech.py` (`wss://api.sarvam.ai/v2/dictate/ws`) | **PASS** | Received `session.begin`, `transcript.partial` stream, `transcript.final`, `dictation.final`, `session.end`. |
| Live Groq extraction | `ClinicalExtractor.extract()` (`openai/gpt-oss-20b`) | **PASS** (2.94s) | Structured clinical extraction returned valid JSON matching schema. |
| Local Docker Compose E2E | `http://localhost:3000` (Chromium Playwright + 16kHz spoken WAV) | **PASS** | Live `Provisional Preview`, `Finalized` transcript, and populated clinical cards (`Age: 35`, `Sex: male`, `Paracetamol`). |
| Render Cloud E2E | `https://swararx-frontend.onrender.com` (Chromium Playwright + 16kHz spoken WAV) | **PASS** | `CONSOLE_ERRORS: []`, `FAILED_REQUESTS: []`, `document.updated` rendered `paracetamol 500 milligrams twice daily for 3 days`. |

> Note: Physical human microphone testing depends on the user's local OS/browser microphone input device; synthetic 16 kHz spoken audio (`--use-file-for-fake-audio-capture`) verified the full browser Web Audio -> WebSocket -> Sarvam -> Groq -> React pipeline end to end.
