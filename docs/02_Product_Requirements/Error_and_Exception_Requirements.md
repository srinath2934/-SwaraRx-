# Error and Exception Requirements

- **Document ID:** SWR-ERR-001
- **Status:** PROPOSED — exact codes/messages require interface approval

## 1. General handling principles

1. Fail visibly rather than pretending success.
2. Preserve existing doctor-entered or doctor-corrected content on recoverable failure.
3. Do not expose credentials, stack traces, provider secrets or sensitive payloads in UI/logs.
4. Separate user-action errors, browser errors, app transport errors, provider errors, model-output errors and clinical review conditions.
5. Error messages should explain what the user can do next without exposing internal implementation detail.
6. The UI must not automatically fall back to synthetic demo data after a live error.

## 2. Required exception scenarios

| ID | Condition | System response | Data integrity rule |
|---|---|---|---|
| SWR-ERR-001 | Microphone permission denied | Explain permission issue and how to retry | No recording state or transcript is created |
| SWR-ERR-002 | No microphone device | Show microphone unavailable message | Existing draft preserved |
| SWR-ERR-003 | User stops before meaningful audio | Show no speech captured/retry state | No empty clinical draft |
| SWR-ERR-004 | Audio format unsupported | Show unsupported capture format | Do not relabel audio metadata |
| SWR-ERR-005 | Application WebSocket unavailable | Show connection error and retry option | Do not mark dictation complete |
| SWR-ERR-006 | Sarvam authentication failure | Report live provider unavailable/key/config issue | No fake transcript |
| SWR-ERR-007 | Sarvam rate limit/overload | Show temporary provider error and retry guidance | Preserve current draft |
| SWR-ERR-008 | Sarvam timeout/disconnect | Mark turn incomplete unless final is confirmed | Partial text remains provisional |
| SWR-ERR-009 | Partial event arrives after final | Ignore/handle according to event sequence; final remains authoritative | Do not regress final transcript |
| SWR-ERR-010 | Empty final transcript | Ask doctor to retry or enter note manually | Do not invoke extraction on empty string |
| SWR-ERR-011 | Groq authentication/provider error | Show extraction unavailable | Keep final transcript and prior draft |
| SWR-ERR-012 | Groq malformed response | Reject response; show retry/manual review | Do not render as validated draft |
| SWR-ERR-013 | Groq schema-conforming but clinically unsupported content | Flag/reject using evidence/consistency checks where available; doctor review | Schema validity is not clinical validity |
| SWR-ERR-014 | Medicine candidate cannot be resolved | Show uncertain field; no automatic choice | Do not invent candidate list |
| SWR-ERR-015 | Correction target ambiguous | Ask clarification | Apply no patch |
| SWR-ERR-016 | Correction patch affects unrelated field | Reject patch and record safe diagnostic event | Current draft unchanged |
| SWR-ERR-017 | Manual value fails schema/type validation | Show field error | Preserve last valid value |
| SWR-ERR-018 | Session expired/unknown | Explain session unavailable | Do not associate new data with another session |
| SWR-ERR-019 | Backend restarts | New app session; disclose prior in-memory draft may be lost | No false recovery claim |
| SWR-ERR-020 | Print cancelled/fails | Show print cancelled/failed | Confirmed snapshot remains unchanged |
| SWR-ERR-021 | API key absent | Main screen loads; live feature shows key not set | Demo requires explicit user action |
| SWR-ERR-022 | Demo fixture cannot load | Show demo unavailable | Do not fabricate sample data |

## 3. Retry policy

Retry should be offered only for errors that are potentially transient. Exact retry count, delay, timeout and exponential backoff are not specified by the source and must be decided after reviewing provider limits and UX. Do not retry non-idempotent operations blindly. Audio retries should be initiated by doctor action unless an approved provider protocol requires a controlled reconnect. Existing draft state must be isolated from the new attempt.

## 4. Error object requirements

The application-level error contract should ultimately contain a stable internal code, safe user message, retryable boolean, operation/session correlation identifier and optional field pointer. It must not include API keys, full provider payloads, transcripts or clinical details in logs by default. Exact JSON property names and HTTP/WebSocket transport are defined only after API contract approval.

## 5. Logging

Log operational metadata such as error category, component, timestamp, request/session correlation and provider response class where safe. Do not log raw audio, transcript, full clinical document, patient identifier or secret. Redaction rules must be tested.
