# Requirements Writing and Review Standard

- **Document ID:** SWR-GOV-003
- **Status:** DRAFT — adopt for project documentation

## 1. Requirement quality

Each requirement must be singular, necessary, unambiguous, feasible, verifiable, traceable and consistent with the approved scope. Avoid combining multiple behaviours into one statement. Use `shall` for mandatory system behaviour, `should` for recommendation and `may` for optional capability. Do not use vague wording such as “fast”, “accurate”, “user-friendly”, “robust” or “secure” without a measurable or observable definition.

## 2. Required fields

Every requirement entry must include:

| Field | Definition |
|---|---|
| ID | Globally unique identifier |
| Title | Short subject |
| Requirement statement | One testable `shall` statement |
| Source | Original source ID, owner decision or engineering proposal |
| Rationale | Why the requirement is needed |
| Priority | MUST / SHOULD / COULD / OUT_OF_SCOPE |
| Preconditions | Conditions before the behaviour can occur |
| Trigger | Event that initiates behaviour |
| Expected outcome | Observable result |
| Acceptance criteria | Pass/fail conditions |
| Verification | Test, inspection, analysis or demonstration |
| Status | PROPOSED / APPROVED / BLOCKED / IMPLEMENTED / VERIFIED / DEFERRED |
| Dependencies | Other requirement, API or decision IDs |
| Owner | Person/role responsible for clarification/approval |

## 3. Requirement identifiers

- `SWR-BR-###`: business requirement.
- `SWR-STK-###`: stakeholder requirement.
- `SWR-UR-###`: user requirement.
- `SWR-FR-###`: functional/system behaviour.
- `SWR-NFR-###`: non-functional/quality attribute.
- `SWR-UX-###`: user interface/usability requirement.
- `SWR-API-###`: HTTP API contract.
- `SWR-WS-###`: WebSocket protocol requirement.
- `SWR-AI-###`: AI/speech requirement.
- `SWR-CL-###`: clinical safety requirement.
- `SWR-SEC-###`: security/privacy requirement.
- `SWR-OPS-###`: deployment/operations requirement.
- `SWR-TEST-###`: test case.

Never reuse an ID. Retired IDs remain in the history with a status.

## 4. Priorities

- MUST: Required for the agreed prototype workflow or submission rules.
- SHOULD: Important but may be deferred with a documented reason and owner approval.
- COULD: Optional enhancement if time and evidence allow.
- OUT_OF_SCOPE: Explicitly excluded from this prototype.

Priority is not a substitute for approval. A requirement can be `MUST + PROPOSED` until approved.

## 5. Numeric targets

A value such as latency, WER, exact-match accuracy, concurrency, timeout, audio duration, retention or retry count must have a defined measurement method and test conditions. If the source does not provide an approved target, specify the metric and mark the target `TBD`. Do not invent a target merely to make a table look complete.

## 6. Verification methods

- Test: execute defined input and compare output to expected result.
- Inspection: review artefact or configuration.
- Analysis: calculate or evaluate evidence.
- Demonstration: show the workflow under stated conditions.

Each passed requirement should link to test ID, result, environment, build/version and evidence location.

## 7. Review and change

Review requirements for ambiguity, completeness, consistency, testability, feasibility, safety and traceability. A change must record reason, source, affected IDs, impact, reviewer, approval, version and regression tests. An agent must not self-approve a product or clinical requirement.
