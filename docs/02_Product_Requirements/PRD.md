# Product Requirements Document (PRD)

- **Document ID:** SWR-PRD-001
- **Version:** 3.0
- **Status:** DRAFT — product owner and doctor representative approval required
- **Primary sources:** SRC-004, SRC-005, SRC-006

## 1. Product summary

SwaraRx is a web prototype for doctor-controlled voice dictation of clinical notes. It converts a spoken note into a structured draft and gives the doctor control to inspect, correct, confirm and print the result. The prototype focuses on one workflow, not a complete clinic product.

## 2. Product goals

1. Demonstrate voice as the primary clinical-documentation input.
2. Keep the capture interaction obvious and quick: push-to-talk button or Spacebar.
3. Provide visible feedback during recording and transcription.
4. Convert the final transcript into four structured clinical review cards.
5. Support targeted voice corrections and manual editing.
6. Prevent missing or uncertain clinical facts from being silently guessed.
7. Require doctor review and explicit confirmation before print.
8. Run in a keyless state for evaluator startup and provide a clearly labelled demo fixture.

## 3. Non-goals

The web prototype is not a universal desktop dictation utility, EMR plugin, patient record system, diagnostic tool, prescribing engine, WhatsApp integration, clinic-management product or production-scale service. See `../01_Business_Discovery/Scope_Assumptions_Constraints.md`.

## 4. Primary user journey

Open app → grant microphone permission → start push-to-talk → speak note → observe provisional partial transcript → receive finalized transcript → wait for structured extraction → inspect four cards → correct unclear/wrong fields → review complete document → explicitly confirm → print.

A user can also load a synthetic demo consultation without API keys. Demo loading is a separate explicit action and must display a persistent visible label so that no one mistakes fixture output for live ASR.

## 5. Product feature catalogue

| Feature ID | Feature | User value | Priority | Dependencies |
|---|---|---|---|---|
| PF-001 | Main consultation screen | Gives doctor one focused workspace | MUST | Frontend shell |
| PF-002 | Push-to-talk button | Starts doctor-initiated capture | MUST | Browser microphone, audio pipeline |
| PF-003 | Spacebar shortcut | Enables fast capture control | MUST | Keyboard event handling |
| PF-004 | Waveform/recording status | Makes capture state visible | MUST | Audio level or recording state |
| PF-005 | Partial transcript preview | Shows recognition progress | MUST | Sarvam streaming events |
| PF-006 | Final transcript | Establishes stable extraction input | MUST | Sarvam final event |
| PF-007 | Clinical extraction | Organizes explicit facts | MUST | Groq, approved schema |
| PF-008 | Four review cards | Makes content scannable | MUST | Clinical document schema |
| PF-009 | Medicine/dosage warnings | Exposes uncertain fields | MUST | Confidence/matching definition remains blocked |
| PF-010 | Voice correction | Changes targeted field without full re-record | MUST | Sarvam + Groq correction flow |
| PF-011 | Manual correction | Provides reliable editing fallback | MUST | Frontend state and backend validation |
| PF-012 | Doctor confirmation | Establishes doctor-approved snapshot | MUST | Document state machine |
| PF-013 | Print | Produces final readable output | MUST | Print template |
| PF-014 | Optional readback | Supports optional audio review | SHOULD | Text-to-speech implementation TBD; off by default |
| PF-015 | Synthetic demo fixture | Demonstrates UI without keys | MUST | Sample JSON and schema |
| PF-016 | Keyless startup | Allows evaluator to start app | MUST | Docker/configuration |
| PF-017 | External EMR insertion | Future desktop direction | OUT_OF_SCOPE | Desktop app/OS permissions/integration |

## 6. Four-card content model

### 6.1 Patient Summary

Displays patient information explicitly stated by the doctor, plus a concise consultation summary if that summary is derived without adding facts. Any field not stated remains absent/null or labelled “Not stated”. The source does not define which demographics are mandatory; the exact field list belongs in the clinical document schema and requires review.

### 6.2 Symptoms and Findings

Displays only symptoms, duration, relevant history and examination findings explicitly spoken by the doctor. The system must not convert a symptom into a diagnosis or add a normal finding because one was not mentioned.

### 6.3 Prescription

A table should keep medicine name, strength, dose, route (if stated), frequency, duration and instructions separate. A medicine name alone must not cause the system to fill the other fields. If any medicine detail is unclear, show a review state. Never select a medicine candidate silently.

### 6.4 Follow-up

Displays follow-up timing and instructions only when stated. Do not calculate or infer a date from “review after 5 days” unless the product owner explicitly approves date calculation and defines the reference date/time zone. Current behaviour should preserve the stated relative instruction as text or structured duration, pending schema approval.

## 7. Interaction principles

- One primary recording control must be visually dominant.
- Recording, processing, transcript-ready, extraction, review-needed, confirmed and error states must be visually distinct.
- Partial text must be visibly provisional.
- Do not hide a medicine/dosage warning inside a general status banner.
- The UI must preserve a doctor-edited value when a new correction is processed unless the correction explicitly targets that field.
- Avoid audible patient-detail readback by default. Optional readback must be explicitly enabled.
- Do not make demo output appear to be a live provider response.

## 8. Success criteria

Prototype success is a working, testable end-to-end voice flow and a keyless, reproducible startup. The submitted pilot metrics are future product hypotheses. Do not use those pilot targets as verified prototype results. See `../05_AI_Speech_Engineering/AI_Evaluation_Plan.md` for proposed measurement design.

## 9. Product acceptance

The PRD is ready for approval when feature scope, four-card content, correction behaviour, confirmation semantics, print behaviour, keyless demo and out-of-scope boundaries are reviewed by the product owner and a doctor representative. Any unsupported field or workflow remains TBD.
