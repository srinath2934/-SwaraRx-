# Initial Document Creation and Approval Order

This order follows the project handoff's initial twelve-document sequence. The detailed pack supplies supporting documents so that each step has adequate evidence and does not create conflicting specifications.

| Order | Document | Exit condition before moving on |
|---:|---|---|
| 1 | Problem Statement and Intended Use | Problem, primary users, prototype intent and exclusions reviewed |
| 2 | BRD | Business outcomes and success measures distinguished from unverified claims |
| 3 | PRD | Feature scope, user workflow and priority approved |
| 4 | Scope, Assumptions and Constraints | In-scope/out-of-scope boundaries and open assumptions recorded |
| 5 | SRS | System boundaries and requirement set reviewed for completeness |
| 6 | Functional Requirements | Every core behaviour has ID, trigger, result, exception and test |
| 7 | Non-Functional Requirements | Metrics defined or explicitly TBD; privacy/security included |
| 8 | User Stories and Acceptance Criteria | Doctor workflow and acceptance conditions approved |
| 9 | AI Model Selection | Sarvam/Groq roles confirmed; exact model IDs and provider terms verified |
| 10 | High-Level Design | Architecture matches baseline and interfaces are identified |
| 11 | AI Evaluation Plan | Ground truth, corpus, metrics and test protocol defined |
| 12 | Test Plan | Every MUST requirement maps to a verification case |

## Review gates

**Gate A — Product baseline:** Items 1–4 reviewed by product owner and doctor representative.  
**Gate B — Requirements baseline:** Items 5–8 reviewed by product owner, technical owner and clinical reviewer.  
**Gate C — Technical baseline:** Items 9–10 reviewed by technical/AI owners. Provider API details must be verified against current official docs.  
**Gate D — Verification baseline:** Items 11–12 reviewed by QA, AI and clinical reviewers.

Do not interpret completion of the document sequence as proof that the application is implemented. A separate release checklist verifies code, tests, Docker startup, demo and submission artefacts.
