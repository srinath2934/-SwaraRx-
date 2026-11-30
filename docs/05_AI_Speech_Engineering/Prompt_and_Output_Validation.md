# Prompt and Structured Output Validation Specification

- **Document ID:** SWR-AI-005
- **Status:** PROPOSED — prompts and schema must be versioned and reviewed

## 1. Prompt objectives

The Groq extraction prompt must:
- State that the task is extraction, not diagnosis or treatment.
- State that only doctor-spoken facts may be populated.
- State that missing information must remain null/not stated.
- State that medicine name, strength, dose, route, frequency and duration are distinct.
- Preserve negation, uncertainty, numbers and units.
- Avoid translating or normalizing code-mixed clinical wording unless an approved deterministic rule exists.
- Mark ambiguous content rather than guessing.
- Return only the approved structured output format.

The correction prompt must additionally receive current draft and finalized correction text, identify explicit target fields, avoid collateral changes, and return clarification-required when target is ambiguous.

## 2. Versioning

Every prompt must have:
- Prompt ID and semantic version.
- Purpose (initial extraction or correction).
- Schema version.
- Selected Groq model ID.
- Date and owner/reviewer.
- Change description.
- Regression test set/version.
- Approval status.

Do not edit prompts in production code without changing their version and rerunning regression tests.

## 3. Structured outputs

Groq's official Structured Outputs documentation describes strict mode with constrained output on supported model IDs. It requires all object properties to be required and objects to use `additionalProperties: false`; optional values can be represented as nullable types. Supported model list can change, so verify the selected model at implementation.

If strict mode is supported by the selected Groq model and approved schema, it can reduce invalid JSON/schema structure. If not, use the supported best-effort mode plus Pydantic validation and safe rejection/retry. Do not claim schema adherence is guaranteed when using best-effort mode.

## 4. Validation layers

1. **Transport validation:** response exists and can be decoded.
2. **JSON parsing:** content is valid JSON if JSON output mode is used.
3. **Schema validation:** Pydantic confirms expected properties and types.
4. **Domain validation:** allowed field paths, enum values, collection limits and state rules.
5. **Clinical review checks:** missing/ambiguous medication/dosage fields and unsupported inferences are flagged where detectable.
6. **Doctor review:** final clinical correctness remains with doctor.

Do not collapse these layers into one `is_valid` boolean. Schema-valid output may still contain a wrong medicine/dose.

## 5. Failure policy

- Provider refusal: preserve transcript; show safe inability state.
- Malformed JSON: reject; do not show as validated.
- Schema mismatch: reject or bounded retry under an approved retry policy.
- Unknown fields: reject/strip only if the policy is explicitly approved; default is reject so model drift is visible.
- Null/missing field: preserve as missing, not infer.
- Suspicious numeric/medicine field: mark review; do not auto-correct.
- Repeated failure: stop retry loop and present manual review path.

Exact retry count and timeouts are TBD.

## 6. Evidence and regression

Every prompt change must run a fixed corpus including normal, noisy, code-mixed, missing-field, negation, ambiguity, similar-medicine and correction examples. Report field-level results, not just JSON validity. Keep expected output reviewed by a qualified clinical reviewer. Store no real patient content in public repository.
