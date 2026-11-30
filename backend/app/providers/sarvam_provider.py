"""Sarvam AI Dictate WebSocket provider adapter (SWR-AI-002).

Owns backend-only authentication (`api-subscription-key` header), manual endpointing
(`speech_start` / `speech_end` / `end`), and normalized transcript event parsing.
"""

from __future__ import annotations

import asyncio
import base64
import inspect
import json
from dataclasses import dataclass
from typing import Any, AsyncIterator, Protocol
from urllib.parse import urlencode

import websockets
from websockets.exceptions import InvalidStatus, WebSocketException

from app.config.settings import Settings


class ProviderError(Exception):
    """Normalized provider failure safe for frontend propagation without secret leakage."""

    def __init__(self, code: str, message: str, retryable: bool = False) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable


@dataclass
class SarvamEvent:
    kind: str  # "session.begin" | "transcript.partial" | "transcript.final" | "dictation.final" | "session.end" | "error"
    utterance_idx: int = 0
    text: str = ""
    raw_text: str | None = None
    error_code: str | None = None
    error_message: str | None = None


class SarvamTurnSession(Protocol):
    async def connect(self) -> None: ...
    async def start_speech(self) -> None: ...
    async def send_audio(self, pcm_bytes: bytes) -> None: ...
    async def end_speech_and_turn(self) -> None: ...
    async def cancel_and_close(self) -> None: ...
    def events(self) -> AsyncIterator[SarvamEvent]: ...


def parse_sarvam_payload(raw_message: str) -> SarvamEvent | None:
    """Normalize Sarvam Dictate WebSocket JSON events defensively."""
    try:
        payload: dict[str, Any] = json.loads(raw_message)
    except json.JSONDecodeError:
        return None

    event_name = str(payload.get("event") or payload.get("type") or "").strip()
    data = payload.get("data") if isinstance(payload.get("data"), dict) else {}

    utterance_idx = payload.get("utterance_idx", data.get("utterance_idx", 0))
    try:
        utterance_idx_int = int(utterance_idx) if utterance_idx is not None else 0
    except (TypeError, ValueError):
        utterance_idx_int = 0

    if event_name == "session.begin":
        return SarvamEvent(kind="session.begin")

    if event_name == "transcript.partial":
        text = str(
            payload.get("transcript")
            or payload.get("text")
            or data.get("transcript")
            or data.get("text")
            or ""
        )
        return SarvamEvent(kind="transcript.partial", utterance_idx=utterance_idx_int, text=text)

    if event_name in ("dictation.final", "transcript.final"):
        text = str(
            payload.get("transcript")
            or payload.get("text")
            or data.get("transcript")
            or data.get("text")
            or ""
        )
        raw_text = payload.get("raw_transcript") or data.get("raw_transcript")
        return SarvamEvent(
            kind=event_name,
            utterance_idx=utterance_idx_int,
            text=text,
            raw_text=str(raw_text) if raw_text is not None else None,
        )

    if event_name == "session.end":
        return SarvamEvent(kind="session.end")

    if event_name == "error" or "error" in payload:
        err_obj = payload.get("error") if isinstance(payload.get("error"), dict) else {}
        return SarvamEvent(
            kind="error",
            error_code=str(err_obj.get("code") or payload.get("code") or "SARVAM_PROVIDER_ERROR"),
            error_message=str(err_obj.get("message") or payload.get("message") or "Sarvam Dictate returned an error."),
        )

    return None


class LiveSarvamTurnSession:
    """Live WebSocket client for one Sarvam Dictate push-to-talk session."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._ws: Any = None
        self._closed = False

    def _build_url(self) -> str:
        params = urlencode(
            {
                "model": self._settings.sarvam_model,
                "mode": self._settings.sarvam_mode,
                "endpointing": self._settings.sarvam_endpointing,
                "encoding": self._settings.target_encoding,
                "sample_rate": self._settings.target_sample_rate,
            }
        )
        return f"{self._settings.sarvam_ws_url}?{params}"

    async def connect(self) -> None:
        if not self._settings.sarvam_configured:
            raise ProviderError(
                "PROVIDER_UNCONFIGURED",
                "Live speech recognition is unavailable because SARVAM_API_KEY is not set.",
                retryable=False,
            )
        headers = {"api-subscription-key": self._settings.sarvam_api_key.strip()}
        connect_params = inspect.signature(websockets.connect).parameters
        header_kwarg = "additional_headers" if "additional_headers" in connect_params else "extra_headers"
        try:
            self._ws = await asyncio.wait_for(
                websockets.connect(self._build_url(), **{header_kwarg: headers}),
                timeout=10.0,
            )
        except InvalidStatus as exc:
            status_code = getattr(getattr(exc, "response", None), "status_code", None)
            if status_code in (401, 403):
                raise ProviderError(
                    "SARVAM_AUTH_FAILED",
                    "Sarvam API authentication failed. Verify SARVAM_API_KEY on the backend.",
                    retryable=False,
                ) from exc
            if status_code == 429:
                raise ProviderError(
                    "PROVIDER_RATE_LIMITED",
                    "Sarvam speech service rate limit reached. Please retry shortly.",
                    retryable=True,
                ) from exc
            raise ProviderError(
                "PROVIDER_UNAVAILABLE",
                f"Sarvam Dictate rejected connection (HTTP {status_code}).",
                retryable=True,
            ) from exc
        except (asyncio.TimeoutError, OSError, WebSocketException) as exc:
            raise ProviderError(
                "PROVIDER_UNAVAILABLE",
                "Unable to connect to Sarvam Dictate service.",
                retryable=True,
            ) from exc

    async def start_speech(self) -> None:
        if self._ws is None or self._closed:
            return
        await self._ws.send(json.dumps({"event": "speech_start"}))

    async def send_audio(self, pcm_bytes: bytes) -> None:
        if self._ws is None or self._closed or not pcm_bytes:
            return
        encoded = base64.b64encode(pcm_bytes).decode("ascii")
        await self._ws.send(json.dumps({"event": "audio_input", "audio": encoded}))

    async def end_speech_and_turn(self) -> None:
        if self._ws is None or self._closed:
            return
        await self._ws.send(json.dumps({"event": "speech_end"}))
        await self._ws.send(json.dumps({"event": "end"}))

    async def cancel_and_close(self) -> None:
        self._closed = True
        if self._ws is not None:
            try:
                await self._ws.send(json.dumps({"event": "end"}))
            except Exception:
                pass
            try:
                await self._ws.close()
            except Exception:
                pass
            self._ws = None

    async def events(self) -> AsyncIterator[SarvamEvent]:
        if self._ws is None:
            return
        try:
            async for raw in self._ws:
                if isinstance(raw, bytes):
                    continue
                parsed = parse_sarvam_payload(raw)
                if parsed is not None:
                    yield parsed
                    if parsed.kind == "session.end":
                        break
        except WebSocketException as exc:
            if not self._closed:
                raise ProviderError(
                    "PROVIDER_UNAVAILABLE",
                    "Sarvam Dictate connection interrupted before turn completion.",
                    retryable=True,
                ) from exc


class SarvamProviderFactory:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def create_session(self) -> SarvamTurnSession:
        return LiveSarvamTurnSession(self._settings)
