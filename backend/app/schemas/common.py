"""Tipos compartilhados, UFs brasileiras e schemas de erro/saúde."""

from enum import StrEnum

from pydantic import BaseModel, Field


class VehicleType(StrEnum):
    """Categorias de veículos suportadas na Tabela FIPE e nos motores de avaliação."""

    CARS = "cars"
    MOTORCYCLES = "motorcycles"


class UF(StrEnum):
    """Todas as 27 Unidades Federativas do Brasil."""

    AC = "AC"
    AL = "AL"
    AP = "AP"
    AM = "AM"
    BA = "BA"
    CE = "CE"
    DF = "DF"
    ES = "ES"
    GO = "GO"
    MA = "MA"
    MT = "MT"
    MS = "MS"
    MG = "MG"
    PA = "PA"
    PB = "PB"
    PR = "PR"
    PE = "PE"
    PI = "PI"
    RJ = "RJ"
    RN = "RN"
    RS = "RS"
    RO = "RO"
    RR = "RR"
    SC = "SC"
    SP = "SP"
    SE = "SE"
    TO = "TO"


class ErrorDetail(BaseModel):
    """Detalhe individual de erro de validação ou negócio."""

    field: str
    message: str


class ErrorBody(BaseModel):
    """Corpo interno do envelope padrão de erro."""

    code: str
    message: str
    details: list[ErrorDetail] = Field(default_factory=list)
    request_id: str


class ErrorResponse(BaseModel):
    """Envelope único retornado para respostas 4xx e 5xx."""

    error: ErrorBody


class HealthResponse(BaseModel):
    """Resposta do endpoint GET /api/v1/health."""

    status: str
    version: str
    database: str
    ai_enabled: bool
