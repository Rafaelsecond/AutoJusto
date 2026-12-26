"""Exceções de domínio e envelope JSON padronizado de erros HTTP."""

import logging
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("autojusto.errors")


class AppError(Exception):
    """Exceção base da aplicação com código semântico e status HTTP explícito."""

    def __init__(
        self,
        *,
        status_code: int,
        code: str,
        message: str,
        details: list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or []


class InvalidRequestError(AppError):
    """Erro 400 para entradas semanticamente inválidas."""

    def __init__(self, message: str, details: list[dict[str, Any]] | None = None) -> None:
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_REQUEST",
            message=message,
            details=details,
        )


class VehicleNotFoundError(AppError):
    """Erro 404 quando marca, modelo ou ano não existe na Tabela FIPE."""

    def __init__(
        self,
        message: str = "Veículo não encontrado na Tabela FIPE para os códigos informados.",
    ) -> None:
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            code="VEHICLE_NOT_FOUND",
            message=message,
        )


class FipeUnavailableError(AppError):
    """Erro 503 quando todas as fontes FIPE falham e não há cache reaproveitável."""

    def __init__(
        self,
        message: str = (
            "Não foi possível consultar a Tabela FIPE no momento. Tente novamente em instantes."
        ),
    ) -> None:
        super().__init__(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="FIPE_UNAVAILABLE",
            message=message,
        )


class RateLimitExceededError(AppError):
    """Erro 429 quando o cliente excede o limite de requisições por minuto."""

    def __init__(
        self,
        message: str = (
            "Limite de requisições excedido. Aguarde alguns instantes e tente novamente."
        ),
    ) -> None:
        super().__init__(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            code="RATE_LIMIT_EXCEEDED",
            message=message,
        )


class PayloadTooLargeError(AppError):
    """Erro 413 quando o corpo da requisição excede o tamanho máximo permitido."""

    def __init__(
        self,
        message: str = "O corpo da requisição excede o tamanho máximo permitido.",
    ) -> None:
        super().__init__(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            code="PAYLOAD_TOO_LARGE",
            message=message,
        )


def build_error_payload(
    *,
    code: str,
    message: str,
    request_id: str,
    details: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Monta o envelope JSON único definido no contrato da API."""
    return {
        "error": {
            "code": code,
            "message": message,
            "details": details or [],
            "request_id": request_id,
        }
    }


def _get_request_id(request: Request) -> str:
    return str(getattr(request.state, "request_id", "req_unknown"))


def register_exception_handlers(app: FastAPI) -> None:
    """Registra handlers globais para garantir respostas de erro seguras e consistentes."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        request_id = _get_request_id(request)
        return JSONResponse(
            status_code=exc.status_code,
            content=build_error_payload(
                code=exc.code,
                message=exc.message,
                details=exc.details,
                request_id=request_id,
            ),
            headers={"X-Request-ID": request_id},
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        request_id = _get_request_id(request)
        details: list[dict[str, Any]] = []
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
            details.append(
                {
                    "field": loc or "body",
                    "message": str(err.get("msg", "Valor inválido")),
                }
            )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content=build_error_payload(
                code="VALIDATION_ERROR",
                message="Os dados enviados são inválidos. Verifique os campos informados.",
                details=details,
                request_id=request_id,
            ),
            headers={"X-Request-ID": request_id},
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        request_id = _get_request_id(request)
        code_map = {
            status.HTTP_400_BAD_REQUEST: "INVALID_REQUEST",
            status.HTTP_404_NOT_FOUND: "NOT_FOUND",
            status.HTTP_405_METHOD_NOT_ALLOWED: "METHOD_NOT_ALLOWED",
            status.HTTP_413_CONTENT_TOO_LARGE: "PAYLOAD_TOO_LARGE",
            status.HTTP_429_TOO_MANY_REQUESTS: "RATE_LIMIT_EXCEEDED",
        }
        code = code_map.get(exc.status_code, "HTTP_ERROR")
        message = (
            str(exc.detail) if exc.status_code < 500 else "Erro interno ao processar requisição."
        )
        return JSONResponse(
            status_code=exc.status_code,
            content=build_error_payload(
                code=code,
                message=message,
                request_id=request_id,
            ),
            headers={"X-Request-ID": request_id},
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        request_id = _get_request_id(request)
        # Loga detalhes internamente sem jamais expor stack trace ou segredos ao cliente.
        logger.exception("Unhandled error for request_id=%s: %s", request_id, type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=build_error_payload(
                code="INTERNAL_ERROR",
                message="Ocorreu um erro interno inesperado. Tente novamente em instantes.",
                request_id=request_id,
            ),
            headers={"X-Request-ID": request_id},
        )
