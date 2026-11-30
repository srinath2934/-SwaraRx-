"""Application WebSocket handler (/ws/consultation/{session_id}) matching SWR-WS-001 v1.0."""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
from dataclasses import dataclass, field
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.api.dependencies import AppContainer
from app.audio.audio_handler import AudioTurnTracker, validate_audio_config
from app.providers.sarvam_provider import ProviderError, SarvamEvent, SarvamTurnSession
from app.session.session_manager import SessionNotFoundError
from app.validation.clinical_checks import ValidationDomainError

logger = logging.getLogger("swararx.ws")
ws_router = APIRouter()


@dataclass
class ActiveCaptureState:
    attempt_id: str
    mode: str  # "DICTATION" | "CORRECTION"
    tracker: AudioTurnTracker
    sarvam_session: SarvamTurnSession
    reader_task: asyncio.Task[None] | None = None
    done_event: asyncio.Event = field(default_factory=asyncio.Event)
    cancelled: bool = False
    dictation_finals: dict[int, str] = field(default_factory=dict)
    raw_finals: dict[int, str] = field(default_factory=dict)
    provider_error: ProviderError | None = None


async def _send_json(websocket: WebSocket, payload: dict[str, Any]) -> None:
    await websocket.send_text(json.dumps(payload))


async def _send_error(
    websocket: WebSocket,
    *,
    code: str,
    message: str,
    attempt_id: str | None = None,
    retryable: bool = False,
) -> None:
    await _send_json(
        websocket,
        {
            "v": "1.0",
            "type": "error",
            "attempt_id": attempt_id,
            "code": code,
            "message": message,
            "retryable": retryable,
        },
    )


@ws_router.websocket("/ws/consultation/{session_id}")
async def consultation_websocket(websocket: WebSocket, session_id: str) -> None:
    container: AppContainer = websocket.app.state.container
    await websocket.accept()

    try:
        session = await container.session_manager.get_session(session_id)
    except SessionNotFoundError as exc:
        await _send_error(websocket, code=exc.code, message=exc.message, retryable=False)
        await websocket.close(code=4404)
        return

    await _send_json(
        websocket,
        {
            "v": "1.0",
            "type": "session.ready",
            "session_id": session.session_id,
            "sarvam_configured": container.settings.sarvam_configured,
            "groq_configured": container.settings.groq_configured,
            "session": session.model_dump(mode="json"),
        },
    )

    active: ActiveCaptureState | None = None
    connecting_attempt_id: str | None = None
    pre_connect_audio: list[bytes] = []

    async def cleanup_active(*, cancel: bool) -> None:
        nonlocal active
        if active is None:
            return
        state = active
        active = None
        if cancel:
            state.cancelled = True
        await container.session_manager.clear_active_attempt(session_id, state.attempt_id)
        if state.reader_task and not state.reader_task.done():
            state.reader_task.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await state.reader_task
        with contextlib.suppress(Exception):
            await state.sarvam_session.cancel_and_close()

    async def sarvam_reader(state: ActiveCaptureState) -> None:
        try:
            async for event in state.sarvam_session.events():
                if state.cancelled:
                    break
                if event.kind == "session.begin":
                    continue
                if event.kind == "transcript.partial":
                    if await container.session_manager.is_active_attempt(session_id, state.attempt_id):
                        await _send_json(
                            websocket,
                            {
                                "v": "1.0",
                                "type": "transcript.partial",
                                "attempt_id": state.attempt_id,
                                "utterance_idx": event.utterance_idx,
                                "text": event.text,
                            },
                        )
                elif event.kind == "dictation.final":
                    state.dictation_finals[event.utterance_idx] = event.text
                    if event.raw_text:
                        state.raw_finals[event.utterance_idx] = event.raw_text
                elif event.kind == "transcript.final":
                    state.raw_finals[event.utterance_idx] = event.text
                elif event.kind == "error":
                    state.provider_error = ProviderError(
                        event.error_code or "SARVAM_PROVIDER_ERROR",
                        event.error_message or "Sarvam speech recognition failed.",
                        retryable=True,
                    )
                    break
                elif event.kind == "session.end":
                    break
        except ProviderError as exc:
            state.provider_error = exc
        except asyncio.CancelledError:
            raise
        except Exception:
            state.provider_error = ProviderError(
                "PROVIDER_UNAVAILABLE",
                "Speech stream ended unexpectedly.",
                retryable=True,
            )
        finally:
            state.done_event.set()

    try:
        while True:
            message = await websocket.receive()
            if message["type"] == "websocket.disconnect":
                break

            if "bytes" in message and message["bytes"] is not None:
                if active is None or active.cancelled:
                    if connecting_attempt_id is not None and len(pre_connect_audio) < 100:
                        pre_connect_audio.append(message["bytes"])
                    continue
                try:
                    active.tracker.record_chunk(message["bytes"])
                    await active.sarvam_session.send_audio(message["bytes"])
                except ValidationDomainError as exc:
                    attempt_id = active.attempt_id
                    await cleanup_active(cancel=True)
                    await _send_error(websocket, code=exc.code, message=exc.message, attempt_id=attempt_id)
                except ProviderError as exc:
                    attempt_id = active.attempt_id
                    await cleanup_active(cancel=True)
                    await _send_error(
                        websocket, code=exc.code, message=exc.message, attempt_id=attempt_id, retryable=exc.retryable
                    )
                continue

            raw_text = message.get("text")
            if raw_text is None:
                continue

            try:
                payload = json.loads(raw_text)
                if not isinstance(payload, dict):
                    raise ValueError("Expected JSON object")
            except (json.JSONDecodeError, ValueError):
                await _send_error(websocket, code="INVALID_PAYLOAD", message="Malformed WebSocket JSON frame.")
                continue

            msg_type = payload.get("type")
            if msg_type == "ping":
                await _send_json(websocket, {"v": "1.0", "type": "pong"})
                continue

            if msg_type == "capture.start":
                if active is not None:
                    await cleanup_active(cancel=True)

                attempt_id = str(payload.get("attempt_id") or "").strip()
                mode = str(payload.get("mode") or "DICTATION").upper()
                if not attempt_id or mode not in ("DICTATION", "CORRECTION"):
                    await _send_error(
                        websocket,
                        code="INVALID_PAYLOAD",
                        message="capture.start requires valid attempt_id and mode.",
                        attempt_id=attempt_id or None,
                    )
                    continue

                try:
                    tracker = validate_audio_config(payload.get("audio_config"), container.settings)
                    tracker.attempt_id = attempt_id
                    await container.session_manager.set_active_attempt(session_id, attempt_id)
                    connecting_attempt_id = attempt_id
                    pre_connect_audio.clear()

                    sarvam_session = container.sarvam_factory.create_session()
                    await sarvam_session.connect()
                    state = ActiveCaptureState(
                        attempt_id=attempt_id,
                        mode=mode,
                        tracker=tracker,
                        sarvam_session=sarvam_session,
                    )
                    state.reader_task = asyncio.create_task(sarvam_reader(state))
                    await sarvam_session.start_speech()
                    for buffered_chunk in pre_connect_audio:
                        state.tracker.record_chunk(buffered_chunk)
                        await state.sarvam_session.send_audio(buffered_chunk)
                    pre_connect_audio.clear()
                    connecting_attempt_id = None
                    active = state

                    await _send_json(
                        websocket,
                        {
                            "v": "1.0",
                            "type": "recording.state",
                            "attempt_id": attempt_id,
                            "mode": mode,
                            "state": "RECORDING",
                        },
                    )
                except (ValidationDomainError, ProviderError) as exc:
                    connecting_attempt_id = None
                    pre_connect_audio.clear()
                    await container.session_manager.clear_active_attempt(session_id, attempt_id)
                    retryable = getattr(exc, "retryable", False)
                    await _send_error(
                        websocket,
                        code=exc.code,
                        message=exc.message,
                        attempt_id=attempt_id,
                        retryable=retryable,
                    )
                continue

            if msg_type == "capture.cancel":
                attempt_id = str(payload.get("attempt_id") or (active.attempt_id if active else ""))
                await cleanup_active(cancel=True)
                await _send_json(
                    websocket,
                    {
                        "v": "1.0",
                        "type": "recording.state",
                        "attempt_id": attempt_id,
                        "mode": "DICTATION",
                        "state": "CANCELLED",
                    },
                )
                continue

            if msg_type == "capture.stop":
                if active is None:
                    await _send_error(
                        websocket,
                        code="INVALID_STATE_TRANSITION",
                        message="No active recording attempt to stop.",
                        attempt_id=payload.get("attempt_id"),
                    )
                    continue

                state = active
                req_attempt_id = str(payload.get("attempt_id") or state.attempt_id)
                if req_attempt_id != state.attempt_id:
                    await _send_error(
                        websocket,
                        code="INVALID_STATE_TRANSITION",
                        message="Mismatched attempt_id on capture.stop.",
                        attempt_id=req_attempt_id,
                    )
                    continue

                await _send_json(
                    websocket,
                    {
                        "v": "1.0",
                        "type": "recording.state",
                        "attempt_id": state.attempt_id,
                        "mode": state.mode,
                        "state": "FINALIZING",
                    },
                )

                try:
                    await state.sarvam_session.end_speech_and_turn()
                    await asyncio.wait_for(
                        state.done_event.wait(),
                        timeout=container.settings.sarvam_finalize_timeout_seconds,
                    )
                except asyncio.TimeoutError:
                    state.provider_error = ProviderError(
                        "PROVIDER_TIMEOUT",
                        "Timed out waiting for finalized transcript from Sarvam Dictate.",
                        retryable=True,
                    )
                finally:
                    await cleanup_active(cancel=False)

                if state.provider_error is not None:
                    await _send_error(
                        websocket,
                        code=state.provider_error.code,
                        message=state.provider_error.message,
                        attempt_id=state.attempt_id,
                        retryable=state.provider_error.retryable,
                    )
                    continue

                logger.info(
                    "capture_stopped session_id=%s attempt_id=%s chunks=%d bytes=%d peak=%d finals=%d",
                    session_id,
                    state.attempt_id,
                    state.tracker.chunks_received,
                    state.tracker.bytes_received,
                    state.tracker.peak_sample,
                    len(state.dictation_finals) + len(state.raw_finals),
                )

                # Prefer dictation.final; fall back to transcript.final only if dictation.final wasn't emitted.
                ordered_indices = sorted(set(state.dictation_finals.keys()) | set(state.raw_finals.keys()))
                final_parts: list[str] = []
                raw_parts: list[str] = []
                for idx in ordered_indices:
                    text = (state.dictation_finals.get(idx) or state.raw_finals.get(idx) or "").strip()
                    if text:
                        final_parts.append(text)
                    raw_text_part = (state.raw_finals.get(idx) or "").strip()
                    if raw_text_part:
                        raw_parts.append(raw_text_part)

                final_text = " ".join(final_parts).strip()
                raw_text_combined = " ".join(raw_parts).strip() or None

                if not final_text:
                    msg = (
                        "Microphone audio was silent (peak=0). Check that the right microphone is selected and not muted."
                        if state.tracker.peak_sample < 50
                        else "No clear speech detected. Hold to dictate and try again."
                    )
                    await _send_error(
                        websocket,
                        code="EMPTY_TRANSCRIPT",
                        message=msg,
                        attempt_id=state.attempt_id,
                        retryable=True,
                    )
                    continue

                utterance_idx = ordered_indices[0] if ordered_indices else 0
                try:
                    updated_session = await container.session_manager.record_final_transcript(
                        session_id=session_id,
                        attempt_id=state.attempt_id,
                        utterance_idx=utterance_idx,
                        final_text=final_text,
                        raw_text=raw_text_combined,
                        kind=state.mode,
                    )
                except ValidationDomainError as exc:
                    await _send_error(websocket, code=exc.code, message=exc.message, attempt_id=state.attempt_id)
                    continue

                await _send_json(
                    websocket,
                    {
                        "v": "1.0",
                        "type": "transcript.final",
                        "attempt_id": state.attempt_id,
                        "utterance_idx": utterance_idx,
                        "mode": state.mode,
                        "raw_text": raw_text_combined,
                        "final_text": final_text,
                    },
                )

                # Only finalized transcript triggers Groq extraction or correction (SWR-FR-025).
                if state.mode == "DICTATION":
                    await _send_json(
                        websocket,
                        {"v": "1.0", "type": "extraction.started", "attempt_id": state.attempt_id},
                    )
                    try:
                        await container.session_manager.acquire_extraction_lock(session_id)
                        try:
                            extracted = await container.extractor.extract(updated_session.transcript.combined_final_text)
                            after_extract = await container.session_manager.apply_extraction_result(
                                session_id, extracted
                            )
                        finally:
                            await container.session_manager.release_extraction_lock(session_id)

                        await _send_json(
                            websocket,
                            {
                                "v": "1.0",
                                "type": "document.updated",
                                "attempt_id": state.attempt_id,
                                "session": after_extract.model_dump(mode="json"),
                            },
                        )
                    except (ProviderError, ValidationDomainError) as exc:
                        await _send_error(
                            websocket,
                            code=exc.code,
                            message=exc.message,
                            attempt_id=state.attempt_id,
                            retryable=getattr(exc, "retryable", False),
                        )
                else:
                    await _send_json(
                        websocket,
                        {"v": "1.0", "type": "correction.started", "attempt_id": state.attempt_id},
                    )
                    try:
                        patch = await container.correction_handler.interpret(
                            current_draft=updated_session.clinical_data,
                            correction_text=final_text,
                        )
                        if patch.status in ("CLARIFICATION_REQUIRED", "REJECTED_OUT_OF_SCOPE"):
                            await _send_json(
                                websocket,
                                {
                                    "v": "1.0",
                                    "type": "clarification.required",
                                    "attempt_id": state.attempt_id,
                                    "patch_status": patch.status,
                                    "clarification_question": patch.clarification_question or patch.rejection_reason,
                                    "candidate_matches": patch.candidate_matches,
                                    "correction_text": final_text,
                                },
                            )
                        else:
                            after_corr = await container.session_manager.apply_correction_patch(
                                session_id, patch.operations
                            )
                            await _send_json(
                                websocket,
                                {
                                    "v": "1.0",
                                    "type": "document.updated",
                                    "attempt_id": state.attempt_id,
                                    "session": after_corr.model_dump(mode="json"),
                                },
                            )
                    except (ProviderError, ValidationDomainError) as exc:
                        await _send_error(
                            websocket,
                            code=exc.code,
                            message=exc.message,
                            attempt_id=state.attempt_id,
                            retryable=getattr(exc, "retryable", False),
                        )
                continue

            await _send_error(
                websocket,
                code="INVALID_PAYLOAD",
                message=f"Unsupported WebSocket event type '{msg_type}'.",
            )
    except WebSocketDisconnect:
        pass
    finally:
        await cleanup_active(cancel=True)
        logger.info("ws_disconnected session_id=%s", session_id)
