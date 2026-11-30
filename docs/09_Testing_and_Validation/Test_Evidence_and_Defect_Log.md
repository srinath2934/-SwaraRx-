# Test Evidence and Defect Log

- **Document ID:** SWR-QA-004
- **Status:** EMPTY CONTROLLED REGISTER — no test execution claimed

## 1. Test evidence register

| Evidence ID | Test ID | Build/commit | Date | Environment | Result | Evidence path | Reviewer |
|---|---|---|---|---|---|---|---|
| None recorded | — | — | — | — | NOT RUN | — | — |

Do not record `PASS` until test ran and output/evidence is available. `BLOCKED` means test cannot be run due to a missing decision/dependency. `NOT RUN` is not pass or fail.

## 2. Defect severity proposal

- **Critical:** Could cause wrong medication/dosage/clinical meaning, cross-session disclosure, secret exposure, or confirmed output from unreviewed data.
- **High:** Breaks core dictation/extraction/correction/confirmation flow or keyless startup.
- **Medium:** Affects a non-critical field, usability or recovery path without changing clinical meaning.
- **Low:** Cosmetic/documentation issue with no functional effect.

A qualified clinical reviewer should confirm safety severity definitions.

## 3. Defect record fields

Defect ID; title; severity; affected requirement/test ID; environment/build; steps to reproduce; expected result; actual result; impact; reproducibility; logs/evidence with sensitive information removed; owner; status; fix commit; regression test; reviewer/closure date.

## 4. Defect template

```text
Defect ID:
Title:
Severity:
Requirement/Test ID:
Build/Commit:
Environment:
Preconditions:
Steps to reproduce:
Expected result:
Actual result:
Clinical/privacy/security impact:
Evidence path (redacted):
Owner:
Status:
Fix commit:
Regression test:
Closure reviewer/date:
```

No defects or test results are asserted by this document. Populate it during actual execution.
