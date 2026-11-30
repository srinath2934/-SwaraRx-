# Prototype Release and Submission Readiness Checklist

- **Document ID:** SWR-REL-001
- **Status:** CONTROLLED CHECKLIST — no item pre-marked complete

## 1. Product/clinical gate

- [ ] Intended use and scope reviewed.
- [ ] Doctor representative reviewed four-card fields and print layout.
- [ ] Clinical reviewer reviewed medicine/dosage handling and warnings.
- [ ] No unsupported diagnosis/treatment recommendation.
- [ ] Doctor confirmation mandatory in tested flow.
- [ ] Unresolved confidence/catalogue requirement disclosed and safely handled.
- [ ] Demo uses synthetic content.

## 2. Software gate

- [ ] Public repository is accessible.
- [ ] `docker-compose.yml` exists and runs the actual app.
- [ ] Main screen renders without `.env`/keys.
- [ ] `.env.example` includes all actual config variables.
- [ ] No secret keys in repo, Git history, logs, frontend bundle or image layers.
- [ ] Provider calls are backend-only.
- [ ] Unit/integration tests executed and results recorded.
- [ ] Critical error/safety tests executed.
- [ ] Cross-session isolation tested.
- [ ] Print output matches confirmed snapshot.
- [ ] Another person cloned and started repo.

## 3. Live AI gate

- [ ] Sarvam API version/model/config recorded.
- [ ] Groq model ID and structured-output mode recorded.
- [ ] Live microphone-to-final-transcript demonstrated.
- [ ] Partial/final event handling verified.
- [ ] Final transcript only triggers clinical extraction.
- [ ] Extraction output validated with approved schema.
- [ ] Critical medicine/dose examples reviewed.
- [ ] Provider error/timeout states tested.

## 4. Competition delivery gate (from original brief)

- [ ] YouTube demo is public or unlisted and no longer than 3 minutes.
- [ ] Video shows real working product flow and live voice interaction.
- [ ] PDF pitch deck is 30 pages or fewer and 10 MB or smaller.
- [ ] Deck text covers problem/solution, user/market estimate, provider dependencies/cost/availability risks, and launch plan.
- [ ] Market claims are sourced or labelled as estimates.
- [ ] Pilot targets are labelled as proposed, not achieved.
- [ ] Optional live URL is reachable if submitted.
- [ ] Submission links are checked before final submission.

## 5. Sign-off

Product owner: TBD. Technical owner: TBD. Clinical reviewer: TBD. QA reviewer: TBD. Release commit/tag: TBD. Date: TBD.

A checked item requires evidence. Do not tick based on intent or code presence alone.
