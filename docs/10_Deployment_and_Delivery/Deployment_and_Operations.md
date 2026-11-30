# Deployment and Operations Guide

- **Document ID:** SWR-DEP-001
- **Status:** PROPOSED — final values must match actual repository implementation

## 1. Deployment objective

Run the SwaraRx web prototype through Docker Compose with a frontend and one FastAPI backend. External Sarvam and Groq services remain provider dependencies. No database container is included.

## 2. Required deployment topology

```text
Host machine
└── Docker Compose
    ├── frontend container (React/Vite build and serving layer)
    └── backend container (FastAPI modular monolith)

External APIs (not containers):
    ├── Sarvam Dictate
    └── Groq
```

Exact service names, ports, image tags and server command must be transcribed from the real Compose/Docker files after implementation. This document does not invent them.

## 3. Configuration

Provider keys are optional for application startup and required only for live AI processing. Keep them in backend environment variables. `.env.example` lists actual variable names with placeholders. `.env` must be ignored and never committed. Do not pass secrets through Vite variables or embed them in frontend bundle.

## 4. Startup procedure

1. Clone the public repository.
2. Confirm Docker Engine and Docker Compose are installed.
3. Do not create `.env` for the keyless startup test.
4. Run `docker compose up --build`.
5. Wait for frontend/backend startup using actual health/output indicators.
6. Open the documented host port.
7. Confirm the SwaraRx main screen appears.
8. Confirm missing provider keys are reported without application crash.
9. Select the demo fixture explicitly to demonstrate the keyless review flow.

For live processing, supply valid Sarvam/Groq keys to backend environment according to the actual `.env.example`, restart/recreate services as required, and verify live status. Never put working key values in this guide.

## 5. Health and readiness

Backend process health is separate from external provider readiness. A missing optional key should not fail app startup. A health response must not reveal key values. Live provider readiness should be represented as configured/not configured or a safe availability state, not by making an unauthenticated call that costs money on every startup.

## 6. Shutdown and cleanup

Document the actual Compose shutdown command after implementation. Stop provider sessions and microphone capture when the user ends/cancels a consultation. In-memory session state disappears when backend process stops; this is an acknowledged prototype limitation. Do not claim persistent recovery.

## 7. Deployment security boundary

The current prototype does not include login/authentication. A publicly exposed app must use synthetic demo content only unless a separate approved access-control, privacy and clinical deployment design is implemented. Public GitHub and public demo requirements do not authorize real patient processing.

## 8. Rollback

For prototype rollback, return to the last known working Git commit/image and rerun clean startup and core smoke tests. Exact release tags and rollback scripts are TBD until implemented. Do not describe a rollback process as tested until a prior version has been restored in evidence.

## 9. Deployment verification

- Clean keyless startup passes.
- Actual UI, not default server page, appears on documented port.
- `.env.example` matches used variables.
- No real secrets in repository/history/image layers.
- Demo fixture is synthetic and visibly labelled.
- With keys configured, live Sarvam/Groq path is separately tested.
- Another person clones and runs the repository.
