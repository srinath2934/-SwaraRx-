# Third-Party Processing Register

- **Document ID:** SWR-SEC-002
- **Status:** BLOCKED for real-patient data until provider due diligence is completed

| Provider | Data potentially sent | Purpose | Credential location | Facts still to verify |
|---|---|---|---|---|
| Sarvam AI Dictate | Microphone audio and required session/audio metadata | Speech recognition and transcript events | Backend only | Retention, training use, region, subprocessors, deletion, security, terms, rate limits, price |
| Groq | Finalized transcript and current draft/correction text as required | Clinical extraction and correction interpretation | Backend only | Retention, training use, region, subprocessors, deletion, security, terms, model availability, price |
| Docker/local runtime | Application code/configuration; session memory | Run frontend/backend locally | Local operator | Host machine controls and access policy |
| Browser print facility | Confirmed document content | Print or save document | User/browser | Local print destination and output handling |

## Rules

- Do not assume external provider inputs are not retained or are excluded from training without current written provider terms.
- Do not send real patient data before privacy/legal approval.
- Do not put raw provider payloads containing clinical content into logs or test reports.
- Keep exact provider API/model/terms version and review date in release evidence.
- Provider substitution requires approval and a new data processing review.
