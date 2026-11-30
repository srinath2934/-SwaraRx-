# Clinical Document Schema — Proposal (NOT APPROVED)

This file is a discussion aid only. It must not be copied into production code until a qualified clinical reviewer and product/technical owners approve every field, type, nullability rule, unit and status value. The canonical schema remains blocked in `Clinical_Document_Schema.md`.

```json
{
  "schema_version": "TBD",
  "patient_summary": {
    "patient_name": null,
    "age": null,
    "sex_or_gender": null,
    "summary_text": null
  },
  "symptoms_and_findings": {
    "symptoms": [],
    "duration": null,
    "findings": [],
    "other_observations": []
  },
  "prescription": [
    {
      "medicine_name": null,
      "strength": null,
      "dose": null,
      "route": null,
      "frequency": null,
      "duration": null,
      "instructions": null,
      "review_required": true,
      "source_text": null
    }
  ],
  "follow_up": {
    "timing_text": null,
    "instruction": null
  },
  "review_flags": [],
  "document_status": "DRAFT"
}
```

Open design questions: patient name/age/sex field definitions; symptoms/findings data structure; whether a diagnosis field exists (source says the doctor may dictate diagnoses but product must not infer them); medication form/brand/generic fields; units and dose numeric/text representation; frequency vocabulary; follow-up date calculation; source evidence pointers; review flag semantics; doctor-edited provenance; confirmation versioning; strict JSON Schema subset compatibility.
