# Requirements Traceability Matrix (RTM)

- **Document ID:** SWR-QA-003
- **Status:** PROPOSED — extend as requirements are approved and code is implemented

## 1. Traceability rule

Every requirement must trace backward to a source or approved decision and forward to design/code/test evidence. This matrix is a starter map. A requirement is not `VERIFIED` until evidence is recorded.

| Source | Requirement ID | Requirement area | Design / implementation location | Verification case | Status |
|---|---|---|---|---|---|
| SRC-001, SRC-005 | SWR-FR-001 | Keyless startup | Docker/Local Development | SWR-TEST-001 | PROPOSED |
| SRC-001, SRC-005 | SWR-FR-002 | Missing provider key message | Config/UX | SWR-TEST-002 | PROPOSED |
| SRC-006 | SWR-FR-003/004 | Synthetic demo fixture | Demo module/schema | SWR-TEST-003/004 | PROPOSED |
| SRC-004 | SWR-FR-010/011 | Push-to-talk and Spacebar | Audio capture/UI | SWR-TEST-010/011 | PROPOSED |
| SRC-004 | SWR-FR-013/014 | Recording state/waveform | UX/audio | SWR-TEST-013/014 | PROPOSED |
| SRC-004, SRC-006 | SWR-FR-023/024/025 | Partial/final transcript separation | WebSocket/Sarvam/session | SWR-TEST-023/024/025 | PROPOSED |
| SRC-006, SRC-007 | SWR-FR-030/031/032 | Groq extraction and validation | Clinical service/schema | SWR-TEST-030/031/032 | PROPOSED |
| SRC-004, SRC-006 | SWR-FR-033/034 | Four cards/medicine fields | Schema/UX | SWR-TEST-033/034 | PROPOSED |
| SRC-004 | SWR-FR-040–046 | Voice/manual correction | Correction handler/UI | SWR-TEST-040–046 | PROPOSED |
| SRC-003, SRC-004 | SWR-FR-050–052 | Medication uncertainty | Clinical safety/terminology | SWR-TEST-050–052 | BLOCKED for confidence/catalogue |
| SRC-004, SRC-006 | SWR-FR-053/054/062 | Confirm and print | Session/document/print | SWR-TEST-053/054/062 | PROPOSED |
| SRC-004 | SWR-FR-060/061 | Optional readback off by default | UX/readback | SWR-TEST-060/061 | PROPOSED |
| SRC-006 | SWR-FR-070/071 | Session isolation/fresh demo | Session manager | SWR-TEST-070/071 | PROPOSED |
| SRC-001, SRC-006 | SWR-NFR security rules | Provider keys remain backend-only | Config/provider adapters | SWR-TEST-016 | PROPOSED |

## 2. Implementation trace fields to add

For each row, add: approved requirement version, code file/module, commit hash, test execution date, environment, result, evidence path, defect ID, reviewer and verification status. Do not add guessed code paths before implementation.

## 3. Coverage gates

- No MUST requirement should be untraced to a test.
- No code feature should be introduced without a requirement, approved change or explicit technical-enabler task.
- No test should be marked pass without actual execution and evidence.
- Any changed requirement must trigger impact review of dependent design, code and tests.
