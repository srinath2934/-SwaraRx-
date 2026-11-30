# SwaraRx Phase & Task Execution Tracker

Tracks every phase and small task from the Master Audit & Functional Completion Plan (focus: local Docker `http://localhost:3000`).

## Phase 1 — Repository Inspection & Audit
- [x] Inspect frontend (`frontend/src/`) and backend (`backend/app/`) modules
- [x] Inspect API routes (`routes.py`), WS handler (`websocket.py`), audio (`audio_handler.py`, `audio_converter.py`), providers (`sarvam_provider.py`, `groq_provider.py`)
- [x] Inspect Dockerfiles, `docker-compose.yml`, `.env.example`, `.gitignore`
- [x] Write `docs/08_Development/Codebase_Audit_Report.md`

## Phase 2 — Frontend Audit & Repair
- [x] Consultation lifecycle (load, new consultation, demo isolation, `CONNECTING...` state)
- [x] Mic permission pre-grant (`needsPermissionPrompt`), global `mouseup`, Spacebar guard
- [x] Web Audio (`useAudioRecorder.ts`): sync `AudioContext` init, `0`-gain `GainNode` in `gainRef`, mic device selector (`enumerateDevices`)
- [x] Transcript panel (provisional preview vs finalized turns, retry preserves draft)
- [x] Four clinical cards (Patient Summary, Symptoms & Findings, Prescription, Follow-up) + manual edits
- [x] Voice correction UI & clarification dialog
- [x] Confirmation gating & `.print-sheet` vs `.no-print` print isolation

## Phase 3 & 4 — Backend, WebSocket & Audio Pipeline
- [x] Pin `websockets==15.0.1` in `backend/requirements.txt` (`additional_headers` fix)
- [x] Remove invalid `channels` param from `sarvam_provider.py` `_build_url()`
- [x] Add `pre_connect_audio` buffer in `websocket.py` so initial audio chunks are never dropped
- [x] Add `peak_sample` tracking in `audio_handler.py` & silent-mic error message in `websocket.py`
- [x] WS close mid-turn error recovery in `ConsultationPage.tsx`

## Phase 5 & 6 — AI Providers (Sarvam & Groq)
- [x] Live Sarvam Dictate v2 test with real 16 kHz spoken WAV (`session.begin`, `transcript.partial`, `transcript.final`, `dictation.final`, `session.end`)
- [x] Live Groq `openai/gpt-oss-20b` strict JSON schema extraction test (`2.94s`)
- [x] No fabricated scores (`CONFIDENCE_UNAVAILABLE` + `AMBER_REVIEW` flags)

## Phase 7–11 — Docker, Demo Mode & Error Recovery
- [x] `docker compose config` & `docker compose up -d --build` (2 containers: `frontend:3000`, `backend:8000`)
- [x] Keyless startup & explicit `Load Sample Consultation` verified
- [x] Re-built local Docker with `useAudioRecorder.ts` mic selector + `peak_sample` detection
- [x] Re-verified `http://localhost:3000` full Chromium E2E (`qa_local_full.py`: all 6 checks passed, 0 console/page/network errors)
- [ ] User physical microphone test on `http://localhost:3000`

## Phase 12 & 13 — Automated Tests & Quality Checks
- [x] `python -m compileall -q app` + `python -m pytest -q` (32 passed)
- [x] `npm test -- --run` (17 passed) + `npm run build` (`tsc -b && vite build`)
- [x] Update `docs/08_Development/Functional_Completion_Tracker.md`, `docs/09_Testing_and_Validation/Test_Execution_Report.md`, `docs/10_Deployment_and_Delivery/Known_Limitations.md`
