# Problem Statement and Intended Use

- **Document ID:** SWR-BIZ-001
- **Version:** 3.0
- **Status:** DRAFT — product owner and clinical reviewer approval required
- **Primary sources:** SRC-002, SRC-004, SRC-005; organized context SRC-006

## 1. Problem statement

Doctors working in busy outpatient settings must create clinical documentation during or immediately after short consultations. The submitted SwaraRx idea identifies keyboard entry of symptoms, findings, diagnoses already determined by the doctor, Indian medicine brand names, dose details and follow-up instructions as a repetitive task. Complex spellings, medical shorthand, code-mixed speech and patient volume can make this work difficult. The stated consequences include slower patient flow, incomplete notes and documentation continuing after clinic hours.

This is the problem hypothesis to be tested. The supplied sources do not include an independently observed clinic workflow study, measured typing baseline, verified nationwide addressable market, or validated savings study. Numeric workload and time claims in the original idea/impact response must therefore be represented as submitted claims or proposed targets, not established facts.

## 2. Primary users

The original submission identifies:

- Solo practitioners.
- Dentists.
- Medical specialists.
- Doctors in Tier-1, Tier-2 and Tier-3 Indian cities.
- Doctors using a Windows PC or laptop at a clinic desk.

The prototype's primary user is the doctor who speaks, reviews and confirms the clinical note. The prototype does not define receptionist, nurse, administrator or multi-user workflows.

## 3. Intended use statement

**Proposed intended use:** SwaraRx is a doctor-operated clinical dictation and documentation-assistance prototype. It captures doctor-initiated speech, produces a transcript, organizes explicitly stated information into a structured draft, supports doctor corrections, and produces a printable document after doctor review and confirmation.

The product is not intended to make independent clinical decisions. It does not diagnose, recommend treatment, prescribe medicines, calculate a dose, fill missing fields from medical knowledge, or replace the doctor's professional judgement.

This statement must be reviewed by the product owner and a qualified clinical reviewer before any real-patient use or external product claim.

## 4. Context and usage assumptions

| Item | Source statement | Current treatment |
|---|---|---|
| Daily patient volume | 40–80 patients/day | Submitted estimate; validate with field research |
| Consultation duration | 2–4 minutes | Submitted context; validate in target clinics |
| Documentation time | 60–90 seconds typing per patient | Submitted impact claim; not measured in this project |
| Language use | Indian English and code-mixed language | Required testing focus; exact supported language set TBD |
| Environment | Clinic desk, Windows PC/laptop | Target environment; browser compatibility TBD |
| Noise | Fans, corridors, overlapping voices | Required adverse test condition; no claim of perfect suppression |
| Existing EMR | Practo, Eka Care or hospital EMR cited in idea | No integration in current web prototype |

## 5. Current-prototype interpretation

The product concept originally describes a desktop tool that inserts text into the focused field of arbitrary existing software. The submitted application-builder prompt explicitly requests a web prototype, and the current architecture implements its own browser interface with structured cards and printing. Thus:

- The prototype demonstrates voice-first clinical documentation in the SwaraRx web interface.
- It does not type into an external EMR or arbitrary blinking cursor.
- It does not integrate with Practo, Eka Care, hospital EMRs or WhatsApp.
- Desktop cursor insertion is a future product direction, not a current acceptance condition.

## 6. Intended user outcome

The doctor should be able to speak a consultation note, inspect the transcript and structured content, correct errors without repeating the whole note, confirm the content, and print a clean document. The workflow is intended to reduce keyboard-heavy documentation effort; the amount of time saved remains to be measured.

## 7. Safety boundary

SwaraRx may reorganize only information explicitly stated by the doctor. For example, if the doctor says a medicine name but not its duration, duration must remain absent or be marked for review. The system must not infer it from common practice. If speech is uncertain, the system must show the uncertainty and let the doctor resolve it. A doctor must review and confirm the complete draft before printing it as final.

## 8. Out-of-scope intended uses

- Autonomous diagnosis, triage, risk scoring or treatment recommendations.
- Autonomous medicine selection or dose calculation.
- Replacing a clinician's judgement or signature.
- Generating medical advice for patients without clinician review.
- Permanent patient-record management.
- Hospital/clinic administration or multi-tenant deployment.
- Universal desktop transcription into arbitrary applications.

## 9. Evidence required to validate the problem

A later pilot should observe a defined sample of doctors and consultations, measure documentation time before and after use, record correction effort, identify language/noise conditions, and collect usability feedback. The proposed 30-day/50-doctor pilot in the impact source is a proposal, not an approved study protocol or result. Real-patient testing requires separate privacy, consent, clinical and legal review.

## 10. Approval

Product owner: TBD. Clinical reviewer: TBD. Technical owner: TBD. Approval date: TBD.
