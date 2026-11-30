# Clinical Extraction and Voice Correction Specification

- **Document ID:** SWR-AI-004
- **Status:** PROPOSED — schema and clinical review approval required

## 1. Purpose

Define how Groq transforms a finalized transcript into structured clinical information and interprets a subsequent correction. Groq is an extraction/patch component, not a diagnosis or prescribing engine.

## 2. Input contract

Extraction input must include:
- Finalized transcript text from Sarvam, not partial preview.
- Approved clinical schema/version.
- Versioned system prompt/instructions.
- Optional minimal language/context metadata if confirmed and supported.
- Correlation metadata used by backend, not presented as clinical truth.

The system must not provide unrelated patient history because the prototype has no longitudinal record store.

## 3. Extraction rules

1. Extract only facts explicitly stated by the doctor.
2. Do not diagnose from symptoms.
3. Do not recommend or add medicines.
4. Do not infer strength from medicine name.
5. Do not infer dose from strength.
6. Do not infer route, frequency or duration.
7. Do not convert an uncertain medicine name to a similar-sounding candidate without doctor confirmation.
8. Do not convert missing information to normal/negative/zero.
9. Preserve negation and uncertainty.
10. Preserve source meaning when formatting or normalizing language.
11. If a phrase is ambiguous, mark it for review rather than selecting a convenient interpretation.
12. Keep field-level source text/evidence where practical, but do not claim source excerpt proves correctness.

## 4. Four-card mapping

The extraction output must map to four approved sections: Patient Summary, Symptoms and Findings, Prescription, Follow-up. The canonical field list is blocked pending clinical schema approval. The model must not add unapproved top-level fields.

## 5. Prescription item handling

Keep medicine name, strength, dose, route, frequency, duration and instructions distinct. For example, a spoken strength does not automatically define administration dose. If the doctor says “Dolo 650 SOS” but does not state course duration, duration remains missing. If the doctor says a local-language food instruction, preserve the spoken phrase or apply only a reviewed translation/normalization rule; do not invent a more specific instruction.

## 6. Correction input and patch semantics

Correction input contains the current draft and finalized correction utterance. Groq should return a targeted patch candidate containing:
- Target field path(s).
- Proposed operation (set/update/remove) using approved operation vocabulary.
- New value if applicable.
- Short rationale/source phrase.
- Ambiguity/review indication where unresolved.

Exact JSON patch schema is TBD and must be approved. The model must not return an unrestricted replacement document as the default correction contract.

## 7. Patch validation

Backend must:
1. Validate patch schema and target path.
2. Confirm the target exists or is an explicitly allowed field.
3. Ensure patch does not add unsupported clinical facts.
4. Apply patch to a deep copy of current draft.
5. Compare before/after values and reject unexpected changes to unrelated fields.
6. Preserve doctor-edited fields unless explicitly targeted.
7. Mark changed fields as requiring doctor review.
8. Ask for clarification if multiple target medicines/fields match.
9. Commit the patch only after checks pass.

## 8. Ambiguity examples

- “Change it to five days” when multiple medicines exist: ambiguous; ask which medicine.
- “Remove the second one” when list order changed or is unclear: ask clarification.
- “Change Augmentin to three days” when only one Augmentin item exists: candidate targeted update; doctor must review.
- “Add a medicine for fever” is not a correction of an explicitly stated prescription and is an out-of-scope prescribing request; do not generate one.

## 9. Output safety

Pydantic validates structure and types. Deterministic checks can identify missing or suspicious conditions. Neither proves medical correctness. The UI must call the result a draft until doctor confirms it. If provider refuses or returns malformed content, preserve transcript and prior draft.

## 10. Test requirements

Test exact transcription phrases, missing dose/duration, negation, similar medicine names, code-mixed instructions, ambiguous references, remove/update semantics, collateral patch changes, invalid field paths, doctor-edited fields and correction after confirmation. Ground truth must be reviewed by a qualified clinical reviewer before any clinical accuracy claim.
