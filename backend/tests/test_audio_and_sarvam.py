"""Tests for audio validation, PCM16 resampling, and Sarvam Dictate WS adapter.

Covers: SWR-TEST-020, SWR-TEST-021, SWR-TEST-022.
"""

from __future__ import annotations

import asyncio
import json
import struct
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

import pytest
from websockets.exceptions import InvalidStatus
from websockets.http11 import Response

from app.audio.audio_converter import resample_pcm16_mono
from app.audio.audio_handler import validate_audio_config
from app.providers.sarvam_provider import (
    LiveSarvamTurnSession,
    ProviderError,
    parse_sarvam_payload,
)
from app.validation.clinical_checks import ValidationDomainError
from tests.conftest import make_settings


def test_validate_audio_config_accepts_canonical_format_and_rejects_mismatches() -> None:
    """SWR-TEST-020, SWR-TEST-021: Validates 16000 Hz mono linear16 and rejects mismatched configs."""
    cfg = make_settings()

    tracker = validate_audio_config(
        {"encoding": "linear16", "sample_rate": 16000, "channels": 1},
        cfg,
    )
    assert tracker.sample_rate == 16000
    assert tracker.channels == 1
    assert tracker.encoding == "linear16"
    assert tracker.max_bytes == 180 * 16000 * 1 * 2

    with pytest.raises(ValidationDomainError) as exc_missing:
        validate_audio_config(None, cfg)
    assert exc_missing.value.code == "AUDIO_FORMAT_INVALID"

    with pytest.raises(ValidationDomainError) as exc_enc:
        validate_audio_config({"encoding": "opus", "sample_rate": 16000, "channels": 1}, cfg)
    assert exc_enc.value.code == "AUDIO_FORMAT_UNSUPPORTED"

    with pytest.raises(ValidationDomainError) as exc_rate:
        validate_audio_config({"encoding": "linear16", "sample_rate": 48000, "channels": 1}, cfg)
    assert exc_rate.value.code == "AUDIO_FORMAT_UNSUPPORTED"

    with pytest.raises(ValidationDomainError) as exc_ch:
        validate_audio_config({"encoding": "linear16", "sample_rate": 16000, "channels": 2}, cfg)
    assert exc_ch.value.code == "AUDIO_FORMAT_UNSUPPORTED"


def test_audio_turn_tracker_enforces_pcm_alignment_and_max_duration() -> None:
    """SWR-TEST-020: AudioTurnTracker rejects odd-byte PCM and >180s byte overflow."""
    cfg = make_settings(max_turn_seconds=1)
    tracker = validate_audio_config({"encoding": "linear16", "sample_rate": 16000, "channels": 1}, cfg)
    assert tracker.max_bytes == 32000

    tracker.record_chunk(b"")
    assert tracker.bytes_received == 0
    assert tracker.chunks_received == 0

    tracker.record_chunk(b"\x00\x01" * 1600)
    assert tracker.bytes_received == 3200
    assert tracker.chunks_received == 1

    with pytest.raises(ValidationDomainError) as exc_odd:
        tracker.record_chunk(b"\x00\x01\x02")
    assert exc_odd.value.code == "AUDIO_FORMAT_INVALID"

    with pytest.raises(ValidationDomainError) as exc_limit:
        tracker.record_chunk(b"\x00\x01" * 16000)
    assert exc_limit.value.code == "AUDIO_LIMIT_EXCEEDED"


def test_resample_pcm16_mono_behavior_and_guards() -> None:
    """SWR-TEST-021: resample_pcm16_mono resamples actual PCM signal and validates input."""
    src_samples = [int(10000 * ((i % 10) / 10.0)) for i in range(480)]
    pcm_48k = struct.pack(f"<{len(src_samples)}h", *src_samples)

    # Same rate or empty returns identically.
    assert resample_pcm16_mono(pcm_48k, 48000, 48000) == pcm_48k
    assert resample_pcm16_mono(b"", 48000, 16000) == b""

    # 48000 -> 16000 reduces sample count by 3x.
    pcm_16k = resample_pcm16_mono(pcm_48k, 48000, 16000)
    assert len(pcm_16k) == 160 * 2
    unpacked = struct.unpack("<160h", pcm_16k)
    assert all(-32768 <= s <= 32767 for s in unpacked)

    with pytest.raises(ValueError):
        resample_pcm16_mono(pcm_48k, 0, 16000)
    with pytest.raises(ValueError):
        resample_pcm16_mono(b"\x00\x01\x02", 48000, 16000)


def test_sarvam_build_url_omits_channels_and_sets_expected_params() -> None:
    """SWR-TEST-022: Sarvam Dictate WS URL omits `channels` while preserving required query params."""
    cfg = make_settings(sarvam_api_key="sarvam-test-key")
    session = LiveSarvamTurnSession(cfg)
    url = session._build_url()
    parsed = urlparse(url)
    qs = parse_qs(parsed.query)

    assert f"{parsed.scheme}://{parsed.netloc}{parsed.path}" == "wss://api.sarvam.ai/v2/dictate/ws"
    assert qs == {
        "model": ["dictate-v1"],
        "mode": ["codemix"],
        "endpointing": ["manual"],
        "encoding": ["linear16"],
        "sample_rate": ["16000"],
    }
    assert "channels" not in qs
    assert "channels=" not in url
    assert "sarvam-test-key" not in url


async def test_sarvam_connect_passes_header_auth_and_maps_errors() -> None:
    """SWR-TEST-022: LiveSarvamTurnSession.connect passes api-subscription-key header and maps HTTP/network errors."""
    unconfigured = LiveSarvamTurnSession(make_settings(sarvam_api_key=""))
    with pytest.raises(ProviderError) as exc_unconf:
        await unconfigured.connect()
    assert exc_unconf.value.code == "PROVIDER_UNCONFIGURED"
    assert exc_unconf.value.retryable is False

    cfg = make_settings(sarvam_api_key="  sarvam-header-secret  ")
    session = LiveSarvamTurnSession(cfg)

    captured: dict[str, object] = {}

    class _DummyWS:
        async def send(self, msg: str) -> None:
            captured.setdefault("sent", []).append(msg)  # type: ignore[union-attr]

        async def close(self) -> None:
            captured["closed"] = True

    async def _fake_connect(url: str, *, additional_headers: dict[str, str]):
        captured["url"] = url
        captured["headers"] = additional_headers
        return _DummyWS()

    with patch("app.providers.sarvam_provider.websockets.connect", side_effect=_fake_connect):
        await session.connect()
        await session.start_speech()
        await session.send_audio(b"\x01\x02\x03\x04")
        await session.end_speech_and_turn()
        await session.cancel_and_close()

    assert captured["headers"] == {"api-subscription-key": "sarvam-header-secret"}
    assert "channels" not in str(captured["url"])
    assert "sarvam-header-secret" not in str(captured["url"])

    # Map HTTP 401 -> SARVAM_AUTH_FAILED (non-retryable)
    with patch(
        "app.providers.sarvam_provider.websockets.connect",
        side_effect=InvalidStatus(Response(401, "Unauthorized", headers={})),  # type: ignore[arg-type]
    ):
        with pytest.raises(ProviderError) as exc_401:
            await LiveSarvamTurnSession(cfg).connect()
        assert exc_401.value.code == "SARVAM_AUTH_FAILED"
        assert exc_401.value.retryable is False

    # Map HTTP 429 -> PROVIDER_RATE_LIMITED (retryable)
    with patch(
        "app.providers.sarvam_provider.websockets.connect",
        side_effect=InvalidStatus(Response(429, "Too Many Requests", headers={})),  # type: ignore[arg-type]
    ):
        with pytest.raises(ProviderError) as exc_429:
            await LiveSarvamTurnSession(cfg).connect()
        assert exc_429.value.code == "PROVIDER_RATE_LIMITED"
        assert exc_429.value.retryable is True

    # Map HTTP 503 -> PROVIDER_UNAVAILABLE (retryable)
    with patch(
        "app.providers.sarvam_provider.websockets.connect",
        side_effect=InvalidStatus(Response(503, "Service Unavailable", headers={})),  # type: ignore[arg-type]
    ):
        with pytest.raises(ProviderError) as exc_503:
            await LiveSarvamTurnSession(cfg).connect()
        assert exc_503.value.code == "PROVIDER_UNAVAILABLE"
        assert exc_503.value.retryable is True

    # Map TimeoutError -> PROVIDER_UNAVAILABLE (retryable)
    with patch("app.providers.sarvam_provider.websockets.connect", side_effect=asyncio.TimeoutError()):
        with pytest.raises(ProviderError) as exc_to:
            await LiveSarvamTurnSession(cfg).connect()
        assert exc_to.value.code == "PROVIDER_UNAVAILABLE"
        assert exc_to.value.retryable is True


def test_parse_sarvam_payload_normalizes_events() -> None:
    """SWR-TEST-022/023/024: parse_sarvam_payload normalizes partial, final, error, and invalid JSON."""
    assert parse_sarvam_payload("not-json") is None
    assert parse_sarvam_payload(json.dumps({"event": "unknown"})) is None

    begin = parse_sarvam_payload(json.dumps({"event": "session.begin"}))
    assert begin is not None and begin.kind == "session.begin"

    partial = parse_sarvam_payload(
        json.dumps({"event": "transcript.partial", "utterance_idx": 2, "transcript": "Patient Ramesh"})
    )
    assert partial is not None and partial.kind == "transcript.partial"
    assert partial.utterance_idx == 2
    assert partial.text == "Patient Ramesh"

    final = parse_sarvam_payload(
        json.dumps(
            {
                "type": "dictation.final",
                "data": {
                    "utterance_idx": "1",
                    "transcript": "Dolo 650 SOS",
                    "raw_transcript": "dolo six fifty SOS",
                },
            }
        )
    )
    assert final is not None and final.kind == "dictation.final"
    assert final.utterance_idx == 1
    assert final.text == "Dolo 650 SOS"
    assert final.raw_text == "dolo six fifty SOS"

    err = parse_sarvam_payload(
        json.dumps({"event": "error", "error": {"code": "RATE_LIMIT", "message": "Slow down"}})
    )
    assert err is not None and err.kind == "error"
    assert err.error_code == "RATE_LIMIT"
    assert err.error_message == "Slow down"
