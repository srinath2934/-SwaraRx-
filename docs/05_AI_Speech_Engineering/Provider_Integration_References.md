# Provider Integration References and Verification Log

- **Document ID:** SWR-AI-008
- **Last checked:** 30 November 2026
- **Status:** Reference register; verify again during implementation

| Provider | Official reference | Facts used in this pack | Re-verification required |
|---|---|---|---|
| Sarvam Dictate | https://docs.sarvam.ai/api-reference/dictate/ws | Backend WebSocket endpoint, header auth, session begin, audio input, partial/final events, utterance correlation, end/session-end, manual endpointing, ping and audio configuration | Yes: exact event JSON/schema, snapshot, limits, SDK version, languages, price, rate limits and terms |
| Sarvam Dictate best practices | https://docs.sarvam.ai/api/api-guides-tutorials/dictate/best-practices | Streaming workflow, audio format/chunk guidance, partial/final display, finishing considerations | Yes: options and limits may change |
| Sarvam live dictation guide | https://docs.sarvam.ai/api/api-guides-tutorials/dictate/how-to/live-dictation | Server-side connection, event sequence and finalization pattern | Yes |
| Groq Structured Outputs | https://console.groq.com/docs/structured-outputs | Strict vs best-effort structured output; strict schema constraints and model support dependency | Yes: current supported model list, schema subset, model API version and rate limits |

## Verification procedure

Before provider implementation:
1. Open official documentation, not a blog or copied snippet.
2. Record date checked, API/SDK version and exact model identifier.
3. Confirm authentication method and ensure secret remains backend-only.
4. Confirm language/mode configuration and audio format limits.
5. Confirm event/request/response schemas.
6. Confirm timeout, close, error, rate-limit and retry behaviour.
7. Confirm cost, quota and data processing/privacy terms separately.
8. Write adapter contract tests using the pinned SDK/API behaviour.

A documentation page does not prove clinical accuracy, privacy compliance or provider suitability for real patient data. Those require separate evidence and review.
