"""In-memory consultation session manager with strict session isolation and TTL cleanup.

No database is used for the prototype (DEC-007). State lives strictly in process memory.
"""

from __future__ import annotations

import asyncio
import copy
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from app.validation.clinical_checks import (
    ValidationDomainError,
    apply_manual_edits,
    build_clinical_document_from_extraction,
    generate_review_flags,
    validate_and_apply_correction_operations,
)
from app.validation.schemas import (
    ClinicalDocumentData,
    ConfirmedSnapshot,
    ConsultationMode,
    CorrectionOperation,
    DocumentStatus,
    ExtractedClinicalDocument,
    FieldProvenance,
    FlagResolution,
    ManualDocumentPatchRequest,
    ReviewSeverity,
    SessionDocumentState,
    TranscriptState,
    TranscriptTurn,
)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class SessionNotFoundError(ValidationDomainError):
    def __init__(self, session_id: str) -> None:
        super().__init__("SESSION_NOT_FOUND", f"Consultation session '{session_id}' was not found or has expired.")


class SessionManager:
    """Thread/async-safe in-memory store for consultation sessions."""

    def __init__(self, ttl_minutes: int = 60, demo_fixture_path: Path | None = None) -> None:
        self._sessions: dict[str, SessionDocumentState] = {}
        self._active_attempts: dict[str, str] = {}
        self._extraction_locks: set[str] = set()
        self._lock = asyncio.Lock()
        self._ttl = timedelta(minutes=ttl_minutes)
        self._demo_fixture_path = demo_fixture_path or (
            Path(__file__).resolve().parent.parent / "demo" / "sample_consultation.json"
        )
        self._demo_template: dict[str, Any] | None = None

    def _load_demo_template(self) -> dict[str, Any]:
        if self._demo_template is None:
            raw = self._demo_fixture_path.read_text(encoding="utf-8")
            self._demo_template = json.loads(raw)
        return copy.deepcopy(self._demo_template)

    def _prune_expired_unlocked(self) -> None:
        cutoff = utc_now() - self._ttl
        expired = [sid for sid, state in self._sessions.items() if state.updated_at < cutoff]
        for sid in expired:
            self._sessions.pop(sid, None)
            self._active_attempts.pop(sid, None)
            self._extraction_locks.discard(sid)

    async def create_session(self) -> SessionDocumentState:
        async with self._lock:
            self._prune_expired_unlocked()
            now = utc_now()
            sid = str(uuid4())
            state = SessionDocumentState(
                session_id=sid,
                mode=ConsultationMode.LIVE,
                is_demo=False,
                document_status=DocumentStatus.EMPTY,
                created_at=now,
                updated_at=now,
            )
            self._sessions[sid] = state
            return state.model_copy(deep=True)

    async def create_demo_session(self) -> SessionDocumentState:
        async with self._lock:
            self._prune_expired_unlocked()
            template = self._load_demo_template()
            now = utc_now()
            sid = str(uuid4())

            extracted = ExtractedClinicalDocument.model_validate(template["clinical_data"])
            doc, provenance = build_clinical_document_from_extraction(extracted)
            flags = generate_review_flags(doc)
            transcript = TranscriptState(
                turns=[
                    TranscriptTurn(
                        attempt_id="demo-turn-1",
                        utterance_idx=0,
                        kind="DICTATION",
                        raw_transcript=template["sample_transcript"],
                        final_transcript=template["sample_transcript"],
                        status="FINALIZED",
                    )
                ],
                combined_final_text=template["sample_transcript"],
            )
            state = SessionDocumentState(
                session_id=sid,
                mode=ConsultationMode.DEMO,
                is_demo=True,
                document_status=DocumentStatus.REVIEW_REQUIRED,
                clinical_data=doc,
                field_provenance=provenance,
                review_flags=flags,
                transcript=transcript,
                created_at=now,
                updated_at=now,
            )
            self._sessions[sid] = state
            return state.model_copy(deep=True)

    async def get_session(self, session_id: str) -> SessionDocumentState:
        async with self._lock:
            self._prune_expired_unlocked()
            state = self._sessions.get(session_id)
            if state is None:
                raise SessionNotFoundError(session_id)
            return state.model_copy(deep=True)

    async def set_active_attempt(self, session_id: str, attempt_id: str) -> None:
        async with self._lock:
            if session_id not in self._sessions:
                raise SessionNotFoundError(session_id)
            self._active_attempts[session_id] = attempt_id

    async def is_active_attempt(self, session_id: str, attempt_id: str) -> bool:
        async with self._lock:
            return self._active_attempts.get(session_id) == attempt_id

    async def clear_active_attempt(self, session_id: str, attempt_id: str) -> None:
        async with self._lock:
            if self._active_attempts.get(session_id) == attempt_id:
                self._active_attempts.pop(session_id, None)

    async def record_final_transcript(
        self,
        session_id: str,
        attempt_id: str,
        utterance_idx: int,
        final_text: str,
        raw_text: str | None = None,
        kind: str = "DICTATION",
    ) -> SessionDocumentState:
        cleaned = final_text.strip()
        if not cleaned:
            raise ValidationDomainError("EMPTY_TRANSCRIPT", "Final transcript was empty; please dictate again.")

        async with self._lock:
            state = self._sessions.get(session_id)
            if state is None:
                raise SessionNotFoundError(session_id)

            # Prevent duplicate settling of the same attempt + utterance_idx.
            for existing in state.transcript.turns:
                if existing.attempt_id == attempt_id and existing.utterance_idx == utterance_idx:
                    return state.model_copy(deep=True)

            turn = TranscriptTurn(
                attempt_id=attempt_id,
                utterance_idx=utterance_idx,
                kind="CORRECTION" if kind == "CORRECTION" else "DICTATION",
                raw_transcript=raw_text.strip() if raw_text else None,
                final_transcript=cleaned,
                status="FINALIZED",
            )
            state.transcript.turns.append(turn)
            if turn.kind == "DICTATION":
                dictation_texts = [t.final_transcript for t in state.transcript.turns if t.kind == "DICTATION"]
                state.transcript.combined_final_text = " ".join(dictation_texts).strip()
            state.updated_at = utc_now()
            return state.model_copy(deep=True)

    async def acquire_extraction_lock(self, session_id: str) -> None:
        async with self._lock:
            if session_id not in self._sessions:
                raise SessionNotFoundError(session_id)
            if session_id in self._extraction_locks:
                raise ValidationDomainError("EXTRACTION_IN_PROGRESS", "Extraction is already running for this session.")
            self._extraction_locks.add(session_id)

    async def release_extraction_lock(self, session_id: str) -> None:
        async with self._lock:
            self._extraction_locks.discard(session_id)

    async def apply_extraction_result(
        self, session_id: str, extracted: ExtractedClinicalDocument
    ) -> SessionDocumentState:
        async with self._lock:
            state = self._sessions.get(session_id)
            if state is None:
                raise SessionNotFoundError(session_id)

            existing_doc = state.clinical_data if state.document_status != DocumentStatus.EMPTY else None
            doc, provenance = build_clinical_document_from_extraction(
                extracted,
                existing_doc=existing_doc,
                existing_provenance=state.field_provenance,
            )
            flags = generate_review_flags(doc)

            state.clinical_data = doc
            state.field_provenance = provenance
            state.review_flags = flags
            if state.confirmed_snapshot is not None:
                state.document_status = DocumentStatus.MODIFIED_AFTER_CONFIRMATION
                state.confirmed_snapshot_stale = True
            else:
                state.document_status = (
                    DocumentStatus.REVIEW_REQUIRED
                    if any(f.resolution == FlagResolution.OPEN for f in flags)
                    else DocumentStatus.DRAFT
                )
            state.updated_at = utc_now()
            return state.model_copy(deep=True)

    async def apply_manual_patch(
        self, session_id: str, patch_req: ManualDocumentPatchRequest
    ) -> SessionDocumentState:
        async with self._lock:
            state = self._sessions.get(session_id)
            if state is None:
                raise SessionNotFoundError(session_id)

            next_doc, next_prov, next_flags = apply_manual_edits(
                state.clinical_data,
                state.field_provenance,
                state.review_flags,
                patch_req,
            )
            state.clinical_data = next_doc
            state.field_provenance = next_prov
            state.review_flags = next_flags
            if state.confirmed_snapshot is not None:
                state.document_status = DocumentStatus.MODIFIED_AFTER_CONFIRMATION
                state.confirmed_snapshot_stale = True
            else:
                state.document_status = (
                    DocumentStatus.REVIEW_REQUIRED
                    if any(f.resolution == FlagResolution.OPEN for f in next_flags)
                    else DocumentStatus.DRAFT
                )
            state.updated_at = utc_now()
            return state.model_copy(deep=True)

    async def apply_correction_patch(
        self, session_id: str, operations: list[CorrectionOperation]
    ) -> SessionDocumentState:
        async with self._lock:
            state = self._sessions.get(session_id)
            if state is None:
                raise SessionNotFoundError(session_id)

            next_doc, next_prov, next_flags = validate_and_apply_correction_operations(
                state.clinical_data,
                state.field_provenance,
                state.review_flags,
                operations,
            )
            state.clinical_data = next_doc
            state.field_provenance = next_prov
            state.review_flags = next_flags
            if state.confirmed_snapshot is not None:
                state.document_status = DocumentStatus.MODIFIED_AFTER_CONFIRMATION
                state.confirmed_snapshot_stale = True
            else:
                state.document_status = DocumentStatus.REVIEW_REQUIRED
            state.updated_at = utc_now()
            return state.model_copy(deep=True)

    async def acknowledge_flag(self, session_id: str, flag_id: str) -> SessionDocumentState:
        async with self._lock:
            state = self._sessions.get(session_id)
            if state is None:
                raise SessionNotFoundError(session_id)
            found = False
            for flag in state.review_flags:
                if flag.flag_id == flag_id:
                    if flag.blocking:
                        raise ValidationDomainError(
                            "BLOCKING_FLAGS_OPEN",
                            "Blocking flags cannot be dismissed; resolve the field directly.",
                        )
                    flag.resolution = FlagResolution.ACKNOWLEDGED
                    found = True
                    break
            if not found:
                raise ValidationDomainError("INVALID_PAYLOAD", f"Review flag '{flag_id}' was not found.")
            state.review_flags = generate_review_flags(state.clinical_data, existing_flags=state.review_flags)
            state.updated_at = utc_now()
            return state.model_copy(deep=True)

    async def confirm_document(self, session_id: str, acknowledge_amber_warnings: bool) -> SessionDocumentState:
        async with self._lock:
            state = self._sessions.get(session_id)
            if state is None:
                raise SessionNotFoundError(session_id)

            if state.document_status == DocumentStatus.EMPTY and not state.clinical_data.prescription and not state.clinical_data.symptoms_and_findings.symptoms and not state.clinical_data.patient_summary.summary_text:
                raise ValidationDomainError("EMPTY_DOCUMENT", "Cannot confirm an empty clinical document.")

            blocking_open = [f for f in state.review_flags if f.blocking and f.resolution == FlagResolution.OPEN]
            if blocking_open:
                raise ValidationDomainError(
                    "BLOCKING_FLAGS_OPEN",
                    "Resolve blocking prescription errors before confirming the document.",
                )

            amber_open = [
                f
                for f in state.review_flags
                if f.severity == ReviewSeverity.AMBER_REVIEW and f.resolution == FlagResolution.OPEN
            ]
            if amber_open and not acknowledge_amber_warnings:
                raise ValidationDomainError(
                    "AMBER_WARNINGS_UNACKNOWLEDGED",
                    "Review and acknowledge all medication review warnings before confirming.",
                )

            if acknowledge_amber_warnings:
                for flag in state.review_flags:
                    if flag.severity == ReviewSeverity.AMBER_REVIEW and flag.resolution == FlagResolution.OPEN:
                        flag.resolution = FlagResolution.ACKNOWLEDGED
                for item in state.clinical_data.prescription:
                    item.review_required = False

            now = utc_now()
            state.confirmed_snapshot = ConfirmedSnapshot(
                schema_version=state.clinical_data.schema_version,
                mode=state.mode,
                confirmed_at=now,
                clinical_data=state.clinical_data.model_copy(deep=True),
            )
            state.confirmed_snapshot_stale = False
            state.document_status = DocumentStatus.CONFIRMED
            state.updated_at = now
            return state.model_copy(deep=True)
