"""Schemas Pydantic v2 para os endpoints do catálogo e cotação FIPE."""

from pydantic import BaseModel, Field

from app.schemas.common import VehicleType


class FipeCatalogItem(BaseModel):
    """Item genérico de marca, modelo ou ano retornado pela Tabela FIPE."""

    code: str
    name: str


class FipeCatalogResponse(BaseModel):
    """Envelope de resposta para listas de marcas, modelos e anos FIPE."""

    source: str
    cached: bool
    stale: bool
    items: list[FipeCatalogItem]


class FipeVehicleInfo(BaseModel):
    """Identificação oficial do veículo na Tabela FIPE."""

    fipe_code: str
    brand: str
    model: str
    model_year: int
    fuel: str
    reference_month: str
    vehicle_type: VehicleType = VehicleType.CARS


class FipeHistoryPoint(BaseModel):
    """Ponto mensal de preço na série histórica FIPE."""

    month: str
    price_brl: float


class FipePriceResponse(BaseModel):
    """Cotação FIPE detalhada com tendência histórica recente."""

    source: str
    cached: bool
    stale: bool
    vehicle: FipeVehicleInfo
    price_brl: float
    history: list[FipeHistoryPoint] = Field(default_factory=list)
    trend_percent: float | None = None
