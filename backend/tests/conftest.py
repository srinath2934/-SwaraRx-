"""Shared pytest fixtures and deterministic fake Sarvam/Groq providers for M1 tests.

All tests run completely offline without reading `.env` or contacting external APIs.
"""

from __future__ import annotations

import asyncio
import copy
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Callable

from fastapi import FastAPI

from app.api.dependencies import AppContainer, build_container
from app.config.settings import Settings
from app.main import create_app
from app.providers.sarvam_provider import ProviderError, SarvamEvent


def make_settings(**overrides: Any) -> Settings:
    """Create isolated Settings without reading `.env`."""
    defaults: dict[str, Any] = {
        "sarvam_api_key": "",
        "groq_api_key": "",
        "sarvam_finalize_timeout_seconds": 1.0,
    }
    defaults.update(overrides)
    return Settings(_env_file=None, **defaults)


@dataclass
class FakeSarvamScript:
    """Scripted behavior for one FakeSarvamTurnSession."""

    connect_error: Exception | None = None
    pre_stop_events: list[SarvamEvent] = field(default_factory=list)
    post_stop_events: list[SarvamEvent] = field(default_factory=list)
    stream_error_before_stop: Exception | None = None
    stream_error_after_stop: Exception | None = None
    end_stream_after_pre_stop: bool = False
    stall_on_stop: bool = False


class FakeSarvamTurnSession:
    """Deterministic fake implementing SarvamTurnSession protocol."""

    def __init__(self, script: FakeSarvamScript, settings: Settings) -> None:
        self._script = script
        self._settings = settings
        self._end_event = asyncio.Event()
        self.connected = False
        self.speech_started = False
        self.audio_chunks: list[bytes] = []
        self.ended = False
        self.cancelled = False

    async def connect(self) -> None:
        if not self._settings.sarvam_configured:
            raise ProviderError(
                "PROVIDER_UNCONFIGURED",
                "Live speech recognition is unavailable because SARVAM_API_KEY is not set.",
                retryable=False,
            )
        if self._script.connect_error is not None:
            raise self._script.connect_error
        self.connected = True

    async def start_speech(self) -> None:
        self.speech_started = True

    async def send_audio(self, pcm_bytes: bytes) -> None:
        if pcm_bytes:
            self.audio_chunks.append(pcm_bytes)

    async def end_speech_and_turn(self) -> None:
        self.ended = True
        self._end_event.set()

    async def cancel_and_close(self) -> None:
        self.cancelled = True
        self._end_event.set()

    async def events(self) -> AsyncIterator[SarvamEvent]:
        for ev in self._script.pre_stop_events:
            if self.cancelled:
                return
            yield ev
            await asyncio.sleep(0)

        if self._script.stream_error_before_stop is not None:
            raise self._script.stream_error_before_stop

        if self._script.end_stream_after_pre_stop:
            return

        await self._end_event.wait()
        if self.cancelled:
            return

        if self._script.stall_on_stop:
            await asyncio.Event().wait()
            return

        if self._script.stream_error_after_stop is not None:
            raise self._script.stream_error_after_stop

        for ev in self._script.post_stop_events:
            if self.cancelled:
                return
            yield ev
            if ev.kind == "session.end":
                return


class FakeSarvamProviderFactory:
    """Factory vending scripted FakeSarvamTurnSession instances in FIFO order."""

    def __init__(self, settings: Settings, scripts: list[FakeSarvamScript] | None = None) -> None:
        self._settings = settings
        self._scripts: list[FakeSarvamScript] = list(scripts or [])
        self.created_sessions: list[FakeSarvamTurnSession] = []

    def push_script(self, script: FakeSarvamScript) -> None:
        self._scripts.append(script)

    def create_session(self) -> FakeSarvamTurnSession:
        script = self._scripts.pop(0) if self._scripts else FakeSarvamScript()
        session = FakeSarvamTurnSession(script=script, settings=self._settings)
        self.created_sessions.append(session)
        return session


class FakeGroqClient:
    """Deterministic fake implementing GroqClientProtocol."""

    def __init__(
        self,
        settings: Settings | None = None,
        responses: list[dict[str, Any] | Exception | Callable[..., dict[str, Any]]] | None = None,
    ) -> None:
        self._settings = settings
        self._responses: list[Any] = list(responses or [])
        self.calls: list[dict[str, Any]] = []

    def push_response(self, item: dict[str, Any] | Exception | Callable[..., dict[str, Any]]) -> None:
        self._responses.append(item)

    async def complete_json(
        self,
        *,
        system_prompt: str,
        user_payload: str,
        schema_name: str,
        json_schema: dict[str, Any],
    ) -> dict[str, Any]:
        self.calls.append(
            {
                "system_prompt": system_prompt,
                "user_payload": user_payload,
                "schema_name": schema_name,
                "json_schema": copy.deepcopy(json_schema),
            }
        )
        if self._settings is not None and not self._settings.groq_configured:
            raise ProviderError(
                "PROVIDER_UNCONFIGURED",
                "Clinical extraction is unavailable because GROQ_API_KEY is not set.",
                retryable=False,
            )
        if not self._responses:
            raise AssertionError("FakeGroqClient called unexpectedly with no queued response.")
        nxt = self._responses.pop(0)
        if isinstance(nxt, Exception):
            raise nxt
        if callable(nxt):
            return nxt(
                system_prompt=system_prompt,
                user_payload=user_payload,
                schema_name=schema_name,
                json_schema=json_schema,
            )
        return copy.deepcopy(nxt)


def sample_extraction_dict(
    *,
    patient_name: str | None = "Ramesh Kumar",
    diagnosis_stated: str | None = None,
    duration: str | None = None,
    medicine_name: str | None = "Dolo",
    strength: str | None = "650 mg",
) -> dict[str, Any]:
    """Return a valid ExtractedClinicalDocument payload matching clinical_extraction_json_schema."""
    return {
        "schema_version": "1.0.0",
        "patient_summary": {
            "patient_name": patient_name,
            "age_text": "45 years",
            "sex_or_gender": "Male",
            "summary_text": "45-year-old male with fever.",
            "relevant_context": None,
        },
        "symptoms_and_findings": {
            "symptoms": ["Fever"],
            "symptom_duration": "2 days",
            "clinical_findings": ["Chest clear"],
            "vitals_stated": "BP 120/80",
            "diagnosis_stated": diagnosis_stated,
            "other_observations": [],
        },
        "prescription": [
            {
                "medicine_name": medicine_name,
                "strength": strength,
                "dose": None,
                "route": None,
                "frequency": "SOS",
                "duration": duration,
                "instructions": "For fever",
                "source_text": "Rx Dolo 650 SOS for fever",
            }
        ],
        "follow_up": {
            "timing_text": "After 3 days",
            "review_date_stated": None,
            "instructions": None,
        },
    }


def make_test_app(
    *,
    settings: Settings | None = None,
    sarvam_scripts: list[FakeSarvamScript] | None = None,
    groq_responses: list[Any] | None = None,
) -> tuple[FastAPI, AppContainer, FakeSarvamProviderFactory, FakeGroqClient]:
    """Build an isolated FastAPI app with fake Sarvam and Groq dependencies."""
    cfg = settings or make_settings()
    sarvam_factory = FakeSarvamProviderFactory(cfg, scripts=sarvam_scripts)
    groq_client = FakeGroqClient(settings=cfg, responses=groq_responses)
    container = build_container(
        settings=cfg,
        sarvam_factory=sarvam_factory,  # type: ignore[arg-type]
        groq_client=groq_client,
    )
    app = create_app(settings=cfg, container=container)
    return app, container, sarvam_factory, groq_client
