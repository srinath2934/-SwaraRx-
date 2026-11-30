# Data Requirements and Inventory

- **Document ID:** SWR-DATA-001
- **Status:** PROPOSED — data flow and retention decisions require review

## 1. Purpose

Identify information handled by the prototype, its origin, purpose, processing path, storage boundary and unresolved lifecycle rules. This document does not authorize permanent storage or real-patient data use.

## 2. Data inventory

| Data item | Source | Purpose | Prototype handling | Sensitivity / risk | Open decision |
|---|---|---|---|---|---|
| Microphone audio | Doctor browser microphone | ASR input | Captured in browser and streamed through backend to Sarvam | May contain identifiable health information and voices | Buffering, duration and deletion timing TBD |
| Audio metadata | Browser capture | Encoding/rate/channels/sequence handling | Sent with frames or session config | May reveal device/session details | Exact fields TBD |
| Partial transcript | Sarvam | Live preview | Provisional UI preview | May contain health information | Whether retained in session beyond preview TBD |
| Final transcript | Sarvam | Groq extraction input | Kept distinct from partial text | Clinical content | In-memory lifecycle TBD |
| Structured draft | Groq output + backend validation | Four review cards | In-memory session state | Clinical content | Schema and field provenance TBD |
| Correction text | Doctor speech through Sarvam | Update a targeted field | Kept distinct from original transcript | Clinical content | Correction history representation TBD |
| Doctor edits | Doctor UI | Correct draft | In-memory doctor-corrected state | Clinical content | Version/audit detail TBD |
| Confirmed snapshot | Doctor confirmation | Print source | In-memory immutable-in-session snapshot | Clinical content | Timestamp/version semantics TBD |
| Demo fixture | Project file | Keyless demo | Synthetic content loaded on explicit action | Must not contain real patient data | Fixture review/version TBD |
| Provider credentials | Environment configuration | Authenticate backend calls | Backend process environment only | Secret | Exact env variable names in `.env.example` |
| Operational events | Application | Debug/recovery | Metadata only; no raw clinical content by default | Potential identifiers | Log schema/retention TBD |

## 3. Data flow

Doctor microphone → browser capture → application WebSocket → FastAPI audio handling → Sarvam Dictate → partial preview / final transcript → Groq extraction (final transcript only) → Pydantic validation and deterministic checks → four review cards → doctor voice/manual correction → validated patch → doctor review/confirmation → confirmed printable snapshot.

Correction flow: doctor initiates correction → audio capture → Sarvam final correction text → Groq receives current draft plus finalized correction text → targeted patch candidate → backend validation/collateral-change checks → updated review card.

## 4. Storage boundary

The current architecture uses in-memory session state. No database, object storage, permanent patient record, long-term audio archive or consultation history is approved. Process restart may lose session information. Multi-worker state sharing is not supported by process-local memory.

## 5. Data minimization

- Use synthetic demo and automated-test data.
- Do not collect patient identifiers unless required by an approved field and workflow.
- Do not retain raw audio after it is no longer required for active provider processing, subject to the approved lifecycle.
- Avoid storing duplicate transcript/draft copies without a defined requirement.
- Do not use prototype data for model training/fine-tuning.
- Do not place real patient data in GitHub, issue trackers, screenshots or logs.

## 6. Dataset applicability

No model training or fine-tuning dataset is part of the current prototype. Evaluation audio may be collected separately, but only with approved consent/rights and documented provenance. If an evaluation corpus is created, record source, consent, de-identification, language/accent coverage, recording condition, ground-truth transcript, clinical reviewer, annotation process, version, access restriction and deletion plan.

## 7. Retention and deletion questions

- When is captured audio discarded from browser memory?
- Does the backend buffer any audio and when is it cleared?
- How long does the in-memory session remain after inactivity?
- Does final transcript remain until the doctor closes the session?
- What happens to state after browser close or backend restart?
- Do provider terms retain input/output or use it for service improvement/training?
- Where is provider processing performed and which subprocessors apply?

All are unresolved. Do not invent retention periods or claim deletion until implementation and provider terms are reviewed.

## 8. Acceptance

Approve this data inventory only when each item has owner, purpose, data classification, transport, memory/storage, provider exposure, retention/cleanup behaviour and corresponding tests. Real-patient processing remains blocked pending privacy/legal and provider-term review.
