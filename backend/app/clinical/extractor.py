"""Clinical extraction orchestration from finalized transcripts only (SWR-AI-004)."""

from __future__ import annotations

import json

from pydantic import ValidationError

from app.clinical.prompts import EXTRACTION_SYSTEM_PROMPT
from app.providers.groq_provider import GroqClientProtocol
from app.providers.sarvam_provider import ProviderError
from app.validation.clinical_checks import ValidationDomainError
from app.validation.schemas import (
    ExtractedClinicalDocument,
    clinical_extraction_json_schema,
)


class ClinicalExtractor:
    def __init__(self, groq_client: GroqClientProtocol) -> None:
        self._groq = groq_client

    async def extract(self, final_transcript: str) -> ExtractedClinicalDocument:
        cleaned = final_transcript.strip()
        if not cleaned:
            raise ValidationDomainError("EMPTY_TRANSCRIPT", "Cannot run clinical extraction on an empty transcript.")

        user_payload = f"<FINAL_TRANSCRIPT>\n{cleaned}\n</FINAL_TRANSCRIPT>"
        raw_dict = await self._groq.complete_json(
            system_prompt=EXTRACTION_SYSTEM_PROMPT,
            user_payload=user_payload,
            schema_name="swararx_clinical_extraction_v1",
            json_schema=clinical_extraction_json_schema(),
        )

        try:
            return ExtractedClinicalDocument.model_validate(raw_dict)
        except ValidationError as exc:
            raise ProviderError(
                "SCHEMA_VALIDATION_FAILED",
                f"Extracted clinical output failed schema validation ({exc.error_count()} issue(s)); prior draft preserved.",
                retryable=True,
            ) from exc
