"""Application dependency container for modular monolith services and test injection."""

from __future__ import annotations

from dataclasses import dataclass

from fastapi import Request

from app.clinical.correction_handler import VoiceCorrectionHandler
from app.clinical.extractor import ClinicalExtractor
from app.config.settings import Settings, get_settings
from app.providers.groq_provider import GroqClientProtocol, LiveGroqClient
from app.providers.sarvam_provider import SarvamProviderFactory
from app.session.session_manager import SessionManager


@dataclass
class AppContainer:
    settings: Settings
    session_manager: SessionManager
    sarvam_factory: SarvamProviderFactory
    groq_client: GroqClientProtocol
    extractor: ClinicalExtractor
    correction_handler: VoiceCorrectionHandler


def build_container(
    settings: Settings | None = None,
    sarvam_factory: SarvamProviderFactory | None = None,
    groq_client: GroqClientProtocol | None = None,
) -> AppContainer:
    cfg = settings or get_settings()
    session_mgr = SessionManager(ttl_minutes=cfg.session_ttl_minutes)
    sarvam = sarvam_factory or SarvamProviderFactory(cfg)
    groq = groq_client or LiveGroqClient(cfg)
    return AppContainer(
        settings=cfg,
        session_manager=session_mgr,
        sarvam_factory=sarvam,
        groq_client=groq,
        extractor=ClinicalExtractor(groq),
        correction_handler=VoiceCorrectionHandler(groq),
    )


def get_container(request: Request) -> AppContainer:
    return request.app.state.container
