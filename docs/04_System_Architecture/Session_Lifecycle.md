# In-Memory Consultation Session Lifecycle

- **Document ID:** SWR-ARCH-006
- **Status:** PROPOSED — TTL and cleanup timing TBD

## 1. Purpose

Define a temporary in-memory representation of one consultation. No database is used in the current prototype. The session manager must prevent content from one consultation being mixed with another.

## 2. Session contents

The session may contain:
- Opaque session identifier.
- Mode: `LIVE` or `DEMO`.
- Session lifecycle status.
- Capture attempt identifier(s).
- Provider utterance identifier(s).
- Partial transcript preview by turn.
- Finalized transcript by turn and ordered transcript text.
- Structured extraction draft.
- Doctor-corrected draft.
- Review flags.
- Confirmation status and confirmed snapshot.
- Non-sensitive timestamps/correlation metadata.

Do not retain raw audio in session state unless strictly required for streaming/buffering and covered by an approved cleanup policy. Provider credentials are never session data.

## 3. Proposed session state model

`CREATED → ACTIVE → DRAFT_AVAILABLE → REVIEW_REQUIRED → CONFIRMED → CLOSED`

`ERROR` may occur for an operation without deleting the prior valid draft. A state transition must be guarded. For example, `CONFIRMED` is not reachable when no valid draft exists; `PRINTED` is not a session state unless a print event is explicitly tracked.

## 4. Capture attempt isolation

Each recording attempt needs a unique attempt/correlation ID. Partial/final events from an earlier attempt must not update a newer attempt. Provider utterance IDs must be retained to settle each turn. Correction capture must be distinguished from original consultation dictation.

## 5. State preservation

- Failed audio attempt preserves prior draft and doctor edits.
- Failed extraction preserves final transcript and prior draft.
- Failed correction patch leaves draft unchanged.
- Failed manual edit leaves last valid value.
- Failed print leaves confirmed snapshot unchanged.
- Demo fixture is deep-copied into a new session; source fixture remains immutable.

## 6. Expiry and cleanup

Session TTL, idle expiry, memory limits, cleanup trigger and handling of active provider socket on expiry are not specified. They must be chosen and tested before long-running demo use. Until then, do not claim a defined retention period. On backend process restart, all in-memory sessions are lost. This is an acknowledged prototype limitation.

## 7. Concurrency

The source does not define simultaneous consultations or multiple backend workers. A session manager must at least isolate distinct session IDs within one backend process. Multi-worker/replica support is not established and must not be claimed while using process-local memory.

## 8. Privacy

Do not log the session's transcript or clinical content. Cleanup should clear references to audio buffers and session data when the approved lifecycle ends. Memory clearing in managed runtimes is best-effort; do not claim cryptographic erasure.
