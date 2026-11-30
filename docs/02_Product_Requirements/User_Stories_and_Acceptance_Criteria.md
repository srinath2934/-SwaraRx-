# User Stories and Acceptance Criteria

- **Document ID:** SWR-US-001
- **Status:** PROPOSED — owner review required

## US-001 — Start dictation

**As a doctor,** I want to start dictation with one visible control or Spacebar, **so that** I can speak the note rather than type it.

Acceptance criteria:
1. The consultation screen presents a clear primary dictation control.
2. User activation requests microphone access when needed.
3. On successful capture, recording state is visible.
4. On denied permission, an explanatory error appears and recording does not start.
5. Spacebar works only when the page is in an eligible state and does not interfere with text entry.
6. No audio is captured before explicit user activation.

## US-002 — See recording feedback

**As a doctor,** I want to see that SwaraRx is listening, **so that** I know when my speech is being captured.

Acceptance criteria:
1. UI identifies recording state using text/icon and waveform or activity indicator.
2. Indicator stops when capture stops.
3. If audio capture fails, the UI shows an error rather than continuing to imply that recording is active.
4. UI distinguishes recording from provider processing.

## US-003 — Review transcript preview

**As a doctor,** I want to see provisional text while speaking, **so that** I can monitor transcription progress.

Acceptance criteria:
1. Partial provider events update a preview.
2. Preview is labelled provisional.
3. The system does not extract a clinical document from partial text.
4. The final provider event settles the relevant utterance and is not duplicated with prior partial text.
5. If no final event arrives, the system does not represent the draft as complete.

## US-004 — Generate structured clinical draft

**As a doctor,** I want the finalized transcript organized into clinical sections, **so that** I can review it quickly.

Acceptance criteria:
1. Extraction starts only after finalized transcript text exists.
2. Output uses the approved clinical schema.
3. Four cards appear: Patient Summary; Symptoms and Findings; Prescription; Follow-up.
4. Only explicitly stated facts are populated.
5. Missing fields remain missing/not stated.
6. Invalid output is rejected or marked as a processing failure; it is not shown as validated.

## US-005 — Review medicine details

**As a doctor,** I want medicine name and dose details clearly separated and uncertain fields highlighted, **so that** I can catch recognition errors.

Acceptance criteria:
1. Medicine, strength, dose, route, frequency, duration and instruction are separate fields where included in the approved schema.
2. Ambiguous or unavailable values are not silently selected.
3. A warning is attached to the affected field.
4. Top-two candidates appear only if a verified candidate catalogue and matching method are approved.
5. The `<85%` rule is applied only when a defensible confidence value is available and calibrated; otherwise manual review is used.

## US-006 — Correct by voice

**As a doctor,** I want to speak a correction, **so that** I do not need to repeat the whole consultation.

Acceptance criteria:
1. Doctor activates correction capture explicitly.
2. Correction audio is transcribed and finalized.
3. Extraction receives the current draft plus correction text.
4. The returned patch targets only intended field(s).
5. Patch is validated before application.
6. Ambiguous target causes clarification and no mutation.
7. Unrelated fields and manual edits remain unchanged.

## US-007 — Correct manually

**As a doctor,** I want to edit individual fields manually, **so that** I can fix recognition errors directly.

Acceptance criteria:
1. Editable fields are visibly indicated.
2. The edited value becomes part of the doctor-corrected draft.
3. Later AI operations do not silently overwrite it.
4. The user can review the modified content before confirmation.

## US-008 — Confirm document

**As a doctor,** I want to explicitly confirm the complete draft, **so that** the final document reflects my review.

Acceptance criteria:
1. The application presents a clear review/confirmation action.
2. Confirmation is unavailable while required unresolved safety warnings remain, according to the approved warning policy.
3. The confirmed snapshot matches the displayed doctor-reviewed content.
4. The UI visibly identifies confirmation state.
5. Changes after confirmation require a new confirmation before new final output (proposed behaviour; approve before implementation).

## US-009 — Print document

**As a doctor,** I want to print a confirmed document, **so that** I can produce a clean clinical record for the consultation.

Acceptance criteria:
1. Print action uses confirmed content only.
2. Print layout contains the four clinical sections and applicable fields.
3. Transient UI controls, waveform and debug labels are not printed.
4. Demo output remains labelled as synthetic demo data.
5. Print failure is communicated without changing the confirmed data.

## US-010 — Use demo without API keys

**As an evaluator,** I want to launch the application and load a sample consultation without secrets, **so that** I can inspect the prototype.

Acceptance criteria:
1. `docker compose up --build` starts frontend and backend without `.env`.
2. Main screen loads.
3. Missing live provider keys are clearly reported.
4. Demo requires explicit user action.
5. Fixture is synthetic and visibly labelled.
6. Demo uses the same schema and review UI as the live flow.
7. Demo output is not described as live recognition.

## US-011 — Recover from noisy/failed audio

**As a doctor,** I want to retry unclear audio without losing my existing document, **so that** one poor recording does not erase progress.

Acceptance criteria:
1. Failed/noisy state is visible.
2. The system offers retry guidance.
3. Current draft and manual corrections are preserved.
4. Retry creates a new capture attempt and does not append failed partial text to the prior final transcript.
5. A failed provider request is not replaced with fabricated content.

## US-012 — Optional readback

**As a doctor,** I want an optional spoken summary, **so that** I can hear a concise review if I choose.

Acceptance criteria:
1. Readback is off by default.
2. No patient details are spoken automatically.
3. If enabled, readback is explicitly triggered and limited to the approved summary content.
4. Unsupported language/voice behaviour is disclosed rather than silently substituted.

Readback provider/technology and voice configuration remain TBD; do not add an unapproved provider.
