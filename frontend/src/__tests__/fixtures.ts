import type {
  ClinicalDocumentData,
  HealthStatus,
  PrescriptionItem,
  SessionDocumentState,
} from "../types/consultation";

export function makeHealthStatus(configured: boolean): HealthStatus {
  return {
    service: "swararx-backend",
    process_status: "ok",
    providers: {
      sarvam_configured: configured,
      groq_configured: configured,
      sarvam_model: "dictate-v1",
      groq_model: "openai/gpt-oss-20b",
    },
    storage: "in_memory",
  };
}

export function makeEmptyClinicalData(): ClinicalDocumentData {
  return {
    schema_version: "1.0.0",
    patient_summary: {
      patient_name: null,
      age_text: null,
      sex_or_gender: null,
      summary_text: null,
      relevant_context: null,
    },
    symptoms_and_findings: {
      symptoms: [],
      symptom_duration: null,
      clinical_findings: [],
      vitals_stated: null,
      diagnosis_stated: null,
      other_observations: [],
    },
    prescription: [],
    follow_up: {
      timing_text: null,
      review_date_stated: null,
      instructions: null,
    },
  };
}

export function makeRxItem(overrides: Partial<PrescriptionItem> = {}): PrescriptionItem {
  return {
    item_id: "rx-1",
    medicine_name: "Augmentin",
    strength: "625 mg",
    dose: "1 tablet",
    route: "Oral",
    frequency: "BD",
    duration: null,
    instructions: "after food",
    source_text: "Augmentin 625 BD khane ke baad",
    confidence_status: "CONFIDENCE_UNAVAILABLE",
    review_required: true,
    ...overrides,
  };
}

export function makeSessionState(
  overrides: Partial<SessionDocumentState> = {}
): SessionDocumentState {
  return {
    session_id: "sess-1",
    mode: "LIVE",
    is_demo: false,
    document_status: "EMPTY",
    clinical_data: makeEmptyClinicalData(),
    field_provenance: {},
    review_flags: [],
    confirmed_snapshot: null,
    confirmed_snapshot_stale: false,
    transcript: {
      turns: [],
      combined_final_text: "",
    },
    created_at: "2026-11-30T08:00:00Z",
    updated_at: "2026-11-30T08:00:00Z",
    ...overrides,
  };
}

export function makeDemoSession(): SessionDocumentState {
  const clinical_data: ClinicalDocumentData = {
    schema_version: "1.0.0",
    patient_summary: {
      patient_name: "Arjun Nair (Demo)",
      age_text: "42 years",
      sex_or_gender: "Male",
      summary_text: "42-year-old male presenting with fever for 3 days and mild dry cough.",
      relevant_context: null,
    },
    symptoms_and_findings: {
      symptoms: ["Fever", "Mild dry cough"],
      symptom_duration: "3 days",
      clinical_findings: ["Throat mildly congested", "Chest clear"],
      vitals_stated: "BP 124/80",
      diagnosis_stated: null,
      other_observations: [],
    },
    prescription: [
      makeRxItem({
        item_id: "rx-1",
        medicine_name: "Dolo",
        strength: "650 mg",
        dose: null,
        route: null,
        frequency: "SOS",
        duration: null,
        instructions: "For fever",
        source_text: "Rx Dolo 650 SOS for fever",
      }),
      makeRxItem({
        item_id: "rx-2",
        medicine_name: "Augmentin",
        strength: "625 mg",
        dose: null,
        route: null,
        frequency: "BD",
        duration: null,
        instructions: "khane ke baad",
        source_text: "Augmentin 625 BD khane ke baad",
      }),
    ],
    follow_up: {
      timing_text: "After 5 days",
      review_date_stated: null,
      instructions: "Review earlier if fever persists.",
    },
  };

  return makeSessionState({
    session_id: "demo-sess-1",
    mode: "DEMO",
    is_demo: true,
    document_status: "REVIEW_REQUIRED",
    clinical_data,
    field_provenance: {
      "patient_summary.patient_name": "AI_EXTRACTED",
      "symptoms_and_findings.symptoms": "AI_EXTRACTED",
      "prescription[rx-1].medicine_name": "AI_EXTRACTED",
      "follow_up.timing_text": "AI_EXTRACTED",
    },
    review_flags: [
      {
        flag_id: "flag-rx-1-confidence-unavailable",
        field_path: "prescription[rx-1].medicine_name",
        card: "prescription",
        severity: "AMBER_REVIEW",
        reason: "CONFIDENCE_UNAVAILABLE",
        message: "Verify 'Dolo' manually: provider confidence score and top-2 drug candidate catalogue are unavailable.",
        blocking: false,
        resolution: "OPEN",
      },
    ],
    transcript: {
      turns: [
        {
          attempt_id: "demo-1",
          utterance_idx: 0,
          kind: "DICTATION",
          raw_transcript: null,
          final_transcript: "Patient Arjun Nair, 42 male, fever since 3 days.",
          status: "FINALIZED",
        },
      ],
      combined_final_text: "Patient Arjun Nair, 42 male, fever since 3 days.",
    },
  });
}
