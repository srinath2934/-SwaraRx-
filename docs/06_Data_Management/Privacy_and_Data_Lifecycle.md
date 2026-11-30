# Privacy and Data Lifecycle Requirements

- **Document ID:** SWR-PRIV-001
- **Status:** BLOCKED for real-patient use; prototype safeguards proposed

## 1. Purpose and scope

Identify privacy controls for microphone audio, speech transcripts and structured clinical drafts. The prototype has no database, but absence of persistent storage does not mean there is no personal-data processing. Audio and transcript content may be transmitted to external AI providers.

## 2. Prototype-safe default

- Use synthetic/demo data for examples and evaluation.
- Do not use real patient audio/notes in public demos or automated tests.
- Do not log raw audio, transcripts, patient identifiers or clinical drafts by default.
- Do not store provider keys in browser code or Git.
- Do not introduce persistent storage without approved data lifecycle and security design.
- Keep readback off by default because patient details may be overheard.

## 3. Data lifecycle stages

| Stage | Data | Required control | Current status |
|---|---|---|---|
| Capture | Audio | Explicit push-to-talk; microphone indicator; no wake word | Source requirement |
| Transmission to backend | Audio frames | Protected transport outside local development; bounded buffering | Exact deployment configuration TBD |
| Provider processing | Audio / transcript | Verify provider terms, processing location, retention and training-use | BLOCKED for real-patient data |
| Session processing | Transcript/draft/corrections | In-memory only; no content logs by default | Owner decision; expiry TBD |
| Confirmation | Confirmed document | Doctor review and confirmation | Source requirement |
| Print | Clinical document | Print only confirmed snapshot | Proposed requirement |
| Cleanup | Audio/session content | Defined cleanup and session expiry | TBD |

## 4. External provider due diligence

Before any real patient data is sent, obtain and review current Sarvam and Groq contractual/service documentation for:
- Whether inputs/outputs are retained and for how long.
- Whether data is used for model training or service improvement.
- Processing region and data transfers.
- Subprocessors.
- Deletion mechanisms and deletion confirmation.
- Security controls, incident notification and access policies.
- Applicable data processing agreement/terms.
- API logging and support access.

This pack does not establish those provider facts. Do not infer them from a marketing page or assume they are the same for every plan/API product.

## 5. Consent and notice

The prototype sources do not supply approved recording-consent language, legal basis, clinic notice process or patient-facing disclosure. A real-patient pilot must not begin until the responsible legal/privacy reviewer confirms what notice, consent or other lawful basis applies in the intended deployment context and how it is recorded. Do not invent a consent modal and call it legally sufficient.

## 6. Data subject and user controls

The prototype does not include patient accounts or permanent record management. If a request is made to delete a session, the current implementation behaviour must be defined. At minimum, the doctor should be able to end a session and the application should clear in-memory state according to an approved policy. Exact cleanup semantics are TBD.

## 7. Security and privacy limitations

There is no login/authentication in current scope. Therefore a publicly accessible deployment must not accept real patient content unless a separate approved access-control/privacy design is introduced. Keyless startup and a public demo are competition requirements, not permission for public use with patient records.

## 8. Review gate

A privacy/legal reviewer must approve: intended use, data classification, consent/notice, provider data terms, transfer region, retention/deletion, logging, public deployment exposure and real-patient test protocol. Until that review, use synthetic data only.
