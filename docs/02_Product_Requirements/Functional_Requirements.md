# Functional Requirements Specification

- **Document ID:** SWR-FRS-001
- **Version:** 3.0
- **Status:** PROPOSED — approve with product/technical/clinical owners

Each requirement below describes observable behaviour. `TBD` fields must be resolved before implementation if they affect the feature contract. Requirements are proposed until approved.

## 1. Application startup and mode selection

| ID | Requirement | Priority | Acceptance criteria | Verification |
|---|---|---|---|---|
| SWR-FR-001 | The application shall start and render its main consultation screen when no `.env` file or provider API key is present. | MUST | Docker Compose starts; frontend loads; no startup crash due solely to missing provider key. | SWR-TEST-001 |
| SWR-FR-002 | The application shall display a clear unavailable/key-not-set status when live processing is requested without required provider credentials. | MUST | User sees which live capability is unavailable; no fake transcript is shown. | SWR-TEST-002 |
| SWR-FR-003 | The application shall allow the user to load a synthetic demo consultation through an explicit user action. | MUST | Demo content is loaded only after selection and marked as demo. | SWR-TEST-003 |
| SWR-FR-004 | The application shall use the same approved clinical document schema for demo content and live extraction output. | MUST | UI renders both with identical field semantics; demo marker remains visible. | SWR-TEST-004 |
| SWR-FR-005 | The application shall not silently substitute demo data when a live provider request fails. | MUST | Provider failure remains an error; current draft is preserved. | SWR-TEST-005 |

## 2. Recording controls

| ID | Requirement | Priority | Acceptance criteria | Verification |
|---|---|---|---|---|
| SWR-FR-010 | The frontend shall provide a prominent push-to-talk control. | MUST | Control is visible on the consultation screen and can initiate capture. | SWR-TEST-010 |
| SWR-FR-011 | The frontend shall allow Spacebar to initiate/hold dictation when the page is in an eligible interaction state. | MUST | Shortcut works outside text-editing controls; it does not type spaces into a text field or fire while a modal/menu suppresses shortcuts. Exact press/hold semantics must match approved UX. | SWR-TEST-011 |
| SWR-FR-012 | The frontend shall request microphone permission when needed. | MUST | Permission state is handled; denied permission produces an explanatory error. | SWR-TEST-012 |
| SWR-FR-013 | The frontend shall visibly distinguish idle, requesting permission, recording, stopping, processing and error states. | MUST | A user can identify current state without relying on colour alone. | SWR-TEST-013 |
| SWR-FR-014 | The frontend shall display a live waveform or recording activity indicator while microphone capture is active. | MUST | Indicator responds to capture activity and stops when recording ends. | SWR-TEST-014 |
| SWR-FR-015 | The system shall support cancellation/stop of an active recording. | MUST | Capture stops; backend/provider turn is ended according to approved protocol; existing draft is not cleared. | SWR-TEST-015 |
| SWR-FR-016 | The system shall not use an always-on wake word for dictation. | MUST | Microphone capture occurs only after explicit user action. | Inspection/test |

## 3. Audio transmission and speech transcription

| ID | Requirement | Priority | Acceptance criteria | Verification |
|---|---|---|---|---|
| SWR-FR-020 | The frontend shall transmit captured audio to the FastAPI backend through the approved application WebSocket contract. | MUST | Backend receives ordered audio messages for the active session. | SWR-TEST-020 |
| SWR-FR-021 | The backend shall validate audio metadata/format against the configured Sarvam Dictate session. | MUST | Mismatched or unsupported audio is rejected with a clear error; it is not relabelled without conversion. | SWR-TEST-021 |
| SWR-FR-022 | The backend shall forward audio to Sarvam Dictate through a backend-held credential. | MUST | Provider key is not exposed to browser; adapter contract test passes. | SWR-TEST-022 |
| SWR-FR-023 | The frontend shall display Sarvam partial transcript events as provisional preview text only. | MUST | Preview is visually identified as provisional; no clinical extraction is triggered by partial events. | SWR-TEST-023 |
| SWR-FR-024 | The backend shall identify and store the finalized transcript separately from partial preview. | MUST | Final text replaces/settles the corresponding turn using provider turn identity; final text is not concatenated incorrectly with partials. | SWR-TEST-024 |
| SWR-FR-025 | The backend shall trigger clinical extraction only after a finalized transcript is available. | MUST | Groq is not called for partial-only text. | SWR-TEST-025 |
| SWR-FR-026 | The system shall preserve the current draft when an audio/transcription retry is required. | MUST | Existing fields and edits remain unchanged after failed/retried capture. | SWR-TEST-026 |
| SWR-FR-027 | The system shall report an empty or failed transcript as unsuccessful/needs retry, not as a successful blank clinical record. | MUST | No empty extraction success is shown. | SWR-TEST-027 |

## 4. Clinical extraction and card rendering

| ID | Requirement | Priority | Acceptance criteria | Verification |
|---|---|---|---|---|
| SWR-FR-030 | The backend shall send the finalized transcript to Groq for extraction into the approved clinical schema. | MUST | Request includes current prompt/schema version; response is associated with the correct session. | SWR-TEST-030 |
| SWR-FR-031 | Groq extraction shall include only clinical facts explicitly stated in the transcript. | MUST | Omitted fields remain null/not stated; no invented medicine/dose/diagnosis/finding. | SWR-TEST-031 |
| SWR-FR-032 | The backend shall validate Groq output against the approved Pydantic schema before returning it to the frontend. | MUST | Invalid type/shape/unknown fields are rejected or safely handled; raw invalid content is not rendered as a valid document. | SWR-TEST-032 |
| SWR-FR-033 | The application shall present the document in four cards: Patient Summary, Symptoms and Findings, Prescription, and Follow-up. | MUST | Four named sections are present for the applicable document; empty sections remain visibly empty/not stated rather than fabricated. | SWR-TEST-033 |
| SWR-FR-034 | The prescription card shall keep medicine name, strength, dose, route, frequency, duration and instructions as distinct fields where those fields are part of the approved schema. | MUST | One field is not copied into another; not-stated values remain missing. | SWR-TEST-034 |
| SWR-FR-035 | The application shall display review flags for content that is missing, ambiguous, malformed or marked uncertain by approved rules. | MUST | Each flag is associated with the affected field and a clear action. | SWR-TEST-035 |
| SWR-FR-036 | The system shall not present schema validation as proof of clinical correctness. | MUST | UI and documentation describe output as a draft requiring doctor review. | Inspection |

## 5. Voice and manual correction

| ID | Requirement | Priority | Acceptance criteria | Verification |
|---|---|---|---|---|
| SWR-FR-040 | The doctor shall be able to issue a voice correction for the current clinical draft. | MUST | Correction uses a separate capture/turn and is transcribed before interpretation. | SWR-TEST-040 |
| SWR-FR-041 | The backend shall send the current draft and finalized correction text to Groq for a targeted field patch. | MUST | The patch identifies intended field(s); no full-document replacement occurs by default. | SWR-TEST-041 |
| SWR-FR-042 | The backend shall validate a correction patch before applying it. | MUST | Invalid patches are rejected; current draft remains unchanged. | SWR-TEST-042 |
| SWR-FR-043 | The system shall apply only the field(s) explicitly targeted by an unambiguous correction. | MUST | Unrelated fields and doctor edits remain unchanged. | SWR-TEST-043 |
| SWR-FR-044 | The system shall ask for clarification or flag the correction when multiple targets or interpretations are plausible. | MUST | No field mutation occurs until clarified. | SWR-TEST-044 |
| SWR-FR-045 | The doctor shall be able to edit displayed fields manually. | MUST | Manual changes update the doctor-corrected draft state and are retained until intentionally changed. | SWR-TEST-045 |
| SWR-FR-046 | The system shall distinguish AI-generated fields from doctor-edited fields sufficiently to prevent accidental overwriting. | MUST | Subsequent processing does not silently overwrite manual changes. | SWR-TEST-046 |

## 6. Clinical uncertainty and review

| ID | Requirement | Priority | Acceptance criteria | Verification |
|---|---|---|---|---|
| SWR-FR-050 | The system shall never silently choose among ambiguous medicine names or dosages. | MUST | Ambiguous field remains unresolved and is highlighted for doctor action. | SWR-TEST-050 |
| SWR-FR-051 | The system shall show the top two possible medicine matches only when a verified candidate source and matching method are configured. | MUST | Candidates are traceable to approved catalogue/method; otherwise the UI states that a reliable match list is unavailable. | SWR-TEST-051 |
| SWR-FR-052 | The system shall apply the submitted `<85%` medicine/dosage warning threshold only if a provider confidence value with a defined meaning and approved calibration is available. | MUST | No confidence value is fabricated; unavailable confidence triggers manual-review behaviour. | SWR-TEST-052 |
| SWR-FR-053 | The system shall keep doctor confirmation mandatory before treating a document as final. | MUST | Print-as-confirmed is disabled until review and confirmation. | SWR-TEST-053 |
| SWR-FR-054 | The system shall create a confirmed snapshot from the doctor-reviewed content. | MUST | Printed content matches the exact confirmed snapshot. | SWR-TEST-054 |
| SWR-FR-055 | If the document is changed after confirmation, the system shall require reconfirmation before producing a new confirmed print output. | PROPOSED | State and UI semantics are reviewed and approved. | SWR-TEST-055 |

## 7. Readback and print

| ID | Requirement | Priority | Acceptance criteria | Verification |
|---|---|---|---|---|
| SWR-FR-060 | Optional voice readback shall be off by default. | MUST | Fresh app/session does not speak clinical content automatically. | SWR-TEST-060 |
| SWR-FR-061 | If readback is implemented, the doctor shall enable it explicitly. | SHOULD | Readback only occurs after explicit enable/action; no background playback. | SWR-TEST-061 |
| SWR-FR-062 | The application shall provide a print action for a doctor-confirmed document. | MUST | Browser print view reflects confirmed fields and excludes transient UI controls. | SWR-TEST-062 |
| SWR-FR-063 | The application shall not represent a document as confirmed if the doctor has not confirmed it. | MUST | Confirmation state is visible and enforced by UI/backend. | SWR-TEST-063 |

## 8. Session and demo

| ID | Requirement | Priority | Acceptance criteria | Verification |
|---|---|---|---|---|
| SWR-FR-070 | The backend shall associate transcripts, drafts and corrections with the correct in-memory session. | MUST | No cross-session data mixing. | SWR-TEST-070 |
| SWR-FR-071 | A user-selected demo fixture shall create a fresh session copy. | MUST | Editing one demo does not mutate the source fixture or later demo loads. | SWR-TEST-071 |
| SWR-FR-072 | The application shall visibly identify demo content throughout the demo session. | MUST | Label persists on cards and print preview/output. | SWR-TEST-072 |
| SWR-FR-073 | The application shall disclose that in-memory sessions can be lost on backend restart. | SHOULD | Limitation appears in known limitations/demo guidance. | Inspection |

## 9. Implementation blockers

The clinical schema, correction patch schema, confidence provenance, top-two medicine matching data, supported language set, exact app WebSocket contract and print layout require approval. Requirements depending on those items remain blocked until resolved. See Decision Log OQ-004 through OQ-014.
