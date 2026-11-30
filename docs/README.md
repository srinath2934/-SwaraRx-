# Documentation System — SwaraRx

## Purpose

This directory is the controlled documentation baseline for the current SwaraRx web prototype. Documents are separated by engineering concern. The purpose is not to create paperwork for its own sake; each document must answer a specific implementation, review, verification or governance question.

## Document authority

1. **Original submission requirements:** the five files under `00_Governance/Source_Inputs/Original_Submissions/`. These are preserved as supplied and define the original product idea, prompt, impact and competition requirements.
2. **Owner handoff and current decisions:** `00_Governance/Source_Inputs/SwaraRx_AI_Handoff_Context.md`. It organizes the originals and records current project decisions and working rules.
3. **Technical architecture source:** `00_Governance/Source_Inputs/Final_System_Architecture_Source.txt`.
4. **Approved project baseline:** `00_Governance/Project_Baseline.md`.
5. **Approved detailed requirements:** BRD, PRD, SRS and requirement specifications after owner review.
6. **Approved architecture and interface contracts:** architecture, API, WebSocket, schema and provider specifications after technical review.
7. **Test specifications and evidence:** these verify requirements; test evidence does not silently change requirements.
8. **Implementation and task notes:** lowest authority. Code, comments, generated outputs or agent summaries cannot override approved requirements.

When source files conflict, preserve the conflict and seek a decision. The current web-prototype scope is explicitly resolved in the handoff: the original idea described a desktop cursor-injection utility, while the submitted app-builder prompt requests a web prototype. Current prototype implementation follows web scope only.

## Status vocabulary

| Status | Meaning |
|---|---|
| `SOURCE` | Explicit wording from an original source file. |
| `OWNER_DECISION` | Decision stated in the handoff/architecture. |
| `PROPOSED` | Detailed engineering requirement awaiting approval. |
| `APPROVED` | Reviewed and authorized by the named owner. |
| `BLOCKED` | Cannot be specified or implemented safely until a dependency or decision is resolved. |
| `IMPLEMENTED` | Code exists; not yet proof of correctness. |
| `VERIFIED` | Acceptance criteria passed with evidence. |
| `DEFERRED` | Explicitly postponed from current prototype. |
| `NOT_APPLICABLE` | Considered and excluded with rationale. |

## Requirement quality standard

A requirement must be singular, unambiguous, necessary, feasible, verifiable, traceable and implementation-neutral unless it is specifically a design constraint. Each requirement should include: ID, statement, source, rationale, priority, preconditions/trigger, observable result, acceptance criteria, verification method, status, owner and dependency references.

Use `shall` for mandatory system behaviour, `should` for recommended behaviour, and `may` for optional behaviour. Do not use unmeasurable words such as fast, accurate, seamless, robust or intuitive without a measure or testable definition.

## No duplication

- BRD: business need and outcome.
- PRD: product behaviour and user experience.
- SRS: system-level requirements and system boundary.
- Functional Requirements: detailed observable system functions.
- NFR: quality attributes and measurable targets.
- HLD: components and relationships.
- LLD: module responsibilities and internal contracts.
- API/WebSocket documents: wire-level contracts.
- AI documents: model, prompt, speech and extraction responsibilities.
- Test Plan: verification strategy and scenarios; result reports hold evidence.

If a fact belongs in another document, reference it rather than copying different versions.

## Folder map

- `00_Governance/` — sources, baseline, register, decision control, terminology and writing rules.
- `01_Business_Discovery/` — problem, intended use, BRD, stakeholders, workflow and scope.
- `02_Product_Requirements/` — PRD, SRS, FR/NFR, use cases, stories, errors and RTM.
- `03_UI_UX_Design/` — user flow, screen state and usability requirements.
- `04_System_Architecture/` — HLD/LLD, APIs, WebSocket, schema, sessions and no-database decision.
- `05_AI_Speech_Engineering/` — Sarvam, audio pipeline, Groq extraction, safety constraints and AI evaluation.
- `06_Data_Management/` — data inventory, test data and lifecycle.
- `07_Security_and_Governance/` — threat model, privacy, provider review and clinical safety.
- `08_Development/` — repo, tasks, code conventions and Docker environment.
- `09_Testing_and_Validation/` — test strategy, cases, speech/clinical evaluation and evidence.
- `10_Deployment_and_Delivery/` — startup, demo, known limitations and release readiness.
- `11_Monitoring_and_Maintenance/` — prototype-level logs and recovery.
- `12_Project_Management/` — risk, change, ADR and project-control templates.

## Approval rule

No document is approved merely because it has been generated. The named product owner, technical owner and clinical/privacy reviewer must be assigned as appropriate. Until then, keep `DRAFT`/`PROPOSED` status. A `TBD` item must not be silently filled by a coding agent.
