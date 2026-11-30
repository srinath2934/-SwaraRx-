# ADR-0001: Modular Monolith and Provider Responsibility Split

- **Status:** ACCEPTED AS OWNER BASELINE
- **Date:** As recorded in supplied architecture/handoff; exact approval timestamp TBD
- **Decision owners:** Product/technical owner TBD

## Context

The prototype demonstrates one primary consultation workflow: doctor speaks, speech is transcribed, clinical fields are extracted, the doctor reviews/corrects/confirms, and the document is printed. The supplied architecture selects React/Vite/TypeScript, one FastAPI backend, Sarvam Dictate, Groq, Pydantic, in-memory session state, and Docker Compose.

## Decision

Use one modular FastAPI backend (not microservices). Use Sarvam Dictate for speech recognition. Use Groq for explicit clinical information extraction and correction interpretation. Use Pydantic and deterministic checks for structural validation/review flags. Use in-memory session state with no database for the prototype. Deploy frontend/backend as Docker Compose application containers.

## Rationale

One workflow and one prototype team do not demonstrate a need for independently deployed services. A database is not needed to demonstrate the agreed transient consultation flow. The immediate engineering priority is end-to-end workflow reliability, medicine/dosage review and reproducible submission startup, not distributed infrastructure.

## Consequences

- Simpler build/run/deployment path.
- Clear module boundaries remain necessary inside one backend.
- In-memory state is lost on restart and not shared between workers.
- Persistent history, multi-clinic use and production-scale availability remain out of scope.
- Provider APIs remain external dependencies.

## Reconsideration trigger

Reconsider only when a measured requirement for independent scaling/release, persistence, multi-worker session sharing, availability or data management justifies the added complexity. Changes require owner approval, new ADR and impact analysis.
