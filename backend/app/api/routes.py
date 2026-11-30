"""HTTP REST API routes matching SWR-API-001 v1.0.0."""

from __future__ import annotations

import logging
from uuid import uuid4

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse

from app.api.dependencies import AppContainer, get_container
from app.providers.sarvam_provider import ProviderError
from app.session.session_manager import SessionNotFoundError
from app.validation.clinical_checks import ValidationDomainError
from app.validation.schemas import (
    ApiEnvelope,
    ApiError,
    ConfirmRequest,
    CorrectionRequest,
    ExtractRequest,
    FlagUpdateRequest,
    ManualDocumentPatchRequest,
)

logger = logging.getLogger("swararx.api")
router = APIRouter(prefix="/api")


def _req_id() -> str:
    return f"req-{uuid4().hex[:12]}"


def _ok(data: object, status_code: int = status.HTTP_200_OK) -> JSONResponse:
    envelope = ApiEnvelope(request_id=_req_id(), status="success", data=data, error=None)
    return JSONResponse(status_code=status_code, content=envelope.model_dump(mode="json"))


def _err(code: str, message: str, status_code: int, retryable: bool = False) -> JSONResponse:
    envelope = ApiEnvelope(
        request_id=_req_id(),
        status="error",
        data=None,
        error=ApiError(code=code, message=message, retryable=retryable),
    )
    return JSONResponse(status_code=status_code, content=envelope.model_dump(mode="json"))


def _status_for_provider_error(code: str) -> int:
    if code == "PROVIDER_UNCONFIGURED":
        return status.HTTP_503_SERVICE_UNAVAILABLE
    if code in ("SARVAM_AUTH_FAILED", "GROQ_AUTH_FAILED"):
        return status.HTTP_502_BAD_GATEWAY
    if code == "PROVIDER_RATE_LIMITED":
        return status.HTTP_429_TOO_MANY_REQUESTS
    if code == "PROVIDER_TIMEOUT":
        return status.HTTP_504_GATEWAY_TIMEOUT
    if code == "SCHEMA_VALIDATION_FAILED":
        return status.HTTP_422_UNPROCESSABLE_ENTITY
    return status.HTTP_503_SERVICE_UNAVAILABLE


@router.get("/health")
async def get_health(container: AppContainer = Depends(get_container)) -> JSONResponse:
    settings = container.settings
    return _ok(
        {
            "service": "swararx-backend",
            "process_status": "ok",
            "providers": {
                "sarvam_configured": settings.sarvam_configured,
                "groq_configured": settings.groq_configured,
                "sarvam_model": settings.sarvam_model,
                "groq_model": settings.groq_model,
            },
            "storage": "in_memory",
        }
    )


@router.post("/consultation")
async def create_consultation(container: AppContainer = Depends(get_container)) -> JSONResponse:
    session = await container.session_manager.create_session()
    logger.info("consultation_created session_id=%s mode=LIVE", session.session_id)
    return _ok(session.model_dump(mode="json"), status_code=status.HTTP_201_CREATED)


@router.post("/demo/consultation")
async def create_demo_consultation(container: AppContainer = Depends(get_container)) -> JSONResponse:
    try:
        session = await container.session_manager.create_demo_session()
        logger.info("demo_consultation_created session_id=%s", session.session_id)
        return _ok(session.model_dump(mode="json"), status_code=status.HTTP_201_CREATED)
    except Exception:
        logger.exception("demo_fixture_load_failed")
        return _err(
            "DEMO_UNAVAILABLE",
            "Unable to load synthetic demo consultation fixture.",
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@router.get("/consultation/{session_id}/document")
async def get_consultation_document(
    session_id: str, container: AppContainer = Depends(get_container)
) -> JSONResponse:
    try:
        session = await container.session_manager.get_session(session_id)
        return _ok(session.model_dump(mode="json"))
    except SessionNotFoundError as exc:
        return _err(exc.code, exc.message, status.HTTP_404_NOT_FOUND)


@router.post("/consultation/{session_id}/extract")
async def extract_consultation(
    session_id: str,
    body: ExtractRequest | None = None,
    container: AppContainer = Depends(get_container),
) -> JSONResponse:
    try:
        session = await container.session_manager.get_session(session_id)
        transcript_text = (body.final_transcript if body and body.final_transcript else None) or (
            session.transcript.combined_final_text
        )
        if not transcript_text or not transcript_text.strip():
            return _err("EMPTY_TRANSCRIPT", "No finalized transcript is available for extraction.", status.HTTP_400_BAD_REQUEST)

        if body and body.final_transcript:
            await container.session_manager.record_final_transcript(
                session_id=session_id,
                attempt_id=f"rest-{uuid4().hex[:8]}",
                utterance_idx=body.utterance_idx or len(session.transcript.turns),
                final_text=body.final_transcript,
                kind="DICTATION",
            )

        await container.session_manager.acquire_extraction_lock(session_id)
        try:
            extracted = await container.extractor.extract(transcript_text)
            updated = await container.session_manager.apply_extraction_result(session_id, extracted)
            logger.info("clinical_extraction_completed session_id=%s", session_id)
            return _ok(updated.model_dump(mode="json"))
        finally:
            await container.session_manager.release_extraction_lock(session_id)

    except SessionNotFoundError as exc:
        return _err(exc.code, exc.message, status.HTTP_404_NOT_FOUND)
    except ValidationDomainError as exc:
        code_status = status.HTTP_409_CONFLICT if exc.code == "EXTRACTION_IN_PROGRESS" else status.HTTP_400_BAD_REQUEST
        return _err(exc.code, exc.message, code_status)
    except ProviderError as exc:
        logger.warning("clinical_extraction_failed session_id=%s code=%s", session_id, exc.code)
        return _err(exc.code, exc.message, _status_for_provider_error(exc.code), retryable=exc.retryable)


@router.patch("/consultation/{session_id}/document")
async def patch_consultation_document(
    session_id: str,
    body: ManualDocumentPatchRequest,
    container: AppContainer = Depends(get_container),
) -> JSONResponse:
    try:
        updated = await container.session_manager.apply_manual_patch(session_id, body)
        logger.info("manual_document_patch_applied session_id=%s edits=%d", session_id, len(body.edits))
        return _ok(updated.model_dump(mode="json"))
    except SessionNotFoundError as exc:
        return _err(exc.code, exc.message, status.HTTP_404_NOT_FOUND)
    except ValidationDomainError as exc:
        return _err(exc.code, exc.message, status.HTTP_422_UNPROCESSABLE_ENTITY)


@router.post("/consultation/{session_id}/correction")
async def apply_voice_correction(
    session_id: str,
    body: CorrectionRequest,
    container: AppContainer = Depends(get_container),
) -> JSONResponse:
    try:
        session = await container.session_manager.get_session(session_id)
        attempt_id = body.attempt_id or f"corr-{uuid4().hex[:8]}"
        await container.session_manager.record_final_transcript(
            session_id=session_id,
            attempt_id=attempt_id,
            utterance_idx=len(session.transcript.turns),
            final_text=body.correction_text,
            kind="CORRECTION",
        )
        patch = await container.correction_handler.interpret(
            current_draft=session.clinical_data,
            correction_text=body.correction_text,
        )

        if patch.status == "CLARIFICATION_REQUIRED":
            latest = await container.session_manager.get_session(session_id)
            return _ok(
                {
                    "patch_status": "CLARIFICATION_REQUIRED",
                    "clarification_question": patch.clarification_question,
                    "candidate_matches": patch.candidate_matches,
                    "rejection_reason": None,
                    "applied_operations": [],
                    "session": latest.model_dump(mode="json"),
                }
            )

        if patch.status == "REJECTED_OUT_OF_SCOPE":
            latest = await container.session_manager.get_session(session_id)
            return _ok(
                {
                    "patch_status": "REJECTED_OUT_OF_SCOPE",
                    "clarification_question": None,
                    "candidate_matches": [],
                    "rejection_reason": patch.rejection_reason
                    or "Request asks to infer or invent clinical information outside explicit correction scope.",
                    "applied_operations": [],
                    "session": latest.model_dump(mode="json"),
                }
            )

        updated = await container.session_manager.apply_correction_patch(session_id, patch.operations)
        logger.info("voice_correction_applied session_id=%s ops=%d", session_id, len(patch.operations))
        return _ok(
            {
                "patch_status": "APPLIED",
                "clarification_question": None,
                "candidate_matches": [],
                "rejection_reason": None,
                "applied_operations": [op.model_dump(mode="json") for op in patch.operations],
                "session": updated.model_dump(mode="json"),
            }
        )
    except SessionNotFoundError as exc:
        return _err(exc.code, exc.message, status.HTTP_404_NOT_FOUND)
    except ValidationDomainError as exc:
        return _err(exc.code, exc.message, status.HTTP_422_UNPROCESSABLE_ENTITY)
    except ProviderError as exc:
        logger.warning("voice_correction_failed session_id=%s code=%s", session_id, exc.code)
        return _err(exc.code, exc.message, _status_for_provider_error(exc.code), retryable=exc.retryable)


@router.patch("/consultation/{session_id}/flags/{flag_id}")
async def acknowledge_review_flag(
    session_id: str,
    flag_id: str,
    body: FlagUpdateRequest,
    container: AppContainer = Depends(get_container),
) -> JSONResponse:
    try:
        updated = await container.session_manager.acknowledge_flag(session_id, flag_id)
        return _ok(updated.model_dump(mode="json"))
    except SessionNotFoundError as exc:
        return _err(exc.code, exc.message, status.HTTP_404_NOT_FOUND)
    except ValidationDomainError as exc:
        code_status = status.HTTP_409_CONFLICT if exc.code == "BLOCKING_FLAGS_OPEN" else status.HTTP_422_UNPROCESSABLE_ENTITY
        return _err(exc.code, exc.message, code_status)


@router.post("/consultation/{session_id}/confirm")
async def confirm_consultation(
    session_id: str,
    body: ConfirmRequest,
    container: AppContainer = Depends(get_container),
) -> JSONResponse:
    try:
        updated = await container.session_manager.confirm_document(
            session_id, acknowledge_amber_warnings=body.acknowledge_amber_warnings
        )
        logger.info("consultation_confirmed session_id=%s", session_id)
        return _ok(updated.model_dump(mode="json"))
    except SessionNotFoundError as exc:
        return _err(exc.code, exc.message, status.HTTP_404_NOT_FOUND)
    except ValidationDomainError as exc:
        return _err(exc.code, exc.message, status.HTTP_409_CONFLICT)
