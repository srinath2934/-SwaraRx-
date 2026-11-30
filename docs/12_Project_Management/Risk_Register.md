# SwaraRx Prototype Risk Register

- **Document ID:** SWR-PM-001
- **Status:** PROPOSED — assign owners and review probability/impact

| Risk ID | Risk | Probability | Impact | Mitigation | Owner/status |
|---|---|---|---|---|---|
| RSK-001 | Similar-sounding medicine or strength is transcribed incorrectly | TBD | Critical | Field-level review, no silent match, clinician-verified tests | Clinical reviewer TBD |
| RSK-002 | 85% confidence rule cannot be implemented from provider signal | High/unknown | High | Verify confidence semantics; manual-review fallback; do not fabricate score | AI owner TBD |
| RSK-003 | Top-two medicine candidates have no approved catalogue | High/unknown | High | Keep feature blocked until catalogue/matching approved | Product/clinical owner TBD |
| RSK-004 | Code-mixed language recognition is weaker than expected | TBD | High | Test source languages individually; restrict claims to tested scope | AI owner TBD |
| RSK-005 | OPD noise causes unusable speech | TBD | High | Push-to-talk, tested preprocessing, retry without draft loss | Audio owner TBD |
| RSK-006 | Provider API/model changes break integration | Medium/unknown | High | Pin versions/snapshots, adapter tests, record verification date | Technical owner TBD |
| RSK-007 | Provider outage or rate limit blocks live demo | Medium/unknown | Medium/High | Keyless fixture demo; live status/error; pre-demo test | Technical owner TBD |
| RSK-008 | Provider costs/quota exceed prototype budget | TBD | Medium | Estimate from usage; track actual use; disclose dependencies | Product/technical TBD |
| RSK-009 | Web prototype is mistaken for full desktop/EMR integration | Medium | High | Explicit scope statement in UI/docs/deck/demo | Product owner TBD |
| RSK-010 | In-memory session lost on backend restart | Known | Medium | Disclose limitation; avoid restart during demo; no persistence claim | Technical owner |
| RSK-011 | No authentication exposes real-patient data in public demo | Known constraint | Critical | Synthetic-only public use; privacy/security gate before real use | Privacy owner TBD |
| RSK-012 | Prompt injection in transcript changes extraction behaviour | TBD | High | Treat transcript as data; structured schema; patch allowlist; tests | AI/security owner TBD |
| RSK-013 | Correction modifies unintended medicine/field | TBD | Critical | Targeted patch, ambiguity stop, collateral diff tests | Backend/clinical owner TBD |
| RSK-014 | Demo fixture mistaken for live ASR | Medium | High | Persistent DEMO labels and separate mode transition | Product/QA owner TBD |
| RSK-015 | Print differs from reviewed content | TBD | High | Confirmed snapshot and print comparison test | Frontend/QA owner TBD |
| RSK-016 | Requirements ambiguity leads coding-agent implementation divergence | Medium | High | AGENTS.md, document hierarchy, requirement IDs, decision log, testable criteria | Project owner |

## Review method

Assign accountable owner, probability, impact, risk rating, mitigation due date, residual risk and review date. Clinical and privacy risks require qualified reviewers. The table does not represent a completed quantitative risk assessment.
