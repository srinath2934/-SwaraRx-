# Functional Completion Tracker

- **Last Updated:** 2026-11-30

| Feature | Frontend | Backend | Integration | Test | Status |
|---|---|---|---|---|---|
| Microphone capture | `useAudioRecorder.ts` | `audio_handler.py` | Binary PCM16 @ 16kHz mono | Chromium fake-audio WAV E2E + unit tests | Tested |
| WebSocket connection | `consultationSocket.ts` | `websocket.py` | `/ws/consultation/{session_id}` | `test_websocket_flow.py` + live WS E2E | Tested |
| Sarvam transcription | `TranscriptPreview.tsx` | `sarvam_provider.py` | `wss://api.sarvam.ai/v2/dictate/ws` | Live TTS speech + mocked `test_audio_and_sarvam.py` | Tested |
| Final transcript | `ConsultationPage.tsx` | `session_manager.py` | `transcript.final` | `test_websocket_flow.py` + Chromium E2E | Tested |
| Groq extraction | `ConsultationPage.tsx` | `groq_provider.py`, `extractor.py` | `openai/gpt-oss-20b` strict schema | Live Groq (`2.94s`) + `test_clinical_extraction_and_safety.py` | Tested |
| Clinical validation | `ReviewWarning.tsx` | `clinical_checks.py`, `schemas.py` | `AMBER_REVIEW`, `CONFIDENCE_UNAVAILABLE` | `ClinicalCards.test.tsx` + backend safety tests | Tested |
| Patient summary | `PatientSummaryCard.tsx` | `schemas.py` | REST + WS `document.updated` | `ClinicalCards.test.tsx` + Chromium E2E | Tested |
| Symptoms and findings | `SymptomsCard.tsx` | `schemas.py` | REST + WS `document.updated` | `ClinicalCards.test.tsx` + Chromium E2E | Tested |
| Prescription | `PrescriptionCard.tsx` | `clinical_checks.py` | Separate fields + manual review flags | `ClinicalCards.test.tsx` + Chromium E2E | Tested |
| Follow-up | `FollowUpCard.tsx` | `schemas.py` | Verbatim timing preserved | `ClinicalCards.test.tsx` | Tested |
| Voice correction | `SpeakButton.tsx` | `correction_handler.py` | `CORRECTION` WS/REST + clarification | `test_edits_corrections_confirm_and_isolation.py` | Tested |
| Manual editing | Card inline editors | `routes.py` `PATCH /document` | `DOCTOR_EDITED` provenance preserved | `ClinicalCards.test.tsx` + backend tests | Tested |
| Demo consultation | `ConsultationPage.tsx` | `routes.py` `POST /demo/consultation` | `sample_consultation.json` | `test_health_and_demo.py` + Chromium E2E | Tested |
| Confirmation | `ConfirmPrintActions.tsx` | `session_manager.py` `POST /confirm` | Blocks on open blocking flags | `ConfirmAndPrint.test.tsx` | Tested |
| Printing | `ConfirmPrintActions.tsx` | Confirmed snapshot | `.print-sheet` vs `.no-print` | `ConfirmAndPrint.test.tsx` | Tested |
| Docker startup | `frontend/Dockerfile` | `backend/Dockerfile` | `docker-compose.yml` ports 3000 & 8000 | `docker compose up -d --build` + Chromium E2E | Tested |
| Keyless startup | `ConsultationPage.tsx` | `settings.py` | `GET /api/health` + Demo flow | `test_health_and_demo.py` + `ConsultationPage.test.tsx` | Tested |
