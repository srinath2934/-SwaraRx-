# Test Evidence and Defect Log

- **Document ID:** SWR-QA-004
- **Status:** UPDATED — Prototype verification evidence recorded

## 1. Test evidence register

| Evidence ID | Test ID | Build/commit | Date | Environment | Result | Evidence path | Reviewer |
|---|---|---|---|---|---|---|---|
| EV-001 | Backend unit & WS/API suite (`pytest -v`) | `03d41f0` | 2026-11-30 | Local Python 3.12.6 (mocked Sarvam/Groq) | **PASS** (32 passed in 0.54s) | `backend/tests/` | Automated |
| EV-002 | Frontend unit & safety suite (`vitest run`) | `03d41f0` + Wispr UI | 2026-11-30 | Local Node 24.22.3 / jsdom | **PASS** (17 passed across 3 files) | `frontend/src/__tests__/` | Automated |
| EV-003 | Frontend production build (`tsc -b && vite build`) | `03d41f0` + Wispr UI | 2026-11-30 | Local Node 24.22.3 | **PASS** (0 TS errors, `dist/` built) | `frontend/dist/` | Automated |
| EV-004 | Docker Compose E2E (`docker compose up -d`) | `03d41f0` | 2026-11-30 | Local Docker 29.2.1 | **PASS** (`GET /api/health` 200 OK) | `docker-compose.yml` | Automated |

Do not record `PASS` until test ran and output/evidence is available. `BLOCKED` means test cannot be run due to a missing decision/dependency. `NOT RUN` is not pass or fail.

## 2. Defect severity proposal

- **Critical:** Could cause wrong medication/dosage/clinical meaning, cross-session disclosure, secret exposure, or confirmed output from unreviewed data.
- **High:** Breaks core dictation/extraction/correction/confirmation flow or keyless startup.
- **Medium:** Affects a non-critical field, usability or recovery path without changing clinical meaning.
- **Low:** Cosmetic/documentation issue with no functional effect.

A qualified clinical reviewer should confirm safety severity definitions.

## 3. Defect record fields

Defect ID; title; severity; affected requirement/test ID; environment/build; steps to reproduce; expected result; actual result; impact; reproducibility; logs/evidence with sensitive information removed; owner; status; fix commit; regression test; reviewer/closure date.

## 4. Defect template

```text
Defect ID:
Title:
Severity:
Requirement/Test ID:
Build/Commit:
Environment:
Preconditions:
Steps to reproduce:
Expected result:
Actual result:
Clinical/privacy/security impact:
Evidence path (redacted):
Owner:
Status:
Fix commit:
Regression test:
Closure reviewer/date:
```

## 5. Recorded Defects

```text
Defect ID: DEF-001
Title: Sarvam Dictate v2 WebSocket rejects `channels=1` query parameter
Severity: High
Requirement/Test ID: SWR-WS-001 / backend/tests/test_audio_and_sarvam.py
Build/Commit: Pre-03d41f0
Environment: Live Sarvam wss://api.sarvam.ai/v2/dictate/ws
Preconditions: SARVAM_API_KEY configured
Steps to reproduce: Connect to Sarvam Dictate v2 WS with `channels=1` query param
Expected result: WebSocket handshake succeeds (101 Switching Protocols)
Actual result: HTTP 400 "Unknown query parameter channels."
Clinical/privacy/security impact: Blocks live voice dictation; no patient data exposed
Evidence path (redacted): backend/app/providers/sarvam_provider.py
Owner: Backend
Status: CLOSED
Fix commit: 03d41f0 (removed `channels` from `_build_url()` and updated `WebSocket_Protocol.md` §4)
Regression test: backend/tests/test_audio_and_sarvam.py
Closure reviewer/date: 2026-11-30
```

```text
Defect ID: DEF-002
Title: Render Python default 3.14 fails building pydantic-core==2.27.1 from source
Severity: High
Requirement/Test ID: Deployment / Render Web Service
Build/Commit: 03d41f0
Environment: Render Python native runtime (default Python 3.14)
Preconditions: Deploy `backend/requirements.txt` without `PYTHON_VERSION`
Steps to reproduce: Deploy Python service on Render without `PYTHON_VERSION`
Expected result: `pip install -r requirements.txt` installs prebuilt wheels
Actual result: maturin fails compiling `pydantic-core` on read-only cargo cache
Clinical/privacy/security impact: None (build-time only)
Evidence path (redacted): render.yaml
Owner: Infra
Status: CLOSED
Fix commit: Set `PYTHON_VERSION=3.12.7` in Render env & `render.yaml`
Regression test: Render deploy dep-dc6kubs9v7es73di1lkg
Closure reviewer/date: 2026-11-30
```
