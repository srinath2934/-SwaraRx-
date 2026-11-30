# Development Plan and Task Breakdown

- **Document ID:** SWR-DEV-001
- **Status:** PROPOSED — sequence and estimates require technical owner approval

## 1. Development strategy

Build the smallest reliable implementation of one end-to-end doctor workflow. Complete requirements and interface decisions before parallel implementation. Keep one FastAPI runtime and separate provider adapters. Use mocked providers for deterministic development tests; reserve real provider calls for manual integration tests with configured credentials.

## 2. Work packages

| WP | Work package | Key outputs | Dependencies | Exit condition |
|---|---|---|---|---|
| WP-01 | Project bootstrap | Repo, frontend, backend, Compose, `.env.example`, README | Scope and architecture baseline | Clean keyless Compose startup shows real UI |
| WP-02 | Frontend consultation shell | Main screen, four empty cards, mode status, keyboard rules | UX requirements | Screen states and keyboard interaction pass |
| WP-03 | Session/domain foundation | In-memory session manager, state transitions, Pydantic draft schema | Schema and session decisions | Session isolation/state tests pass |
| WP-04 | Audio capture | Microphone permission, push-to-talk, Spacebar, waveform | Audio format and app WS contract | Capture tests and device cleanup pass |
| WP-05 | App realtime transport | Browser ↔ FastAPI WebSocket contract | WebSocket protocol approval | Message ordering/error tests pass |
| WP-06 | Sarvam adapter | Backend connection, stream events, finalization, errors | Provider config and audio format | Mocked and live integration tests pass |
| WP-07 | Transcript UI | Partial/final distinction and transcript state | WP-05/WP-06 | Partial not used for extraction; final correlation works |
| WP-08 | Groq extraction | Prompt/schema request, response parse and errors | Clinical schema, model decision | Extraction tests and schema validation pass |
| WP-09 | Four-card rendering | Map approved schema fields to cards and warnings | WP-03/WP-08 | Data not lost or invented in rendering |
| WP-10 | Manual correction | Field edit and preservation semantics | Schema/state model | Manual edit tests pass |
| WP-11 | Voice correction | Correction audio, target patch, ambiguity control | Sarvam/Groq and patch schema | Targeted/no-collateral tests pass |
| WP-12 | Confirmation and print | Confirmed snapshot and print template | Clinical review/print decision | Print matches confirmed snapshot |
| WP-13 | Demo mode | Synthetic fixture, explicit load action, persistent DEMO label | Canonical schema | Keyless demo works and is never mistaken for live |
| WP-14 | Quality and submission verification | Functional, AI, safety, Docker and clone tests | All prior WPs | Release checklist evidence complete |

## 3. Suggested implementation order

1. Resolve SRS/schema/interface blockers.
2. Build repository and keyless UI shell first.
3. Build session state and domain schema.
4. Implement application WebSocket with mocked provider events.
5. Implement browser audio capture and format conversion.
6. Implement Sarvam adapter and final transcript pipeline.
7. Implement Groq extraction and validation.
8. Implement cards and correction workflows.
9. Implement confirmation/print.
10. Add demo fixture and verify separate keyless path.
11. Run tests and evidence capture; perform clean clone-and-run test.

## 4. Definition of Ready

A task is ready only when its requirement IDs are approved, inputs/outputs are defined, dependencies are known, errors are specified, tests/acceptance criteria exist and no blocking decision remains.

## 5. Definition of Done

A task is done only when code is implemented, tests are added, relevant tests pass, manual test is recorded where necessary, no unrelated fields are changed, secrets/data are protected, documentation and RTM are updated, and the coding agent reports exact files/tests/results/limitations. An implementation without evidence is not `VERIFIED`.

## 6. Estimation

No schedule or effort estimate is established in source documents. The technical owner should estimate after requirement review and provider proof-of-concept. Do not invent delivery dates.
