"""Middleware leve de rate limiting em memória por IP com janela deslizante e teto de memória."""

import math
import time
from collections import OrderedDict, deque
from collections.abc import Callable

from fastapi import Request, Response, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.exceptions import build_error_payload


class InMemoryRateLimiter:
    """Controla janelas deslizantes de 60s em memória com limpeza periódica e teto de chaves."""

    def __init__(
        self,
        *,
        general_limit: int = 60,
        dossier_limit: int = 10,
        window_seconds: float = 60.0,
        max_keys: int = 10_000,
        cleanup_interval_seconds: float = 60.0,
        trusted_proxy_ips: set[str] | None = None,
        enabled: bool = True,
        time_fn: Callable[[], float] | None = None,
    ) -> None:
        self.general_limit = general_limit
        self.dossier_limit = dossier_limit
        self.window_seconds = window_seconds
        self.max_keys = max(1, max_keys)
        self.cleanup_interval_seconds = cleanup_interval_seconds
        self.trusted_proxy_ips: set[str] = set(trusted_proxy_ips or set())
        self.enabled = enabled
        self._time_fn = time_fn or time.monotonic
        self._buckets: OrderedDict[str, deque[float]] = OrderedDict()
        self._last_cleanup = self._time_fn()

    def cleanup_expired(self, now: float | None = None) -> int:
        """Remove todos os buckets sem requisições ativas na janela atual."""
        current = self._time_fn() if now is None else now
        cutoff = current - self.window_seconds
        expired_keys: list[str] = []

        for key, bucket in self._buckets.items():
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if not bucket:
                expired_keys.append(key)

        for key in expired_keys:
            del self._buckets[key]

        self._last_cleanup = current
        return len(expired_keys)

    def check_and_record(self, client_ip: str, scope: str) -> tuple[bool, int]:
        """Verifica se a requisição é permitida; retorna (permitido, retry_after_segundos)."""
        if not self.enabled:
            return True, 0

        limit = self.dossier_limit if scope == "dossier" else self.general_limit
        key = f"{scope}:{client_ip}"
        now = self._time_fn()
        cutoff = now - self.window_seconds

        if now - self._last_cleanup >= self.cleanup_interval_seconds:
            self.cleanup_expired(now)

        bucket = self._buckets.get(key)
        if bucket is not None:
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if not bucket:
                del self._buckets[key]
                bucket = None

        if bucket is not None and len(bucket) >= limit:
            retry_after = max(1, math.ceil(self.window_seconds - (now - bucket[0])))
            return False, retry_after

        if bucket is None:
            if len(self._buckets) >= self.max_keys:
                # Primeiro libera chaves já expiradas; se ainda lotado, aplica evicção FIFO.
                self.cleanup_expired(now)
                while len(self._buckets) >= self.max_keys:
                    self._buckets.popitem(last=False)
            bucket = deque()
            self._buckets[key] = bucket

        bucket.append(now)
        return True, 0

    @property
    def active_bucket_count(self) -> int:
        """Quantidade atual de chaves rastreadas em memória."""
        return len(self._buckets)

    def reset(self) -> None:
        """Limpa contadores em memória (útil para testes automatizados)."""
        self._buckets.clear()
        self._last_cleanup = self._time_fn()


def resolve_client_ip(request: Request, trusted_proxy_ips: set[str]) -> str:
    """Resolve IP real do cliente confiando em X-Forwarded-For somente para proxies autorizados."""
    peer_ip = request.client.host if request.client else "unknown"
    if not trusted_proxy_ips or peer_ip not in trusted_proxy_ips:
        return peer_ip

    forwarded_for = request.headers.get("x-forwarded-for", "")
    if not forwarded_for:
        return peer_ip

    # Percorre da direita para a esquerda e usa o último IP fora da lista de proxies confiáveis.
    candidates = [part.strip() for part in forwarded_for.split(",") if part.strip()]
    for candidate in reversed(candidates):
        if candidate not in trusted_proxy_ips:
            return candidate
    return candidates[-1] if candidates else peer_ip


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Aplica limites por IP nas rotas da API, com proteção reforçada em /dossier."""

    def __init__(self, app: object, limiter: InMemoryRateLimiter) -> None:
        super().__init__(app)  # type: ignore[arg-type]
        self.limiter = limiter

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Preflight CORS não consome cota do usuário.
        if request.method == "OPTIONS":
            return await call_next(request)

        client_ip = resolve_client_ip(request, self.limiter.trusted_proxy_ips)
        path = request.url.path.rstrip("/")
        is_dossier = request.method == "POST" and path == "/api/v1/dossier"

        # Aplica primeiro o limite específico do dossiê (10/min), depois o geral (60/min).
        if is_dossier:
            allowed_dossier, retry_after = self.limiter.check_and_record(client_ip, "dossier")
            if not allowed_dossier:
                return self._build_rate_limit_response(request, retry_after)

        allowed_general, retry_after = self.limiter.check_and_record(client_ip, "general")
        if not allowed_general:
            return self._build_rate_limit_response(request, retry_after)

        return await call_next(request)

    @staticmethod
    def _build_rate_limit_response(request: Request, retry_after: int) -> JSONResponse:
        request_id = str(getattr(request.state, "request_id", "req_unknown"))
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content=build_error_payload(
                code="RATE_LIMIT_EXCEEDED",
                message=(
                    "Limite de requisições excedido. "
                    "Aguarde alguns instantes antes de tentar novamente."
                ),
                request_id=request_id,
            ),
            headers={
                "Retry-After": str(retry_after),
                "X-Request-ID": request_id,
            },
        )
