# UI/UX Requirements

- **Document ID:** SWR-UX-001
- **Status:** PROPOSED — doctor review required

## 1. Design objective

The interface must support a focused doctor workflow with minimal navigation: speak, inspect, correct, confirm and print. The submitted prompt asks for a calm screen that is easy to scan in approximately three seconds and does not present an unformatted text wall. The three-second statement is a design aspiration from the source, not a measured usability result.

## 2. Primary layout

The main consultation screen should include:

1. Application identity and live/demo status.
2. One prominent Hold to Dictate control.
3. Spacebar shortcut hint.
4. Recording state and waveform/activity indicator.
5. Transcript preview/final transcript area.
6. Clinical review area containing four cards.
7. Field-level review warnings.
8. Voice correction action and manual edit controls.
9. Review/Confirm action.
10. Print action enabled only for confirmed content.

The final visual design, responsive breakpoints, brand styles and dimensions are not specified in the source and remain design decisions.

## 3. Interaction state requirements

- Idle: user can start dictation or load demo.
- Permission request: explain why microphone access is needed; prevent duplicate activation.
- Recording: show unmistakable active indicator; allow stop/cancel according to approved interaction.
- Stopping/finalizing: show that audio has been sent/turn completion is pending.
- Partial preview: label as provisional, never as final clinical content.
- Final transcript: visibly indicate finalization.
- Extracting: show that structured extraction is in progress; prevent duplicate extraction request.
- Review: show four cards, field values and warnings.
- Correction recording/processing: make target workflow clear; avoid mixing correction transcript with original dictation.
- Needs clarification: show exact ambiguous field/instruction and ask user to resolve.
- Confirmed: lock or clearly mark the confirmed snapshot; edits require reconfirmation.
- Printing: open print layout based on confirmed snapshot.
- Error: show actionable safe message and preserve prior draft whenever possible.
- Demo: persistent demo label on all relevant screens and print output.

## 4. Visual and interaction rules

- Do not use colour as the only warning signal; combine colour with text/icon/field label.
- Amber warning must be attached to the specific medicine/dosage field, not only to the page header.
- Keep patient information out of automatic audio readback.
- Readback is off by default.
- Show transcript finality status.
- Distinguish AI-generated and doctor-edited content where practical.
- Maintain keyboard focus and prevent Spacebar shortcut from firing when the user types in an input/textarea or uses a focused button/control.
- Keep retry action separate from clearing the document.
- Do not show fictitious confidence percentages.

## 5. Field editing

Editable fields must have explicit Save/Cancel semantics or a clearly defined immediate-save behaviour. The chosen interaction must preserve the previous valid value if the edit fails validation. Manual edits must persist in the in-memory doctor-corrected draft and must not be replaced silently by later model responses.

## 6. Confirmation and print affordances

Before confirmation, the UI should make the doctor review action explicit. Any blocking review warning must be resolved according to the approved clinical warning policy. Printing must use the confirmed content snapshot. Print view should omit buttons, waveform, live transcript controls and internal diagnostics. The exact print layout and required header/footer fields need product/clinical approval.

## 7. Privacy and shared-clinic environment

- Do not speak patient information automatically.
- Optional readback requires explicit enablement and action.
- Demo status must be visible.
- Avoid unnecessary display/log of provider credentials or internal technical data.

## 8. Accessibility and keyboard behaviour

Keyboard shortcut is part of the source requirement. The page must not hijack Spacebar in editable controls, when focus is on a button, or when an unrelated dialog is open. Recording state needs text and a visible indicator. Focus order through transcript, cards, warnings, edit and confirmation must be tested. A formal WCAG conformance claim is not made by this prototype specification.

## 9. Usability evaluation

Run a moderated walkthrough with a doctor representative using synthetic cases. Observe whether they can: start/stop capture, identify partial vs final transcript, find medication warnings, issue a correction, understand unresolved fields, confirm and print. Record confusion, errors and correction time. No usability study has yet been performed.
