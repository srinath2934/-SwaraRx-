# Speech Recognition and Clinical Extraction Evaluation Protocol

- **Document ID:** SWR-QA-002
- **Status:** PROPOSED — corpus and numeric acceptance thresholds require approval

## 1. Separate evaluation questions

1. Did ASR transcribe the words correctly?
2. Did clinical extraction map the transcript into the right fields without adding or dropping meaning?
3. Did a correction update the intended field only?
4. Did the doctor detect and resolve critical uncertainties?
5. Did the entire workflow produce a confirmed document in acceptable time?

Do not combine these into one accuracy score.

## 2. Metrics and definitions

| Metric | Definition | Notes |
|---|---|---|
| WER | (Substitutions + deletions + insertions) / reference word count | Tokenization and script normalization must be documented |
| CER | (Character substitutions + deletions + insertions) / reference character count | Useful for Indic scripts, but normalization matters |
| Medicine exact-match | Exact medicine identity match against reviewed ground truth | Report strength separately; substitutions are critical |
| Strength exact-match | Exact strength/unit match | Do not merge with medicine-name result |
| Dose exact-match | Exact administration dose match | Distinguish from product strength |
| Frequency exact-match | Correct schedule/frequency | Abbreviation expansion must be reviewed |
| Duration exact-match | Correct stated duration | Missing is not a pass if the value was stated |
| Field extraction precision/recall | Correct populated fields vs incorrect additions/missed fields | Report both commission and omission errors |
| Unsupported insertion rate | Fields populated without source evidence | Critical safety metric |
| Correction target accuracy | Whether intended field alone is changed | Collateral mutation target is zero in test set |
| Finalization latency | Audio end to finalized transcript | Measure under defined network/device conditions |
| End-to-end draft latency | Audio end to reviewable structured draft | Separate provider and application time |

## 3. Dataset protocol

Use synthetic scripts and consented recordings. No real identifiable patient audio in repo. Each test item includes a source utterance, expected transcript, expected clinical fields, language/code-mix label, speaker/accent metadata if consented, noise condition and adjudication record. Clinical expectations must be reviewed by a qualified doctor/pharmacist.

## 4. Segmentation

Report results by language, code-mix type, speaker, device, quiet/noisy condition and critical field. Do not claim general Indian accent coverage from one speaker or a small corpus. Source mentions Hindi, Tamil, Telugu, Marathi and Bengali, but exact required language set is unresolved.

## 5. Error severity

- Critical: wrong medicine, strength, dose, route, frequency, duration, negation or unsupported clinical instruction.
- Major: missing/incorrect symptom or finding that materially changes documentation meaning.
- Minor: punctuation/formatting issue that does not change clinical meaning.

Severity taxonomy should be confirmed by clinical reviewer. A critical error cannot be hidden in an average WER score.

## 6. Numeric thresholds

No acceptance thresholds are provided in the source for WER, CER, field exact match or latency. Approve targets only after baseline measurement and clinical risk review. The proposed impact pilot targets are separate business outcomes and are not AI quality thresholds.

## 7. Evaluation report format

Include objective, dataset/version, sample count, speaker/language distribution, environment, model/provider version, prompt/schema version, metrics, per-condition results, critical error examples, confidence intervals or uncertainty where appropriate, defects, limitations and reviewer sign-off. Do not publish patient-identifying examples.
