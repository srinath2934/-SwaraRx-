# Sarvam AI Dictate Integration Specification

- **Document ID:** SWR-AI-002
- **Status:** PROPOSED — protocol verified against official reference on 30 November 2026; selected configuration and integration tests pending
- **Provider role:** Speech recognition and transcript output

## 1. Responsibility

Sarvam Dictate receives audio and returns partial/final transcription events. It is the speech-recognition component only. It does not produce the authoritative clinical document and must not be asked to diagnose or prescribe. Groq receives the finalized transcript for clinical field extraction.

## 2. Connection and credentials

Official provider reference lists the WebSocket endpoint:

`wss://api.sarvam.ai/v2/dictate/ws`

Authentication uses the `api-subscription-key` request header. The provider documentation states that putting the key in the URL query string is refused. The connection must be opened by FastAPI/backend, not directly from browser JavaScript. Never send the key to the client or expose it in frontend bundle, logs or error payloads.

## 3. Session sequence

Provider-documented high-level flow:

1. Backend opens provider WebSocket with required authentication header and approved query configuration.
2. Backend receives `session.begin` indicating provider session readiness.
3. Backend may send `config.update` for supported configuration such as style/vocabulary/context/output rules if approved.
4. Backend streams audio messages using the provider's documented `audio_input` event format.
5. Backend receives `transcript.partial` events during speech; these are provisional UI preview only.
6. Backend receives finalized turn output through `dictation.final`. Correlate by `utterance_idx`. Provider docs warn that a final raw transcript event for a later utterance may arrive before a previous utterance's dictation-final event; do not assume all event types arrive in a single global order.
7. Backend sends `end` when the session/turn should close and continues reading until `session.end`.
8. Only after final transcript is accepted by the app should Groq extraction begin.

Exact JSON property structure must be sourced from the current API reference or pinned SDK version during implementation. Do not invent provider payload fields from this summary.

## 4. Push-to-talk / endpointing

The provider reference describes `endpointing=manual` with explicit `speech_start` and `speech_end` messages for push-to-talk. This matches the source requirement for button/Spacebar-initiated dictation more directly than an always-on microphone. The implementation must align button press/release semantics, cancel behaviour and provider turn finalization with the approved UX. If one hold produces a single utterance, verify that provider's manual endpointing behaviour and how the final event is correlated.

Do not assume client-side stop immediately means provider final transcript is ready. The backend must continue reading provider events until the final result is received or a controlled timeout/error occurs.

## 5. Audio format and streaming constraints

Current provider reference describes raw, headerless, mono audio and supported encodings including `linear16`, `linear32`, `mulaw` and `alaw`. It describes `linear16` as signed 16-bit little-endian and sample rates including 16000 and 8000 Hz. The provider warns that declared sample rate must match the actual signal; it may not detect mismatch, and transcription/billing can be wrong if audio is mislabelled. The browser capture pipeline must therefore either supply the exact rate or perform real resampling before declaring a different rate.

Current best-practices docs describe audio sent at approximately real-time speed and chunk limits that vary by `stream_type` (balanced/fast). Verify exact maximum chunk duration for the selected mode before implementation. Do not hardcode chunk assumptions from an outdated SDK example.

The project has not approved sample rate, encoding, browser capture MIME type, resampling algorithm, chunk length or buffering limit. These remain `TBD` until the technical owner selects a configuration and integration tests confirm it.

## 6. Modes and text finishing

Provider docs list modes such as:
- `transcribe`: provider's recognized script output.
- `verbatim`: preserves fillers/repetitions and may represent numbers as words.
- `translit`: Latin-script output.
- `codemix`: language script with English terms/names in Latin script.

The source prompt uses mixed Indian speech and examples in Hinglish/Tanglish. `codemix` is a candidate, not yet an approved universal setting. Evaluate by language and example. Also verify transcript finishing options (where supported). A cleanup mode may remove fillers or repetitions but can change text. In clinical content, do not lose negation, number, unit, medicine name or instruction. Keep raw/final distinctions where the API offers them.

## 7. Vocabulary/context configuration

Provider documentation describes configurable vocabulary/context and warns that vocabulary can affect recognition, including incorrectly replacing a correctly spoken term. Do not upload an unverified complete pharma catalogue or allow a generic vocabulary list to override speech without review. Any custom term list must be curated, versioned and approved; include false-friend and similar-sounding medicine tests. The original source asks for custom medical vocabulary but does not supply a catalogue.

## 8. Keepalive, finalization and provider lifecycle

Provider documentation describes quiet socket closure after approximately 60 seconds without a client message and supports ping/keepalive. Implement only as required by the selected session pattern. Read messages continuously; provider docs warn slow consumers may lose partial/VAD/pong messages and may be closed. On provider close/error, map to a safe application error. Handle documented close classes such as normal end, protocol error, invalid UTF-8, idle/session timeout, message too large, provider internal failure, service restart and overload. Exact mapping to app error codes must be defined in the adapter.

## 9. Error handling

Handle at least: failed handshake, missing/invalid key, invalid URL config, rejected audio settings, provider error event, close before final, overload/rate limit, idle closure, oversized message, service restart, incomplete utterance and empty final output. Preserve current draft. Do not convert a failed turn into a successful blank transcript.

## 10. Tests

Use mocked provider event streams to test partial/final order, duplicate final, multiple `utterance_idx`, late partial after final, normal end/session.end, close before final, ping/pong, invalid audio metadata, provider auth failure and overload. A separate live integration test should use a controlled synthetic/consented audio sample and record model snapshot, configuration, environment, timestamp and observed output. Do not put the API key or sensitive audio in test evidence.

## 11. Official references

- WebSocket API: https://docs.sarvam.ai/api-reference/dictate/ws
- Best practices: https://docs.sarvam.ai/api/api-guides-tutorials/dictate/best-practices
- Live dictation guide: https://docs.sarvam.ai/api/api-guides-tutorials/dictate/how-to/live-dictation

Reviewed 30 November 2026; re-check before implementation/release.
