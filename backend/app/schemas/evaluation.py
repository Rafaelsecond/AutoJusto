"""Schemas Pydantic v2 para avaliação completa (Velocidade 1)."""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import UF, VehicleType
from app.schemas.fipe import FipeHistoryPoint, FipeVehicleInfo


class ConditionEnum(StrEnum):
    """Estado geral de conservação informado pelo usuário."""

    EXCELENTE = "excelente"
    BOM = "bom"
    REGULAR = "regular"
    PRECISA_REPAROS = "precisa_reparos"


class InspectionStatusEnum(StrEnum):
    """Situação do laudo cautelar do veículo."""

    NAO_FEITO = "nao_feito"
    APROVADO = "aprovado"
    APROVADO_COM_APONTAMENTOS = "aprovado_com_apontamentos"
    REPROVADO = "reprovado"


class InspectionFlagEnum(StrEnum):
    """Apontamentos específicos identificados no laudo cautelar."""

    LEILAO = "leilao"
    SINISTRO = "sinistro"
    ESTRUTURAL = "estrutural"
    RETOQUE_PINTURA = "retoque_pintura"
    MOTOR_CAMBIO_OBS = "motor_cambio_obs"
    ADULTERACAO_KM = "adulteracao_km"


class VerdictEnum(StrEnum):
    """Classificação do Termômetro de Oportunidade (5 faixas)."""

    SUSPEITO_MUITO_ABAIXO = "suspeito_muito_abaixo"
    EXCELENTE_OPORTUNIDADE = "excelente_oportunidade"
    PRECO_JUSTO = "preco_justo"
    ACIMA_DO_MERCADO = "acima_do_mercado"
    CARO = "caro"


class AlertSeverityEnum(StrEnum):
    """Gravidade dos alertas determinísticos de risco."""

    CRITICAL = "critical"
    WARNING = "warning"
    INFO = "info"


class VehicleHistoryInput(BaseModel):
    """Indicadores documentais positivos de procedência."""

    model_config = ConfigDict(extra="forbid")

    single_owner: bool = False
    dealership_service: bool = False
    has_manual_spare_key: bool = False


class InspectionInput(BaseModel):
    """Dados do laudo cautelar e eventuais apontamentos."""

    model_config = ConfigDict(extra="forbid")

    status: InspectionStatusEnum = InspectionStatusEnum.NAO_FEITO
    flags: list[InspectionFlagEnum] = Field(default_factory=list)

    @field_validator("flags")
    @classmethod
    def ensure_unique_flags(cls, value: list[InspectionFlagEnum]) -> list[InspectionFlagEnum]:
        if len(value) != len(set(value)):
            raise ValueError("Os apontamentos do laudo não podem conter duplicatas.")
        return value


class EvaluationRequest(BaseModel):
    """Payload de entrada para POST /api/v1/evaluations."""

    model_config = ConfigDict(extra="forbid")

    brand_code: str = Field(..., pattern=r"^[A-Za-z0-9_-]{1,20}$")
    model_code: str = Field(..., pattern=r"^[A-Za-z0-9_-]{1,20}$")
    year_code: str = Field(..., pattern=r"^[A-Za-z0-9_-]{1,20}$")
    vehicle_type: VehicleType = VehicleType.CARS
    asking_price_brl: float | None = Field(default=None, ge=1000.0, le=10_000_000.0)
    mileage_km: int = Field(..., ge=0, le=1_500_000)
    uf: UF
    condition: ConditionEnum = ConditionEnum.BOM
    history: VehicleHistoryInput = Field(default_factory=VehicleHistoryInput)
    inspection: InspectionInput = Field(default_factory=InspectionInput)

    @field_validator("uf", mode="before")
    @classmethod
    def normalize_uf(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().upper()
        return value


class FipeSummary(BaseModel):
    """Resumo da cotação FIPE incluído na avaliação."""

    price_brl: float
    source: str
    cached: bool
    stale: bool
    history: list[FipeHistoryPoint] = Field(default_factory=list)
    trend_percent: float | None = None


class FairPriceResult(BaseModel):
    """Faixa de preço justo calculada pelo PricingEngine."""

    min_brl: float
    ideal_brl: float
    max_brl: float
    engine_version: str


class OpportunityResult(BaseModel):
    """Comparação entre o preço pedido no anúncio e o valor justo ideal."""

    asking_price_brl: float
    delta_vs_ideal_brl: float
    delta_vs_ideal_percent: float
    verdict: VerdictEnum
    label: str
    summary: str


class WaterfallItem(BaseModel):
    """Parcela individual da decomposição explicável de preço."""

    code: str
    label: str
    category: str
    impact_percent: float
    impact_brl: float
    explanation: str


class RiskAlert(BaseModel):
    """Alerta de risco determinístico apresentado ao comprador."""

    severity: AlertSeverityEnum
    code: str
    title: str
    message: str


class InitialCostsResult(BaseModel):
    """Estimativa de custos iniciais pós-compra (IPVA, transferência e reserva)."""

    uf: UF
    ipva_rate_percent: float
    estimated_ipva_brl: float
    transfer_fee_brl: float
    preventive_reserve_brl: float
    total_estimated_brl: float
    disclaimer: str


class MarketLink(BaseModel):
    """Link sanitizado e pré-filtrável para conferência em portais reais."""

    portal: str
    url: str


class EvaluationResponse(BaseModel):
    """Contrato de resposta completa de POST /api/v1/evaluations."""

    evaluation_id: str
    vehicle: FipeVehicleInfo
    fipe: FipeSummary
    fair_price: FairPriceResult
    opportunity: OpportunityResult | None = None
    waterfall: list[WaterfallItem]
    risk_alerts: list[RiskAlert]
    initial_costs: InitialCostsResult
    market_links: list[MarketLink]
