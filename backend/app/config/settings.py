"""Backend configuration for SwaraRx modular monolith.

Reads optional environment variables without requiring a .env file at startup.
Provider secrets remain strictly backend-only and are never exposed via APIs or logs.
"""

from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    sarvam_api_key: str = Field(default="")
    groq_api_key: str = Field(default="")

    sarvam_model: str = Field(default="dictate-v1")
    sarvam_mode: str = Field(default="codemix")
    sarvam_endpointing: str = Field(default="manual")
    sarvam_ws_url: str = Field(default="wss://api.sarvam.ai/v2/dictate/ws")
    sarvam_finalize_timeout_seconds: float = Field(default=15.0)

    groq_model: str = Field(default="openai/gpt-oss-20b")
    groq_api_url: str = Field(default="https://api.groq.com/openai/v1/chat/completions")
    groq_timeout_seconds: float = Field(default=25.0)

    cors_origins: str = Field(default="http://localhost:3000,http://localhost:5173")
    session_ttl_minutes: int = Field(default=60)
    max_turn_seconds: int = Field(default=180)
    target_sample_rate: int = Field(default=16000)
    target_channels: int = Field(default=1)
    target_encoding: str = Field(default="linear16")

    @property
    def sarvam_configured(self) -> bool:
        key = self.sarvam_api_key.strip()
        return bool(key) and not key.startswith("replace-with-")

    @property
    def groq_configured(self) -> bool:
        key = self.groq_api_key.strip()
        return bool(key) and not key.startswith("replace-with-")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
