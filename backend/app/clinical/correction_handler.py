"""Targeted voice-correction interpretation and ambiguity guard (SWR-AI-004)."""

from __future__ import annotations

import json

from pydantic import ValidationError

from app.clinical.prompts import CORRECTION_SYSTEM_PROMPT
from app.providers.groq_provider import GroqClientProtocol
from app.providers.sarvam_provider import ProviderError
from app.validation.clinical_checks import ValidationDomainError
from app.validation.schemas import (
    ClinicalDocumentData,
    CorrectionPatchOutput,
    correction_patch_json_schema,
)


class VoiceCorrectionHandler:
    def __init__(self, groq_client: GroqClientProtocol) -> None:
        self._groq = groq_client

    async def interpret(
        self,
        *,
        current_draft: ClinicalDocumentData,
        correction_text: str,
    ) -> CorrectionPatchOutput:
        cleaned = correction_text.strip()
        if not cleaned:
            raise ValidationDomainError("EMPTY_TRANSCRIPT", "Correction transcript was empty.")

        draft_json = json.dumps(current_draft.model_dump(mode="json"), ensure_ascii=False)
        user_payload = (
            f"<CURRENT_DRAFT_JSON>\n{draft_json}\n</CURRENT_DRAFT_JSON>\n\n"
            f"<CORRECTION_TEXT>\n{cleaned}\n</CORRECTION_TEXT>"
        )

        raw_dict = await self._groq.complete_json(
            system_prompt=CORRECTION_SYSTEM_PROMPT,
            user_payload=user_payload,
            schema_name="swararx_correction_patch_v1",
            json_schema=correction_patch_json_schema(),
        )

        try:
            return CorrectionPatchOutput.model_validate(raw_dict)
        except ValidationError as exc:
            raise ProviderError(
                "SCHEMA_VALIDATION_FAILED",
                f"Correction patch output failed schema validation ({exc.error_count()} issue(s)); draft unchanged.",
                retryable=True,
            ) from exc
