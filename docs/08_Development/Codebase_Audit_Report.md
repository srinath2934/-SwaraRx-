# Codebase Audit Report

- **Date:** 2026-11-30
- **Auditor:** SwaraRx Full-Stack Functional Engineer
- **Scope:** `backend/`, `frontend/`, `docker-compose.yml`, `render.yaml`, `.env.example`

## Audit Findings & Repairs

| Module | Current Condition | Observed Issue | Required Correction | Priority |
|---|---|---|---|---|
| `backend/app/providers/sarvam_provider.py` | Repaired | `_build_url()` sent `channels=1` query parameter rejected by Sarvam Dictate v2 with HTTP 400 (`Unknown query parameter channels.`). | Removed `channels` from `_build_url()` and synchronized `WebSocket_Protocol.md` §4. | Critical |
| `backend/requirements.txt` | Repaired | Pinned `websockets==13.1` while `sarvam_provider.py` used `additional_headers` (`websockets>=14`), causing `TypeError` on Render/Docker `capture.start`. | Pinned `websockets==15.0.1` to match `additional_headers` API across local, Docker, and Render. | Critical |
| `backend/app/api/websocket.py` | Repaired | Binary PCM chunks arriving while `await sarvam_session.connect()` was in flight were dropped (`active is None`). | Added `pre_connect_audio` buffer flushed immediately after `sarvam_session.start_speech()`, plus `capture_stopped` chunk/byte logging. | High |
| `frontend/src/pages/ConsultationPage.tsx` | Repaired | `stopHold()` ignored early release during `PERMISSION_REQUESTED`; `WS` close mid-turn left UI stuck in `FINALIZING`; `KEY NOT SET` flashed during backend cold start; first-time mic permission prompt hijacked hold gesture. | Added `holdReleasedEarlyRef`, WS-close error recovery, `CONNECTING...` initial state, `needsPermissionPrompt` pre-grant, and global `window` `mouseup` listener. | High |
| `frontend/src/hooks/useAudioRecorder.ts` | Repaired | `processor.connect(ctx.destination)` routed raw mic audio to speakers; `AudioContext` created after `await getUserMedia` could lose user gesture; `GainNode` not held in ref. | Created/resumed `AudioContext` synchronously before `getUserMedia`, routed through `0`-gain `GainNode` stored in `gainRef`. | High |
| `backend/app/clinical/prompts.py` & `groq_provider.py` | Verified | Strict JSON schema (`openai/gpt-oss-20b`), null preservation, and prompt-injection guards in place. | Verified live (`2.94s` extraction) and mocked (`pytest`). | Medium |
| `frontend/src/components/` & `index.css` | Verified | Wispr Flow editorial palette (`#FAF9F5`, `#1A1A1A`, `#034F46`, `EB Garamond` + `Figtree`), 4 clinical cards, `AMBER_REVIEW` flags, and `.no-print` / `.print-sheet` isolation. | Verified via 17 Vitest tests + Chromium Playwright visual inspection. | Low |
