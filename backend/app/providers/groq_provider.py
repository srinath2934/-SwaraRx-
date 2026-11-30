"""Groq LLM provider adapter using Structured Outputs (strict json_schema) on openai/gpt-oss-20b."""

from __future__ import annotations

import json
from typing import Any, Protocol

import httpx

from app.config.settings import Settings
from app.providers.sarvam_provider import ProviderError


class GroqClientProtocol(Protocol):
    async def complete_json(
        self,
        *,
        system_prompt: str,
        user_payload: str,
        schema_name: str,
        json_schema: dict[str, Any],
    ) -> dict[str, Any]: ...


class LiveGroqClient:
    """Async HTTP adapter for Groq Chat Completions with strict JSON Schema output."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    async def complete_json(
        self,
        *,
        system_prompt: str,
        user_payload: str,
        schema_name: str,
        json_schema: dict[str, Any],
    ) -> dict[str, Any]:
        if not self._settings.groq_configured:
            raise ProviderError(
                "PROVIDER_UNCONFIGURED",
                "Clinical extraction is unavailable because GROQ_API_KEY is not set.",
                retryable=False,
            )

        headers = {
            "Authorization": f"Bearer {self._settings.groq_api_key.strip()}",
            "Content-Type": "application/json",
        }
        body = {
            "model": self._settings.groq_model,
            "temperature": 0,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_payload},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": schema_name,
                    "strict": True,
                    "schema": json_schema,
                },
            },
        }

        try:
            async with httpx.AsyncClient(timeout=self._settings.groq_timeout_seconds) as client:
                resp = await client.post(self._settings.groq_api_url, headers=headers, json=body)
        except httpx.TimeoutException as exc:
            raise ProviderError(
                "PROVIDER_TIMEOUT",
                "Groq clinical processing timed out. Your transcript is preserved; please retry.",
                retryable=True,
            ) from exc
        except httpx.HTTPError as exc:
            raise ProviderError(
                "PROVIDER_UNAVAILABLE",
                "Unable to reach Groq clinical processing service.",
                retryable=True,
            ) from exc

        if resp.status_code in (401, 403):
            raise ProviderError(
                "GROQ_AUTH_FAILED",
                "Groq API authentication failed. Verify GROQ_API_KEY on the backend.",
                retryable=False,
            )
        if resp.status_code == 429:
            raise ProviderError(
                "PROVIDER_RATE_LIMITED",
                "Groq rate limit reached. Please retry in a few seconds.",
                retryable=True,
            )
        if resp.status_code >= 400:
            raise ProviderError(
                "PROVIDER_UNAVAILABLE",
                f"Groq returned HTTP {resp.status_code}.",
                retryable=resp.status_code >= 500,
            )

        try:
            payload = resp.json()
            choice = payload["choices"][0]["message"]
            if choice.get("refusal"):
                raise ProviderError(
                    "GROQ_REFUSAL",
                    "Clinical extraction model declined this input; please review transcript manually.",
                    retryable=False,
                )
            content = choice.get("content")
            if not content:
                raise ProviderError(
                    "SCHEMA_VALIDATION_FAILED",
                    "Groq returned an empty response.",
                    retryable=True,
                )
            parsed = json.loads(content)
            if not isinstance(parsed, dict):
                raise ValueError("Expected JSON object")
            return parsed
        except ProviderError:
            raise
        except (KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError) as exc:
            raise ProviderError(
                "SCHEMA_VALIDATION_FAILED",
                "Groq returned malformed JSON output; prior draft is preserved.",
                retryable=True,
            ) from exc
