# Test Strategy, Test Plan and Core Test Cases

- **Document ID:** SWR-QA-001
- **Version:** 3.0
- **Status:** PROPOSED — QA and clinical reviewer approval required

## 1. Test objective

Verify that SwaraRx demonstrates the complete voice-first workflow and enforces clinical, privacy, interface and deployment constraints. Testing must measure not only whether the app runs, but whether it preserves meaning, refuses unsupported inference, isolates sessions and prevents unconfirmed output from being treated as final.

## 2. Test levels

| Level | Scope | Test method |
|---|---|---|
| Unit | Audio helpers, session state, schema, patch logic, deterministic checks | Automated with fixtures/mocks |
| Provider adapter contract | Sarvam/Groq request/response and error normalization | Mocked provider fixtures; official schema verification |
| Integration | Frontend/backend WebSocket, session, extraction, correction, print | Automated or controlled manual |
| End-to-end | Full microphone-to-print workflow | Manual/live-provider plus test instrumentation |
| AI evaluation | ASR, clinical extraction, correction | Approved corpus and field-level scoring |
| Negative/error | Permission, noise, missing key, provider outage, invalid output | Automated/manual |
| Security/privacy | Secret exposure, logging, XSS, session isolation, provider boundaries | Inspection and tests |
| Usability | Doctor scan/review/correction/confirmation | Moderated review using synthetic data |
| Deployment | Clean clone, Docker Compose keyless startup | Independent clean-machine test |

## 3. Test environment

Record frontend/backend build commit, Docker/Compose versions, browser and OS, microphone/device, network condition, Sarvam model snapshot/config, Groq model/prompt/schema versions, test corpus version and whether live keys were configured. Keep credentials and patient data out of evidence.

## 4. Core functional test cases

| Test ID | Scenario / setup | Action | Expected result | Priority |
|---|---|---|---|---|
| SWR-TEST-001 | No `.env`, no keys | Run `docker compose up --build` | Main UI loads; services start; live providers marked unavailable without startup crash | MUST |
| SWR-TEST-002 | Missing Sarvam key | Select live dictation | Clear key-not-set status; no provider call and no fabricated transcript | MUST |
| SWR-TEST-003 | Keyless app | Select Load Demo | Synthetic fixture loads only after action; persistent DEMO label appears | MUST |
| SWR-TEST-004 | Demo session | Edit/confirm/print and load demo again | Same schema/UI; fixture source not mutated; label remains visible | MUST |
| SWR-TEST-010 | Microphone permission available | Activate Dictate | Recording starts and state is visible | MUST |
| SWR-TEST-011 | Focus in text field | Press Spacebar | Text field receives normal space; recording shortcut does not fire | MUST |
| SWR-TEST-012 | Permission denied | Activate Dictate | Clear permission error; no active recording state | MUST |
| SWR-TEST-013 | Microphone disconnected | Start capture, disconnect device | Capture stops/errors visibly; draft remains unchanged | MUST |
| SWR-TEST-014 | Valid audio | Speak sample note | Waveform/activity indicator follows capture and stops correctly | MUST |
| SWR-TEST-015 | User cancels recording | Cancel active capture | Provider turn is cancelled/ended safely; no final note is fabricated | MUST |
| SWR-TEST-020 | Valid audio frame | Send through app WebSocket | Backend receives expected session/attempt and validates format | MUST |
| SWR-TEST-021 | Declared sample rate mismatches actual | Send controlled mismatch | Validation/conversion catches mismatch or test documents risk; no silent relabel | MUST |
| SWR-TEST-022 | Provider key configured | Start live session | Sarvam call originates from backend only | MUST |
| SWR-TEST-023 | Sarvam partial event | Emit partial | UI updates provisional preview; Groq not called | MUST |
| SWR-TEST-024 | Final event for utterance | Emit final after partial | Correct utterance finalizes; preview is replaced, not duplicated | MUST |
| SWR-TEST-025 | Partial-only stream | End without final | No extraction; turn remains incomplete/needs retry | MUST |
| SWR-TEST-026 | Existing draft + failed retry | Trigger provider failure | Previous draft and doctor edits remain unchanged | MUST |
| SWR-TEST-027 | Empty final transcript | Return empty final | Empty extraction is not reported as successful clinical document | MUST |
| SWR-TEST-030 | Final transcript exists | Trigger extraction | Groq receives finalized transcript and approved schema/prompt version | MUST |
| SWR-TEST-031 | Transcript omits duration | Extract prescription | Duration remains absent/null; no standard duration inferred | MUST |
| SWR-TEST-032 | Groq malformed/schema-invalid output | Return bad JSON/type/extra field | Validation rejects; transcript remains available; safe error shown | MUST |
| SWR-TEST-033 | Valid extraction | Render result | Four cards display correct approved fields | MUST |
| SWR-TEST-034 | Medicine fields vary | Extract separate medicine attributes | Name/strength/dose/route/frequency/duration remain distinct | MUST |
| SWR-TEST-035 | Missing/ambiguous value | Extract | Field-level review warning appears; no silent value insertion | MUST |
| SWR-TEST-040 | Clear correction target | Speak “Remove Pan-D” with one matching row | Only intended row/field changes; doctor review required | MUST |
| SWR-TEST-041 | Current draft + correction text | Inspect Groq request | Request includes current draft and finalized correction, not partial text | MUST |
| SWR-TEST-042 | Invalid patch | Return unknown field/type | Patch rejected; prior draft unchanged | MUST |
| SWR-TEST-043 | Targeted patch | Patch one field | Unrelated fields and doctor edits remain unchanged | MUST |
| SWR-TEST-044 | Multiple same-name medicines | Speak ambiguous correction | System asks clarification; applies no patch | MUST |
| SWR-TEST-045 | Manual field edit | Change a field | Doctor-corrected draft updates and survives refresh of other cards in same session | MUST |
| SWR-TEST-046 | Model output after manual edit | Run unrelated correction | Existing doctor edit is not overwritten | MUST |
| SWR-TEST-050 | Medicine ambiguous | Provider confidence unavailable | Manual review state appears; no invented confidence/candidate | MUST |
| SWR-TEST-051 | Candidate catalogue not approved | Ask for top two matches | No fabricated candidate list displayed | MUST |
| SWR-TEST-052 | Confidence field absent/un-calibrated | Process medicine | Numeric 85% threshold is not falsely applied; manual review is triggered | MUST |
| SWR-TEST-053 | Draft has blocking warning | Attempt confirm | Confirmation blocked until approved resolution policy satisfied | MUST |
| SWR-TEST-054 | Doctor confirms | Inspect confirmed snapshot | Snapshot matches currently displayed doctor-reviewed fields | MUST |
| SWR-TEST-055 | Edit after confirmation | Change one field | Confirmation becomes stale/invalid and reconfirmation is required (if approved) | SHOULD |
| SWR-TEST-060 | New session | Open app | No automatic audible patient readback | MUST |
| SWR-TEST-061 | Readback enabled | Explicitly request readback | Only approved short summary is spoken; no automatic background readback | SHOULD |
| SWR-TEST-062 | Confirmed document | Print | Print output matches confirmed snapshot and hides transient controls | MUST |
| SWR-TEST-063 | Unconfirmed draft | Attempt print as final | App prevents representation as confirmed | MUST |
| SWR-TEST-070 | Two sessions | Send separate transcripts concurrently | No cross-session transcript/draft leakage | MUST |
| SWR-TEST-071 | Load demo twice | Edit first demo; load second | Second receives fresh copy; source fixture is unchanged | MUST |
| SWR-TEST-072 | Demo print | Print demo document | Output retains DEMO label | MUST |

## 5. Negative and safety cases

Add reviewed test examples for negation, self-correction, similar-sounding medicines, same medicine with multiple strengths, code-mixed instructions, omitted duration, incorrect numeric units, partial word at cut-off, overlapping speakers, delayed final event, correction to wrong item and malicious instruction embedded in dictated text. Ground truth for clinical cases requires qualified clinical review.

## 6. Entry/exit criteria

Entry: approved requirements/schema/interface contract; synthetic fixtures; test environment available; no unresolved blocker that invalidates the test. Exit: all MUST cases executed; failures triaged; critical clinical safety cases pass or are explicitly blocked; all defects have owner/severity/status; clean Docker clone test passes; evidence and RTM updated.

## 7. Reporting

Every result must report test ID, build/commit, date, environment, setup, actual result, pass/fail/blocked, evidence path and defect ID. Never mark an unexecuted test as passed. Keep live provider tests separate from mocked CI tests.
