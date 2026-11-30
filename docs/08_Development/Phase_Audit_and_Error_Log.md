# Phase-by-Phase Audit & Error Log (Local Verification)

- **Date:** 2026-11-30
- **Target:** Local Docker Compose (`http://localhost:3000` frontend, `http://localhost:8000` backend)
- **Rule:** Every phase and small task tested and recorded factually from observed outputs.

---

## Phase 1 — Repository & Config Inspection
- **Checked:** `backend/requirements.txt`, `frontend/package.json`, `docker-compose.yml`, `.env.example`, `.gitignore`, `git grep` secret scan.
- **Result:** PASS. No real API keys committed; `.env` is gitignored; no `VITE_` secrets exist.

## Phase 2 — Frontend Audit & Repair (`http://localhost:3000`)
- **Initial Load:** PASS (`LIVE`, `EMPTY`, `WS Connected`).
- **Spacebar Guard Inside Input:** PASS (`state` remained `"Ready to dictate"` when pressing `Space` inside an inline `Edit` input).
- **Demo Consultation Load:** PASS (`data-testid="demo-banner"` visible; 4 clinical cards rendered).
- **Confirm & Print Gating:** PASS (`Print Confirmed Document` enabled only after acknowledging amber warnings and clicking `Confirm Consultation`).
- **New Consultation Reset:** PASS (`EMPTY` state restored).
- **Observed Minor Console Warning:** `The ScriptProcessorNode is deprecated. Use AudioWorkletNode instead.` (non-blocking; `ScriptProcessorNode` works in Chromium/Firefox/Safari).
- **Observed Minor Layout Note:** `Follow-up` card sits in the left column of the 2-column `.clinical-cards-grid` with empty space on the right.

## Phase 3 & 4 — Backend, WebSocket & Audio Pipeline
- **Previously Discovered Errors (All Fixed):**
  1. `sarvam_provider.py`: `channels=1` query parameter rejected by Sarvam (`HTTP 400`) -> **Fixed** (removed).
  2. `backend/requirements.txt`: `websockets==13.1` incompatible with `additional_headers` -> **Fixed** (pinned `websockets==15.0.1`).
  3. `websocket.py`: Binary PCM chunks dropped before `sarvam_session.connect()` completed -> **Fixed** (`pre_connect_audio` buffer).
  4. `ConsultationPage.tsx`: Permission prompt hijacked hold gesture; early release ignored; WS close left UI stuck -> **Fixed** (`needsPermissionPrompt`, `holdReleasedEarlyRef`, global `mouseup`, WS close recovery).
  5. `useAudioRecorder.ts`: Mic routed to speakers; `AudioContext` created after `await getUserMedia()`; `GainNode` not in ref -> **Fixed** (sync `AudioContext`, `0`-gain `GainNode` in `gainRef`, mic device selector).
  6. `audio_handler.py` / `websocket.py`: Added `peak_sample` detection so silent physical microphones (`peak < 50`) surface an explicit actionable error instead of generic `No clear speech detected`.
- **Observed Minor Backend Deprecation Warnings (`pytest`):** `HTTP_422_UNPROCESSABLE_ENTITY` deprecated in Starlette/FastAPI in favor of `HTTP_422_UNPROCESSABLE_CONTENT` (non-blocking).

## Phase 5 & 6 — Live Sarvam & Groq Verification
- **Live Sarvam Dictate v2 (`wss://api.sarvam.ai/v2/dictate/ws`):** PASS (real 16 kHz spoken WAV transcribed in `ConsultationPage` via `qa_local_full.py`: `"Patient Ramesh, 35 male, fever since 2 days. Prescribe paracetamol 500 milligrams twice daily."`).
- **Live Groq (`openai/gpt-oss-20b`):** PASS (extracted structured cards including `paracetamol` prescription; `CONSOLE_ERRORS: []`, `FAILED_REQUESTS: []`).

## Phase 7–13 — Docker & Automated Tests
- `python -m compileall -q app`: **PASS** (0 errors)
- `python -m pytest -v`: **PASS — 32 passed** (`0.55s`)
- `npm test -- --run`: **PASS — 17 passed** (`2.99s`)
- `npm run build` (`tsc -b && vite build`): **PASS — 0 errors** (`1.63s`)
- `docker compose config` + `docker compose up -d --build`: **PASS** (2 containers healthy)

## Open Item Requiring Physical User Input
- **Physical microphone hardware diagnosis (`peak=0`):**
  - Observed in `docker logs ai_voice_dictation-backend-1`: `chunks=110 bytes=350696 peak=0 finals=2` — the browser streamed 350 KB of all-zero PCM samples from the Windows default input.
  - Observed Windows audio endpoints: `Microphone (Realtek(R) Audio)`, `Microphone Array (Realtek(R) Audio)`, and `AI Noise-cancelling Input (ASUS Utility)`.
  - **Fix applied:** Removed restrictive WebRTC `echoCancellation`/`noiseSuppression`/`channelCount: 1` constraints in `useAudioRecorder.ts` (which can zero out ASUS/Realtek drivers) and added live zero-signal warning + `Mic` dropdown selector in `ConsultationPage.tsx`.
  - **User action:** On `http://localhost:3000`, if the amber `"Waiting for audio signal..."` warning appears, select `Microphone Array (Realtek(R) Audio)` in the **Mic** dropdown inside the dark pill.
