"""Deterministic clinical validation, provenance, review-flag generation, and safe patch helpers.

These checks verify structure, explicit missing-field warnings, manual-edit preservation,
and targeted patch boundaries. They do NOT establish clinical correctness.
"""

from __future__ import annotations

import copy
import re
from typing import Any

from app.validation.schemas import (
    ClinicalDocumentData,
    ConfidenceStatus,
    CorrectionOpType,
    CorrectionOperation,
    ExtractedClinicalDocument,
    ExtractedPrescriptionItem,
    FieldProvenance,
    FlagResolution,
    ManualDocumentPatchRequest,
    PrescriptionItem,
    ReviewFlag,
    ReviewReason,
    ReviewSeverity,
)

PATIENT_SUMMARY_SCALAR_FIELDS = {
    "patient_name",
    "age_text",
    "sex_or_gender",
    "summary_text",
    "relevant_context",
}
SYMPTOMS_SCALAR_FIELDS = {"symptom_duration", "vitals_stated", "diagnosis_stated"}
SYMPTOMS_LIST_FIELDS = {"symptoms", "clinical_findings", "other_observations"}
FOLLOW_UP_SCALAR_FIELDS = {"timing_text", "review_date_stated", "instructions"}
PRESCRIPTION_EDITABLE_FIELDS = {
    "medicine_name",
    "strength",
    "dose",
    "route",
    "frequency",
    "duration",
    "instructions",
    "source_text",
}

PRESCRIPTION_FIELD_PATH_RE = re.compile(r"^prescription\[(?P<item_id>[a-zA-Z0-9_-]+)\]\.(?P<field>[a-z_]+)$")
PRESCRIPTION_ITEM_PATH_RE = re.compile(r"^prescription\[(?P<item_id>[a-zA-Z0-9_-]+)\]$")


class ValidationDomainError(ValueError):
    """Raised when a patch, path, or manual edit violates schema or safety invariants."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _clean_str(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


def _clean_str_list(values: list[str] | None) -> list[str]:
    if not values:
        return []
    return [item.strip() for item in values if isinstance(item, str) and item.strip()]


def build_clinical_document_from_extraction(
    extracted: ExtractedClinicalDocument,
    existing_doc: ClinicalDocumentData | None = None,
    existing_provenance: dict[str, FieldProvenance] | None = None,
) -> tuple[ClinicalDocumentData, dict[str, FieldProvenance]]:
    """Convert raw Groq extraction output into canonical ClinicalDocumentData while preserving DOCTOR_EDITED fields."""
    doc = ClinicalDocumentData(
        schema_version=extracted.schema_version,
        patient_summary=extracted.patient_summary.model_copy(
            update={
                "patient_name": _clean_str(extracted.patient_summary.patient_name),
                "age_text": _clean_str(extracted.patient_summary.age_text),
                "sex_or_gender": _clean_str(extracted.patient_summary.sex_or_gender),
                "summary_text": _clean_str(extracted.patient_summary.summary_text),
                "relevant_context": _clean_str(extracted.patient_summary.relevant_context),
            }
        ),
        symptoms_and_findings=extracted.symptoms_and_findings.model_copy(
            update={
                "symptoms": _clean_str_list(extracted.symptoms_and_findings.symptoms),
                "symptom_duration": _clean_str(extracted.symptoms_and_findings.symptom_duration),
                "clinical_findings": _clean_str_list(extracted.symptoms_and_findings.clinical_findings),
                "vitals_stated": _clean_str(extracted.symptoms_and_findings.vitals_stated),
                "diagnosis_stated": _clean_str(extracted.symptoms_and_findings.diagnosis_stated),
                "other_observations": _clean_str_list(extracted.symptoms_and_findings.other_observations),
            }
        ),
        prescription=[
            PrescriptionItem(
                item_id=f"rx-{idx}",
                medicine_name=_clean_str(item.medicine_name),
                strength=_clean_str(item.strength),
                dose=_clean_str(item.dose),
                route=_clean_str(item.route),
                frequency=_clean_str(item.frequency),
                duration=_clean_str(item.duration),
                instructions=_clean_str(item.instructions),
                source_text=_clean_str(item.source_text),
                confidence_status=ConfidenceStatus.CONFIDENCE_UNAVAILABLE,
                review_required=True,
            )
            for idx, item in enumerate(extracted.prescription, start=1)
        ],
        follow_up=extracted.follow_up.model_copy(
            update={
                "timing_text": _clean_str(extracted.follow_up.timing_text),
                "review_date_stated": _clean_str(extracted.follow_up.review_date_stated),
                "instructions": _clean_str(extracted.follow_up.instructions),
            }
        ),
    )

    provenance = compute_initial_provenance(doc)

    # Preserve any pre-existing DOCTOR_EDITED scalar/list fields if re-extracting within same session.
    if existing_doc is not None and existing_provenance:
        for path, prov in existing_provenance.items():
            if prov != FieldProvenance.DOCTOR_EDITED:
                continue
            if path.startswith("prescription"):
                continue
            val = get_field_value(existing_doc, path)
            set_field_value(doc, path, copy.deepcopy(val))
            provenance[path] = FieldProvenance.DOCTOR_EDITED

    return doc, provenance


def compute_initial_provenance(doc: ClinicalDocumentData) -> dict[str, FieldProvenance]:
    prov: dict[str, FieldProvenance] = {}
    for field in PATIENT_SUMMARY_SCALAR_FIELDS:
        val = getattr(doc.patient_summary, field)
        prov[f"patient_summary.{field}"] = FieldProvenance.AI_EXTRACTED if val else FieldProvenance.NOT_STATED
    for field in SYMPTOMS_SCALAR_FIELDS:
        val = getattr(doc.symptoms_and_findings, field)
        prov[f"symptoms_and_findings.{field}"] = FieldProvenance.AI_EXTRACTED if val else FieldProvenance.NOT_STATED
    for field in SYMPTOMS_LIST_FIELDS:
        val = getattr(doc.symptoms_and_findings, field)
        prov[f"symptoms_and_findings.{field}"] = FieldProvenance.AI_EXTRACTED if val else FieldProvenance.NOT_STATED
    for item in doc.prescription:
        for field in PRESCRIPTION_EDITABLE_FIELDS:
            val = getattr(item, field)
            prov[f"prescription[{item.item_id}].{field}"] = (
                FieldProvenance.AI_EXTRACTED if val else FieldProvenance.NOT_STATED
            )
    for field in FOLLOW_UP_SCALAR_FIELDS:
        val = getattr(doc.follow_up, field)
        prov[f"follow_up.{field}"] = FieldProvenance.AI_EXTRACTED if val else FieldProvenance.NOT_STATED
    return prov


def generate_review_flags(
    doc: ClinicalDocumentData,
    existing_flags: list[ReviewFlag] | None = None,
    resolved_paths: set[str] | None = None,
) -> list[ReviewFlag]:
    """Generate deterministic review flags without fabricating numeric confidence scores."""
    prior_by_id = {flag.flag_id: flag for flag in (existing_flags or [])}
    resolved_paths = resolved_paths or set()
    flags: list[ReviewFlag] = []

    for item in doc.prescription:
        item.confidence_status = ConfidenceStatus.CONFIDENCE_UNAVAILABLE

        if not _clean_str(item.medicine_name):
            med_path = f"prescription[{item.item_id}].medicine_name"
            flag_id = f"flag-{item.item_id}-missing-medicine"
            flags.append(
                ReviewFlag(
                    flag_id=flag_id,
                    field_path=med_path,
                    card="prescription",
                    severity=ReviewSeverity.BLOCKING,
                    reason=ReviewReason.MISSING_MEDICINE_NAME,
                    message="Medicine name is missing. Enter the spoken medicine name or remove this row before confirming.",
                    blocking=True,
                    resolution=FlagResolution.OPEN,
                )
            )
            item.review_required = True
            continue

        # Mandatory manual-review flag because provider field confidence & drug catalogue are unavailable (OQ-004, OQ-005).
        med_path = f"prescription[{item.item_id}].medicine_name"
        conf_flag_id = f"flag-{item.item_id}-confidence-unavailable"
        conf_resolution = _resolve_flag_state(conf_flag_id, med_path, prior_by_id, resolved_paths)
        flags.append(
            ReviewFlag(
                flag_id=conf_flag_id,
                field_path=med_path,
                card="prescription",
                severity=ReviewSeverity.AMBER_REVIEW,
                reason=ReviewReason.CONFIDENCE_UNAVAILABLE,
                message=(
                    f"Verify '{item.medicine_name}' manually: provider confidence score and "
                    "top-2 drug candidate catalogue are unavailable."
                ),
                blocking=False,
                resolution=conf_resolution,
            )
        )

        # Missing critical dosage details remain null and receive field-level amber warnings.
        missing_checks = [
            ("strength", ReviewReason.MISSING_STRENGTH, "Strength not stated (e.g., 650 mg). Verify if spoken or leave unstated."),
            ("dose", ReviewReason.MISSING_DOSE, "Administration dose not stated (e.g., 1 tablet). Verify before confirming."),
            ("frequency", ReviewReason.MISSING_FREQUENCY, "Frequency not stated (e.g., BD/SOS). Verify before confirming."),
            ("duration", ReviewReason.MISSING_DURATION, "Course duration not stated (e.g., 5 days). Verify before confirming."),
        ]
        item_has_open_flag = conf_resolution == FlagResolution.OPEN
        for field_name, reason, message in missing_checks:
            if not _clean_str(getattr(item, field_name)):
                field_path = f"prescription[{item.item_id}].{field_name}"
                flag_id = f"flag-{item.item_id}-missing-{field_name}"
                resolution = _resolve_flag_state(flag_id, field_path, prior_by_id, resolved_paths)
                if resolution == FlagResolution.OPEN:
                    item_has_open_flag = True
                flags.append(
                    ReviewFlag(
                        flag_id=flag_id,
                        field_path=field_path,
                        card="prescription",
                        severity=ReviewSeverity.AMBER_REVIEW,
                        reason=reason,
                        message=message,
                        blocking=False,
                        resolution=resolution,
                    )
                )
        item.review_required = item_has_open_flag

    return flags


def _resolve_flag_state(
    flag_id: str,
    field_path: str,
    prior_by_id: dict[str, ReviewFlag],
    resolved_paths: set[str],
) -> FlagResolution:
    if field_path in resolved_paths:
        return FlagResolution.RESOLVED_BY_EDIT
    prior = prior_by_id.get(flag_id)
    if prior is not None:
        return prior.resolution
    return FlagResolution.OPEN


def next_prescription_item_id(doc: ClinicalDocumentData) -> str:
    max_num = 0
    for item in doc.prescription:
        if item.item_id.startswith("rx-"):
            suffix = item.item_id[3:]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    return f"rx-{max_num + 1}"


def _find_prescription_index(doc: ClinicalDocumentData, item_id: str) -> int:
    for idx, item in enumerate(doc.prescription):
        if item.item_id == item_id:
            return idx
    raise ValidationDomainError("INVALID_PAYLOAD", f"Prescription item '{item_id}' does not exist.")


def validate_target_path(path: str) -> tuple[str, str, str | None]:
    """Return (section, field_or_action, item_id_or_none) or raise ValidationDomainError."""
    if path.startswith("patient_summary."):
        field = path.split(".", 1)[1]
        if field not in PATIENT_SUMMARY_SCALAR_FIELDS:
            raise ValidationDomainError("INVALID_PAYLOAD", f"Unknown patient_summary field: '{field}'.")
        return ("patient_summary", field, None)

    if path.startswith("symptoms_and_findings."):
        field = path.split(".", 1)[1]
        if field not in SYMPTOMS_SCALAR_FIELDS and field not in SYMPTOMS_LIST_FIELDS:
            raise ValidationDomainError("INVALID_PAYLOAD", f"Unknown symptoms_and_findings field: '{field}'.")
        return ("symptoms_and_findings", field, None)

    if path.startswith("follow_up."):
        field = path.split(".", 1)[1]
        if field not in FOLLOW_UP_SCALAR_FIELDS:
            raise ValidationDomainError("INVALID_PAYLOAD", f"Unknown follow_up field: '{field}'.")
        return ("follow_up", field, None)

    if path == "prescription":
        return ("prescription", "list", None)

    match_item = PRESCRIPTION_ITEM_PATH_RE.match(path)
    if match_item:
        return ("prescription_item", "item", match_item.group("item_id"))

    match_field = PRESCRIPTION_FIELD_PATH_RE.match(path)
    if match_field:
        field = match_field.group("field")
        if field not in PRESCRIPTION_EDITABLE_FIELDS:
            raise ValidationDomainError("INVALID_PAYLOAD", f"Field '{field}' on prescription item is not editable.")
        return ("prescription_field", field, match_field.group("item_id"))

    raise ValidationDomainError("INVALID_PAYLOAD", f"Unsupported clinical document path: '{path}'.")


def get_field_value(doc: ClinicalDocumentData, path: str) -> Any:
    section, field, item_id = validate_target_path(path)
    if section == "patient_summary":
        return getattr(doc.patient_summary, field)
    if section == "symptoms_and_findings":
        return getattr(doc.symptoms_and_findings, field)
    if section == "follow_up":
        return getattr(doc.follow_up, field)
    if section == "prescription_field" and item_id is not None:
        idx = _find_prescription_index(doc, item_id)
        return getattr(doc.prescription[idx], field)
    if section == "prescription_item" and item_id is not None:
        idx = _find_prescription_index(doc, item_id)
        return doc.prescription[idx]
    return doc.prescription


def set_field_value(doc: ClinicalDocumentData, path: str, value: Any) -> None:
    section, field, item_id = validate_target_path(path)
    if section == "patient_summary":
        if value is not None and not isinstance(value, str):
            raise ValidationDomainError("INVALID_PAYLOAD", f"'{path}' must be a string or null.")
        setattr(doc.patient_summary, field, _clean_str(value))
        return

    if section == "symptoms_and_findings":
        if field in SYMPTOMS_LIST_FIELDS:
            if value is None:
                setattr(doc.symptoms_and_findings, field, [])
            elif isinstance(value, list) and all(isinstance(v, str) for v in value):
                setattr(doc.symptoms_and_findings, field, _clean_str_list(value))
            elif isinstance(value, str):
                items = [part.strip() for part in value.split(",") if part.strip()]
                setattr(doc.symptoms_and_findings, field, items)
            else:
                raise ValidationDomainError("INVALID_PAYLOAD", f"'{path}' must be a list of strings.")
        else:
            if value is not None and not isinstance(value, str):
                raise ValidationDomainError("INVALID_PAYLOAD", f"'{path}' must be a string or null.")
            setattr(doc.symptoms_and_findings, field, _clean_str(value))
        return

    if section == "follow_up":
        if value is not None and not isinstance(value, str):
            raise ValidationDomainError("INVALID_PAYLOAD", f"'{path}' must be a string or null.")
        setattr(doc.follow_up, field, _clean_str(value))
        return

    if section == "prescription_field" and item_id is not None:
        idx = _find_prescription_index(doc, item_id)
        if value is not None and not isinstance(value, str):
            raise ValidationDomainError("INVALID_PAYLOAD", f"'{path}' must be a string or null.")
        setattr(doc.prescription[idx], field, _clean_str(value))
        return

    raise ValidationDomainError("INVALID_PAYLOAD", f"Cannot directly assign value to '{path}'.")


def apply_manual_edits(
    doc: ClinicalDocumentData,
    provenance: dict[str, FieldProvenance],
    existing_flags: list[ReviewFlag],
    patch_req: ManualDocumentPatchRequest,
) -> tuple[ClinicalDocumentData, dict[str, FieldProvenance], list[ReviewFlag]]:
    """Validate and apply manual doctor edits on a deep copy; preserves unrelated fields."""
    next_doc = doc.model_copy(deep=True)
    next_prov = dict(provenance)
    resolved_paths: set[str] = set()

    for edit in patch_req.edits:
        validate_target_path(edit.path)
        set_field_value(next_doc, edit.path, edit.value)
        next_prov[edit.path] = FieldProvenance.DOCTOR_EDITED
        resolved_paths.add(edit.path)

    if patch_req.add_prescription_item is not None:
        new_id = next_prescription_item_id(next_doc)
        item_data = patch_req.add_prescription_item
        new_item = PrescriptionItem(
            item_id=new_id,
            medicine_name=_clean_str(item_data.medicine_name),
            strength=_clean_str(item_data.strength),
            dose=_clean_str(item_data.dose),
            route=_clean_str(item_data.route),
            frequency=_clean_str(item_data.frequency),
            duration=_clean_str(item_data.duration),
            instructions=_clean_str(item_data.instructions),
            source_text=_clean_str(item_data.source_text),
            confidence_status=ConfidenceStatus.CONFIDENCE_UNAVAILABLE,
            review_required=True,
        )
        next_doc.prescription.append(new_item)
        for field in PRESCRIPTION_EDITABLE_FIELDS:
            path = f"prescription[{new_id}].{field}"
            val = getattr(new_item, field)
            next_prov[path] = FieldProvenance.DOCTOR_EDITED if val else FieldProvenance.NOT_STATED
            if val:
                resolved_paths.add(path)

    if patch_req.remove_prescription_item_id is not None:
        idx = _find_prescription_index(next_doc, patch_req.remove_prescription_item_id)
        removed_id = next_doc.prescription[idx].item_id
        del next_doc.prescription[idx]
        prefix = f"prescription[{removed_id}]."
        for key in list(next_prov.keys()):
            if key.startswith(prefix):
                del next_prov[key]

    next_flags = generate_review_flags(next_doc, existing_flags=existing_flags, resolved_paths=resolved_paths)
    return next_doc, next_prov, next_flags


def _snapshot_all_paths(doc: ClinicalDocumentData) -> dict[str, Any]:
    snap: dict[str, Any] = {}
    for field in PATIENT_SUMMARY_SCALAR_FIELDS:
        snap[f"patient_summary.{field}"] = getattr(doc.patient_summary, field)
    for field in SYMPTOMS_SCALAR_FIELDS | SYMPTOMS_LIST_FIELDS:
        snap[f"symptoms_and_findings.{field}"] = copy.deepcopy(getattr(doc.symptoms_and_findings, field))
    for field in FOLLOW_UP_SCALAR_FIELDS:
        snap[f"follow_up.{field}"] = getattr(doc.follow_up, field)
    for item in doc.prescription:
        for field in PRESCRIPTION_EDITABLE_FIELDS:
            snap[f"prescription[{item.item_id}].{field}"] = getattr(item, field)
    return snap


def validate_and_apply_correction_operations(
    doc: ClinicalDocumentData,
    provenance: dict[str, FieldProvenance],
    existing_flags: list[ReviewFlag],
    operations: list[CorrectionOperation],
) -> tuple[ClinicalDocumentData, dict[str, FieldProvenance], list[ReviewFlag]]:
    """Apply AI correction patch operations on a deep copy with strict collateral-mutation guards."""
    if not operations:
        raise ValidationDomainError("INVALID_PAYLOAD", "Correction patch contained zero operations.")

    next_doc = doc.model_copy(deep=True)
    next_prov = dict(provenance)
    allowed_paths: set[str] = set()
    removed_item_prefixes: list[str] = []

    for op in operations:
        section, field, item_id = validate_target_path(op.target_path)

        if op.op == CorrectionOpType.ADD_ITEM:
            if section != "prescription" or op.add_item is None:
                raise ValidationDomainError("INVALID_PAYLOAD", "add_item requires target_path='prescription' and add_item payload.")
            new_id = next_prescription_item_id(next_doc)
            item_data: ExtractedPrescriptionItem = op.add_item
            new_item = PrescriptionItem(
                item_id=new_id,
                medicine_name=_clean_str(item_data.medicine_name),
                strength=_clean_str(item_data.strength),
                dose=_clean_str(item_data.dose),
                route=_clean_str(item_data.route),
                frequency=_clean_str(item_data.frequency),
                duration=_clean_str(item_data.duration),
                instructions=_clean_str(item_data.instructions),
                source_text=_clean_str(item_data.source_text) or _clean_str(op.source_phrase),
                confidence_status=ConfidenceStatus.CONFIDENCE_UNAVAILABLE,
                review_required=True,
            )
            next_doc.prescription.append(new_item)
            for f_name in PRESCRIPTION_EDITABLE_FIELDS:
                p = f"prescription[{new_id}].{f_name}"
                val = getattr(new_item, f_name)
                next_prov[p] = FieldProvenance.AI_EXTRACTED if val else FieldProvenance.NOT_STATED
                allowed_paths.add(p)

        elif op.op == CorrectionOpType.REMOVE_ITEM:
            if section != "prescription_item" or item_id is None:
                raise ValidationDomainError("INVALID_PAYLOAD", "remove_item requires target_path='prescription[<item_id>]'.")
            idx = _find_prescription_index(next_doc, item_id)
            del next_doc.prescription[idx]
            prefix = f"prescription[{item_id}]."
            removed_item_prefixes.append(prefix)
            for key in list(next_prov.keys()):
                if key.startswith(prefix):
                    del next_prov[key]

        elif op.op == CorrectionOpType.APPEND_LIST:
            if section != "symptoms_and_findings" or field not in SYMPTOMS_LIST_FIELDS:
                raise ValidationDomainError("INVALID_PAYLOAD", f"append_list only supported on symptoms_and_findings list fields.")
            current_list = list(getattr(next_doc.symptoms_and_findings, field))
            to_add = _clean_str_list(op.value_list)
            if not to_add and op.value_text:
                to_add = [op.value_text.strip()]
            for entry in to_add:
                if entry and entry not in current_list:
                    current_list.append(entry)
            setattr(next_doc.symptoms_and_findings, field, current_list)
            next_prov[op.target_path] = FieldProvenance.AI_EXTRACTED
            allowed_paths.add(op.target_path)

        elif op.op == CorrectionOpType.REPLACE:
            if section in ("prescription", "prescription_item"):
                raise ValidationDomainError("INVALID_PAYLOAD", f"replace requires a specific field path, got '{op.target_path}'.")
            if section == "symptoms_and_findings" and field in SYMPTOMS_LIST_FIELDS:
                new_val = _clean_str_list(op.value_list)
                if not new_val and op.value_text:
                    new_val = [op.value_text.strip()]
                set_field_value(next_doc, op.target_path, new_val)
            else:
                set_field_value(next_doc, op.target_path, op.value_text)
            next_prov[op.target_path] = FieldProvenance.AI_EXTRACTED
            allowed_paths.add(op.target_path)

        elif op.op == CorrectionOpType.CLEAR:
            if section in ("prescription", "prescription_item"):
                raise ValidationDomainError("INVALID_PAYLOAD", f"clear requires a specific field path, got '{op.target_path}'.")
            set_field_value(next_doc, op.target_path, [] if field in SYMPTOMS_LIST_FIELDS else None)
            next_prov[op.target_path] = FieldProvenance.NOT_STATED
            allowed_paths.add(op.target_path)

    # Collateral mutation verification (SWR-FR-043, SWR-AI-004 §7)
    before_snap = _snapshot_all_paths(doc)
    after_snap = _snapshot_all_paths(next_doc)
    for path, before_val in before_snap.items():
        if any(path.startswith(prefix) for prefix in removed_item_prefixes):
            continue
        if path in allowed_paths:
            continue
        if after_snap.get(path) != before_val:
            raise ValidationDomainError(
                "COLLATERAL_MUTATION_BLOCKED",
                f"Patch attempted unexpected collateral change to '{path}'.",
            )

    # Regenerate deterministic flags; targeted changed fields start OPEN for doctor review.
    prior_flags_filtered = [f for f in existing_flags if f.field_path not in allowed_paths]
    next_flags = generate_review_flags(next_doc, existing_flags=prior_flags_filtered, resolved_paths=set())
    return next_doc, next_prov, next_flags
