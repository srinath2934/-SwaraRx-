# Architecture Decision and Change Control

- **Document ID:** SWR-PM-002
- **Status:** DRAFT — process for owner adoption

## 1. When an ADR is required

Create an ADR for any decision that changes architecture topology, framework, provider, model responsibility, persistence, deployment, trust boundary, external integration or data flow. Minor implementation choices within an approved module may be documented in code/LLD without a new ADR if they do not change system behaviour or constraints.

## 2. When a change request is required

Create a change request when adding/removing a feature, changing intended use, modifying acceptance criteria, introducing desktop/EMR/WhatsApp integration, adding authentication, adding a database, changing a provider/model, changing clinical warning behaviour or making a production-readiness claim.

## 3. Impact analysis

Every change must consider: product value, affected requirement IDs, user workflow, module/interface compatibility, AI prompt/schema, clinical hazard, data/privacy, security, test coverage, migration, rollback, deployment, cost and schedule. Include a no-change/defer option.

## 4. Approval

Product owner approves scope. Technical owner approves design/architecture. Clinical reviewer approves clinical content/safety implications. Privacy/legal reviewer approves real-patient data and provider processing implications. The coding agent may propose changes but cannot approve its own scope expansion.

## 5. After approval

Update baseline, requirements, ADR, interface/schema docs, RTM, test cases, implementation tasks and release notes. Retain old requirement IDs/status for traceability rather than silently deleting history.
