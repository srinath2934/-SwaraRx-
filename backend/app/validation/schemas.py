"""Pydantic v2 schemas and strict Groq JSON Schemas for SwaraRx (SWR-DATA-001 v1.0.0)."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field


SCHEMA_VERSION = "1.0.0"


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DocumentStatus(str, Enum):
    EMPTY = "EMPTY"
    DRAFT = "DRAFT"
    REVIEW_REQUIRED = "REVIEW_REQUIRED"
    CONFIRMED = "CONFIRMED"
    MODIFIED_AFTER_CONFIRMATION = "MODIFIED_AFTER_CONFIRMATION"


class ConsultationMode(str, Enum):
    LIVE = "LIVE"
    DEMO = "DEMO"


class FieldProvenance(str, Enum):
    AI_EXTRACTED = "AI_EXTRACTED"
    DOCTOR_EDITED = "DOCTOR_EDITED"
    NOT_STATED = "NOT_STATED"


class ConfidenceStatus(str, Enum):
    CONFIDENCE_UNAVAILABLE = "CONFIDENCE_UNAVAILABLE"
    CALIBRATED_AVAILABLE = "CALIBRATED_AVAILABLE"


class ReviewSeverity(str, Enum):
    AMBER_REVIEW = "AMBER_REVIEW"
    BLOCKING = "BLOCKING"


class ReviewReason(str, Enum):
    CONFIDENCE_UNAVAILABLE = "CONFIDENCE_UNAVAILABLE"
    MISSING_MEDICINE_NAME = "MISSING_MEDICINE_NAME"
    MISSING_STRENGTH = "MISSING_STRENGTH"
    MISSING_DOSE = "MISSING_DOSE"
    MISSING_FREQUENCY = "MISSING_FREQUENCY"
    MISSING_DURATION = "MISSING_DURATION"
    AMBIGUOUS_CORRECTION = "AMBIGUOUS_CORRECTION"
    AMBIGUOUS_MEDICINE = "AMBIGUOUS_MEDICINE"
    VALIDATION_WARNING = "VALIDATION_WARNING"


class FlagResolution(str, Enum):
    OPEN = "OPEN"
    ACKNOWLEDGED = "ACKNOWLEDGED"
    RESOLVED_BY_EDIT = "RESOLVED_BY_EDIT"


class PatientSummary(StrictModel):
    patient_name: str | None = None
    age_text: str | None = None
    sex_or_gender: str | None = None
    summary_text: str | None = None
    relevant_context: str | None = None


class SymptomsAndFindings(StrictModel):
    symptoms: list[str] = Field(default_factory=list)
    symptom_duration: str | None = None
    clinical_findings: list[str] = Field(default_factory=list)
    vitals_stated: str | None = None
    diagnosis_stated: str | None = None
    other_observations: list[str] = Field(default_factory=list)


class ExtractedPrescriptionItem(StrictModel):
    medicine_name: str | None = None
    strength: str | None = None
    dose: str | None = None
    route: str | None = None
    frequency: str | None = None
    duration: str | None = None
    instructions: str | None = None
    source_text: str | None = None


class PrescriptionItem(ExtractedPrescriptionItem):
    item_id: str
    confidence_status: ConfidenceStatus = ConfidenceStatus.CONFIDENCE_UNAVAILABLE
    review_required: bool = True


class FollowUp(StrictModel):
    timing_text: str | None = None
    review_date_stated: str | None = None
    instructions: str | None = None


class ExtractedClinicalDocument(StrictModel):
    schema_version: str = SCHEMA_VERSION
    patient_summary: PatientSummary = Field(default_factory=PatientSummary)
    symptoms_and_findings: SymptomsAndFindings = Field(default_factory=SymptomsAndFindings)
    prescription: list[ExtractedPrescriptionItem] = Field(default_factory=list)
    follow_up: FollowUp = Field(default_factory=FollowUp)


class ClinicalDocumentData(StrictModel):
    schema_version: str = SCHEMA_VERSION
    patient_summary: PatientSummary = Field(default_factory=PatientSummary)
    symptoms_and_findings: SymptomsAndFindings = Field(default_factory=SymptomsAndFindings)
    prescription: list[PrescriptionItem] = Field(default_factory=list)
    follow_up: FollowUp = Field(default_factory=FollowUp)


class ReviewFlag(StrictModel):
    flag_id: str
    field_path: str
    card: Literal["patient_summary", "symptoms_and_findings", "prescription", "follow_up", "correction"]
    severity: ReviewSeverity
    reason: ReviewReason
    message: str
    blocking: bool = False
    resolution: FlagResolution = FlagResolution.OPEN


class TranscriptTurn(StrictModel):
    attempt_id: str
    utterance_idx: int
    kind: Literal["DICTATION", "CORRECTION"] = "DICTATION"
    raw_transcript: str | None = None
    final_transcript: str
    status: Literal["FINALIZED", "CANCELLED", "FAILED"] = "FINALIZED"


class TranscriptState(StrictModel):
    turns: list[TranscriptTurn] = Field(default_factory=list)
    combined_final_text: str = ""


class ConfirmedSnapshot(StrictModel):
    schema_version: str = SCHEMA_VERSION
    mode: ConsultationMode
    confirmed_at: datetime
    clinical_data: ClinicalDocumentData


class SessionDocumentState(StrictModel):
    session_id: str
    mode: ConsultationMode = ConsultationMode.LIVE
    is_demo: bool = False
    document_status: DocumentStatus = DocumentStatus.EMPTY
    clinical_data: ClinicalDocumentData = Field(default_factory=ClinicalDocumentData)
    field_provenance: dict[str, FieldProvenance] = Field(default_factory=dict)
    review_flags: list[ReviewFlag] = Field(default_factory=list)
    confirmed_snapshot: ConfirmedSnapshot | None = None
    confirmed_snapshot_stale: bool = False
    transcript: TranscriptState = Field(default_factory=TranscriptState)
    created_at: datetime
    updated_at: datetime


class CorrectionOpType(str, Enum):
    REPLACE = "replace"
    ADD_ITEM = "add_item"
    REMOVE_ITEM = "remove_item"
    APPEND_LIST = "append_list"
    CLEAR = "clear"


class CorrectionOperation(StrictModel):
    op: CorrectionOpType
    target_path: str
    value_text: str | None = None
    value_list: list[str] | None = None
    add_item: ExtractedPrescriptionItem | None = None
    source_phrase: str


class CorrectionPatchOutput(StrictModel):
    schema_version: str = SCHEMA_VERSION
    status: Literal["PATCH_READY", "CLARIFICATION_REQUIRED", "REJECTED_OUT_OF_SCOPE"]
    clarification_question: str | None = None
    candidate_matches: list[str] = Field(default_factory=list)
    rejection_reason: str | None = None
    operations: list[CorrectionOperation] = Field(default_factory=list)


class ManualEditItem(StrictModel):
    path: str
    value: str | list[str] | None = None


class ManualDocumentPatchRequest(StrictModel):
    edits: list[ManualEditItem] = Field(default_factory=list)
    add_prescription_item: ExtractedPrescriptionItem | None = None
    remove_prescription_item_id: str | None = None


class ExtractRequest(StrictModel):
    final_transcript: str | None = None
    utterance_idx: int | None = None


class CorrectionRequest(StrictModel):
    correction_text: str = Field(min_length=1)
    attempt_id: str | None = None


class FlagUpdateRequest(StrictModel):
    resolution: Literal["ACKNOWLEDGED"]


class ConfirmRequest(StrictModel):
    acknowledge_amber_warnings: bool = False


class ApiError(StrictModel):
    code: str
    message: str
    retryable: bool = False


class ApiEnvelope(StrictModel):
    request_id: str
    status: Literal["success", "error"]
    data: Any = None
    error: ApiError | None = None


def clinical_extraction_json_schema() -> dict[str, Any]:
    """Return a Groq strict-mode compatible JSON Schema for clinical extraction."""
    nullable_str = {"type": ["string", "null"]}
    str_array = {"type": "array", "items": {"type": "string"}}
    prescription_item_schema = {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "medicine_name": nullable_str,
            "strength": nullable_str,
            "dose": nullable_str,
            "route": nullable_str,
            "frequency": nullable_str,
            "duration": nullable_str,
            "instructions": nullable_str,
            "source_text": nullable_str,
        },
        "required": [
            "medicine_name",
            "strength",
            "dose",
            "route",
            "frequency",
            "duration",
            "instructions",
            "source_text",
        ],
    }
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "schema_version": {"type": "string", "enum": [SCHEMA_VERSION]},
            "patient_summary": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "patient_name": nullable_str,
                    "age_text": nullable_str,
                    "sex_or_gender": nullable_str,
                    "summary_text": nullable_str,
                    "relevant_context": nullable_str,
                },
                "required": [
                    "patient_name",
                    "age_text",
                    "sex_or_gender",
                    "summary_text",
                    "relevant_context",
                ],
            },
            "symptoms_and_findings": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "symptoms": str_array,
                    "symptom_duration": nullable_str,
                    "clinical_findings": str_array,
                    "vitals_stated": nullable_str,
                    "diagnosis_stated": nullable_str,
                    "other_observations": str_array,
                },
                "required": [
                    "symptoms",
                    "symptom_duration",
                    "clinical_findings",
                    "vitals_stated",
                    "diagnosis_stated",
                    "other_observations",
                ],
            },
            "prescription": {
                "type": "array",
                "items": prescription_item_schema,
            },
            "follow_up": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "timing_text": nullable_str,
                    "review_date_stated": nullable_str,
                    "instructions": nullable_str,
                },
                "required": ["timing_text", "review_date_stated", "instructions"],
            },
        },
        "required": [
            "schema_version",
            "patient_summary",
            "symptoms_and_findings",
            "prescription",
            "follow_up",
        ],
    }


def correction_patch_json_schema() -> dict[str, Any]:
    """Return a Groq strict-mode compatible JSON Schema for targeted voice correction patches."""
    nullable_str = {"type": ["string", "null"]}
    prescription_item_schema = clinical_extraction_json_schema()["properties"]["prescription"]["items"]
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "schema_version": {"type": "string", "enum": [SCHEMA_VERSION]},
            "status": {
                "type": "string",
                "enum": ["PATCH_READY", "CLARIFICATION_REQUIRED", "REJECTED_OUT_OF_SCOPE"],
            },
            "clarification_question": nullable_str,
            "candidate_matches": {"type": "array", "items": {"type": "string"}},
            "rejection_reason": nullable_str,
            "operations": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "op": {
                            "type": "string",
                            "enum": ["replace", "add_item", "remove_item", "append_list", "clear"],
                        },
                        "target_path": {"type": "string"},
                        "value_text": nullable_str,
                        "value_list": {
                            "anyOf": [
                                {"type": "array", "items": {"type": "string"}},
                                {"type": "null"},
                            ]
                        },
                        "add_item": {
                            "anyOf": [
                                prescription_item_schema,
                                {"type": "null"},
                            ]
                        },
                        "source_phrase": {"type": "string"},
                    },
                    "required": [
                        "op",
                        "target_path",
                        "value_text",
                        "value_list",
                        "add_item",
                        "source_phrase",
                    ],
                },
            },
        },
        "required": [
            "schema_version",
            "status",
            "clarification_question",
            "candidate_matches",
            "rejection_reason",
            "operations",
        ],
    }
