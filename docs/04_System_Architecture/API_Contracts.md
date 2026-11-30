# Application HTTP API Contracts

- **Document ID:** SWR-API-001
- **Contract Version:** `v1` (`1.0.0-rc1`)
- **Status:** APPROVED — owner-approved prototype baseline (30 November 2026)
- **Related Documents:** `WebSocket_Protocol.md` (`SWR-WS-001`), `Clinical_Document_Schema.md` (`SWR-DATA-001`), `Session_Lifecycle.md` (`SWR-ARCH-006`)

## 1. Purpose and Boundary

Defines the HTTP endpoints between the React frontend and the FastAPI backend modular monolith. External Sarvam/Groq provider traffic is strictly server-to-server inside `backend/app/providers/`.

## 2. Endpoint Inventory

| ID | Method | Path | Purpose | Status |
|---|---|---|---|---|
| SWR-API-001 | `GET` | `/api/health` | Process health and provider key configuration booleans (no secrets) | IN_REVIEW |
| SWR-API-002 | `POST` | `/api/consultation` | Create a fresh empty `LIVE` consultation session | IN_REVIEW |
| SWR-API-003 | `POST` | `/api/demo/consultation` | Create a fresh `DEMO` session from synthetic fixture deep-copy | IN_REVIEW |
| SWR-API-004 | `GET` | `/api/consultation/{session_id}/document` | Fetch current session state, draft, flags, and confirmed snapshot | IN_REVIEW |
| SWR-API-005 | `POST` | `/api/consultation/{session_id}/extract` | Run Groq extraction on the session's finalized transcript (REST fallback/testable path; WS auto-triggers on final turn) | IN_REVIEW |
| SWR-API-006 | `PATCH` | `/api/consultation/{session_id}/document` | Apply validated manual field edits and mark `DOCTOR_EDITED` provenance | IN_REVIEW |
| SWR-API-007 | `POST` | `/api/consultation/{session_id}/correction` | Apply a finalized voice-correction text against current draft (REST fallback/testable path) | IN_REVIEW |
| SWR-API-008 | `POST` | `/api/consultation/{session_id}/confirm` | Validate blocking/amber review flags and freeze `confirmed_snapshot` | IN_REVIEW |
| SWR-API-009 | `PATCH` | `/api/consultation/{session_id}/flags/{flag_id}` | Explicitly acknowledge an `AMBER_REVIEW` flag during doctor review | IN_REVIEW |

## 3. Common Envelope & Security Rules

All JSON responses use `application/json` and return this envelope:

```json
{
  "request_id": "req-9f2c...",
  "status": "success",
  "data": {},
  "error": null
}
```

Error envelope:

```json
{
  "request_id": "req-9f2c...",
  "status": "error",
  "data": null,
  "error": {
    "code": "PROVIDER_UNCONFIGURED",
    "message": "Sarvam API key is not configured on the backend.",
    "retryable": false
  }
}
```

Rules:
- Never expose `SARVAM_API_KEY`, `GROQ_API_KEY`, raw third-party payloads, stack traces, or patient content in error objects or default logs.
- `session_id` is an opaque UUIDv4 correlation ID, not an auth token.
- CORS defaults to configurable local origins (`CORS_ORIGINS`, default `http://localhost:5173,http://localhost:3000`).

## 4. Detailed Endpoint Contracts

### 4.1 `GET /api/health`
- **200 OK** (even when API keys are absent — keyless startup requirement `SWR-FR-001`):
```json
{
  "request_id": "...",
  "status": "success",
  "data": {
    "service": "swararx-backend",
    "process_status": "ok",
    "providers": {
      "sarvam_configured": false,
      "groq_configured": false,
      "sarvam_model": "dictate-v1",
      "groq_model": "openai/gpt-oss-20b"
    },
    "storage": "in_memory"
  },
  "error": null
}
```

### 4.2 `POST /api/consultation`
- Creates a new empty `LIVE` session (`status: 201 Created`).
- **Response `data`:** `SessionDocumentState` (per `Clinical_Document_Schema.md` §4) with `mode: "LIVE"`, `document_status: "EMPTY"`.

### 4.3 `POST /api/demo/consultation`
- Deep-copies `backend/app/demo/sample_consultation.json` into a fresh in-memory session (`status: 201 Created`).
- **Response `data`:** `SessionDocumentState` with `mode: "DEMO"`, `document_status: "REVIEW_REQUIRED"`, and `is_demo: true`. Editing or confirming never mutates the source fixture.

### 4.4 `GET /api/consultation/{session_id}/document`
- **200 OK:** Returns full `SessionDocumentState`.
- **404 Not Found:** `SESSION_NOT_FOUND` (e.g., expired or backend restarted).

### 4.5 `POST /api/consultation/{session_id}/extract`
- **Request body:**
```json
{
  "final_transcript": "Patient Ramesh, 45 male, fever since 3 days. Tab Dolo 650 mg SOS for fever.",
  "utterance_idx": 0
}
```
  (If omitted, backend uses the latest unextracted finalized transcript stored in the session; rejects if only partial text exists.)
- **200 OK:** Updated `SessionDocumentState` with `clinical_data`, `review_flags`, and `field_provenance`.
- **400 / 409 / 422 / 503:** `EMPTY_TRANSCRIPT`, `EXTRACTION_IN_PROGRESS`, `PROVIDER_UNCONFIGURED`, `PROVIDER_UNAVAILABLE`, `SCHEMA_VALIDATION_FAILED`.

### 4.6 `PATCH /api/consultation/{session_id}/document`
- Applies explicit manual doctor edits without modifying unrelated fields.
- **Request body:**
```json
{
  "edits": [
    {
      "path": "prescription[rx-1].duration",
      "value": "5 days"
    }
  ],
  "add_prescription_item": null,
  "remove_prescription_item_id": null
}
```
- **Behaviour:**
  - Validates target paths and field types via Pydantic.
  - Sets `field_provenance[path] = "DOCTOR_EDITED"`.
  - Marks matching `review_flags` on that field as `RESOLVED_BY_EDIT`.
  - If `document_status == "CONFIRMED"`, sets `document_status = "MODIFIED_AFTER_CONFIRMATION"` and flags `confirmed_snapshot_stale = true`.
- **200 OK:** Updated `SessionDocumentState`.

### 4.7 `POST /api/consultation/{session_id}/correction`
- **Request body:**
```json
{
  "correction_text": "Change Dolo 650 duration to 3 days",
  "attempt_id": "att-corr-1"
}
```
- **200 OK (`data`):**
```json
{
  "patch_status": "APPLIED",
  "clarification_question": null,
  "candidate_matches": [],
  "applied_operations": [...],
  "session": { "...": "SessionDocumentState" }
}
```
  If ambiguous (`CLARIFICATION_REQUIRED`) or out-of-scope (`REJECTED_OUT_OF_SCOPE`), `session` remains **unmodified**.

### 4.8 `PATCH /api/consultation/{session_id}/flags/{flag_id}`
- **Request body:** `{ "resolution": "ACKNOWLEDGED" }`
- Marks an `AMBER_REVIEW` flag acknowledged by the doctor (`BLOCKING` flags cannot be acknowledged; they must be resolved by edit/clarification).

### 4.9 `POST /api/consultation/{session_id}/confirm`
- **Request body:** `{ "acknowledge_amber_warnings": true }`
- **Validation:**
  - Rejects (`409 Conflict`, code `EMPTY_DOCUMENT`) if no clinical data exists.
  - Rejects (`409 Conflict`, code `BLOCKING_FLAGS_OPEN`) if any `blocking: true` flag is `OPEN`.
  - Rejects (`409 Conflict`, code `AMBER_WARNINGS_UNACKNOWLEDGED`) if open `AMBER_REVIEW` flags exist and `acknowledge_amber_warnings` is `false`.
- **200 OK:** Freezes `confirmed_snapshot` and returns updated `SessionDocumentState` (`document_status: "CONFIRMED"`).

## 5. Stable Error Codes

`INVALID_SESSION_ID`, `SESSION_NOT_FOUND`, `INVALID_PAYLOAD`, `INVALID_STATE_TRANSITION`, `PROVIDER_UNCONFIGURED`, `PROVIDER_UNAVAILABLE`, `PROVIDER_TIMEOUT`, `PROVIDER_RATE_LIMITED`, `EMPTY_TRANSCRIPT`, `SCHEMA_VALIDATION_FAILED`, `AMBIGUOUS_CORRECTION`, `OUT_OF_SCOPE_REQUEST`, `BLOCKING_FLAGS_OPEN`, `AMBER_WARNINGS_UNACKNOWLEDGED`, `EMPTY_DOCUMENT`, `INTERNAL_ERROR`.
