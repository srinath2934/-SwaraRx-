# Demo Mode and Known Limitations

- **Document ID:** SWR-DEP-002
- **Status:** PROPOSED — fixture contents and final UI labels require approval

## 1. Demo purpose

Provide a keyless way for an evaluator to inspect the clinical-card/review/confirmation/print workflow while live provider credentials are unavailable. Demo mode does not prove speech recognition, AI extraction quality or provider availability.

## 2. Demo behaviour

1. Main application starts without `.env` or provider keys.
2. User explicitly selects Load Sample Consultation.
3. Backend loads a synthetic fixture that matches the canonical clinical schema.
4. Backend creates a fresh session copy.
5. Frontend marks the session `DEMO` and keeps the marker visible.
6. User can review/edit/confirm/print the sample under the same interaction rules as live data.
7. Print output retains the demo label.
8. Loading another demo creates a fresh copy; source fixture is unchanged.

Do not auto-load the fixture and do not claim the fixture came from live audio.

## 3. Live vs demo mode

| Behaviour | Live mode | Demo mode |
|---|---|---|
| Input | Microphone audio | Synthetic JSON fixture |
| ASR | Sarvam Dictate | None |
| Clinical extraction | Groq | Predefined schema-valid example |
| Credentials | Required | Not required |
| Status label | LIVE / provider status | DEMO / SYNTHETIC DATA |
| Evaluation proves | Live audio path if shown with credentials | UI review/print path only |

If live provider request fails, do not silently change mode. User must deliberately select demo.

## 4. Known limitations

- Prototype is web-only; no arbitrary desktop cursor injection.
- No external EMR integration.
- No login/authentication or role management.
- No database, permanent records or consultation history.
- In-memory state is lost when backend restarts and is not shared between multiple workers.
- Live ASR requires Sarvam credentials and external network.
- Clinical extraction/correction requires Groq credentials and external network.
- Provider language quality and supported combinations must be tested; no universal Indian-accent guarantee.
- Top-two medicine matching and numeric 85% confidence logic are blocked pending confidence source/catalogue definition.
- No WhatsApp sending integration.
- No diagnosis/treatment recommendation.
- Print layout and required clinic/patient metadata need doctor review.
- No production monitoring/availability or compliance claim.

## 5. Evaluator disclosure

The README/demo should clearly explain that keyless mode uses synthetic fixture data and live microphone-to-AI processing requires configured provider credentials. A live demo video must show an actual microphone interaction when required by the submission brief; screenshots or fixture-only playback are not a substitute.
