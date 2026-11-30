# User Flows and Screen-State Specification

- **Document ID:** SWR-UX-002
- **Status:** PROPOSED — interaction details require UX/product approval

## 1. Screen map

Current prototype needs one primary consultation workspace and supporting states, not a complex EMR menu system.

| Screen/state | Purpose | Main controls |
|---|---|---|
| Main/Idle | Entry point | Hold to Dictate, Load Demo, status |
| Permission | Request microphone access | Browser permission prompt, retry guidance |
| Recording | Capture doctor speech | Hold/Stop control, waveform, cancel |
| Transcript Preview | Show partial recognition | Provisional transcript, recording state |
| Finalizing | Wait for final provider event | Processing status, cancel only if supported |
| Extraction | Convert final text into fields | Progress state, transcript visibility |
| Clinical Review | Present structured draft | Four cards, warnings, voice correction, manual edit |
| Clarification | Resolve ambiguous medicine/field/correction | Candidate/field context; confirm or cancel |
| Confirmed | Show doctor-approved snapshot | Confirmation marker, Print |
| Print | Produce output | Browser print/save |
| Error | Explain failure | Retry or return to review; preserve draft |
| Demo | Show synthetic sample | Persistent DEMO label; same review controls |

## 2. Main screen content order

Recommended hierarchy:

1. Top application bar with SwaraRx name and mode indicator (`LIVE`, `KEY NOT SET`, or `DEMO`).
2. Primary dictation panel.
3. Status and waveform.
4. Transcript preview/final text.
5. Clinical card grid/list.
6. Review, correction and confirmation actions.

Do not show the clinician a large configuration panel, API keys, model controls or billing settings in the main workflow.

## 3. State transition model

`IDLE → PERMISSION_REQUESTED → RECORDING → STOPPING → WAITING_FOR_FINAL → FINAL_TRANSCRIPT_READY → EXTRACTING → REVIEW_REQUIRED → CORRECTION_CAPTURE/EDITING → REVIEW_REQUIRED → CONFIRMED → PRINTING/PRINTED`

Possible transitions to `ERROR` are allowed from provider/audio/transport/validation operations. A recoverable error may return to a safe prior state after explicit retry. A failure must not transition directly to `CONFIRMED` or `PRINTED`.

The state machine is a proposed application model. Exact event names and transition guard implementation must be aligned with the approved WebSocket/API contract.

## 4. Transcript component

- Partial text must carry a `Provisional` label or equivalent.
- Final text must be visibly distinct.
- Multiple turns must preserve turn association and order.
- Late events must not cause a final transcript to regress to an earlier partial value.
- Correction transcript must be displayed separately or clearly identified as correction input, not appended to original consultation text without an explicit rule.

## 5. Four review cards

### Patient Summary
Display only the approved schema fields and a summary derived from spoken content. Missing values are labelled not stated or left blank according to approved design.

### Symptoms and Findings
Group subjective symptoms and objective findings without converting either into an inferred diagnosis. Distinguish doctor-stated duration from app-calculated dates.

### Prescription
Each medication is a separate row/card. Medicine identity, strength, dose, route, frequency, duration and instructions remain separate. A warning is placed next to the uncertain field. Do not show a top-two candidate selector unless approved candidate source and ranking are available.

### Follow-up
Show only doctor-stated follow-up timing and instructions. Do not calculate a date unless reference time, timezone and calculation semantics are approved.

## 6. Correction interaction

The doctor activates a correction mode, speaks the correction and receives a preview/final correction transcript. The UI then presents the proposed affected field(s) before or after the patch according to final approved design. If multiple medicine rows could match, require clarification. No silent whole-document rewrite.

## 7. Confirmation interaction

Confirmation must communicate that the doctor is accepting the currently displayed fields. The implementation should create a distinct snapshot. If content changes later, mark the document as modified-after-confirmation and require a new confirmation before print. The precise confirm modal/copy is a product decision.

## 8. Print interaction

Print view must use the confirmed snapshot, show document content rather than application controls, and visibly label demo data when applicable. Required patient/clinic/provider metadata is not defined; do not invent it. A doctor-representative review is required before fixing the layout.
