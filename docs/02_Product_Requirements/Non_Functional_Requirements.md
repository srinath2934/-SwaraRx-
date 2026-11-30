# Non-Functional Requirements Specification

- **Document ID:** SWR-NFR-001
- **Status:** PROPOSED — targets require owner approval and test conditions

## 1. Purpose

Define quality attributes for the prototype. The source specifies keyless startup, Docker Compose, voice-first interaction, clinical safety and provider dependencies. It does not supply many numeric performance or reliability targets. This document identifies what must be measured without inventing unsupported pass/fail thresholds.

## 2. Performance and responsiveness

| ID | Requirement | Measurement method | Target/status |
|---|---|---|---|
| SWR-NFR-001 | The UI shall provide immediate visible acknowledgement when the doctor activates dictation. | Measure activation-to-recording-indicator delay in browser test. | Numeric threshold TBD |
| SWR-NFR-002 | The UI shall render partial transcript updates as they arrive from backend. | Timestamp provider event receipt and UI render. | Target TBD; provider/network latency dependent |
| SWR-NFR-003 | The system shall measure time from recording end to final transcript, extraction completion and reviewable draft. | Instrument stage timestamps with session correlation ID. | Target TBD |
| SWR-NFR-004 | The system shall measure provider latency separately from application processing latency. | Backend timing instrumentation. | Required metric; numeric targets TBD |
| SWR-NFR-005 | The print view shall be generated from the confirmed snapshot without changing field content. | Compare pre-print confirmed object to rendered print values. | Exact equality for included fields |

No claim such as “200 ms end-to-end” may be made unless measured under a defined workload and environment. The source architecture does not establish such a target.

## 3. Accuracy and quality

| ID | Requirement | Measurement method | Target/status |
|---|---|---|---|
| SWR-NFR-010 | Speech recognition quality shall be evaluated on an approved representative corpus. | WER/CER by language and condition. | Corpus and target TBD |
| SWR-NFR-011 | Medicine-name exactness shall be measured separately from general WER. | Exact match and critical substitution analysis. | Target TBD |
| SWR-NFR-012 | Dose, frequency and duration extraction shall be evaluated as separate critical fields. | Field-level exact match and omission/commission rates. | Target TBD; clinical reviewer approval required |
| SWR-NFR-013 | No unsupported clinical value shall be introduced. | Adversarial and omission-focused test cases. | Zero tolerated in acceptance test set; test corpus approval required |
| SWR-NFR-014 | Correction success shall be measured for targeted and ambiguous correction examples. | Target-field accuracy and collateral-change rate. | Target TBD; collateral field mutation must be zero in approved test set |

## 4. Reliability and recoverability

- Provider failure must be reported as failure, not successful transcription.
- Retry must preserve existing draft and doctor edits.
- Invalid JSON or schema mismatch must not become a document draft presented as valid.
- WebSocket disconnect must not create a false completed state.
- In-memory session loss on backend restart is an acknowledged prototype limitation.
- Exact timeout, retry count, reconnect policy and session expiry values remain TBD pending provider contracts and owner approval.

## 5. Compatibility

The app is a web prototype intended for desktop browser use based on the source context. Exact browsers, versions, operating systems, viewport sizes, microphone devices and audio input formats are not specified. Create and approve a support matrix before declaring compatibility. Do not promise mobile or all-browser support without tests.

## 6. Security

- Provider keys remain server-side.
- `.env` is never committed; `.env.example` contains placeholders.
- No raw audio, transcript, clinical document or credential is logged by default.
- Provider responses are validated before rendering or further processing.
- WebSocket session IDs must not be treated as a substitute for robust authorization in a public production service. Authentication is out of scope for this prototype; exposure risks must be documented.
- Do not claim the unauthenticated prototype is suitable for public processing of real patient data.

## 7. Privacy

The current prototype has no permanent database and should use synthetic data. Audio and text may be sent to external providers during live processing. Exact consent, notice, retention, provider training-use, processing region, deletion and subprocessor conditions are unresolved. Real-patient use is blocked until these are reviewed and approved.

## 8. Usability and accessibility

- Recording status must not rely on colour alone; provide text/icon/state.
- Provisional transcript must be distinguishable from final transcript.
- Four cards must have clear headings and field labels.
- Medication warnings must be adjacent to the affected medicine/dosage field.
- Spacebar must not interfere with normal text editing, button activation or browser controls.
- Readback is off by default.
- Keyboard navigation and focus order should be tested for the core workflow; formal accessibility conformance target is TBD.

## 9. Maintainability and deployability

- Provider integrations must be isolated behind adapters.
- Frontend and backend code must have separate dependency manifests where appropriate.
- Docker Compose must define a reproducible local startup.
- Keyless startup and demo are mandatory.
- Configuration names and required/optional status must be documented in `.env.example` and environment docs.
- Dependency versions must be pinned or bounded intentionally and recorded.

## 10. Numeric target approval

Before the NFR baseline is approved, product/technical owners must define measurable values for latency, maximum recording duration, allowed provider timeouts, session expiry, concurrent sessions (if any), supported browser versions, audio limits and quality targets. These values are not present in the original source package.
