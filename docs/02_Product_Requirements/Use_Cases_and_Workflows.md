# Use Cases and Detailed Workflows

- **Document ID:** SWR-UC-001
- **Status:** PROPOSED — product and UX validation required

## Actors

Primary actor: Doctor. Supporting systems: Browser, FastAPI backend, Sarvam Dictate, Groq. Evaluator/operator may load synthetic demo data.

## UC-01 — Start and complete a dictation

**Goal:** Create a finalized transcript and structured clinical draft from one doctor-initiated note.  
**Preconditions:** App is open; microphone permission is available or can be requested; live provider keys are configured.  
**Trigger:** Doctor presses the Dictate control or eligible Spacebar shortcut.

### Main success path
1. UI enters `REQUESTING_MICROPHONE` if permission is not yet granted.
2. On permission success, UI enters `RECORDING` and displays recording indicator.
3. Frontend creates audio capture stream using the approved format.
4. Frontend establishes/uses the application WebSocket session.
5. Backend establishes Sarvam streaming session using backend credential and approved session configuration.
6. Backend sends audio chunks to Sarvam according to actual sample rate/encoding and provider chunk constraints.
7. Sarvam partial transcript events are relayed as provisional preview.
8. Doctor releases control/stops according to approved push-to-talk interaction.
9. Backend sends the provider speech-end/end-of-turn control required by configured endpointing mode.
10. Backend continues reading provider events until the relevant final transcription is received.
11. UI marks final text as finalized.
12. Backend sends finalized transcript to Groq for extraction.
13. Groq returns structured candidate output.
14. Backend validates schema/types and runs deterministic review checks.
15. UI shows four clinical cards and review warnings.

### Postconditions
A reviewable draft exists in the current in-memory session, linked to the final transcript. It is not confirmed until the doctor explicitly confirms.

### Alternative paths
- Microphone permission denied: show error, no provider call.
- Provider credential missing: keep app usable, show `key not set`, offer demo action separately.
- Provider connection failure: show live processing error; preserve current draft.
- Empty transcript: show retry state; do not call extraction on empty text.
- Partial/final ordering differs: correlate by provider utterance identifier; final content replaces the corresponding preview.
- Audio format mismatch: fail with actionable error; do not mislabel the sample rate.
- Session disconnect: mark operation incomplete; do not show a successful finalized document.

## UC-02 — Issue a voice correction

**Goal:** Change only the field intended by the doctor.  
**Preconditions:** A draft exists; doctor activates correction capture.  
**Trigger:** Doctor speaks a correction such as “Change Augmentin to 3 days” or “Remove Pan-D”.

### Main path
1. UI indicates correction capture mode.
2. Audio is sent through the same backend/Sarvam route.
3. Partial correction text is preview only.
4. Finalized correction text is received.
5. Backend sends current draft plus correction text to Groq.
6. Groq returns a structured patch, not an unrestricted replacement document, where provider/schema allows.
7. Backend validates patch structure and target fields.
8. Backend checks that target identity is unambiguous.
9. Backend applies patch to a copy of the current draft.
10. Backend compares before/after fields and rejects unintended collateral mutations.
11. UI shows updated field(s) and marks them for doctor review.
12. Doctor verifies the change; final confirmation is still required.

### Alternative paths
- Correction target ambiguous: ask doctor to select/say which medicine/field; apply no change.
- Patch malformed: reject; keep prior draft.
- Patch attempts to add an unstated clinical fact: reject or flag; do not apply.
- Correction removes a field: represent as an explicit removal action, not ambiguous null semantics; exact patch contract must be approved.

## UC-03 — Manual field edit

**Goal:** Allow doctor to repair an AI output without re-speaking it.  
**Preconditions:** Review card exists.  
**Main path:** doctor enters edit mode for a field, updates value, saves, UI shows doctor-edited state, validation checks allowed shape, draft remains unconfirmed.  
**Alternative:** Invalid value is not saved as valid; show field-level error and retain last valid value. No clinical validation is implied by type validation.

## UC-04 — Review and confirm

**Goal:** Establish doctor-approved content.  
**Preconditions:** Structured draft exists.  
**Main path:** Doctor reviews each card, resolves required warnings, invokes Confirm, app creates a confirmed snapshot, state changes to `CONFIRMED`, confirmation timestamp/state may be shown. Exact timestamp handling/time zone TBD.  
**Alternative:** Required unresolved medication/dosage warning prevents confirmation according to approved policy; doctor must resolve or explicitly document an approved exception. Do not allow silent bypass.

## UC-05 — Print confirmed document

**Goal:** Produce a clean paper/PDF output.  
**Preconditions:** Confirmed snapshot exists.  
**Main path:** UI opens print view using the confirmed snapshot, hides interaction controls, preserves values, invokes browser print.  
**Alternative:** Browser print blocked/cancelled: retain confirmation; display print cancelled/failed status; do not change content.

## UC-06 — Load demo consultation

**Goal:** Demonstrate four-card UI without live credentials.  
**Preconditions:** App main screen loads; demo fixture exists.  
**Main path:** Evaluator explicitly selects Load Sample Consultation; backend returns a fresh copy of synthetic fixture; UI marks DEMO; user may inspect/edit/confirm/print; all views continue showing demo status.  
**Alternative:** Fixture/schema mismatch: show demo unavailable and error ID; do not fabricate replacement fields.

## UC-07 — Keyless startup

**Goal:** Ensure evaluator can launch app without secrets.  
**Main path:** Docker Compose starts frontend/backend; configuration detects absent credentials without failing startup; frontend loads main screen; live feature reports key not set; demo option available.

## State invariants across use cases

- Partial transcript never becomes extraction input.
- Failed attempts do not erase existing draft or edits.
- A new provider result is associated with the correct session/utterance.
- Manual edits are not silently overwritten.
- Confirmed content is a distinct snapshot.
- Printing is from confirmed content only.
- Demo content is never labelled live.
