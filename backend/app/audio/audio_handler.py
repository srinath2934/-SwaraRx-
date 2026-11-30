"""Audio capture metadata validation and turn byte-limit enforcement."""

from __future__ import annotations

from dataclasses import dataclass

from app.config.settings import Settings
from app.validation.clinical_checks import ValidationDomainError


@dataclass
class AudioTurnTracker:
    attempt_id: str
    sample_rate: int
    channels: int
    encoding: str
    max_bytes: int
    bytes_received: int = 0
    chunks_received: int = 0
    peak_sample: int = 0

    def record_chunk(self, payload: bytes) -> None:
        if not payload:
            return
        if len(payload) % 2 != 0:
            raise ValidationDomainError(
                "AUDIO_FORMAT_INVALID",
                "Audio chunk must align to 16-bit PCM sample boundaries.",
            )
        if self.bytes_received + len(payload) > self.max_bytes:
            raise ValidationDomainError(
                "AUDIO_LIMIT_EXCEEDED",
                "Maximum single-turn recording duration reached; please stop and review.",
            )
        import struct
        count = len(payload) // 2
        if count > 0:
            samples = struct.unpack(f"<{count}h", payload)
            chunk_peak = max(abs(s) for s in samples)
            if chunk_peak > self.peak_sample:
                self.peak_sample = chunk_peak
        self.bytes_received += len(payload)
        self.chunks_received += 1


def validate_audio_config(audio_config: dict | None, settings: Settings) -> AudioTurnTracker:
    if not isinstance(audio_config, dict):
        raise ValidationDomainError("AUDIO_FORMAT_INVALID", "Missing audio_config metadata.")

    encoding = audio_config.get("encoding")
    sample_rate = audio_config.get("sample_rate")
    channels = audio_config.get("channels")

    if encoding != settings.target_encoding:
        raise ValidationDomainError(
            "AUDIO_FORMAT_UNSUPPORTED",
            f"Unsupported audio encoding '{encoding}'. Expected '{settings.target_encoding}'.",
        )
    if sample_rate != settings.target_sample_rate:
        raise ValidationDomainError(
            "AUDIO_FORMAT_UNSUPPORTED",
            f"Sample rate mismatch: received {sample_rate} Hz, expected {settings.target_sample_rate} Hz.",
        )
    if channels != settings.target_channels:
        raise ValidationDomainError(
            "AUDIO_FORMAT_UNSUPPORTED",
            f"Channel count mismatch: received {channels}, expected {settings.target_channels} (mono).",
        )

    bytes_per_second = settings.target_sample_rate * settings.target_channels * 2
    max_bytes = settings.max_turn_seconds * bytes_per_second
    return AudioTurnTracker(
        attempt_id="",
        sample_rate=sample_rate,
        channels=channels,
        encoding=encoding,
        max_bytes=max_bytes,
    )
