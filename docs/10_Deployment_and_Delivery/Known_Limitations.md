# Known Limitations

1. **In-memory session storage only:** Sessions are stored in Python process memory (`SessionManager`). Restarting the backend or scaling to multiple workers clears all active drafts. No database is used in this prototype.
2. **Confidence unavailable (`CONFIDENCE_UNAVAILABLE`):** Neither Sarvam Dictate v2 nor Groq provides per-field drug confidence scores or a verified top-2 drug catalogue match. Every extracted prescription item therefore emits an `AMBER_REVIEW` warning requiring manual clinician verification.
3. **Render Free-tier cold starts:** On Render's Free plan, `swararx-backend` sleeps after inactivity and can take 30–50 seconds to wake on the first request (`CONNECTING...` is shown until `/api/health` responds).
4. **No authentication / patient-data persistence:** Intended strictly as a hackathon prototype; do not enter real identifiable patient health information (PHI) in public deployments.
5. **Browser microphone & Web Audio (`ScriptProcessorNode`):** Uses `ScriptProcessorNode` for 16 kHz PCM resampling (triggers a non-fatal browser deprecation console warning; functional in Chromium/Firefox/Safari).
6. **Print-only output:** No EMR cursor injection, WhatsApp, or external EHR integration is included in this web prototype.
