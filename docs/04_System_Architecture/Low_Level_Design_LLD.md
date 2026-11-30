# Low-Level Design (LLD) — Module Responsibilities

- **Document ID:** SWR-LLD-001
- **Status:** PROPOSED — adapt to repository implementation after approval

## 1. Backend package proposal

```text
backend/app/
├── main.py                 # FastAPI application creation and lifecycle
├── api/
│   ├── routes.py           # HTTP route registration
│   ├── websocket.py        # Browser WebSocket connection handler
│   └── dependencies.py     # Dependency wiring/config access
├── audio/
│   ├── audio_handler.py    # Browser audio message validation and relay orchestration
│   └── audio_converter.py  # Actual conversion/resampling if required
├── session/
│   ├── models.py           # Session state/domain models
│   └── session_manager.py  # In-memory session lifecycle and isolation
├── providers/
│   ├── sarvam_provider.py  # Sarvam Dictate transport and event normalization
│   └── groq_provider.py    # Groq extraction/correction calls
├── clinical/
│   ├── extractor.py        # Final-transcript extraction orchestration
│   ├── correction_handler.py # Targeted patch workflow
│   └── prompts.py          # Versioned prompt templates
├── validation/
│   ├── schemas.py          # Pydantic domain schema
│   └── clinical_checks.py  # Deterministic review checks
├── demo/
│   └── sample_consultation.json # Synthetic fixture
└── config/
    └── settings.py         # Environment and optional provider config
```

This is a module proposal consistent with the architecture. The exact folder placement may change without changing deployment topology.

## 2. Domain state model

A consultation session needs, at minimum, identifiers and separate state for:

- Session ID and created/updated timestamps (format/timezone TBD).
- Capture attempt status.
- Provider utterance index or equivalent correlation ID.
- Partial transcript per turn.
- Final transcript per turn and ordered finalized transcript.
- Structured extraction draft.
- Doctor-corrected draft.
- Field-level review flags.
- Confirmation status and confirmed snapshot.
- Demo/live mode marker.

Do not use one `transcript` variable to represent partial, final, correction and confirmed content. Do not store provider secret or raw audio unnecessarily in session state.

## 3. Module call responsibilities

### `audio_handler`
Receives audio/control input, validates message type, sequence and metadata, routes only accepted audio to the Sarvam adapter, handles stop/end semantics and normalizes audio-related errors.

### `session_manager`
Creates a fresh isolated session; returns a session by its ID; applies state transitions under defined guards; rejects unknown/expired session IDs; creates a deep copy for demo fixture use; and clears state according to an approved expiry policy. Expiry duration remains TBD.

### `sarvam_provider`
Owns provider credential access, WebSocket connection, session configuration, audio message format, keepalive, end-of-turn/session controls, event parsing and normalized error handling. Must not expose raw provider SDK types to frontend.

### `groq_provider`
Owns Groq credential access, chosen model configuration, extraction/correction request and response parsing. Model ID and strict structured-output support must be verified before a specific mode is configured.

### `extractor`
Accepts a finalized transcript only. Creates a versioned extraction request. Applies an extract-only instruction. Returns candidate schema data with field provenance where supported. Does not run for partial events.

### `correction_handler`
Accepts current draft and finalized correction text. Identifies targeted patch candidate. Validates patch path and operation. Refuses ambiguous targets and attempts to add unsupported facts. Applies patch to a copy and checks collateral changes before commit.

### `clinical_checks`
Performs deterministic checks that can be defined without pretending to be a clinician. Examples: missing required shape, malformed numeric/enum fields, missing medicine field values, unresolved ambiguity flags, or unsupported patch path. Checks must not infer a clinical answer.

### `schemas`
Defines Pydantic types for transcript event, clinical draft, medicine item, review flag, correction patch, confirmation snapshot, demo fixture and safe API response. Exact canonical properties and nullability remain subject to schema approval.

## 4. Frontend component proposal

```text
frontend/src/
├── components/
│   ├── SpeakButton.tsx
│   ├── Waveform.tsx
│   ├── TranscriptPreview.tsx
│   ├── PatientSummaryCard.tsx
│   ├── SymptomsCard.tsx
│   ├── PrescriptionCard.tsx
│   ├── FollowUpCard.tsx
│   ├── ReviewWarning.tsx
│   └── ConfirmPrintActions.tsx
├── pages/ConsultationPage.tsx
├── hooks/useAudioRecorder.ts
├── services/consultationApi.ts
├── services/consultationSocket.ts
├── types/consultation.ts
└── App.tsx
```

## 5. Error boundaries

Provider-specific exceptions are normalized in adapters. Application services receive typed domain failures, not vendor exception objects. Frontend receives safe error codes/messages. Never return credentials, stack traces or full sensitive provider payloads to the browser.

## 6. Dependency direction

`api → application services → domain/session/validation → provider interfaces`. Provider modules must not call UI code. UI must not import provider SDKs. Validation must not depend on model provider network calls. Demo data must use the canonical schema, not a second UI-only format.

## 7. Test seams

Inject/mock provider adapters, session manager, clock and configuration. Use deterministic fake Sarvam events and Groq responses for unit/integration tests. Keep live provider integration tests separate and credential-dependent. Do not make ordinary CI tests call paid APIs.
