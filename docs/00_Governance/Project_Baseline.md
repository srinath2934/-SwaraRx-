# SwaraRx Project Baseline

- **Document ID:** SWR-GOV-001
- **Version:** 3.0
- **Status:** DRAFT — owner confirmation required
- **Baseline date:** 30 November 2026
- **Product:** SwaraRx
- **Repository:** `AI_Voice_Dictation`

## 1. Product purpose

SwaraRx is a voice-first clinical dictation web prototype for doctors in India. Its purpose is to demonstrate an end-to-end flow in which a doctor speaks clinical notes and receives a structured draft that can be reviewed, corrected, confirmed and printed. It is a documentation assistant, not a diagnostic or treatment-recommendation system.

## 2. Problem context from the original submission

The original idea states that doctors in busy outpatient clinics must type symptoms, findings, medicine names, dosage details and follow-up instructions into clinic software after consultations. It identifies frequent typing, complex medical vocabulary, Indian medicine-brand spellings, short consultation windows and noisy clinical settings as the problem context. The submitted estimates of 40–80 patients per day, 2–4 minute consultations, 6–8 lakh relevant doctors and current time loss are source claims, not independently verified facts.

The original product concept described a lightweight desktop application inserting text into the focused field of any clinic/EMR software. The submitted app-builder prompt, however, explicitly requested a web prototype. The current prototype scope follows that web request and does not provide arbitrary desktop cursor injection.

## 3. Target users

Primary user: doctor dictating their own consultation documentation. The source identifies solo practitioners, dentists and specialists in Tier-1, Tier-2 and Tier-3 Indian cities, using Windows PCs or laptops. The prompt lists Indian English and code-mixed examples involving Hindi, Tamil, Telugu, Marathi and Bengali, including Hinglish and Tanglish. The specific provider/model support and expected quality for each language remain subject to verification and test evidence.

Secondary stakeholders: clinic owner or operator, evaluator/demo reviewer, and technical maintainer. No additional roles, accounts or access-control model are required in the prototype.

## 4. Confirmed prototype capabilities

1. Push-to-talk through a prominent button and Spacebar.
2. Microphone capture and visible recording/waveform status.
3. Partial transcript preview.
4. Finalized transcript, distinct from partial text.
5. Clinical extraction after final transcript only.
6. Four structured cards: Patient Summary; Symptoms and Findings; Prescription; Follow-up.
7. Medicine/dosage uncertainty warnings and manual review.
8. Voice correction and manual field editing.
9. Doctor review and explicit confirmation.
10. Printable confirmed document.
11. Explicitly selected synthetic demo consultation when live provider keys are missing.
12. Application startup and main screen without `.env` or provider keys.

## 5. Confirmed architecture decisions

| Layer | Decision |
|---|---|
| Frontend | React + Vite + TypeScript |
| Audio capture | Browser microphone APIs; exact browser API choice is an implementation detail |
| Frontend/backend | WebSocket for audio/realtime interaction; HTTPS for request/response operations |
| Backend | Python + FastAPI |
| Architecture | One modular monolith |
| Speech-to-text | Sarvam AI Dictate |
| Clinical extraction/correction | Groq |
| Validation | Pydantic and deterministic checks |
| Session state | In-memory |
| Database | None for prototype |
| Deployment | Docker Compose; frontend and backend containers |

The source architecture does not authorize microservices, a database, production-grade distributed infrastructure or arbitrary external EMR integration.

## 6. AI responsibility boundaries

- Sarvam Dictate converts speech into transcript output, including partial preview and finalized text according to the selected service mode.
- Groq extracts explicit clinical content into structured fields and interprets doctor correction instructions.
- Python/Pydantic validates JSON shape and data types.
- Deterministic backend checks identify missing or review-required fields.
- The doctor remains responsible for clinical review, correction and confirmation.

No AI component may independently diagnose or recommend treatment. Valid JSON is not proof of clinical correctness.

## 7. Clinical safety invariants

The application must not invent patient details, symptoms, findings, medicine names, strengths, dose, route, frequency, duration, diagnosis, allergies or follow-up instructions. Missing values remain null/not stated or are explicitly flagged. Ambiguous speech or corrections must not silently alter the draft. Doctor confirmation is mandatory.

The submitted prompt mentions an amber warning below 85% confidence and the top two possible medicine matches. The architecture/handoff states that confidence availability, meaning and calibration must be verified. Do not fabricate a confidence score or claim an authoritative drug catalogue. The exact threshold handling is therefore `BLOCKED` pending provider evidence and an approved matching approach.

## 8. Storage and privacy boundary

There is no database. Consultation information is kept in memory for the prototype. Session data is lost if the backend restarts and is not shared across independent workers. No permanent patient history is implemented. Use synthetic demo/test data by default. Raw audio, transcripts and clinical notes must not be logged by default. Third-party processing, retention, training use, data region and deletion terms for Sarvam/Groq must be verified before real-patient use.

## 9. Submission boundary

The app must start through Docker Compose, show its real main screen without secrets, include `.env.example`, expose the app through the configured port and never commit keys. The competition brief also requests a public repository, a YouTube demo up to three minutes and a pitch-deck PDF with the specified page/size limits and content. An optional hosted link is not a core prototype requirement.

## 10. Out of scope

Login/authentication, billing, full EMR, hospital administration, permanent records, multi-clinic management, WhatsApp sending integration, diagnosis/treatment recommendation, full desktop app, universal cursor injection, microservices and production-scale infrastructure.

## 11. Baseline unknowns

Exact Sarvam model snapshot and language configuration; Groq model ID; supported and tested languages; audio MIME/format and capture settings; app WebSocket envelope; HTTP route contracts; clinical JSON schema; medicine vocabulary source; confidence provenance; timeout/retry values; audio/session cleanup timing; provider data terms; performance targets; usability thresholds; print layout; and responsible reviewers remain open. The details are listed in `Decision_Log.md` and relevant subsystem specifications.

## 12. Baseline change control

Changing provider, architecture, intended use, persistence, external integration, clinical responsibility, desktop support or scope requires an owner-approved change request and ADR where architecture changes. Dependent requirements, interfaces, tests and traceability must be updated together.
