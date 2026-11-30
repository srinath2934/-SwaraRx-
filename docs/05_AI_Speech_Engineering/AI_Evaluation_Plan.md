# AI Evaluation Plan — Speech and Clinical Extraction

- **Document ID:** SWR-AI-007
- **Status:** PROPOSED — dataset, thresholds and reviewers TBD

## 1. Evaluation objective

Measure whether the selected Sarvam + Groq workflow produces usable, faithful clinical documentation under the speech patterns and acoustic conditions targeted by the prototype. Evaluate general transcription separately from clinical-critical fields. Do not use generic WER alone as evidence of medicine/dosage safety.

## 2. Evaluation tracks

### Track A — ASR
Measure transcript quality by language, code-mix, speaker/accent, environment and audio condition.

Metrics:
- Word Error Rate (WER) where tokenization/script makes it meaningful.
- Character Error Rate (CER), especially for Indic scripts.
- Exact match for protected terms/numbers (medicine name, strength, dose, frequency and duration).
- Partial-to-final consistency and finalization success.
- Retry/empty-output rate.
- End-of-turn latency and final transcript latency.

### Track B — Clinical extraction
Measure field-level correctness for:
- Patient facts explicitly stated.
- Symptoms and duration.
- Findings.
- Medicine name and strength.
- Dose.
- Route if stated.
- Frequency.
- Duration.
- Instructions.
- Follow-up.

Track omissions, unsupported additions (commission errors), wrong values, null/missing semantics and field provenance. Critical-field false insertions must be reviewed separately.

### Track C — Voice correction
Measure correct target identification, exact value update, no unintended collateral changes, ambiguity detection and patch validation.

### Track D — End-to-end workflow
Measure completion from recording start through confirmed print output; user edits; retries; warning resolution; session isolation; and failure recovery.

## 3. Test corpus design

The corpus should use synthetic scripts or audio recorded with explicit consent. It must not contain real identifiable patient details. Include:
- Indian English.
- Each language/code-mix pair that is actually approved for prototype scope (source mentions Hindi, Tamil, Telugu, Marathi and Bengali; the exact first-release set is TBD).
- Relevant regional accents and multiple speakers.
- Medical abbreviations from source examples.
- Indian brand-name/strength examples from source.
- Numbers/doses/frequency/duration.
- Local-language food/instruction phrases.
- Negation and uncertainty.
- Noisy clinic-like audio (fan/traffic/overlap).
- Clipped, interrupted and long utterances.
- Ambiguous correction examples.

Ground truth must be created/reviewed independently. The clinical reviewer must verify expected medicine and numeric fields before results are used as quality claims.

## 4. Experimental controls

Record for each run: dataset version, sample ID, language, speaker/accent label if consented, acoustic condition, audio format/rate, Sarvam model snapshot/mode/finishing options, Groq model ID, prompt version, schema version, timestamp, software commit and provider configuration. Do not store secrets or unnecessary personal data.

## 5. Baseline and targets

No ASR WER/CER threshold, medicine exact-match threshold, extraction accuracy threshold or latency target is approved in source files. These are `TBD`. The proposed impact-pilot measures (65% time reduction, >90% low-edit prescriptions, 70% active use by week four) are product hypotheses, not AI benchmark thresholds and not achieved results.

## 6. Reporting

Report aggregate and per-condition results. Always show sample count and confidence interval or uncertainty where suitable. Separate critical medication errors from ordinary text errors. Report false insertions and omissions. Do not hide failure categories in one overall score. Do not claim support for languages/accent groups not represented in a sufficiently sized test corpus.

## 7. Gate for live demonstration

Before a live demo, perform manual integration tests with synthetic/consented speech, review exact critical fields, verify no hallucinated fields, test failure states, and ensure doctor review/confirmation works. A successful demo is not clinical validation.
