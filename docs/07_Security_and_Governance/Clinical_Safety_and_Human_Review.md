# Clinical Safety and Human Review Requirements

- **Document ID:** SWR-CL-001
- **Status:** PROPOSED — qualified clinical reviewer approval required

## 1. Safety objective

The main safety risk identified in the submitted impact response is misrecognition of medicine brand names or dosage details in noisy clinic environments. SwaraRx must keep the doctor in control and prevent unsupported AI output from becoming a confirmed document without review.

## 2. Intended clinical role

The system is a documentation assistant. It transcribes and organizes information the doctor states. It is not a diagnostic, prescribing, treatment recommendation or clinical decision-support engine. The model must not add a medicine or recommend a dose.

## 3. Hazard scenarios

| Hazard ID | Scenario | Potential consequence | Control |
|---|---|---|---|
| HAZ-001 | Similar-sounding medicine transcribed incorrectly | Wrong medication recorded | Field-level uncertainty; no silent match; doctor verification |
| HAZ-002 | Strength/dose number misheard | Incorrect medication instruction | Separate numeric fields; explicit review; critical-field test set |
| HAZ-003 | Frequency/duration omitted or altered | Incomplete/incorrect prescription | Do not infer; highlight missing/uncertain field |
| HAZ-004 | Negation lost during cleanup | Reversal of clinical meaning | Preserve transcript evidence; test negation/self-correction |
| HAZ-005 | Mixed-language instruction mistranscribed | Wrong patient instruction | Language-specific test corpus and manual review |
| HAZ-006 | Noisy/cut-off audio treated as complete | Incomplete note | Final-event gate; retry; preserve prior draft |
| HAZ-007 | Correction targets wrong medicine row | Wrong prescription update | Targeted patch, ambiguity clarification, collateral diff |
| HAZ-008 | AI invents missing clinical detail | Unsupported record | Extract-only policy, null values, review tests |
| HAZ-009 | Doctor assumes AI draft is correct | Unreviewed error reaches print | Draft label, mandatory review and explicit confirmation |
| HAZ-010 | Demo output confused with live patient note | Misleading record/demo | Persistent DEMO label |

This is an initial hazard list, not a completed ISO 14971 risk-management file or clinical risk assessment.

## 4. Mandatory human oversight

- The doctor must inspect the generated clinical draft.
- Medicine name/strength/dose/frequency/duration require particular review.
- Unclear or ambiguous information must remain unresolved until the doctor confirms it.
- Doctor must explicitly confirm the complete document before print.
- AI must not auto-confirm.
- Readback is off by default; optional readback must be explicitly enabled and triggered.

## 5. Confidence and warning policy

The submitted prompt states that medicine/dosage confidence below 85% should trigger an amber warning and display the top two closest medicine matches when available. The sources do not define the confidence source, meaning, granularity, calibration, database or matching algorithm. Therefore:

- Do not fabricate confidence.
- Do not assume a transcript-level score is a medicine-field confidence.
- Do not treat model self-reported confidence as calibrated probability without validation.
- Do not display top-two matches unless an approved catalogue and ranking method exist.
- If confidence is unavailable, use a manual-review/uncertainty state and document that the numeric threshold cannot yet be applied.
- Do not silently select a match.

## 6. Clinical field controls

Medicine name and strength must not be conflated with administered dose. Frequency and duration must remain separate. Missing route must not be inferred. A stated relative follow-up phrase must not be converted to calendar date without an approved reference date/timezone rule. Symptoms must not be converted to diagnosis. Normal findings must not be generated when the doctor did not say them.

## 7. Review/confirmation semantics

The clinical reviewer must decide which warnings block confirmation and whether any warning may be explicitly acknowledged. Until that policy is approved, unresolved critical medication ambiguity should be treated as blocking. The application should create a confirmed snapshot only after the doctor performs the confirmation action.

## 8. Human factors

Warnings must be visible, close to the affected field and worded in language a doctor can act on. The screen should not overload the doctor with irrelevant model diagnostics. Test whether the doctor notices medicine warnings under realistic time pressure. The source's “3-second glance” is a claim/aspiration, not evidence that the UI is safe.

## 9. Clinical review and approval

Required reviewer: qualified doctor or clinical subject-matter expert (name/qualification TBD). Review: clinical field definitions, abbreviation treatment, medication schema, sample data, hazard list, confirmation gate, print layout and clinical test ground truth. No clinical validation claim is permitted before documented review and evaluation.
