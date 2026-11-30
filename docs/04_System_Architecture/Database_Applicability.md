# Database Applicability and No-Persistence Decision

- **Document ID:** SWR-ARCH-007
- **Status:** OWNER DECISION — no database for current prototype

## Decision

No database is required for the current SwaraRx prototype. Use in-memory session state only.

## Rationale

The prototype demonstrates one temporary consultation from recording through review, correction, confirmation and print. Permanent patient records, consultation history and multi-clinic management are outside scope. Adding a database would introduce schema/migration, security, access-control, backup, retention and deployment work without being needed for the agreed demonstration.

## Consequences

- Session data is lost on backend restart.
- State is not shared across independent workers or replicas.
- There is no permanent consultation history.
- No database schema, ERD or migration scripts should be created for current prototype.
- Any requirement to persist data triggers a new privacy/security/storage architecture review.

## Not applicable

An ERD is not applicable to the current no-database prototype. This is an explicit applicability decision, not a missing document. The clinical JSON schema is still required because structured data flows through the API and UI even without a database.

## Future reconsideration triggers

Reconsider persistence only if an approved requirement introduces saved sessions, user accounts, longitudinal patient records, cross-device access, audit history, multi-worker session sharing or data analytics. Such a change requires approved scope change, retention model, privacy impact assessment, access control, encryption, backup/recovery and migration design.
