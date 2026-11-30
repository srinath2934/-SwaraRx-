# Current and Target Business Workflow

- **Document ID:** SWR-BIZ-004
- **Status:** DRAFT — validate with doctor representative

## 1. Current workflow hypothesis

The original idea describes this workflow:

1. Doctor completes or conducts a short consultation.
2. Doctor has clinical information in mind or in rough notes.
3. Doctor types patient symptoms/findings, medicine names, dose/frequency/duration and follow-up into existing clinic software.
4. Complex medical terms and Indian medicine brand spellings increase typing effort.
5. During patient rush, records may be delayed or incomplete; some documentation may continue after clinic hours.

This is the submitted problem hypothesis. Exact clinic workflow varies by practice and has not been independently observed in the supplied sources.

## 2. Target prototype workflow

1. Doctor opens the SwaraRx web application.
2. Doctor grants microphone permission if the browser requests it.
3. Doctor starts push-to-talk using the on-screen control or Spacebar.
4. UI shows active recording state and waveform/level indication.
5. Browser audio is sent to the FastAPI backend.
6. Backend forwards audio to Sarvam Dictate using the approved provider contract.
7. Partial transcript appears as provisional preview only.
8. When a finalized transcript is received, UI marks it final and backend initiates Groq extraction.
9. Groq returns the structured clinical draft using the approved schema.
10. Backend validates field types/shape and applies deterministic review checks.
11. UI renders Patient Summary, Symptoms and Findings, Prescription, and Follow-up cards.
12. Doctor reviews each field and any warnings.
13. Doctor makes voice correction or manual edit as required.
14. Voice correction is transcribed, mapped to a targeted field patch, validated and displayed for doctor review.
15. Doctor explicitly confirms the complete document.
16. SwaraRx prepares the printable document using the confirmed snapshot.
17. Doctor prints or uses browser print/save functionality.

## 3. Alternative and exception flows

- **Microphone denied:** show clear permission error; do not show active recording.
- **No audio / silence:** do not claim transcription success; allow retry.
- **Noisy audio:** display the source-required retry message or equivalent approved copy; preserve existing draft.
- **Provider unavailable:** retain current session content, show provider failure and do not fabricate transcript.
- **Partial only, no final:** keep preview marked provisional; do not extract.
- **Empty final transcript:** show empty/unrecognized state; do not create clinical fields.
- **Groq malformed output:** reject draft update; retain transcript; show safe error/retry path.
- **Missing values:** leave them blank/not stated or mark review; do not infer.
- **Ambiguous medication or correction:** ask doctor to clarify; do not choose.
- **Session lost on restart:** disclose in-memory limitation; do not claim recovery of lost server state.
- **Missing API keys:** show main screen and demo option; live path reports `key not set`.

## 4. Process boundaries

The web prototype ends at its own confirmed printable document. It does not insert content into arbitrary clinic software, send a WhatsApp message, write to an EMR, create a permanent patient record, or manage the clinic. These are excluded unless the owner formally changes scope.

## 5. Workflow acceptance

A complete demonstration must show one live voice path with configured keys: start → speak → partial preview → final transcript → structured four-card draft → correction/review → confirm → print. A separate keyless path must show main-screen startup and explicit demo fixture. Demo mode must not be confused with the live path.
