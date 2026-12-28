"""Configurações centralizadas da aplicação via variáveis de ambiente (.env)."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# Procura .env na raiz do monorepo (../.env) e em backend/.env sem falhar se ausentes.
_BACKEND_DIR = Path(__file__).resolve().parents[2]
_ROOT_ENV = _BACKEND_DIR.parent / ".env"
_LOCAL_ENV = _BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """Configurações tipadas carregadas de ambiente e arquivos .env."""

    model_config = SettingsConfigDict(
        env_file=(str(_ROOT_ENV), str(_LOCAL_ENV)),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "AutoJusto API"
    app_version: str = "1.0.0"
    app_env: str = Field(default="development")

    database_url: str = Field(default="sqlite:///./data/avaliador.db")

    # Integrações FIPE
    fipe_api_base_url: str = Field(default="https://fipe.parallelum.com.br/api/v2")
    fipe_api_token: str | None = Field(default=None)
    brasil_api_base_url: str = Field(default="https://brasilapi.com.br/api/fipe")
    fipe_http_timeout_seconds: float = Field(default=6.0, gt=0.5, le=30.0)

    # Políticas de TTL de cache
    fipe_catalog_ttl_days: int = Field(default=7, ge=1)
    fipe_price_ttl_hours: int = Field(default=24, ge=1)
    dossier_cache_ttl_days: int = Field(default=30, ge=1)

    # Integração opcional com Google Gemini
    gemini_api_key: str | None = Field(default=None)
    gemini_model: str = Field(default="gemini-3.5-flash-lite")
    gemini_timeout_seconds: float = Field(default=15.0, gt=1.0, le=60.0)
    dossier_prompt_version: str = Field(default="v4")

    # Segurança e rede
    cors_origins: str = Field(default="http://localhost:5173")
    trusted_proxy_ips: str = Field(default="")
    max_request_body_bytes: int = Field(default=65_536, ge=1024)
    rate_limit_enabled: bool = Field(default=True)
    rate_limit_per_minute: int = Field(default=60, ge=1)
    dossier_rate_limit_per_minute: int = Field(default=10, ge=1)

    @property
    def cors_origins_list(self) -> list[str]:
        """Converte CORS_ORIGINS separado por vírgula em lista limpa de origens."""
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def trusted_proxy_ips_set(self) -> set[str]:
        """Converte TRUSTED_PROXY_IPS em conjunto de proxies confiáveis para X-Forwarded-For."""
        return {ip.strip() for ip in self.trusted_proxy_ips.split(",") if ip.strip()}

    @property
    def is_ai_enabled(self) -> bool:
        """Indica se a camada de IA está habilitada sem expor a chave."""
        return bool(self.gemini_api_key and self.gemini_api_key.strip())


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Retorna instância cacheada das configurações da aplicação."""
    return Settings()
