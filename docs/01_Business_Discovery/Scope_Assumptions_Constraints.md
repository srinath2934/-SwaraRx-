# Scope, Assumptions and Constraints

- **Document ID:** SWR-BIZ-005
- **Status:** DRAFT — owner approval required

## 1. In scope

- Web-based SwaraRx prototype.
- Doctor as primary operator.
- Push-to-talk and Spacebar input.
- Browser microphone capture.
- Recording/waveform indicator.
- Partial transcript preview and finalized transcript handling.
- Sarvam Dictate integration through backend.
- Groq extraction after final transcript.
- Structured output validated with Pydantic.
- Four review cards.
- Medicine/dosage review warnings where a defensible signal is available; exact confidence mapping is blocked.
- Voice correction and manual field editing.
- Doctor review and explicit confirmation.
- Printable document.
- In-memory sessions and no database.
- Keyless startup and explicitly loaded synthetic demo fixture.
- Docker Compose frontend/backend containers.

## 2. Out of scope

- Universal desktop cursor injection or Windows-wide hotkey agent.
- Arbitrary EMR integrations (including Practo, Eka Care or hospital EMRs).
- Login, authentication, roles or multi-user administration.
- Billing, subscriptions and payments.
- Permanent patient records or consultation history.
- Database, migrations or database container.
- Microservices or independently deployed AI engine.
- WhatsApp sending integration.
- Diagnosis, treatment or medicine recommendation.
- Dose calculation, clinical decision support or autonomous prescription.
- Full production healthcare system, hospital administration or multi-clinic management.
- Production-scale monitoring, high availability or disaster recovery platform.

## 3. Constraints

- Use React + Vite + TypeScript frontend and one FastAPI modular monolith backend.
- Sarvam Dictate is the selected speech provider; Groq is the selected extraction/correction provider.
- Keep provider credentials on backend.
- Use in-memory session state; no persistence.
- Must start with Docker Compose and show main screen with no `.env` or API keys.
- Provide `.env.example` with placeholders and never commit actual `.env`.
- Demo must be clearly labelled synthetic content.
- Doctor reviews and confirms before print.

## 4. Assumptions requiring confirmation

- One active consultation draft is managed within a browser session at a time unless multi-session behaviour is later specified.
- The doctor is the person speaking and reviewing the result.
- The doctor uses a supported modern browser with microphone access.
- Live AI processing requires valid provider credentials and internet connectivity.
- Printing uses browser print/save capability rather than a dedicated print server.
- The four-card schema is the intended minimum review format.

These assumptions are not established by all original sources. They remain proposed until the owner confirms them.

## 5. External dependencies

- Sarvam service availability, credentials, model behaviour, rate limits, audio format support, pricing and data processing terms.
- Groq service availability, selected model availability, schema output support, token/response limits, pricing and data processing terms.
- Browser microphone/WebSocket support.
- Docker Engine and Docker Compose.
- Host network access to external AI providers for live flow.

## 6. Scope-change triggers

Any request for desktop integration, EMR insertion, authentication, persistent data, a database, WhatsApp sending, clinical decision support or production deployment is a scope change. The request must be assessed for product, architecture, privacy, security, clinical, testing and delivery impact before approval.

## 7. Scope acceptance

The current prototype scope is acceptable when all in-scope behaviours are mapped to requirements/tests, all exclusions are visible to developers and evaluators, and open assumptions are not silently presented as settled decisions.
