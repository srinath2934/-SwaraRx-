# Business Requirements Document (BRD)

- **Document ID:** SWR-BIZ-002
- **Version:** 3.0
- **Status:** DRAFT — business-owner approval required
- **Primary sources:** SRC-002, SRC-003, SRC-004, SRC-005

## 1. Purpose

This BRD defines why the SwaraRx prototype is being built, whose workflow it addresses, the expected business outcomes, the prototype constraints and how the business hypothesis could be evaluated. It intentionally does not prescribe the detailed technical implementation; those details belong in the PRD, SRS and architecture documents.

## 2. Business background

The submitted idea describes Indian doctors who manually type clinical notes and prescription details into clinic software after short consultations. Medicine brand names, strength, dosage shorthand and local-language instructions can be difficult to type accurately and quickly. Under high patient volume, the submission suggests this contributes to waiting-room delays, incomplete documentation and after-hours data entry. These are submitted problem claims. No independent observational evidence was included in the source package.

## 3. Business objective

Demonstrate whether a doctor-controlled, voice-first workflow can convert spoken clinical notes into a reviewable structured document with less keyboard entry while maintaining mandatory doctor oversight and avoiding fabricated clinical content.

## 4. Business requirements

| ID | Requirement | Rationale | Priority | Acceptance evidence | Status |
|---|---|---|---|---|---|
| SWR-BR-001 | The prototype shall allow a doctor to initiate clinical note capture by voice. | Voice is the core input method. | MUST | Live voice flow demo | PROPOSED |
| SWR-BR-002 | The prototype shall turn finalized spoken notes into a structured clinical draft. | The doctor needs usable documentation, not only raw text. | MUST | Structured four-card output | PROPOSED |
| SWR-BR-003 | The doctor shall be able to review and manually correct the structured draft. | AI output must remain under doctor control. | MUST | Field-edit test | PROPOSED |
| SWR-BR-004 | The doctor shall be able to issue a voice correction without re-recording the complete original note. | Corrections should be localized. | MUST | Targeted patch test | PROPOSED |
| SWR-BR-005 | The system shall not invent missing clinical information. | Prevent unsupported clinical content. | MUST | Missing-field and hallucination tests | PROPOSED |
| SWR-BR-006 | The doctor shall explicitly confirm the document before it is treated as final. | Human review is a required control. | MUST | Confirmation gate test | PROPOSED |
| SWR-BR-007 | The confirmed document shall be printable. | The submitted workflow includes printing. | MUST | Print output inspection | PROPOSED |
| SWR-BR-008 | The main application screen shall load without provider API keys. | Evaluators must be able to start the repo. | MUST | Keyless Docker startup test | SOURCE |
| SWR-BR-009 | The prototype shall provide an explicitly selected synthetic sample consultation when live provider credentials are unavailable. | Enables a keyless demonstration. | MUST | Demo-mode test | OWNER_DECISION |
| SWR-BR-010 | The user interface shall clearly distinguish live processing from demo-fixture content. | Prevents misleading demonstrations. | MUST | UI inspection | PROPOSED |
| SWR-BR-011 | The prototype shall support doctor review warnings for uncertain medicine and dosage fields. | The source identifies medication misrecognition as the main safety risk. | MUST | Warning test; confidence source still blocked | PROPOSED/BLOCKED |

## 5. Business outcomes and measures

The original impact response proposes a 30-day pilot involving 50 busy OPD doctors. Its suggested targets are: at least 65% reduction in average prescription entry time; more than 90% of dictated prescriptions requiring zero or at most one manual edit; and 70% of doctors using dictation for 40+ patients/day by week four and converting to a paid ₹1,000/month plan.

Those values are **proposed pilot targets**, not achieved results or approved prototype pass/fail thresholds. Before a real pilot, approve a measurement protocol defining start/end timestamps, what counts as an edit, what counts as an active doctor, how patient counts are measured, sampling, exclusions, baseline collection and safety stopping rules.

For the working prototype, evaluate the complete workflow using:

- Successful voice capture and final transcript completion.
- Correct display of four clinical cards.
- Field-level correctness for patient details, symptoms/findings, medication name/strength, dose, frequency, duration and follow-up.
- Correction targeting accuracy.
- Review warning behaviour for uncertain content.
- Doctor confirmation and print completion.
- Keyless startup and clearly labelled demo mode.

Numeric acceptance targets for quality and latency remain TBD until approved and supported by a test protocol.

## 6. Business constraints

- Prototype, not full product.
- Use the selected architecture and AI provider responsibilities.
- No authentication, billing, permanent records, full EMR, WhatsApp sending or diagnosis/treatment recommendation.
- No database or microservices.
- Must run through Docker Compose and start without secrets.
- Third-party provider availability, price and terms are external dependencies.

## 7. Business risks

| Risk | Business effect | Required response |
|---|---|---|
| Incorrect medicine/dosage transcription | Potential patient safety issue and loss of trust | No silent correction; highlight uncertainty; doctor confirmation; test exact medication fields |
| Noisy OPD environment | Higher ASR errors and retries | Push-to-talk; evaluate noise; preserve draft on retry |
| Mixed-language recognition weakness | Usability failure for target users | Test explicit language/code-mix corpus; do not overclaim support |
| Provider downtime/cost change | Live AI path may fail or become expensive | Keyless demo, clear provider errors, cost/availability review |
| Web prototype differs from desktop product concept | User expectations may be misaligned | State prototype boundary and future desktop direction clearly |
| Privacy/provider terms unknown | Real patient data may be inappropriate | Synthetic data by default; provider/privacy review before real use |

## 8. Stakeholders and approvals

The primary stakeholder is the doctor user. Product owner and technical owner are required for scope and implementation decisions. A qualified clinical reviewer is required for clinical terminology, safety controls and document semantics. A privacy/legal reviewer is required before processing real patient data. The names of approvers are TBD.

## 9. Business acceptance

The BRD can be approved when: the intended use is accepted; target users and boundaries are clear; MUST requirements are agreed; claims versus measured facts are labelled; the proposed prototype success measures are defined; major risks have owners; and the prototype scope is consistent with the web-app decision.
