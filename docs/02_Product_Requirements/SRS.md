# Software Requirements Specification (SRS)

- **Document ID:** SWR-SRS-001
- **Version:** 3.0
- **Status:** DRAFT — baseline approval required
- **System:** SwaraRx Web Prototype

## 1. Purpose

This SRS defines the observable behaviour, system boundary, interfaces, constraints and quality requirements for the SwaraRx prototype. The detailed requirement catalogues in this directory and the architecture/interface/AI documents are part of the SRS baseline by reference. If a summary here conflicts with a detailed requirement, record the conflict and resolve it; do not silently choose.

## 2. System context

The doctor uses a web browser and microphone. React/Vite/TypeScript presents the workflow and captures audio. The browser sends audio and control messages to the FastAPI backend. The backend manages a consultation session, forwards audio to Sarvam Dictate, sends only finalized transcript text to Groq for clinical extraction, validates output with Pydantic and deterministic checks, and returns structured content to the frontend. The doctor reviews, corrects and confirms the document before printing.

## 3. System boundary

### Included

- Frontend consultation UI.
- Browser microphone capture.
- Frontend-to-backend WebSocket and HTTPS operations.
- FastAPI modular monolith.
- Audio handling and format conversion where required.
- In-memory session manager.
- Sarvam and Groq adapters.
- Clinical extraction/correction orchestration.
- Pydantic and deterministic validation.
- Synthetic demo endpoint/fixture.
- Confirmation and print rendering.
- Docker Compose startup with no secrets.

### Excluded

- External EMR insertion/integration.
- OS-level desktop typing.
- Database and permanent patient history.
- Authentication/roles, billing, multi-clinic administration.
- WhatsApp delivery.
- Autonomous diagnosis or treatment advice.
- Distributed microservices or production-scale availability.

## 4. System actors

| Actor | Responsibility |
|---|---|
| Doctor | Starts dictation, speaks, reviews, corrects, confirms, prints |
| Browser | Captures audio, displays UI, communicates with backend |
| FastAPI backend | Orchestrates session, audio, providers, validation and document states |
| Sarvam Dictate | Returns speech transcription events |
| Groq | Extracts explicit clinical information and interprets correction instructions |
| Evaluator/operator | Starts application and may load synthetic demo |

No other user role is defined for this prototype.

## 5. System operating modes

- **Live mode:** provider credentials are configured and live speech processing is available.
- **Keyless mode:** app and main UI start, but live processing is unavailable; the UI communicates missing provider key status.
- **Demo mode:** user explicitly loads a synthetic fixture; all demo output is labelled; same schema and card UI are used.

The system must not silently fall back from live failure to demo data. Such a switch would mislead the doctor.

## 6. Core state and data distinctions

The system distinguishes:

1. Audio capture state.
2. Partial transcript preview.
3. Final transcript.
4. Structured clinical draft.
5. Doctor-corrected draft.
6. Confirmed document snapshot.
7. Print/export operation result.

Partial transcript is never the extraction input. A confirmed snapshot is immutable for the purpose of the print operation; if the doctor edits after confirmation, the system must require a new confirmation (exact UI semantics to approve).

## 7. Requirement set

Detailed requirements are maintained in:

- `Functional_Requirements.md` — user-visible and system behaviour.
- `Non_Functional_Requirements.md` — performance, reliability, security and usability.
- `Use_Cases_and_Workflows.md` — normal and alternate flows.
- `User_Stories_and_Acceptance_Criteria.md` — outcomes and acceptance.
- `Error_and_Exception_Requirements.md` — fault behaviour.
- `../03_UI_UX_Design/` — screen and state requirements.
- `../04_System_Architecture/` — architecture and communication contracts.
- `../05_AI_Speech_Engineering/` — ASR, LLM, extraction and evaluation.
- `../07_Security_and_Governance/` — security, privacy and clinical safety.

## 8. Global safety and integrity constraints

- No invented clinical information.
- No diagnosis/treatment recommendation.
- Missing values stay missing or visibly require review.
- Ambiguous medication/correction does not cause automatic selection or mutation.
- Doctor review and explicit confirmation are mandatory.
- External provider output is untrusted until validated.
- Valid JSON does not prove medical correctness.
- Do not expose provider secrets to browser.
- Do not log patient data/raw audio by default.

## 9. Prototype deployment constraints

The frontend and backend run as Docker Compose services. The application must start and render the actual UI without `.env` or API keys. `.env.example` must contain placeholders. Provider errors must not crash keyless startup. External provider services are not included as project containers.

## 10. Unresolved SRS values

Exact browser support matrix, audio codec/rate, audio chunk size, session TTL, timeout/retry limits, API/WebSocket payload schemas, field-level clinical schema, print layout, latency and ASR/clinical accuracy targets, language acceptance set, and data lifecycle values remain TBD/blocked in their respective specifications.

## 11. Verification and approval

Each `SWR-*` requirement must be mapped to at least one verification case in the RTM. Requirements must be approved before implementation; implementation must be verified before being called complete. This SRS is not proof of regulatory compliance or clinical validation.
