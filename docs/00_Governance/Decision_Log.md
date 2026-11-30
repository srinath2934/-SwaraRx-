# Decision Log and Open Questions

- **Document ID:** SWR-GOV-004
- **Status:** Active; `DEC-001`–`DEC-013` and prototype baseline `OQ-001`–`OQ-010`, `OQ-013`–`OQ-014` approved by owner on 30 November 2026 (`OQ-011` remains blocked for real-patient use).

## 1. Confirmed owner decisions

| ID | Decision | Status | Basis |
|---|---|---|---|
| DEC-001 | Current prototype is a web application; universal desktop cursor injection is future scope | OWNER_DECISION | Handoff §3.4 |
| DEC-002 | React + Vite + TypeScript frontend | OWNER_DECISION | Final architecture |
| DEC-003 | One FastAPI modular-monolith backend | OWNER_DECISION | Final architecture and handoff |
| DEC-004 | Sarvam Dictate performs speech-to-text | OWNER_DECISION | Final architecture and handoff |
| DEC-005 | Groq performs explicit clinical extraction and correction interpretation | OWNER_DECISION | Final architecture and handoff |
| DEC-006 | Pydantic and deterministic checks validate output | OWNER_DECISION | Final architecture |
| DEC-007 | In-memory sessions; no database | OWNER_DECISION | Handoff §4.2 |
| DEC-008 | No microservices | OWNER_DECISION | Handoff §4.1 |
| DEC-009 | Doctor review and confirmation are mandatory | OWNER_DECISION / SOURCE | Original prompt and handoff |
| DEC-010 | Missing API keys must not prevent main-screen startup | SOURCE REQUIREMENT | `rules.md`, `expectations.md` |
| DEC-011 | Demo uses clearly labelled synthetic fixture | OWNER_DECISION | Handoff §7.3 |
| DEC-012 | Sarvam baseline `dictate-v1` + Groq `openai/gpt-oss-20b` (lower latency + strict `json_schema`) | OWNER_DIRECTION (30 Nov 2026) | Owner selection during Think/Plan review |
| DEC-013 | Implementation repository root at `d:\Swarax\AI_Voice_Dictation\` | OWNER_DIRECTION (30 Nov 2026) | Owner delegated choice (`README.md` repo name) |

## 2. Open decisions — Proposed Resolutions for Owner Approval

| ID | Question | Proposed Engineering Resolution (IN_REVIEW) | Required Decision Owner | Status |
|---|---|---|---|---|
| OQ-001 | Which exact Sarvam model snapshot and language configuration will be pinned? | `dictate-v1` (env `SARVAM_MODEL`), `mode=codemix` (env `SARVAM_MODE`), `endpointing=manual`; record live dated snapshot in test evidence | Technical owner | IN_REVIEW (`DEC-012`) |
| OQ-002 | Which exact Groq model ID is selected? | `openai/gpt-oss-20b` (env `GROQ_MODEL`) with `strict: true` `json_schema` verified via Groq docs | Technical owner | IN_REVIEW (`DEC-012`) |
| OQ-003 | What exact language set is in the prototype acceptance scope? | Synthetic/live test corpus covering Indian English, Hinglish, and Tanglish; multi-language claims beyond tested set remain out of scope | Product owner | IN_REVIEW |
| OQ-004 | What source of confidence is available for medicine/dosage? | No calibrated field confidence exists yet. Prototype sets `confidence_status: "CONFIDENCE_UNAVAILABLE"` and triggers `AMBER_REVIEW` manual-review warnings on all prescription rows without fabricating numeric `<85%` scores (`AGENTS.md` §7) | Technical + clinical reviewer | MITIGATED_FOR_PROTOTYPE / BLOCKED_FOR_NUMERIC_THRESHOLD |
| OQ-005 | What medicine vocabulary/candidate source is authorized? | No authorized Indian drug catalogue exists yet. Prototype displays `"Candidate matching unavailable — verify manually"` rather than fabricating top-two candidates | Clinical/product owner | MITIGATED_FOR_PROTOTYPE / BLOCKED_FOR_CATALOGUE |
| OQ-006 | Is the doctor recording one complete note per push-to-talk session? | Support both single-hold complete dictation and multi-turn append in the same session (tracked via `attempt_id` + `utterance_idx`), plus separate `CORRECTION` turns | Product owner | IN_REVIEW |
| OQ-007 | What sample rate/encoding will browser capture use? | `linear16` (signed 16-bit PCM), mono, `16000` Hz, actual Web Audio resampling in browser, ~100 ms binary frames (`SWR-WS-001`) | Technical owner | IN_REVIEW |
| OQ-008 | Exact application WebSocket route, message schema and error codes? | Defined in `API_Contracts.md` (`SWR-API-001` v1.0.0-rc1) and `WebSocket_Protocol.md` (`SWR-WS-001` v1.0) | Technical owner | IN_REVIEW |
| OQ-009 | What is the final clinical JSON schema? | Defined in `Clinical_Document_Schema.md` (`SWR-DATA-001` v1.0.0-rc1), Groq `strict: true` compatible | Product + clinical + technical | IN_REVIEW |
| OQ-010 | When are session/audio/transcript buffers cleared? | Audio chunks are streamed and not persisted; active turn buffer capped at 180 s and discarded on turn completion/cancel; in-memory sessions expire after configurable idle TTL (default 60 min) or `DELETE`/restart | Product + privacy + technical | IN_REVIEW |
| OQ-011 | Which provider data processing terms apply to possible patient information? | Prototype restricted strictly to synthetic/non-PHI test data; real-patient deployment remains blocked pending Sarvam/Groq DPA/retention/residency legal review | Privacy/legal owner | BLOCKED_FOR_REAL_PATIENT_USE |
| OQ-012 | What latency and speech-quality targets are acceptable? | Prototype records observed latencies and WER/field-accuracy in `Test_Evidence_and_Defect_Log.md` without inventing unmeasured numeric SLAs; targets remain `TBD` until benchmarked | Product/technical owner | OPEN (`TBD`) |
| OQ-013 | What print/export format and field layout is required? | Clean browser print stylesheet (`@media print`) rendering confirmed snapshot header (clinic/doctor placeholders + timestamp + `DEMO` watermark when applicable), 4 clinical cards, and doctor confirmation stamp, hiding transient UI controls | Product/clinical owner | IN_REVIEW |
| OQ-014 | Does the prototype require download/print only, or any external sharing action? | Print / Save-as-PDF via browser print dialog only; WhatsApp sending remains `OUT_OF_SCOPE` (`DEC-001`) | Product owner | IN_REVIEW |
| OQ-015 | Who is the named clinical reviewer and approver? | Requires owner assignment before any clinical validation claim | Project owner | OPEN |

## 3. Rule for resolving an open question

Create a decision entry with: options, evidence, consequences, recommended option, owner, date and approval status. If the choice changes architecture, create an ADR. Update all affected requirements, interface contracts, test cases and RTM. Until then, implementation must avoid relying on unapproved behaviour.
