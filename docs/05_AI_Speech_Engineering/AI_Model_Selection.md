# AI Model and Provider Selection

- **Document ID:** SWR-AI-001
- **Status:** APPROVED — owner-approved prototype baseline (`dictate-v1` + `openai/gpt-oss-20b`, 30 November 2026)
- **Review date for external references:** 30 November 2026

## 1. Owner-selected provider roles

| Capability | Selected provider | Responsibility | Boundary |
|---|---|---|---|
| Speech-to-text | Sarvam AI Dictate | Convert doctor speech to transcript events and finalized text | Does not decide clinical fields or prescribe |
| Clinical extraction | Groq | Extract explicitly stated content from final transcript into structured data | Does not diagnose or add unstated information |
| Voice correction interpretation | Groq | Interpret finalized correction text against current draft and propose targeted field changes | Must not rewrite unrelated fields or guess ambiguous intent |
| Schema validation | Python/Pydantic | Validate types/shape and required structure | Not an AI model; not clinical verification |
| Deterministic review | Python rules | Identify configured missing/ambiguous/invalid states | Must not infer clinical values |

These responsibilities are owner decisions in the project handoff. Do not substitute providers or combine their responsibilities without approved change.

## 2. Selected Prototype Model Pins (Pending Live Verification)

### Sarvam Dictate (`SARVAM_MODEL`)
- **Pinned baseline:** `dictate-v1` (env-configurable via `SARVAM_MODEL`, default `dictate-v1`).
- **Mode (`SARVAM_MODE`):** `codemix` (default; supports mixed Indian-language and English medical terms in Latin script, env-configurable for `transcribe`/`verbatim`/`translit` comparison).
- **Endpointing (`SARVAM_ENDPOINTING`):** `manual` (`speech_start` / `speech_end` synchronized with push-to-talk).
- **Audio config:** `linear16` mono at `16000` Hz (browser resamples actual audio before transmission).
- **Note:** Record the exact dated snapshot served and live integration test results in `Test_Evidence_and_Defect_Log.md` once run with live credentials.

### Groq (`GROQ_MODEL`)
- **Pinned baseline:** `openai/gpt-oss-20b` (selected for lower latency while supporting Groq Structured Outputs `strict: true`; env-configurable via `GROQ_MODEL`).
- **Structured Output Mode:** `response_format: { "type": "json_schema", "json_schema": { "strict": true, ... } }` per verified Groq Structured Outputs docs (`console.groq.com/docs/structured-outputs`).
- **Schema constraints honored:** All properties on every object are listed in `required`, `additionalProperties: false` is set on every object, and absent values use `null`.
- **Verification guard:** Backend always runs Pydantic v2 validation + deterministic clinical checks after Groq returns; schema validity does not establish clinical correctness.

## 3. Sarvam Mode and Finishing Policy

- Official Dictate docs list `transcribe`, `verbatim`, `translit`, and `codemix`.
- `codemix` is selected as the prototype default for Indian English, Hinglish, and Tanglish consultations; live evaluation must still verify that drug names, numeric dosages, frequency shorthand (`BD`/`TDS`/`SOS`), and negations are not dropped.
- Preserve both `raw_transcript` (when provided by `transcript.final`) and `final_transcript` (`dictation.final`) in session turn records.

## 4. Provider Selection & Evaluation Criteria

Provider suitability must be verified against:
1. Language and code-switching coverage (`en-IN`, Hinglish, Tanglish, etc.).
2. Medical vocabulary and Indian brand-name transcription.
3. Numeric accuracy for strength, dose, frequency, and duration.
4. Partial/final streaming order and manual endpointing reliability.
5. Audio format and chunk constraints.
6. Latency and error handling under defined test conditions.
7. Data processing, retention, training-use, and regional processing terms (`OQ-011`).

## 5. Failover

No alternative provider is selected in the current architecture. Do not add fallback providers automatically. If Sarvam or Groq is unavailable, show the service failure and preserve current work; use the separate synthetic demo only when the user explicitly selects demo mode. Provider replacement requires an ADR and quality comparison.

## 6. Official References

- Sarvam Dictate WebSocket: https://docs.sarvam.ai/api-reference/dictate/ws
- Sarvam Dictate best practices: https://docs.sarvam.ai/api/api-guides-tutorials/dictate/best-practices
- Groq Structured Outputs: https://console.groq.com/docs/structured-outputs

Verified on 30 November 2026; re-verify during live credential testing.
