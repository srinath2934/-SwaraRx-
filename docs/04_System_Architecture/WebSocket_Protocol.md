# WebSocket Protocol Specification

- **Document ID:** SWR-WS-001
- **Protocol Version:** `1.0`
- **Status:** APPROVED — owner-approved prototype baseline (30 November 2026)
- **Related Documents:** `API_Contracts.md` (`SWR-API-001`), `Sarvam_Dictate_Integration.md` (`SWR-AI-002`), `Audio_Capture_and_Processing.md` (`SWR-AI-003`)

## 1. Two Separate WebSocket Connections

1. **Application WebSocket (`Browser ↔ FastAPI`):** `ws(s)://<host>/ws/consultation/{session_id}`
2. **Sarvam Dictate WebSocket (`FastAPI ↔ Sarvam`):** `wss://api.sarvam.ai/v2/dictate/ws` (authenticated server-side only via `api-subscription-key` HTTP header).

## 2. Approved Audio Contract (Client → Backend → Sarvam)

- **Audio capture in browser:** Web Audio API / `AudioWorkletNode` (with `ScriptProcessorNode` fallback only if AudioWorklet unavailable) capturing mono float samples and **resampling via linear/sinc DSP** to the exact declared rate before encoding.
- **Encoding:** `linear16` (signed 16-bit little-endian PCM, `int16`).
- **Channels:** `1` (mono).
- **Sample rate:** `16000` Hz (`16000` declared and actually resampled — never relabelled without resampling).
- **Chunk cadence:** ~`100 ms` per frame (`1600` samples = `3200` raw PCM bytes) sent as **binary WebSocket frames** during an active capture attempt.
- **Max turn duration guard:** `180` seconds (`~5.76 MB` PCM per attempt) to prevent unbounded memory growth (`OQ-010`).

## 3. Application WebSocket Framing (`Browser ↔ FastAPI`)

- **Text frames:** Versioned JSON control and domain events (`{ "v": "1.0", "type": "...", ... }`).
- **Binary frames:** Raw `linear16` mono `16000 Hz` PCM audio bytes belonging to the currently active `attempt_id`. Binary frames received when no capture attempt is active are safely ignored or return a non-fatal `INVALID_STATE_TRANSITION` error.

### 3.1 Client → Server JSON Messages

1. **`capture.start`** — Begin a dictation or voice-correction attempt:
```json
{
  "v": "1.0",
  "type": "capture.start",
  "attempt_id": "att-1",
  "mode": "DICTATION",
  "audio_config": {
    "encoding": "linear16",
    "sample_rate": 16000,
    "channels": 1
  }
}
```
   - `mode`: `"DICTATION"` (initial/append consultation note) or `"CORRECTION"` (targeted voice correction of current draft).

2. **`capture.stop`** — User released push-to-talk / Spacebar; finalize current turn:
```json
{
  "v": "1.0",
  "type": "capture.stop",
  "attempt_id": "att-1"
}
```

3. **`capture.cancel`** — User aborted active capture; discard provisional preview and preserve existing draft:
```json
{
  "v": "1.0",
  "type": "capture.cancel",
  "attempt_id": "att-1"
}
```

4. **`ping`** — Client keepalive:
```json
{ "v": "1.0", "type": "ping" }
```

### 3.2 Server → Client JSON Messages

Every attempt-scoped server event carries `attempt_id` so stale/late events from an earlier attempt cannot mutate UI state for a newer attempt.

1. **`session.ready`** (sent immediately on WebSocket accept):
```json
{
  "v": "1.0",
  "type": "session.ready",
  "session_id": "...",
  "sarvam_configured": false,
  "groq_configured": false,
  "session": { "...": "SessionDocumentState" }
}
```

2. **`recording.state`**:
```json
{
  "v": "1.0",
  "type": "recording.state",
  "attempt_id": "att-1",
  "mode": "DICTATION",
  "state": "RECORDING"
}
```
   (`state`: `"RECORDING" | "FINALIZING" | "CANCELLED" | "IDLE"`)

3. **`transcript.partial`** (provisional preview only — never triggers extraction):
```json
{
  "v": "1.0",
  "type": "transcript.partial",
  "attempt_id": "att-1",
  "utterance_idx": 0,
  "text": "Patient Ramesh 45..."
}
```

4. **`transcript.final`** (settled turn transcript):
```json
{
  "v": "1.0",
  "type": "transcript.final",
  "attempt_id": "att-1",
  "utterance_idx": 0,
  "mode": "DICTATION",
  "raw_text": "...",
  "final_text": "..."
}
```

5. **`extraction.started`** / **`correction.started`**:
```json
{
  "v": "1.0",
  "type": "extraction.started",
  "attempt_id": "att-1"
}
```

6. **`document.updated`** (emitted after Groq + Pydantic + deterministic checks succeed):
```json
{
  "v": "1.0",
  "type": "document.updated",
  "attempt_id": "att-1",
  "session": { "...": "SessionDocumentState" }
}
```

7. **`clarification.required`** (emitted when voice correction is ambiguous or out-of-scope; draft unchanged):
```json
{
  "v": "1.0",
  "type": "clarification.required",
  "attempt_id": "att-1",
  "patch_status": "CLARIFICATION_REQUIRED",
  "clarification_question": "Multiple medicines found. Which medicine should be changed to 3 days?",
  "candidate_matches": ["Dolo 650", "Augmentin 625"],
  "correction_text": "Change it to three days"
}
```

8. **`error`** (safe, non-leaking application error; preserves prior draft):
```json
{
  "v": "1.0",
  "type": "error",
  "attempt_id": "att-1",
  "code": "PROVIDER_UNCONFIGURED",
  "message": "Live speech recognition is unavailable because SARVAM_API_KEY is not set.",
  "retryable": false
}
```

9. **`pong`** — Response to client `ping`.

## 4. Backend ↔ Sarvam Dictate (`dictate-v1`) Mapping

Verified against `docs.sarvam.ai/api-reference/dictate/ws` and best practices:
- **Endpoint:** `wss://api.sarvam.ai/v2/dictate/ws` with query params:
  - `model=dictate-v1` (overridable via `SARVAM_MODEL` env var for dated snapshots)
  - `mode=codemix` (overridable via `SARVAM_MODE`)
  - `endpointing=manual` (matches push-to-talk Hold/Release semantics)
  - `encoding=linear16`
  - `sample_rate=16000`
  - **Note on `channels`:** Sarvam Dictate WebSocket assumes mono audio implicitly and rejects `channels` as an unknown query parameter (`HTTP 400`). Therefore `channels` MUST NOT be sent in the Sarvam WS query string, while the browser → backend `capture.start` `audio_config` still declares and validates `channels: 1`.
- **Auth header:** `api-subscription-key: <SARVAM_API_KEY>` (backend only).
- **Turn flow:**
  1. Receive `session.begin`.
  2. On `capture.start`: send `speech_start` to Sarvam.
  3. On binary audio frame: base64-encode PCM bytes and send `audio_input` to Sarvam.
  4. Relay `transcript.partial` events immediately to browser as provisional preview.
  5. On `capture.stop`: send `speech_end` followed by `end` to close the Sarvam turn cleanly, and **keep reading** Sarvam messages until `dictation.final` (matched by `utterance_idx`) and `session.end` arrive (bounded by configurable timeout, default `15s`).
  6. Only after `dictation.final` (non-empty) settles:
     - If `mode == "DICTATION"`: invoke `clinical/extractor.py` (Groq `openai/gpt-oss-20b` strict JSON schema) → Pydantic + deterministic checks → emit `document.updated`.
     - If `mode == "CORRECTION"`: invoke `clinical/correction_handler.py` → validate patch & check no collateral/manual-edit overwrites → emit `document.updated` or `clarification.required`.
  7. On `capture.cancel` or browser disconnect: close Sarvam turn/socket cleanly without invoking Groq extraction, preserving existing session draft.
