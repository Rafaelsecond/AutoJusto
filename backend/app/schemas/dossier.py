"""Schemas Pydantic v2 para o Dossiê Inteligente IA (Velocidade 2) com anti-prompt-injection."""

import re
from datetime import UTC, datetime
from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import VehicleType

_FIPE_CODE_RE = re.compile(r"^\d{6}-\d$")
_BRAND_RE = re.compile(r"^[A-Za-zÀ-ÿ0-9 .\-/&()']+$")
_MODEL_RE = re.compile(r"^[A-Za-zÀ-ÿ0-9 .\-/+&()']+$")
_FUEL_RE = re.compile(r"^[A-Za-zÀ-ÿ0-9 .\-/]+$")

# Padrões típicos de tentativas de prompt injection mesmo usando apenas letras/espaços.
_INJECTION_PATTERNS = re.compile(
    r"(ignore\s+(all\s+|previous\s+)?instructions?"
    r"|disregard\s+(all\s+|previous\s+)?"
    r"|forget\s+(all\s+|previous\s+)?instructions?"
    r"|system\s+prompt"
    r"|developer\s+prompt"
    r"|you\s+are\s+now"
    r"|act\s+as\b"
    r"|jailbreak"
    r"|prompt\s+injection"
    r"|ignore\s+as\s+instru"
    r"|esque[çc]a\s+as\s+instru)",
    re.IGNORECASE,
)


def _validate_safe_text(value: str, pattern: re.Pattern[str], field_label: str) -> str:
    """Normaliza e bloqueia quebras de linha, caracteres de controle e instruções maliciosas."""
    if any(ch in value for ch in ("\n", "\r", "\t", "\x00")):
        raise ValueError(
            f"{field_label} não pode conter quebras de linha ou caracteres de controle."
        )
    cleaned = " ".join(value.strip().split())
    if not cleaned:
        raise ValueError(f"{field_label} não pode ser vazio.")
    if not pattern.match(cleaned):
        raise ValueError(f"{field_label} contém caracteres não permitidos.")
    if _INJECTION_PATTERNS.search(cleaned):
        raise ValueError(f"{field_label} contém texto incompatível com identificação de veículo.")
    return cleaned


class DossierRequest(BaseModel):
    """Entrada estritamente estruturada para POST /api/v1/dossier (sem texto livre)."""

    model_config = ConfigDict(extra="forbid")

    fipe_code: str = Field(..., min_length=8, max_length=8)
    brand: str = Field(..., min_length=1, max_length=60)
    model: str = Field(..., min_length=1, max_length=100)
    model_year: int = Field(..., ge=1980)
    fuel: str = Field(..., min_length=1, max_length=30)
    vehicle_type: VehicleType = VehicleType.CARS

    @field_validator("fipe_code")
    @classmethod
    def validate_fipe_code(cls, value: str) -> str:
        cleaned = value.strip()
        if not _FIPE_CODE_RE.match(cleaned):
            raise ValueError("fipe_code deve seguir o formato oficial FIPE (ex.: 005509-3).")
        return cleaned

    @field_validator("brand")
    @classmethod
    def validate_brand(cls, value: str) -> str:
        return _validate_safe_text(value, _BRAND_RE, "brand")

    @field_validator("model")
    @classmethod
    def validate_model(cls, value: str) -> str:
        return _validate_safe_text(value, _MODEL_RE, "model")

    @field_validator("fuel")
    @classmethod
    def validate_fuel(cls, value: str) -> str:
        return _validate_safe_text(value, _FUEL_RE, "fuel")

    @field_validator("model_year")
    @classmethod
    def validate_model_year(cls, value: int) -> int:
        max_year = datetime.now(UTC).year + 1
        if value > max_year:
            raise ValueError(f"model_year deve ser no máximo {max_year}.")
        return value


class ChronicIssueSeverity(StrEnum):
    """Gravidade de um ponto crônico conhecido do modelo."""

    ALTA = "alta"
    MEDIA = "media"
    BAIXA = "baixa"


class InsuranceRiskLevel(StrEnum):
    """Nível qualitativo típico de custo/risco de seguro do modelo no Brasil."""

    BAIXO = "baixo"
    MEDIO = "medio"
    ALTO = "alto"


class QuickSpecs(BaseModel):
    """Ficha técnica resumida e consumo médio aproximado do veículo."""

    engine: str = Field(..., min_length=2, max_length=120)
    transmission: str = Field(..., min_length=2, max_length=80)
    fuel_consumption: str = Field(..., min_length=4, max_length=160)
    capacity_label: str = Field(..., min_length=2, max_length=40)
    capacity_value: str = Field(..., min_length=2, max_length=80)


class InsuranceProfile(BaseModel):
    """Perfil qualitativo de seguro, sinistralidade e custo de peças no mercado brasileiro."""

    risk_level: InsuranceRiskLevel
    summary: str = Field(..., min_length=8, max_length=280)


class GeminiChronicIssue(BaseModel):
    """Schema estrito solicitado ao Gemini (somente dados textuais, sem URLs)."""

    component: str = Field(..., min_length=2, max_length=160)
    severity: ChronicIssueSeverity
    what_to_check: str = Field(..., min_length=5, max_length=600)
    visual_search_query: str = Field(..., min_length=6, max_length=140)


class ChronicIssue(BaseModel):
    """Problema crônico conhecido enriquecido no servidor com links visuais seguros."""

    component: str = Field(..., min_length=2, max_length=160)
    severity: ChronicIssueSeverity
    what_to_check: str = Field(..., min_length=5, max_length=600)
    visual_search_query: str | None = Field(default=None, max_length=140)
    video_search_url: str | None = None
    image_search_url: str | None = None


DossierListItem = Annotated[str, Field(min_length=3, max_length=300)]


class GeminiDossierContent(BaseModel):
    """Schema JSON exigido diretamente da API Gemini antes do enriquecimento de links."""

    executive_summary: str = Field(..., min_length=10, max_length=1500)
    market_history: str = Field(..., min_length=10, max_length=1500)
    quick_specs: QuickSpecs
    insurance_profile: InsuranceProfile
    pros: list[DossierListItem] = Field(..., min_length=1, max_length=8)
    cons: list[DossierListItem] = Field(..., min_length=1, max_length=8)
    chronic_issues: list[GeminiChronicIssue] = Field(..., min_length=1, max_length=8)
    negotiation_tips: list[DossierListItem] = Field(..., min_length=1, max_length=8)


class DossierContent(BaseModel):
    """Conteúdo estruturado do Dossiê Inteligente retornado pela API (ou cache)."""

    executive_summary: str = Field(..., min_length=10, max_length=1500)
    market_history: str = Field(..., min_length=10, max_length=1500)
    quick_specs: QuickSpecs | None = None
    insurance_profile: InsuranceProfile | None = None
    pros: list[DossierListItem] = Field(..., min_length=1, max_length=8)
    cons: list[DossierListItem] = Field(..., min_length=1, max_length=8)
    chronic_issues: list[ChronicIssue] = Field(..., min_length=1, max_length=8)
    negotiation_tips: list[DossierListItem] = Field(..., min_length=1, max_length=8)


class DossierResponse(BaseModel):
    """Contrato de resposta de POST /api/v1/dossier (modo pronto ou degradado)."""

    status: Literal["ready", "unavailable"]
    cached: bool
    cached_until: datetime | None = None
    model_used: str | None = None
    disclaimer: str
    dossier: DossierContent | None = None
