# High-Level Design (HLD)

- **Document ID:** SWR-HLD-001
- **Status:** PROPOSED — technical-owner review required

## 1. Design purpose

Describe the major components and runtime relationships needed to implement the approved modular-monolith architecture. Detailed request/response and WebSocket wire formats are specified separately and remain blocked until reviewed.

## 2. Deployment view

```text
Docker Compose
├── frontend container
│   └── React/Vite application served on configured host port
└── backend container
    └── FastAPI application
        ├── HTTP routes
        ├── WebSocket route
        ├── audio/session/provider/clinical/validation modules
        └── synthetic demo fixture

External dependencies (not Compose services):
├── Sarvam Dictate API
└── Groq API
```

Compose service names, exact ports, health checks, proxy settings and container users are implementation/configuration details to be finalized in the deployment document. The exposed port must render the actual application UI, not a default server page.

## 3. Logical component design

| Component | Input | Output | Responsibility | Must not do |
|---|---|---|---|---|
| Consultation UI | User actions, backend events | Audio/control messages, edit/confirm actions | User interaction | Hold provider secret or call provider directly |
| Audio capture | Microphone stream | Audio frames and metadata | Capture audio | Claim capture succeeded without permission/device |
| App WebSocket handler | Browser messages | Backend domain commands/events | Realtime app transport | Contain business logic for clinical extraction |
| Audio service | Audio frames/config | Provider audio frames | Validate/convert/relay audio | Relabel sample rate without resampling |
| Session manager | Session commands and domain state | Session snapshots | Isolate current consultation state | Persist to database |
| Sarvam adapter | Audio/session config | Partial/final transcript events | Speech recognition | Send keys to frontend |
| Groq adapter | Final transcript or correction context | Structured extraction/patch candidate | LLM interaction | Diagnose or prescribe |
| Clinical service | Final transcript/current draft | Draft or patch candidate | Orchestrate prompt and extraction | Treat model output as trusted |
| Validation service | Candidate JSON/patch | Validated structure and review flags | Validate shape and deterministic checks | Claim clinical correctness |
| Demo service | User demo action | Fresh synthetic session | Keyless demonstration | Pretend fixture came from microphone |
| Print component | Confirmed snapshot | Print page | Format confirmed data | Print unconfirmed draft as confirmed |

## 4. Main synchronous/asynchronous path

The doctor action is synchronous from the UI perspective, but audio and ASR events arrive asynchronously. The backend must correlate messages using session and utterance identifiers. Final transcript processing may invoke Groq and wait for a response. UI progress states must reflect actual operation stage rather than inferred success.

## 5. Data ownership

The session manager owns current session state. Provider adapters own external API protocol objects but must return normalized domain events. Clinical services own extraction and correction orchestration. Validation owns schema and deterministic checks. Frontend owns view state but not the authoritative backend clinical document. A final confirmed snapshot must be returned or acknowledged by backend before the frontend treats it as confirmed.

## 6. Interface inventory

- Browser ↔ FastAPI: application WebSocket for audio and transcription/session events.
- Browser ↔ FastAPI: HTTPS for health, demo, extraction/correction/edit/confirm operations where selected.
- FastAPI ↔ Sarvam: provider WebSocket or official SDK implementing current Dictate protocol.
- FastAPI ↔ Groq: HTTPS API using selected model and structured-output mode where supported.

Exact routes, payloads, event names, timeout policies and schema are in separate interface contracts and are not approved merely by this diagram.

## 7. Security and privacy architecture

Browser does not receive provider API keys. Provider calls occur from backend. Avoid raw audio or clinical text logs. Use synthetic fixtures. Real-patient processing remains blocked pending consent/privacy/provider-term assessment. Current prototype has no authentication; therefore it must not be represented as a public production service for real patient data.

## 8. Architecture verification

- Inspect Compose file for exactly the frontend/backend app services unless an approved change exists.
- Verify no database/microservice is introduced.
- Verify provider calls originate from backend.
- Verify external outputs are schema validated.
- Verify the same session cannot receive another session's transcript/draft.
- Verify keyless startup and explicit demo path.
