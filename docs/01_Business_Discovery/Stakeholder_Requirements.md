# Stakeholder Requirements

- **Document ID:** SWR-BIZ-003
- **Status:** DRAFT — stakeholder validation required

## 1. Stakeholder register

| Stakeholder | Relationship | Interest / decision authority | Current status |
|---|---|---|---|
| Doctor user | Primary operator | Dictates, reviews, corrects and confirms clinical documents | User type from source; individual representative TBD |
| Product owner | Product authority | Approves product scope, priority and intended use | Name TBD |
| Technical owner | Architecture authority | Approves technical contracts, provider models and implementation decisions | Name TBD |
| Clinical reviewer | Clinical safety authority | Reviews clinical fields, medicine/dosage handling, wording and hazards | Name/qualification TBD |
| Privacy/legal reviewer | Data governance | Reviews consent, third-party processing, retention and legal obligations | Name TBD |
| Evaluator/demo reviewer | Prototype evaluator | Needs keyless startup and clear demonstration | Competition context |
| Developer/AI coding agent | Implementation actor | Implements approved requirements and supplies test evidence | Agent/human developer |

Do not assume the doctor user is also the product owner or clinical approver. Do not invent receptionist, patient or admin roles for this prototype.

## 2. Stakeholder needs

### Doctor

- Start and stop voice capture with an obvious push-to-talk control and Spacebar.
- Know whether the microphone is active.
- See a provisional transcript while speaking and a clearly finalized transcript when the turn completes.
- See clinical information organized into four cards rather than an unformatted text wall.
- Correct one field without re-recording the entire consultation.
- Use manual editing as a fallback.
- See uncertain medicine/dosage information clearly.
- Review the entire document and explicitly confirm before printing.
- Avoid audible readback by default in a shared clinic environment.
- Recover from noisy/failed capture without losing existing work.

### Product owner

- A focused prototype that demonstrates one complete voice-first flow.
- A clear line between current web prototype and future desktop integration.
- No scope creep into login, billing, EMR integration or permanent records.
- Clear dependency/cost/availability disclosures for Sarvam and Groq.

### Technical owner/developer

- One modular FastAPI backend and React frontend.
- Stable provider adapters and explicit HTTP/WebSocket contracts.
- Keyless main-screen startup and reproducible Docker Compose deployment.
- No database or microservices unless approved through change control.
- Requirements mapped to tests and actual evidence.

### Clinical reviewer

- No inferred diagnosis or prescription.
- Explicit distinction between what was said and what remains missing/uncertain.
- Correct handling of medicine name, strength, dose, route, frequency and duration as separate fields.
- Clear doctor review and confirmation gate.
- Visible warning on uncertain or ambiguous medication content.

### Evaluator

- Repository must be public and runnable using the stated Docker command.
- Main screen must appear without API keys.
- Demo fixture must be clearly identified as demo data.
- Video must show real voice interaction as required by the submitted brief.

## 3. Stakeholder requirements

| ID | Stakeholder requirement | Source | Priority | Validation |
|---|---|---|---|---|
| SWR-STK-001 | Doctor can dictate a complete note without typing the clinical content as the primary input. | SRC-004 | MUST | Doctor workflow demonstration |
| SWR-STK-002 | Doctor can inspect the final transcript and structured document. | SRC-004 | MUST | UI inspection |
| SWR-STK-003 | Doctor can correct a targeted field by voice or manual editing. | SRC-004 | MUST | Correction usability test |
| SWR-STK-004 | Doctor can identify uncertain medication content before confirmation. | SRC-004, SRC-003 | MUST | Safety scenario test |
| SWR-STK-005 | Doctor controls confirmation; AI cannot finalize autonomously. | SRC-004, SRC-006 | MUST | State-transition test |
| SWR-STK-006 | Evaluator can launch main screen without secrets. | SRC-001, SRC-005 | MUST | Clean-machine Docker test |
| SWR-STK-007 | Demo data is not misrepresented as live ASR. | SRC-006 | MUST | Demo labelling review |

## 4. Stakeholder validation questions

Before final approval, validate with at least one doctor representative:

- What fields are required for a useful printable note/prescription?
- Is the four-card structure understandable and clinically appropriate?
- What does a doctor mean by “confirm” and can the confirmed output be edited afterward?
- What is the acceptable correction interaction when multiple medicines are present?
- Which language/code-mix combinations are truly needed for the first demonstration?
- What warnings are understandable without slowing the workflow?

These are unanswered questions; this document does not assume answers.
