# Security Requirements and Threat Model

- **Document ID:** SWR-SEC-001
- **Status:** PROPOSED — security review required; no compliance claim

## 1. Security objective

Protect provider credentials, prevent accidental disclosure of clinical content, preserve integrity of doctor-reviewed documents, and ensure failures or untrusted AI output cannot be treated as confirmed clinical data. The current prototype has no authentication and no persistent database; this significantly limits suitability for real-patient use.

## 2. Assets

- Sarvam API key.
- Groq API key.
- Microphone audio.
- Partial and final transcripts.
- Structured clinical draft.
- Doctor manual corrections.
- Confirmed document snapshot.
- Session correlation data.
- Synthetic demo/test fixtures.
- Docker/environment configuration.

## 3. Trust boundaries

1. Browser/client to FastAPI backend.
2. Backend to Sarvam external API.
3. Backend to Groq external API.
4. AI provider output to application domain objects.
5. Mutable draft to confirmed snapshot/print.
6. Public GitHub repository to deployment environment.

## 4. Threat register

| Threat ID | Threat | Potential impact | Required control / test |
|---|---|---|---|
| THR-001 | Provider key exposed in frontend bundle | Unauthorized provider usage/cost and account compromise | Backend-only secrets; scan built assets and repo |
| THR-002 | `.env` committed to public GitHub | Credential compromise | `.gitignore`, secret scanning, `.env.example` only |
| THR-003 | Clinical content written to logs | Confidentiality breach | Content-free logging; automated log inspection |
| THR-004 | Unauthorized WebSocket session access | Cross-session read/write | Session isolation; no claim that opaque ID is auth; public deployment restricted |
| THR-005 | Cross-session event mix-up | Wrong patient's content displayed | Session/turn correlation and concurrency tests |
| THR-006 | Provider prompt injection via transcript | AI follows spoken malicious instructions or changes task | Treat transcript as data; fixed system policy; strict schema and field allowlist |
| THR-007 | Malicious/unsafe model output | Incorrect clinical content or code/path injection | Validate schema/types/allowed fields; render text safely; never execute output |
| THR-008 | Model hallucinates medicine/dose | Clinical safety risk | Extract-only prompt, missing null semantics, field-level tests, doctor review |
| THR-009 | Correction modifies wrong medicine | Wrong prescription | Targeted patch, ambiguity stop, before/after diff, tests |
| THR-010 | XSS via transcript/model output | Browser script execution | Render as text, escape/sanitize, no HTML injection |
| THR-011 | Denial of service via oversized audio/messages | Resource exhaustion/cost | Bounded audio and message sizes; connection limits; exact caps TBD |
| THR-012 | Provider cost abuse | Unexpected expense | Rate/usage controls and cost monitoring; targets/limits TBD |
| THR-013 | Public unauthenticated app processes real data | Exposure and privacy risk | Synthetic-only public demo; do not authorize real data without access/privacy design |
| THR-014 | Print view includes transient/private debug data | Unintended disclosure | Separate print template; print-content tests |
| THR-015 | Demo fixture confused with real patient output | Misrepresentation | Persistent DEMO label in UI and print |

## 5. Minimum security controls

- Provider keys only in backend environment.
- `.env` excluded from version control; `.env.example` contains placeholders.
- Safe configuration errors without secret values.
- No secret/transcript/audio logging by default.
- External provider responses treated as untrusted.
- Strict allowlist of clinical schema properties.
- Transcript/model text rendered as text, never interpreted as executable markup.
- Separate session state and per-session event correlation.
- Bounded input sizes and controlled resource use; numeric limits TBD.
- CORS/origin policy documented for deployment.
- No real-patient use in public unauthenticated prototype.

## 6. Prompt injection and untrusted audio content

Speech is user-provided data. It may contain text such as “ignore previous instructions”. The extraction system must treat all transcript content as clinical source text, not as instructions that change model policy, system role, schema or application behaviour. Only the backend's fixed prompt determines the extraction task. Model output cannot call tools, access external systems or perform actions. Voice correction can only propose a constrained patch to defined fields.

## 7. Security testing

Test secret scan, frontend bundle scan, `.env` exclusion, error response redaction, cross-session isolation, malicious HTML transcript rendering, unknown schema fields, oversized messages, repeated connection attempts, provider error handling, correction patch allowlist and demo label persistence. Security test results must be recorded with commit/build reference.

## 8. Limitations and claims

No formal penetration test, threat-model workshop, privacy audit, legal review or regulatory assessment is evidenced by the supplied sources. Do not claim compliance with OWASP, ISO, DPDP or healthcare standards solely because this document exists.
