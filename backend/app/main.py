"""FastAPI modular-monolith entrypoint for SwaraRx."""

from __future__ import annotations

import logging
from uuid import uuid4

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.dependencies import AppContainer, build_container
from app.api.routes import router as api_router
from app.api.websocket import ws_router
from app.config.settings import Settings
from app.validation.schemas import ApiEnvelope, ApiError

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)


def create_app(
    settings: Settings | None = None,
    container: AppContainer | None = None,
) -> FastAPI:
    app_container = container or build_container(settings=settings)
    app = FastAPI(
        title="SwaraRx Voice Dictation Prototype API",
        version="1.0.0",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
    )
    app.state.container = app_container

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_container.settings.cors_origin_list or ["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, _exc: RequestValidationError) -> JSONResponse:
        envelope = ApiEnvelope(
            request_id=f"req-{uuid4().hex[:12]}",
            status="error",
            data=None,
            error=ApiError(
                code="INVALID_PAYLOAD",
                message="Request payload failed structural validation.",
                retryable=False,
            ),
        )
        return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, content=envelope.model_dump(mode="json"))

    @app.exception_handler(Exception)
    async def generic_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
        envelope = ApiEnvelope(
            request_id=f"req-{uuid4().hex[:12]}",
            status="error",
            data=None,
            error=ApiError(
                code="INTERNAL_ERROR",
                message="An unexpected internal error occurred.",
                retryable=False,
            ),
        )
        return JSONResponse(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, content=envelope.model_dump(mode="json"))

    app.include_router(api_router)
    app.include_router(ws_router)
    return app


app = create_app()
