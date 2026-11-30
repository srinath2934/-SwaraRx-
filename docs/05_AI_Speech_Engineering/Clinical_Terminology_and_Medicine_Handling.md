# Clinical Terminology and Medicine-Name Handling

- **Document ID:** SWR-AI-006
- **Status:** BLOCKED for catalogue matching; handling principles proposed

## 1. Purpose

Define safe treatment of clinical terminology, abbreviations, Indian medicine brand names and code-mixed instructions. Medication errors are the primary safety risk identified in the submitted impact source.

## 2. Source examples

The submitted prompt includes abbreviations such as BP, Rx, BD, TDS and SOS; medicine examples Dolo 650, Augmentin 625, Pan-D and Azithral; and local-language instructions such as “khane ke baad” and “saapitta piragu”. These are examples, not a complete dictionary, approved medicine catalogue or instruction normalization standard.

## 3. Required behaviour

- Preserve exact recognized medicine text unless a reviewed mapping is approved.
- Keep brand, strength, dose, route, frequency and duration distinct.
- Do not infer missing attributes.
- Do not substitute a similar-sounding medicine automatically.
- Preserve numbers and units.
- Preserve negation (e.g. “not taking”, “no fever”) and uncertainty.
- Avoid aggressive cleanup if it changes clinical meaning.
- Show field-level review warning when exact medicine or critical numerical content is ambiguous.

## 4. Abbreviation handling

The source examples do not define approved expansions for BD/TDS/SOS or language-specific terms. Expansion into prose must be reviewed by a clinician and may be context-dependent. The prototype may preserve the spoken abbreviation rather than expand it unless a controlled, reviewed dictionary is approved. Do not use an LLM's general medical knowledge to fill an abbreviation's presumed meaning when the spoken context is unclear.

## 5. Medicine candidates and top-two matching

The source prompt asks to show the top two closest Indian brand matches when medicine/dose confidence is below 85%. The source does not identify a database/catalogue, licensed data source, matching algorithm, strength/formulation matching rules or confidence calibration. This is blocked.

Do not fabricate a medicine catalogue from hardcoded examples. Do not claim a match is clinically equivalent. If a future approved catalogue is used, it must have source/provenance, update/version date, fields for brand/generic/strength/formulation, matching rules, ambiguity threshold, validation dataset and reviewer approval. Candidate display must clearly be suggestions for doctor selection, never an automatic substitution.

## 6. Confidence threshold

The `<85%` value is a source requirement for a warning, but provider confidence may be absent, non-calibrated or not field-specific. Do not derive a medicine confidence score from general ASR confidence or LLM confidence without evidence. If no valid confidence is provided, mark critical medication fields as requiring manual review under an approved rule. Record confidence source, granularity, semantics, calibration method and threshold evidence before implementing numeric logic.

## 7. Clinical test corpus

Create synthetic or consented examples with:
- Exact brand names and strengths.
- Similar-sounding names.
- Different strengths of same brand.
- Digits spoken as words or numerals.
- Decimal values and units if relevant.
- Common abbreviations.
- Local-language instructions.
- Code-switching within medicine/dose phrase.
- Negation, correction and self-correction.
- Partial/cut-off medicine names.
- Background noise and overlapping speech.

Ground truth must be independently reviewed by a qualified clinician/pharmacist. Do not state the test corpus is clinically validated until this review and evidence exist.
