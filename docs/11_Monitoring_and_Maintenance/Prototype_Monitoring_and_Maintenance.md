# Prototype Monitoring and Maintenance

- **Document ID:** SWR-OPS-001
- **Status:** PROPOSED — log schema and operating limits TBD

## 1. Scope

This is a prototype-level operational specification. The project does not include a production monitoring platform, distributed tracing stack, 24/7 on-call operation, autoscaling or disaster-recovery service. Do not imply those capabilities exist.

## 2. Minimum operational visibility

The operator should be able to distinguish:
- Frontend and backend startup status.
- Backend process health.
- Missing provider-key state.
- Application WebSocket connected/disconnected state.
- Sarvam provider connection/finalization failure category.
- Groq extraction/structured-output failure category.
- Pydantic/schema validation failure category.
- Session create/close/expiry events using non-sensitive identifiers.
- Demo mode vs live mode.

Numeric health/alert thresholds and logging platform are TBD.

## 3. Logging restrictions

Do not log raw audio, transcripts, patient names/identifiers, full clinical drafts, API keys or full provider payloads by default. Prefer operational metadata: component, timestamp, operation ID, session correlation ID (opaque), safe error code and duration. Ensure exception serialization does not accidentally include credentials or body content.

## 4. Monitoring metrics

Potential prototype metrics:
- Active session count in process memory.
- WebSocket connection/error count.
- Audio capture/turn completion count.
- Empty/final transcript failure count.
- Sarvam latency/error category.
- Groq latency/error category.
- Schema validation rejection count.
- Correction clarification/patch rejection count.
- End-to-end time to reviewable draft.

Do not collect patient content as metric labels. Retention/aggregation and telemetry provider are TBD; local console/log output may be adequate for prototype.

## 5. Recovery behaviour

- Provider failure is visible; no false successful output.
- A failed capture/extraction/correction does not clear the previous draft.
- Invalid output is rejected.
- Demo fixture remains available without keys.
- Backend restart may lose in-memory session state; this limitation must be disclosed.
- Exact retry/timeout values are set after provider contract verification.

## 6. Maintenance

- Record provider model/API and SDK changes.
- Re-run speech, extraction and correction regression tests after prompt/model/provider changes.
- Update `.env.example` when actual config variables change.
- Keep dependency versions recorded and security updates reviewed.
- Verify Docker startup after dependency or container changes.
- Update known limitations and release checklist.

## 7. Acceptance

The prototype ops baseline is acceptable when safe logs, failure categories, keyless mode, session limitation disclosure, provider error handling and regression procedure are implemented and inspected. No production SLA/uptime claim is authorized.
