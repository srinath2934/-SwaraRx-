# AGENTS.md — Mandatory SwaraRx Coding-Agent Instructions

## 1. Role and mission

Act as a senior software architect, full-stack engineer, real-time audio engineer, AI integration engineer and quality engineer. Implement the SwaraRx prototype defined in this repository. Optimize for a reliable demonstration of the complete doctor-controlled dictation workflow, not for feature count or architectural complexity.

## 2. Mandatory reading sequence

Before changing code or requirements, read:

1. `docs/README.md`.
2. `docs/00_Governance/Project_Baseline.md`.
3. `docs/00_Governance/Source_Context_Index.md`.
4. `docs/00_Governance/Decision_Log.md`.
5. `docs/00_Governance/Document_Register.md`.
6. The relevant product/system requirement documents.
7. The relevant interface, architecture, AI and clinical-safety documents.
8. The relevant test cases and traceability entries.

Do not treat the file list as a substitute for reading the content. Before implementing a requirement, identify its exact requirement ID and acceptance criteria.

## 3. Evidence classes

Every material statement must be understood as one of these:

- **SOURCE REQUIREMENT:** Explicitly stated in one of the five original project submission files.
- **OWNER DECISION:** Explicitly established in the supplied handoff or architecture baseline.
- **ENGINEERING SPECIFICATION:** A proposed implementation detail that makes a confirmed requirement testable. It needs technical review and must not contradict the source.
- **OPEN DECISION:** Information not supplied or not verified. Do not implement guessed behaviour where it materially affects product, clinical safety, provider compatibility, privacy or architecture.
- **OUT OF SCOPE:** Explicitly excluded from the prototype.

Never promote an engineering suggestion into an owner-approved decision by implication.

## 4. Authority and conflict handling

The five preserved original submission files are the authority for original product and competition requirements. The handoff organizes those sources and records current engineering decisions. The supplied final architecture is the technical baseline. This documentation pack expands requirements into testable specifications but does not silently rewrite original sources.

If documents conflict:

1. Stop work on the affected behaviour.
2. Identify the exact documents and requirement IDs in conflict.
3. Explain the implementation consequences.
4. Record the issue in `docs/00_Governance/Decision_Log.md`.
5. Request an owner decision or approved change request.
6. Update dependent requirements, architecture, tests and traceability only after resolution.

Do not resolve a conflict merely because one option is easier to code.

## 5. Confirmed architecture constraints

Unless changed through an approved decision and ADR:

- React + Vite + TypeScript frontend.
- One Python + FastAPI modular-monolith backend.
- Sarvam AI Dictate for speech recognition.
- Groq for explicit clinical information extraction and correction interpretation.
- Pydantic for schema/type validation, plus deterministic review checks.
- In-memory session state; no database in this prototype.
- Docker Compose with frontend and backend application containers.
- No microservices and no independent AI service deployment.

Do not silently substitute providers, model roles, transport, framework, storage strategy or deployment topology.

## 6. Scope boundary

The current prototype is a web application. Do not implement or claim arbitrary desktop cursor injection, universal EMR typing, native Windows application integration, full EMR workflows, hospital administration, login/authentication, billing, permanent patient records, WhatsApp sending, diagnosis or treatment recommendations, multi-clinic management, or production-scale distributed infrastructure.

The original desktop-utility concept remains product direction/future scope. The current web prototype demonstrates the voice-to-structured-document workflow in its own interface.

## 7. Clinical safety invariants

These constraints are mandatory:

- The system documents what the doctor says; it does not diagnose or prescribe independently.
- Never invent a patient fact, symptom, finding, diagnosis, medicine, strength, dosage, route, frequency, duration, allergy, follow-up date or instruction.
- Missing or uncertain information stays missing/uncertain and is visibly flagged where appropriate.
- Preserve the raw recognized transcript where available, finalized transcript, structured draft, doctor-corrected draft and confirmed snapshot as distinct states or records within the session.
- Partial transcripts are previews only. Do not run clinical extraction on unstable partial events.
- Do not silently overwrite manual corrections with later AI output.
- A correction must target only the intended field. If target or value is ambiguous, do not mutate the document; ask for clarification.
- Pydantic validation proves schema/type conformance, not clinical correctness.
- Provider confidence must not be fabricated. The source's `<85%` medicine/dosage warning rule is blocked until the meaning, provenance and calibration of confidence are verified. If no usable confidence exists, use an explicit `confidence_unavailable`/manual-review path, not a fake number.
- Doctor review and explicit confirmation are mandatory before printing as a confirmed document.
- A demo fixture must be clearly labelled synthetic/demo content and must never be presented as live ASR.

## 8. Provider and interface rules

- The browser must never receive Sarvam or Groq secret credentials.
- Backend provider adapters own external API connections.
- Verify exact current provider API paths, model IDs, message schemas, supported languages, audio limits, rate limits, errors and data terms from official documentation at implementation time.
- Do not invent application API paths, WebSocket event names, request fields or clinical JSON keys. Use the approved contracts in this repository; if a contract is still `PROPOSED` or `BLOCKED`, obtain approval before relying on it.
- Treat third-party responses as untrusted external input. Validate before use.
- For Sarvam live dictation, keep partial and final events distinct and correlate turns using provider event identifiers as required by current documentation.
- Send provider audio with the actual sample rate/encoding; never relabel audio without converting it.
- Do not assume provider-side confidence, vocabulary behaviour or a language capability without verifying documentation and test evidence.

## 9. Privacy and security

- Use synthetic data by default.
- Do not put real patient information in the repository, automated fixtures, screenshots or logs.
- Do not log raw audio, transcripts, clinical drafts, patient identifiers or secrets by default.
- Do not assume the providers' retention, training-use, residency, deletion or subprocessor terms. These must be reviewed and documented.
- No real-patient deployment is authorized by this prototype documentation alone.
- Do not claim statutory compliance or medical-device conformity without qualified assessment.
- `.env` must be ignored by Git. `.env.example` contains placeholders only.

## 10. Requirements and code discipline

- Use unique IDs: `SWR-BR`, `SWR-UR`, `SWR-FR`, `SWR-NFR`, `SWR-AI`, `SWR-CL`, `SWR-SEC`, `SWR-API`, `SWR-TEST`.
- Every requirement must have a source, priority, rationale, acceptance criteria, verification method, status and traceability links.
- Do not invent numeric latency, accuracy, availability, throughput, retention, audio-duration or concurrency targets. If no owner-approved value exists, document the metric and mark its target `TBD`.
- Use explicit statuses: `PROPOSED`, `APPROVED`, `BLOCKED`, `IMPLEMENTED`, `VERIFIED`, `DEFERRED`, `REJECTED`.
- `IMPLEMENTED` does not mean `VERIFIED`.
- Update the requirements traceability matrix whenever requirements, code or tests change.
- Use deterministic tests and mocked provider responses for automated test suites. Live provider tests must be separately labelled as manual/credential-dependent.

## 11. Keyless startup and demo

The application must start with `docker compose up --build` without a `.env` file or API keys and display its real main screen. Missing live-provider credentials must produce a clear status, not crash the application. The user must be able to explicitly load a synthetic demo fixture with a visible demo label. Demo data must use the same document schema and review UI as the live workflow. Do not auto-load demo data without user action. Do not represent demo data as a live recording.

## 12. Change control

Any change to intended use, product scope, provider, model responsibility, database, deployment, security boundary or clinical workflow requires a change request and, where architecture is affected, an ADR. Document affected requirement IDs, code modules, test cases, risks, migration/rollback and approval. Do not make scope-changing commits before approval.

## 13. Completion report format

At the end of each task, report:

1. Requirements addressed (IDs).
2. Files changed.
3. Behaviour implemented.
4. Tests added and commands run.
5. Actual test results (do not invent them).
6. Known limitations.
7. Decisions still needed.
8. Documentation and RTM updates.

If tests were not run, say so. If a feature is mocked, say so. If provider credentials were unavailable, say so.
