# System Architecture Baseline

- **Document ID:** SWR-ARCH-001
- **Status:** OWNER BASELINE — reproduced and clarified from supplied architecture

## 1. Architecture decision

SwaraRx uses one React frontend and one modular FastAPI backend. The backend integrates with external Sarvam and Groq APIs. Modules are separated in source code for maintainability but run as one deployable backend application. The prototype is not a microservices system.

## 2. Architecture context

```text
Doctor
  │ microphone / UI interaction
  ▼
React + Vite + TypeScript
  │ application WebSocket / HTTPS
  ▼
FastAPI modular monolith
  ├── API / WebSocket handlers
  ├── audio handling / conversion
  ├── in-memory session manager
  ├── Sarvam provider adapter ──────► Sarvam Dictate
  ├── Groq provider adapter ─────────► Groq LLM
  ├── clinical extraction / correction
  ├── Pydantic schemas and deterministic checks
  └── demo fixture endpoint
  │
  ▼
Four clinical review cards → doctor edit/review/confirm → print
```

## 3. Technology decisions

| Layer | Technology | Role |
|---|---|---|
| Frontend | React | UI components and state |
| Build tool | Vite | Dev server and production build |
| Frontend language | TypeScript | Typed UI/service contracts |
| Audio capture | Browser Media APIs | Microphone access/capture |
| Audio processing | Web Audio API / AudioWorklet if needed | Capture, metering and actual resampling if required |
| Backend | Python + FastAPI | Application API and orchestration |
| Realtime | WebSocket | Audio/event stream between browser and backend |
| Request/response | HTTPS | Health, demo and non-stream actions |
| Speech recognition | Sarvam Dictate | Speech-to-text |
| LLM | Groq | Clinical extraction and correction interpretation |
| Validation | Pydantic | Typed/schema validation |
| State | In-memory session manager | Temporary consultation state |
| Packaging | Docker | Container build |
| Local orchestration | Docker Compose | Frontend + backend startup |

## 4. Runtime boundaries

- Frontend and backend are the only application containers required by current architecture.
- Sarvam and Groq are external managed provider APIs; they are not Docker services in this repository.
- No database container is included.
- `ai_engine/`, if present, is a source package, not an independently deployed service.

## 5. Main module responsibilities

### Frontend
Microphone permission/capture, push-to-talk and Spacebar, waveform/state indication, partial and final transcript view, four cards, manual edit, voice correction action, review flags, confirmation and print.

### API layer
Health and demo HTTP routes; application WebSocket lifecycle; request/message validation; conversion between transport events and domain operations.

### Audio module
Receive browser audio, validate metadata, convert only when required, relay to Sarvam adapter, manage stop/end semantics and preserve operation status.

### Session module
Own session ID, transcript stages, draft, doctor edits, warnings, confirmation snapshot and lifecycle. No persistence beyond process memory.

### Provider adapters
Isolate credentials, SDK/protocol details, error normalization, model selection and provider-specific request/event schemas.

### Clinical module
Prepare extraction request from final transcript; process correction request using current draft plus finalized correction text; enforce extract-only instruction and produce candidate structured output.

### Validation module
Pydantic schema validation, deterministic checks for missing/invalid values, review flags and state-transition guards. It does not provide clinical verification.

### Demo module
Load a synthetic sample fixture explicitly, copy it into a fresh session, label the mode as demo, and return the same schema expected by live processing.

## 6. Trust boundaries

1. Browser to backend: user-controlled client and untrusted audio/messages.
2. Backend to Sarvam: external provider boundary; credentials remain backend-only.
3. Backend to Groq: external model boundary; transcript and draft are sensitive content.
4. Provider output to clinical document: untrusted output requiring schema and safety checks.
5. Confirmed document to print: doctor-approved snapshot boundary.

## 7. Architecture constraints

No microservices, no database, no external EMR integration, no desktop cursor injection, no authentication, no billing and no production-scale infrastructure in current prototype. Any change requires owner approval and ADR.

## 8. Architecture limitations

In-memory state is lost on backend restart and is not shared between workers. Provider latency and availability depend on external services. Keyless startup does not mean live ASR works without credentials. Demo fixture proves UI flow only, not live ASR or clinical accuracy. The architecture is a prototype baseline, not a production safety or availability claim.
