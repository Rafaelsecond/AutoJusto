"""Ponto de entrada FastAPI da API AutoJusto (monólito modular)."""

import logging
import uuid
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.api.v1 import (
    routes_dossier,
    routes_evaluations,
    routes_fipe,
    routes_health,
)
from app.core.config import Settings, get_settings
from app.core.exceptions import build_error_payload, register_exception_handlers
from app.core.rate_limit import InMemoryRateLimiter, RateLimitMiddleware
from app.db.database import create_db_engine, create_session_factory, init_db
from app.domain.pricing import HeuristicPricingEngine, PricingStrategy
from app.integrations.fipe_client import FipeClient
from app.integrations.gemini_client import GeminiDossierClient

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)


class _BodyTooLargeSignal(Exception):
    """Sinal interno para interromper leitura de corpo acima do limite configurado."""


class MaxBodySizeMiddleware:
    """Middleware ASGI leve que limita o tamanho do corpo HTTP (padrão 64 KB -> HTTP 413)."""

    def __init__(self, app: ASGIApp, *, max_body_bytes: int = 65_536) -> None:
        self.app = app
        self.max_body_bytes = max_body_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = {k.lower(): v for k, v in scope.get("headers", [])}
        raw_content_length = headers.get(b"content-length")
        if raw_content_length is not None:
            try:
                content_length = int(raw_content_length.decode("ascii"))
            except ValueError:
                await self._send_413(scope, receive, send)
                return
            if content_length > self.max_body_bytes:
                await self._send_413(scope, receive, send)
                return

        received_bytes = 0

        async def limited_receive() -> Message:
            nonlocal received_bytes
            message = await receive()
            if message["type"] == "http.request":
                chunk = message.get("body", b"")
                received_bytes += len(chunk)
                if received_bytes > self.max_body_bytes:
                    raise _BodyTooLargeSignal()
            return message

        try:
            await self.app(scope, limited_receive, send)
        except _BodyTooLargeSignal:
            await self._send_413(scope, receive, send)

    @staticmethod
    async def _send_413(scope: Scope, receive: Receive, send: Send) -> None:
        state = scope.get("state") or {}
        request_id = str(state.get("request_id", "req_unknown"))
        response = JSONResponse(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            content=build_error_payload(
                code="PAYLOAD_TOO_LARGE",
                message="O corpo da requisição excede o limite máximo permitido.",
                request_id=request_id,
            ),
            headers={"X-Request-ID": request_id},
        )
        await response(scope, receive, send)


class RequestContextAndSecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Atribui X-Request-ID único por requisição e aplica headers básicos de segurança."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        request_id = f"req_{uuid.uuid4().hex[:12]}"
        request.state.request_id = request_id

        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response


def create_app(
    *,
    settings: Settings | None = None,
    fipe_client: FipeClient | None = None,
    gemini_client: GeminiDossierClient | None = None,
    pricing_engine: PricingStrategy | None = None,
    rate_limiter: InMemoryRateLimiter | None = None,
) -> FastAPI:
    """Factory FastAPI que facilita injeção de dependências limpas em produção e testes."""
    cfg = settings or get_settings()
    engine = create_db_engine(cfg.database_url)
    session_factory = create_session_factory(engine)

    resolved_fipe_client = fipe_client or FipeClient(
        parallelum_base_url=cfg.fipe_api_base_url,
        brasilapi_base_url=cfg.brasil_api_base_url,
        parallelum_token=cfg.fipe_api_token,
        timeout_seconds=cfg.fipe_http_timeout_seconds,
    )
    resolved_gemini_client = gemini_client or GeminiDossierClient(
        api_key=cfg.gemini_api_key,
        model_name=cfg.gemini_model,
        timeout_seconds=cfg.gemini_timeout_seconds,
    )
    resolved_pricing_engine = pricing_engine or HeuristicPricingEngine()
    resolved_rate_limiter = rate_limiter or InMemoryRateLimiter(
        general_limit=cfg.rate_limit_per_minute,
        dossier_limit=cfg.dossier_rate_limit_per_minute,
        trusted_proxy_ips=cfg.trusted_proxy_ips_set,
        enabled=cfg.rate_limit_enabled,
    )

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        init_db(application.state.db_engine)
        yield
        application.state.db_engine.dispose()

    is_production = cfg.app_env.strip().lower() == "production"
    application = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "API REST do AutoJusto — Avaliador Inteligente de Veículos Usados "
            "(Tabela FIPE, motor explicável de precificação e dossiê opcional por IA)."
        ),
        docs_url=None if is_production else "/docs",
        redoc_url=None if is_production else "/redoc",
        openapi_url=None if is_production else "/openapi.json",
        lifespan=lifespan,
    )

    application.state.settings = cfg
    application.state.db_engine = engine
    application.state.session_factory = session_factory
    application.state.fipe_client = resolved_fipe_client
    application.state.gemini_client = resolved_gemini_client
    application.state.pricing_engine = resolved_pricing_engine
    application.state.rate_limiter = resolved_rate_limiter

    # Ordem importa: o último middleware registrado é o mais externo.
    application.add_middleware(MaxBodySizeMiddleware, max_body_bytes=cfg.max_request_body_bytes)
    application.add_middleware(RateLimitMiddleware, limiter=resolved_rate_limiter)
    application.add_middleware(RequestContextAndSecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )

    register_exception_handlers(application)

    api_v1 = APIRouter(prefix="/api/v1")
    api_v1.include_router(routes_health.router)
    api_v1.include_router(routes_fipe.router)
    api_v1.include_router(routes_evaluations.router)
    api_v1.include_router(routes_dossier.router)
    application.include_router(api_v1)

    return application


app = create_app()
