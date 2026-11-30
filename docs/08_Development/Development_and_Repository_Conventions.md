# Development and Repository Conventions

- **Document ID:** SWR-DEV-002
- **Status:** PROPOSED — adopt before broad implementation

## 1. Repository boundary

Keep product documentation in `docs/` and application code in `frontend/`, `backend/`, tests, scripts and infrastructure. Preserve original source requirements under governance/source inputs. Never edit source copies to make them appear consistent with later decisions.

## 2. Proposed code structure

```text
AI_Voice_Dictation/
├── AGENTS.md
├── README.md
├── docs/
├── frontend/
│   ├── src/components/
│   ├── src/pages/
│   ├── src/hooks/
│   ├── src/services/
│   └── src/types/
├── backend/
│   ├── app/api/
│   ├── app/audio/
│   ├── app/session/
│   ├── app/providers/
│   ├── app/clinical/
│   ├── app/validation/
│   ├── app/demo/
│   └── app/config/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── end_to_end/
│   └── fixtures/
├── scripts/
├── infrastructure/
├── .env.example
├── .gitignore
└── docker-compose.yml
```

This is a proposed layout, not a requirement to create unused empty folders. `ai_engine/` may be a package under backend or imported source package, but must not be deployed as another service.

## 3. Dependency ownership

Frontend dependencies belong in the frontend package manifest/lockfile. Backend Python dependencies belong in backend dependency manifest/lockfile. A root dependency manifest is optional; do not maintain conflicting package versions across root/backend files. Pin exact versions or ranges intentionally and record the reason.

## 4. Coding conventions

- Use typed request, response and domain models.
- Keep provider SDK objects inside provider adapter modules.
- Keep clinical business rules out of UI components.
- Keep frontend service layer separate from presentational components.
- Use explicit error types rather than broad silent exception handling.
- Validate all external data before domain state mutation.
- Avoid hidden fallback behaviour.
- Keep functions small enough to unit test.
- Do not hardcode real keys, patient data or unverified drug catalogues.
- Comments should explain decisions/risks, not restate obvious code.

## 5. Naming and IDs

Use requirement IDs defined in `Requirements_Writing_Standard.md`. Test names should include or link to `SWR-TEST-*`. Use descriptive module/function names. Keep prompt and schema versions in explicit constants/metadata, not anonymous strings distributed across code.

## 6. Git hygiene

- Never commit `.env`, real provider keys, raw patient audio or real patient records.
- Include `.env.example` with placeholders only.
- Keep synthetic demo fixtures small, clear and versioned.
- Use meaningful commits and update CHANGELOG for material behaviour changes.
- Public repository must be safe to inspect; scan history for accidentally committed secrets before release.

## 7. Pull request / agent change checklist

- Requirement IDs addressed.
- Scope remains within baseline.
- Interfaces and schemas unchanged or versioned/approved.
- Tests added and passed.
- No secrets or patient data.
- No fake provider success/demo substitution.
- Clinical invariants retained.
- Documentation and RTM updated.
