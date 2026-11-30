# Source Context Index and Provenance

- **Document ID:** SWR-GOV-002
- **Status:** DRAFT — source mapping for review

## 1. Source inventory

| ID | Source file | Authority / role | Notes |
|---|---|---|---|
| SRC-001 | `rules.md` | Original submission/build requirements | GitHub, Docker, keyless startup, video and pitch requirements |
| SRC-002 | `wi_idea_problemv.1_idea1.md` | Original problem and product concept | Describes desktop cursor insertion; market/workload numbers are claims |
| SRC-003 | `wi_impace_ourcome_v.1.md` | Submitted impact and proposed pilot metrics | Proposed outcomes, not achieved results |
| SRC-004 | `wi_prompt.v1_prompt1(1).md` | Submitted app-builder build prompt | Explicitly asks for web prototype and voice workflow |
| SRC-005 | `expectations.md` | Round 2 prototype expectations | One end-to-end voice-first prototype, Docker, live demo and pitch |
| SRC-006 | `SwaraRx_AI_Handoff_Context.md` | Organized handoff and owner working rules | Distinguishes original sources and current decisions |
| SRC-007 | `Final_System_Architecture_Source.txt` | Technical architecture baseline | React/Vite, FastAPI, Sarvam, Groq, Pydantic, memory sessions, no DB |
| SRC-008 | Sarvam Dictate WebSocket official API docs | External provider reference | Verify again at implementation time; provider API is changeable |
| SRC-009 | Sarvam Dictate best-practices docs | External provider reference | Streaming, partial/final handling and configuration guidance |
| SRC-010 | Groq Structured Outputs docs | External provider reference | Schema response guarantees depend on supported model and mode |

Original source copies are under `Source_Inputs/Original_Submissions/`; the handoff and architecture source are preserved beside them.

## 2. Key source-to-document mapping

| Topic | Primary source(s) | Derived documents |
|---|---|---|
| Problem and target user | SRC-002, SRC-004 | Problem Statement, BRD, PRD |
| Current desktop product concept | SRC-002 | Problem Statement, Scope and Future Direction |
| Current web prototype | SRC-004, SRC-005, SRC-006 | Scope, PRD, SRS |
| Voice flow and screen | SRC-004, SRC-006, SRC-007 | Functional Requirements, Use Cases, UX, WebSocket Protocol |
| Noise, accents and mixed language | SRC-004 | Speech Recognition Requirements, AI Evaluation Plan |
| Four clinical cards | SRC-004, SRC-006, SRC-007 | Clinical Data Schema, UX, Functional Requirements |
| Voice correction | SRC-004, SRC-006, SRC-007 | Correction Specification, Use Cases, Tests |
| Medicine/dosage uncertainty | SRC-003, SRC-004, SRC-006 | Clinical Safety, Terminology, AI Evaluation, Tests |
| No DB/modular monolith | SRC-006, SRC-007 | Baseline, HLD, LLD, Session Lifecycle |
| Provider roles | SRC-006, SRC-007 | Provider Selection, Sarvam Integration, Groq Extraction |
| Keyless start and demo | SRC-001, SRC-005 | NFR, Demo Mode, Docker/Deployment, Release Checklist |
| Submission deliverables | SRC-001, SRC-005 | Release Checklist and Pitch/Video requirements |

## 3. Conflicts and precedence

The desktop insertion concept in SRC-002 differs from the web prototype requested in SRC-004 and the current baseline in SRC-006/SRC-007. This is a known and resolved prototype-scope distinction: implement the web prototype now; do not claim universal desktop integration. The desktop idea remains future product direction.

The impact submission's user population and savings figures are not independently verified. They must be labeled as submitted estimates or pilot targets in pitch materials until separately researched and measured.

## 4. Evidence discipline

Each derived requirement should cite one or more source IDs. A derived engineering detail must be labelled `ENGINEERING_SPECIFICATION` and must include a rationale. Where source support is absent, label it `OPEN_DECISION` or `TBD`; do not attribute it to the owner.
