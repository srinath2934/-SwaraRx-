export type DocumentStatus =
  | "EMPTY"
  | "DRAFT"
  | "REVIEW_REQUIRED"
  | "CONFIRMED"
  | "MODIFIED_AFTER_CONFIRMATION";

export type ConsultationMode = "LIVE" | "DEMO";
export type FieldProvenance = "AI_EXTRACTED" | "DOCTOR_EDITED" | "NOT_STATED";
export type ConfidenceStatus = "CONFIDENCE_UNAVAILABLE" | "CALIBRATED_AVAILABLE";
export type ReviewSeverity = "AMBER_REVIEW" | "BLOCKING";
export type FlagResolution = "OPEN" | "ACKNOWLEDGED" | "RESOLVED_BY_EDIT";

export interface PatientSummary {
  patient_name: string | null;
  age_text: string | null;
  sex_or_gender: string | null;
  summary_text: string | null;
  relevant_context: string | null;
}

export interface SymptomsAndFindings {
  symptoms: string[];
  symptom_duration: string | null;
  clinical_findings: string[];
  vitals_stated: string | null;
  diagnosis_stated: string | null;
  other_observations: string[];
}

export interface PrescriptionItem {
  item_id: string;
  medicine_name: string | null;
  strength: string | null;
  dose: string | null;
  route: string | null;
  frequency: string | null;
  duration: string | null;
  instructions: string | null;
  source_text: string | null;
  confidence_status: ConfidenceStatus;
  review_required: boolean;
}

export interface FollowUp {
  timing_text: string | null;
  review_date_stated: string | null;
  instructions: string | null;
}

export interface ClinicalDocumentData {
  schema_version: string;
  patient_summary: PatientSummary;
  symptoms_and_findings: SymptomsAndFindings;
  prescription: PrescriptionItem[];
  follow_up: FollowUp;
}

export interface ReviewFlag {
  flag_id: string;
  field_path: string;
  card: "patient_summary" | "symptoms_and_findings" | "prescription" | "follow_up" | "correction";
  severity: ReviewSeverity;
  reason: string;
  message: string;
  blocking: boolean;
  resolution: FlagResolution;
}

export interface TranscriptTurn {
  attempt_id: string;
  utterance_idx: number;
  kind: "DICTATION" | "CORRECTION";
  raw_transcript: string | null;
  final_transcript: string;
  status: "FINALIZED" | "CANCELLED" | "FAILED";
}

export interface TranscriptState {
  turns: TranscriptTurn[];
  combined_final_text: string;
}

export interface ConfirmedSnapshot {
  schema_version: string;
  mode: ConsultationMode;
  confirmed_at: string;
  clinical_data: ClinicalDocumentData;
}

export interface SessionDocumentState {
  session_id: string;
  mode: ConsultationMode;
  is_demo: boolean;
  document_status: DocumentStatus;
  clinical_data: ClinicalDocumentData;
  field_provenance: Record<string, FieldProvenance>;
  review_flags: ReviewFlag[];
  confirmed_snapshot: ConfirmedSnapshot | null;
  confirmed_snapshot_stale: boolean;
  transcript: TranscriptState;
  created_at: string;
  updated_at: string;
}

export interface HealthStatus {
  service: string;
  process_status: string;
  providers: {
    sarvam_configured: boolean;
    groq_configured: boolean;
    sarvam_model: string;
    groq_model: string;
  };
  storage: string;
}

export interface ApiErrorInfo {
  code: string;
  message: string;
  retryable: boolean;
}

export interface ApiEnvelope<T> {
  request_id: string;
  status: "success" | "error";
  data: T | null;
  error: ApiErrorInfo | null;
}

export type CaptureState =
  | "IDLE"
  | "PERMISSION_REQUESTED"
  | "RECORDING"
  | "FINALIZING"
  | "EXTRACTING"
  | "CORRECTING"
  | "ERROR";

export interface ClarificationPrompt {
  attempt_id: string;
  patch_status: "CLARIFICATION_REQUIRED" | "REJECTED_OUT_OF_SCOPE";
  clarification_question: string;
  candidate_matches: string[];
  correction_text: string;
}

export interface ManualEditItem {
  path: string;
  value: string | string[] | null;
}

export interface NewPrescriptionPayload {
  medicine_name: string | null;
  strength: string | null;
  dose: string | null;
  route: string | null;
  frequency: string | null;
  duration: string | null;
  instructions: string | null;
  source_text: string | null;
}
