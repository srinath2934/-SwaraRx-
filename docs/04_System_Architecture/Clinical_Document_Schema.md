# Clinical Document Schema — Canonical Specification

- **Document ID:** SWR-DATA-001
- **Version:** 1.0.0-rc1
- **Status:** APPROVED — owner-approved prototype baseline (30 November 2026)
- **Owner / Reviewer:** Product + Technical + Clinical Reviewer (`TBD`)
- **Related Documents:** `Clinical_Extraction_and_Correction.md` (`SWR-AI-004`), `Clinical_Safety_and_Human_Review.md` (`SWR-CL-001`), `Prompt_and_Output_Validation.md` (`SWR-AI-005`), `API_Contracts.md` (`SWR-API-001`), `WebSocket_Protocol.md` (`SWR-WS-001`)

## 1. Purpose

Defines the canonical, versioned data structures for the SwaraRx clinical consultation draft, field provenance, review flags, doctor-confirmed snapshot, and targeted voice-correction patches.

This schema is designed for **1:1 compatibility** between:
1. **Groq Structured Outputs (`strict: true` on `openai/gpt-oss-20b`)** — all object properties are explicitly listed in `required`, `additionalProperties: false` is enforced on every object, and missing values are represented as `null` rather than omitted keys.
2. **Backend Pydantic v2 models** (`backend/app/validation/schemas.py`).
3. **Frontend TypeScript contracts** (`frontend/src/types/consultation.ts`).

## 2. Clinical Safety Rules Enforced by Schema

- **Extract-only:** Every clinical value defaults to `null` (or `[]` for lists) when not explicitly stated by the doctor. Missing is never converted to `"normal"`, `"none"`, or `0`.
- **Distinct medication attributes:** `medicine_name`, `strength`, `dose`, `route`, `frequency`, `duration`, and `instructions` are strictly separate fields.
- **No inferred diagnosis:** `symptoms_and_findings.diagnosis_stated` may only be populated when the doctor explicitly dictates a diagnosis; symptoms must never be converted into a diagnosis.
- **No relative date arithmetic:** `follow_up.timing_text` preserves spoken phrasing (e.g., `"after 5 days"`); `follow_up.review_date_stated` is populated only if the doctor states an explicit calendar date.
- **Manual-review confidence fallback (`OQ-004` / `OQ-005`):** Until a calibrated field-level confidence source and approved Indian medicine catalogue exist, `confidence_status` uses `"CONFIDENCE_UNAVAILABLE"` (never a fabricated score) and deterministic checks attach manual-review flags to prescription rows.
- **Provenance preservation:** Every editable section/field tracks provenance (`AI_EXTRACTED`, `DOCTOR_EDITED`, `NOT_STATED`) so manual doctor edits are never silently overwritten by subsequent AI outputs.

## 3. Canonical Clinical Document Schema (`schema_version: "1.0.0"`)

### 3.1 Enumerations

- `DocumentStatus`: `"EMPTY" | "DRAFT" | "REVIEW_REQUIRED" | "CONFIRMED" | "MODIFIED_AFTER_CONFIRMATION"`
- `ConsultationMode`: `"LIVE" | "DEMO"`
- `FieldProvenance`: `"AI_EXTRACTED" | "DOCTOR_EDITED" | "NOT_STATED"`
- `ConfidenceStatus`: `"CONFIDENCE_UNAVAILABLE" | "CALIBRATED_AVAILABLE"` (prototype uses `"CONFIDENCE_UNAVAILABLE"` only)
- `ReviewSeverity`: `"AMBER_REVIEW" | "BLOCKING"`
- `ReviewReason`:
  - `"CONFIDENCE_UNAVAILABLE"`
  - `"MISSING_STRENGTH"`
  - `"MISSING_DOSE"`
  - `"MISSING_FREQUENCY"`
  - `"MISSING_DURATION"`
  - `"AMBIGUOUS_CORRECTION"`
  - `"AMBIGUOUS_MEDICINE"`
  - `"VALIDATION_WARNING"`
- `FlagResolution`: `"OPEN" | "ACKNOWLEDGED" | "RESOLVED_BY_EDIT"`

### 3.2 Document JSON Structure

```json
{
  "schema_version": "1.0.0",
  "patient_summary": {
    "patient_name": null,
    "age_text": null,
    "sex_or_gender": null,
    "summary_text": null,
    "relevant_context": null
  },
  "symptoms_and_findings": {
    "symptoms": [],
    "symptom_duration": null,
    "clinical_findings": [],
    "vitals_stated": null,
    "diagnosis_stated": null,
    "other_observations": []
  },
  "prescription": [
    {
      "item_id": "rx-1",
      "medicine_name": null,
      "strength": null,
      "dose": null,
      "route": null,
      "frequency": null,
      "duration": null,
      "instructions": null,
      "confidence_status": "CONFIDENCE_UNAVAILABLE",
      "review_required": true,
      "source_text": null
    }
  ],
  "follow_up": {
    "timing_text": null,
    "review_date_stated": null,
    "instructions": null
  }
}
```

### 3.3 Field Specifications

#### `patient_summary`
| Field | Type | Nullable | Rule |
|---|---|---|---|
| `patient_name` | `string` | Yes | Stated name or identifier; never invented. |
| `age_text` | `string` | Yes | Preserves spoken unit (e.g. `"42 years"`, `"6 months"`). |
| `sex_or_gender` | `string` | Yes | Stated sex/gender only. |
| `summary_text` | `string` | Yes | Concise summary strictly derived from spoken facts. |
| `relevant_context` | `string` | Yes | Explicitly stated allergies, comorbidities, or history. |

#### `symptoms_and_findings`
| Field | Type | Nullable | Rule |
|---|---|---|---|
| `symptoms` | `string[]` | No (empty `[]`) | Patient-reported complaints; preserves negation (e.g., `"no chest pain"`). |
| `symptom_duration` | `string` | Yes | Doctor-stated duration of symptoms. |
| `clinical_findings` | `string[]` | No (empty `[]`) | Objective examination findings stated by doctor. |
| `vitals_stated` | `string` | Yes | Explicitly spoken vitals (e.g. `"BP 130/80, temp 101 F"`). |
| `diagnosis_stated` | `string` | Yes | Only if doctor explicitly states a diagnosis/impression. |
| `other_observations` | `string[]` | No (empty `[]`) | Other clinical observations stated by doctor. |

#### `prescription[]` (each `PrescriptionItem`)
| Field | Type | Nullable | Rule |
|---|---|---|---|
| `item_id` | `string` | No | Stable session-local row identifier (`"rx-1"`, `"rx-2"`, ...), assigned/normalized by backend. |
| `medicine_name` | `string` | Yes | Spoken brand/generic name preserving recognized spelling. |
| `strength` | `string` | Yes | Product strength if stated (e.g., `"650 mg"`, `"625 mg"`). Never inferred from brand. |
| `dose` | `string` | Yes | Amount per administration if stated (e.g., `"1 tablet"`, `"5 ml"`). Never derived from strength. |
| `route` | `string` | Yes | Oral/IV/topical/etc. only if explicitly stated. |
| `frequency` | `string` | Yes | Preserves spoken wording or shorthand (e.g., `"BD"`, `"TDS"`, `"SOS"`, `"twice daily"`). |
| `duration` | `string` | Yes | Explicitly stated course length (e.g., `"5 days"`). |
| `instructions` | `string` | Yes | Explicit timing/food/caution wording (e.g., `"after food"` / `"khane ke baad"`). |
| `confidence_status` | `ConfidenceStatus` | No | Fixed `"CONFIDENCE_UNAVAILABLE"` in prototype (`OQ-004`). |
| `review_required` | `boolean` | No | `true` whenever confidence is unavailable or deterministic checks flag missing/uncertain values. |
| `source_text` | `string` | Yes | Supporting finalized transcript excerpt for audit aid. |

#### `follow_up`
| Field | Type | Nullable | Rule |
|---|---|---|---|
| `timing_text` | `string` | Yes | Spoken relative timing (e.g., `"after 5 days"`, `"next Monday"`). |
| `review_date_stated` | `string` | Yes | Only populated if an explicit calendar date was spoken. |
| `instructions` | `string` | Yes | Explicitly stated warning signs, tests, or follow-up instructions. |

## 4. Session Document Wrapper, Provenance & Review Flags

The backend wraps the extracted clinical content in a full session document state (`SessionDocumentState`):

```json
{
  "session_id": "uuid",
  "mode": "LIVE",
  "document_status": "REVIEW_REQUIRED",
  "clinical_data": { "...": "Section 3.2 object" },
  "field_provenance": {
    "patient_summary.patient_name": "AI_EXTRACTED",
    "prescription[rx-1].medicine_name": "DOCTOR_EDITED"
  },
  "review_flags": [
    {
      "flag_id": "flag-rx1-conf",
      "field_path": "prescription[rx-1].medicine_name",
      "card": "prescription",
      "severity": "AMBER_REVIEW",
      "reason": "CONFIDENCE_UNAVAILABLE",
      "message": "Provider confidence score is unavailable; verify medicine name and dosage manually.",
      "blocking": false,
      "resolution": "OPEN"
    }
  ],
  "confirmed_snapshot": null,
  "transcript": {
    "turns": [
      {
        "attempt_id": "att-1",
        "utterance_idx": 0,
        "kind": "DICTATION",
        "raw_transcript": "...",
        "final_transcript": "...",
        "status": "FINALIZED"
      }
    ],
    "combined_final_text": "..."
  }
}
```

### Confirmation & Post-Confirmation Rules (`SWR-FR-053`, `SWR-FR-054`, `SWR-FR-055`)
1. Confirmation is **blocked** if any `review_flags` entry has `"blocking": true` and `"resolution": "OPEN"` (e.g., unresolved `AMBIGUOUS_CORRECTION` or invalid/empty prescription item with missing `medicine_name`).
2. `AMBER_REVIEW` flags (such as `CONFIDENCE_UNAVAILABLE` or missing optional `duration`/`route`) warn the doctor clearly on the card and require doctor inspection, or explicit acknowledgement (`resolution: "ACKNOWLEDGED"` / `confirm_acknowledged: true`), before confirming.
3. On `confirm`, backend deep-copies `clinical_data`, `mode`, `confirmed_at` (ISO-8601 UTC), and `schema_version` into `confirmed_snapshot` and sets `document_status = "CONFIRMED"`.
4. If the doctor subsequently edits any field manually or applies a voice correction, `document_status` transitions to `"MODIFIED_AFTER_CONFIRMATION"` and `confirmed_snapshot` is marked stale (`confirmed_snapshot_stale: true`) so **Print as Confirmed** requires re-confirmation (`SWR-FR-055`).

## 5. Voice Correction Patch Schema (`SWR-AI-004`)

Groq never returns a full replacement document for voice corrections. Instead, it outputs a strict structured patch response:

```json
{
  "schema_version": "1.0.0",
  "status": "PATCH_READY",
  "clarification_question": null,
  "candidate_matches": [],
  "operations": [
    {
      "op": "replace",
      "target_path": "prescription[rx-1].duration",
      "value": "3 days",
      "source_phrase": "Change Augmentin to three days"
    }
  ]
}
```

- `status`: `"PATCH_READY" | "CLARIFICATION_REQUIRED" | "REJECTED_OUT_OF_SCOPE"`
- Allowed `op` values: `"replace" | "add_item" | "remove_item" | "append_list" | "clear"`
- Allowed `target_path` prefixes:
  - `patient_summary.<field>`
  - `symptoms_and_findings.<field>`
  - `prescription` (only for `add_item`)
  - `prescription[<item_id>]` (only for `remove_item`)
  - `prescription[<item_id>].<field>` (for `replace`/`clear`)
  - `follow_up.<field>`
- **Safety enforcement in `correction_handler.py`:**
  - If `status == "CLARIFICATION_REQUIRED"`, **zero** mutations occur; frontend renders the clarification prompt (`candidate_matches` and `clarification_question`).
  - If `status == "REJECTED_OUT_OF_SCOPE"` (e.g., `"Add a medicine for fever"`), zero mutations occur and a safe explanation is returned.
  - Before committing a `PATCH_READY` result, backend applies operations to a deep copy, verifies that **no `DOCTOR_EDITED` field outside the explicit `target_path` set was modified**, re-runs Pydantic + deterministic clinical checks, and marks touched fields as `AI_EXTRACTED` (with `review_required: true` on touched prescription rows).
