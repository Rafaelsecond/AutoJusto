"""Motor de precificação explicável (v1 heurístico) isolado por PricingStrategy."""

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol

from app.schemas.common import UF, VehicleType
from app.schemas.evaluation import (
    AlertSeverityEnum,
    ConditionEnum,
    FairPriceResult,
    InspectionFlagEnum,
    InspectionInput,
    InspectionStatusEnum,
    OpportunityResult,
    RiskAlert,
    VehicleHistoryInput,
    VerdictEnum,
    WaterfallItem,
)

# Constantes transparentes e auditáveis do motor heurístico v1.
EXPECTED_KM_PER_YEAR = 13_500
NEUTRAL_MIN_KM_PER_YEAR = 10_000
NEUTRAL_MAX_KM_PER_YEAR = 16_000
MAX_LOW_KM_BONUS_PCT = 5.0
MAX_HIGH_KM_PENALTY_PCT = 18.0
HIGH_KM_SATURATION_EXCESS = 24_000  # Atinge -18% a partir de ~40.000 km/ano

# Parâmetros calibrados especificamente para motocicletas (rodagem média anual menor).
MOTO_EXPECTED_KM_PER_YEAR = 9_000
MOTO_NEUTRAL_MIN_KM_PER_YEAR = 5_000
MOTO_NEUTRAL_MAX_KM_PER_YEAR = 12_000
MOTO_HIGH_KM_SATURATION_EXCESS = 18_000  # Atinge -18% a partir de ~30.000 km/ano

MIN_TOTAL_ADJUSTMENT_PCT = -55.0
MAX_TOTAL_ADJUSTMENT_PCT = 15.0

CONDITION_ADJUSTMENTS: dict[ConditionEnum, tuple[float, str]] = {
    ConditionEnum.EXCELENTE: (4.0, "Estado excelente de conservação (+4%)."),
    ConditionEnum.BOM: (0.0, "Estado bom de conservação (referência neutra da FIPE)."),
    ConditionEnum.REGULAR: (
        -7.0,
        "Estado regular exige pequenos reparos estéticos/mecânicos (-7%).",
    ),
    ConditionEnum.PRECISA_REPAROS: (
        -15.0,
        "Veículo precisa de reparos relevantes antes do uso regular (-15%).",
    ),
}

INSPECTION_FLAG_PENALTIES: dict[InspectionFlagEnum, tuple[float, str]] = {
    InspectionFlagEnum.RETOQUE_PINTURA: (-3.0, "retoque de pintura (-3%)"),
    InspectionFlagEnum.MOTOR_CAMBIO_OBS: (-8.0, "apontamento em motor/câmbio (-8%)"),
    InspectionFlagEnum.ESTRUTURAL: (-18.0, "dano estrutural (-18%)"),
    InspectionFlagEnum.LEILAO: (-20.0, "passagem por leilão (-20%)"),
    InspectionFlagEnum.SINISTRO: (-25.0, "registro de sinistro/seguradora (-25%)"),
    InspectionFlagEnum.ADULTERACAO_KM: (-30.0, "indício de adulteração de hodômetro (-30%)"),
}

# Ajuste sutil de oferta e liquidez regional entre -2% e +2% para todas as 27 UFs.
REGIONAL_UF_ADJUSTMENTS: dict[UF, float] = {
    UF.SP: -1.5,
    UF.RJ: -1.0,
    UF.PR: -0.5,
    UF.MG: 0.0,
    UF.RS: 0.0,
    UF.SC: 0.5,
    UF.DF: 0.5,
    UF.ES: 0.5,
    UF.GO: 0.5,
    UF.MS: 0.5,
    UF.MT: 1.0,
    UF.BA: 0.5,
    UF.PE: 0.5,
    UF.CE: 1.0,
    UF.RN: 1.0,
    UF.PB: 1.0,
    UF.AL: 1.0,
    UF.SE: 1.0,
    UF.PI: 1.5,
    UF.MA: 1.5,
    UF.PA: 1.5,
    UF.TO: 1.5,
    UF.RO: 1.5,
    UF.AM: 2.0,
    UF.AP: 2.0,
    UF.AC: 2.0,
    UF.RR: 2.0,
}

_SEVERITY_ORDER = {
    AlertSeverityEnum.CRITICAL: 0,
    AlertSeverityEnum.WARNING: 1,
    AlertSeverityEnum.INFO: 2,
}


@dataclass(frozen=True)
class PricingInput:
    """Dados estruturados e puros necessários para calcular a faixa de preço justo."""

    fipe_price_brl: float
    model_year: int
    reference_month: str
    mileage_km: int
    uf: UF
    condition: ConditionEnum
    history: VehicleHistoryInput
    inspection: InspectionInput
    asking_price_brl: float | None = None
    reference_year: int | None = None
    vehicle_type: VehicleType = VehicleType.CARS


@dataclass(frozen=True)
class PricingOutput:
    """Resultado completo e explicável produzido por uma PricingStrategy."""

    fair_price: FairPriceResult
    opportunity: OpportunityResult | None
    waterfall: list[WaterfallItem]
    risk_alerts: list[RiskAlert]


class PricingStrategy(Protocol):
    """Contrato do motor de precificação (permite plugar ML na v2 sem quebrar a API)."""

    engine_version: str

    def evaluate(self, data: PricingInput) -> PricingOutput:
        """Calcula faixa justa, decomposição waterfall, termômetro e alertas."""
        ...


def _round_to_100(value: float) -> float:
    """Arredonda valores monetários para o múltiplo de R$ 100 mais próximo (mínimo R$ 100)."""
    return float(max(100, int(round(value / 100.0) * 100)))


def _format_brl_int(value: int | float) -> str:
    return f"{int(round(value)):,}".replace(",", ".")


def _format_pct_ptbr(value: float) -> str:
    return f"{abs(value):.1f}".replace(".", ",")


class HeuristicPricingEngine:
    """Motor determinístico explicável v1 baseado na Tabela FIPE e fatores objetivos."""

    engine_version: str = "heuristic-v1"

    def evaluate(self, data: PricingInput) -> PricingOutput:
        fipe = float(data.fipe_price_brl)
        ref_year = data.reference_year or datetime.now(UTC).year
        alerts: list[RiskAlert] = []
        waterfall: list[WaterfallItem] = [
            WaterfallItem(
                code="FIPE_BASE",
                label="Valor Base Tabela FIPE",
                category="base",
                impact_percent=0.0,
                impact_brl=round(fipe, 2),
                explanation=f"Referência oficial de mercado para {data.reference_month}.",
            )
        ]

        mileage_pct, mileage_item = self._evaluate_mileage(data, ref_year, alerts)
        waterfall.append(mileage_item)

        condition_pct, condition_item = self._evaluate_condition(data, alerts)
        if condition_item is not None:
            waterfall.append(condition_item)

        history_pct, history_item = self._evaluate_history(data)
        if history_item is not None:
            waterfall.append(history_item)

        inspection_pct, inspection_item = self._evaluate_inspection(data, alerts)
        if inspection_item is not None:
            waterfall.append(inspection_item)

        regional_pct, regional_item = self._evaluate_regional(data)
        if regional_item is not None:
            waterfall.append(regional_item)

        raw_total_pct = round(
            mileage_pct + condition_pct + history_pct + inspection_pct + regional_pct,
            2,
        )
        capped_total_pct = max(
            MIN_TOTAL_ADJUSTMENT_PCT, min(MAX_TOTAL_ADJUSTMENT_PCT, raw_total_pct)
        )

        if capped_total_pct != raw_total_pct:
            cap_delta_pct = round(capped_total_pct - raw_total_pct, 2)
            limit_label = (
                f"teto máximo (+{int(MAX_TOTAL_ADJUSTMENT_PCT)}%)"
                if cap_delta_pct < 0
                else f"piso mínimo ({int(MIN_TOTAL_ADJUSTMENT_PCT)}%)"
            )
            waterfall.append(
                WaterfallItem(
                    code="GLOBAL_CAP",
                    label="Limite global de ajuste",
                    category="cap",
                    impact_percent=cap_delta_pct,
                    impact_brl=round(fipe * (cap_delta_pct / 100.0), 2),
                    explanation=(
                        f"Ajuste acumulado limitado ao {limit_label} sobre a Tabela FIPE "
                        "para evitar distorções extremas."
                    ),
                )
            )

        raw_ideal = fipe * (1.0 + capped_total_pct / 100.0)
        ideal_brl = _round_to_100(raw_ideal)
        min_brl = min(ideal_brl, _round_to_100(ideal_brl * 0.95))
        max_brl = max(ideal_brl, _round_to_100(ideal_brl * 1.04))

        fair_price = FairPriceResult(
            min_brl=min_brl,
            ideal_brl=ideal_brl,
            max_brl=max_brl,
            engine_version=self.engine_version,
        )

        opportunity = self._evaluate_opportunity(data.asking_price_brl, fair_price, alerts)
        alerts.sort(key=lambda item: _SEVERITY_ORDER[item.severity])

        return PricingOutput(
            fair_price=fair_price,
            opportunity=opportunity,
            waterfall=waterfall,
            risk_alerts=alerts,
        )

    def _evaluate_mileage(
        self,
        data: PricingInput,
        ref_year: int,
        alerts: list[RiskAlert],
    ) -> tuple[float, WaterfallItem]:
        fipe = float(data.fipe_price_brl)
        age_years = max(1, ref_year - data.model_year)
        is_moto = data.vehicle_type == VehicleType.MOTORCYCLES

        expected_per_year = MOTO_EXPECTED_KM_PER_YEAR if is_moto else EXPECTED_KM_PER_YEAR
        neutral_min = MOTO_NEUTRAL_MIN_KM_PER_YEAR if is_moto else NEUTRAL_MIN_KM_PER_YEAR
        neutral_max = MOTO_NEUTRAL_MAX_KM_PER_YEAR if is_moto else NEUTRAL_MAX_KM_PER_YEAR
        saturation_excess = MOTO_HIGH_KM_SATURATION_EXCESS if is_moto else HIGH_KM_SATURATION_EXCESS
        suspicious_min_age = 2 if is_moto else 3
        suspicious_km_per_year = 1_500 if is_moto else 4_500
        intense_usage_km_per_year = 20_000 if is_moto else 28_000

        expected_km = age_years * expected_per_year
        km_per_year = data.mileage_km / age_years
        km_fmt = _format_brl_int(data.mileage_km)
        expected_fmt = _format_brl_int(expected_km)

        if km_per_year < neutral_min:
            ratio = (neutral_min - km_per_year) / neutral_min
            impact_pct = round(min(MAX_LOW_KM_BONUS_PCT, ratio * MAX_LOW_KM_BONUS_PCT), 2)
            explanation = (
                f"Abaixo da média esperada (~{expected_fmt} km para {age_years} "
                f"{'ano' if age_years == 1 else 'anos'} de uso)."
            )
            if (
                age_years >= suspicious_min_age
                and km_per_year < suspicious_km_per_year
                and not data.history.dealership_service
            ):
                wear_hint = (
                    "desgastes de manoplas, pedaleiras, discos de freio e histórico de revisões"
                    if is_moto
                    else "desgastes de volante/pedais, módulo eletrônico e histórico de vistorias"
                )
                alerts.append(
                    RiskAlert(
                        severity=AlertSeverityEnum.WARNING,
                        code="ODOMETER_CHECK",
                        title="Quilometragem muito baixa sem revisões documentadas",
                        message=(
                            f"Média de ~{_format_brl_int(km_per_year)} km/ano sem histórico "
                            f"de revisões em dia. Confira {wear_hint} para descartar adulteração."
                        ),
                    )
                )
        elif km_per_year > neutral_max:
            excess = km_per_year - neutral_max
            penalty = min(
                MAX_HIGH_KM_PENALTY_PCT,
                (excess / saturation_excess) * MAX_HIGH_KM_PENALTY_PCT,
            )
            impact_pct = -round(penalty, 2)
            explanation = (
                f"Acima da média esperada (~{expected_fmt} km para {age_years} "
                f"{'ano' if age_years == 1 else 'anos'} de uso)."
            )
            if km_per_year >= intense_usage_km_per_year:
                usage_msg = (
                    "A média anual sugere uso intenso (entregas, aplicativo ou estrada). "
                    "Verifique kit relação, embreagem, suspensão e motor."
                    if is_moto
                    else "A média anual sugere uso intenso (estrada, frota ou aplicativo). "
                    "Verifique itens de desgaste como embreagem, suspensão e câmbio."
                )
                alerts.append(
                    RiskAlert(
                        severity=AlertSeverityEnum.INFO,
                        code="HIGH_MILEAGE_USAGE",
                        title="Uso anual elevado",
                        message=usage_msg,
                    )
                )
        else:
            impact_pct = 0.0
            explanation = (
                f"Dentro da faixa esperada (~{expected_fmt} km para {age_years} "
                f"{'ano' if age_years == 1 else 'anos'} de uso)."
            )

        item = WaterfallItem(
            code="MILEAGE",
            label=f"Quilometragem ({km_fmt} km)",
            category="mileage",
            impact_percent=impact_pct,
            impact_brl=round(fipe * (impact_pct / 100.0), 2),
            explanation=explanation,
        )
        return impact_pct, item

    def _evaluate_condition(
        self,
        data: PricingInput,
        alerts: list[RiskAlert],
    ) -> tuple[float, WaterfallItem | None]:
        impact_pct, explanation = CONDITION_ADJUSTMENTS[data.condition]
        if data.condition == ConditionEnum.PRECISA_REPAROS:
            repair_scope = (
                "mecânico/carenagem"
                if data.vehicle_type == VehicleType.MOTORCYCLES
                else "mecânico/funilaria"
            )
            alerts.append(
                RiskAlert(
                    severity=AlertSeverityEnum.WARNING,
                    code="REPAIRS_NEEDED",
                    title="Reparos pendentes informados",
                    message=(
                        f"Faça um orçamento {repair_scope} antes de fechar negócio para "
                        "confirmar se o desconto cobre o custo real dos reparos."
                    ),
                )
            )
        if impact_pct == 0.0:
            return 0.0, None

        labels = {
            ConditionEnum.EXCELENTE: "Conservação (excelente)",
            ConditionEnum.REGULAR: "Conservação (regular)",
            ConditionEnum.PRECISA_REPAROS: "Conservação (precisa de reparos)",
        }
        return (
            impact_pct,
            WaterfallItem(
                code="CONDITION",
                label=labels[data.condition],
                category="condition",
                impact_percent=impact_pct,
                impact_brl=round(data.fipe_price_brl * (impact_pct / 100.0), 2),
                explanation=explanation,
            ),
        )

    def _evaluate_history(self, data: PricingInput) -> tuple[float, WaterfallItem | None]:
        parts: list[str] = []
        impact_pct = 0.0

        if data.history.single_owner:
            impact_pct += 2.0
            parts.append("único dono (+2%)")
        if data.history.dealership_service:
            impact_pct += 2.5
            parts.append("revisões em dia (+2,5%)")
        if data.history.has_manual_spare_key:
            impact_pct += 1.0
            parts.append("manual/chave reserva (+1%)")

        impact_pct = round(impact_pct, 2)
        if impact_pct == 0.0:
            return 0.0, None

        explanation = ", ".join(parts).capitalize() + "."
        return (
            impact_pct,
            WaterfallItem(
                code="HISTORY",
                label="Histórico documentado",
                category="history",
                impact_percent=impact_pct,
                impact_brl=round(data.fipe_price_brl * (impact_pct / 100.0), 2),
                explanation=explanation,
            ),
        )

    def _evaluate_inspection(
        self,
        data: PricingInput,
        alerts: list[RiskAlert],
    ) -> tuple[float, WaterfallItem | None]:
        status = data.inspection.status
        flags = data.inspection.flags
        fipe = data.fipe_price_brl

        if status == InspectionStatusEnum.APROVADO:
            impact_pct = 1.5
            return (
                impact_pct,
                WaterfallItem(
                    code="INSPECTION",
                    label="Laudo cautelar (aprovado)",
                    category="inspection",
                    impact_percent=impact_pct,
                    impact_brl=round(fipe * (impact_pct / 100.0), 2),
                    explanation="Laudo cautelar aprovado sem apontamentos relevantes (+1,5%).",
                ),
            )

        if status == InspectionStatusEnum.NAO_FEITO:
            alerts.append(
                RiskAlert(
                    severity=AlertSeverityEnum.WARNING,
                    code="NO_INSPECTION",
                    title="Laudo cautelar ainda não realizado",
                    message=(
                        "Recomenda-se contratar um laudo cautelar independente antes de "
                        "transferir qualquer sinal ou fechar a compra."
                    ),
                )
            )
            return 0.0, None

        self._append_flag_alerts(flags, alerts, vehicle_type=data.vehicle_type)

        flags_sum = round(sum(INSPECTION_FLAG_PENALTIES[flag][0] for flag in flags), 2)
        flag_descriptions = [INSPECTION_FLAG_PENALTIES[flag][1] for flag in flags]

        if status == InspectionStatusEnum.APROVADO_COM_APONTAMENTOS:
            if not flags:
                impact_pct = -3.0
                explanation = "Laudo aprovado com apontamentos gerais (-3%)."
                alerts.append(
                    RiskAlert(
                        severity=AlertSeverityEnum.INFO,
                        code="INSPECTION_NOTES",
                        title="Laudo com apontamentos",
                        message=(
                            "Leia a íntegra dos apontamentos do laudo cautelar para confirmar "
                            "que não afetam segurança estrutural nem aceitação em seguro."
                        ),
                    )
                )
            else:
                impact_pct = flags_sum
                explanation = "Apontamentos registrados: " + ", ".join(flag_descriptions) + "."

            return (
                impact_pct,
                WaterfallItem(
                    code="INSPECTION",
                    label="Laudo cautelar (apontamentos)",
                    category="inspection",
                    impact_percent=impact_pct,
                    impact_brl=round(fipe * (impact_pct / 100.0), 2),
                    explanation=explanation,
                ),
            )

        # status == InspectionStatusEnum.REPROVADO
        impact_pct = min(-25.0, flags_sum) if flags else -25.0
        alerts.append(
            RiskAlert(
                severity=AlertSeverityEnum.CRITICAL,
                code="INSPECTION_FAILED",
                title="Laudo cautelar reprovado",
                message=(
                    "Veículos com laudo reprovado costumam sofrer forte desvalorização, "
                    "recusa em seguradoras e dificuldade de revenda. Exija transparência total "
                    "ou considere outras opções."
                ),
            )
        )
        if flag_descriptions:
            explanation = (
                "Laudo cautelar reprovado (penalidade mínima -25%): "
                + ", ".join(flag_descriptions)
                + "."
            )
        else:
            explanation = "Laudo cautelar reprovado (penalidade mínima de -25%)."

        return (
            impact_pct,
            WaterfallItem(
                code="INSPECTION",
                label="Laudo cautelar (reprovado)",
                category="inspection",
                impact_percent=impact_pct,
                impact_brl=round(fipe * (impact_pct / 100.0), 2),
                explanation=explanation,
            ),
        )

    @staticmethod
    def _append_flag_alerts(
        flags: list[InspectionFlagEnum],
        alerts: list[RiskAlert],
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> None:
        is_moto = vehicle_type == VehicleType.MOTORCYCLES
        auction_subject = "Motos" if is_moto else "Carros"
        structural_detail = "(chassi/mesa/balança)" if is_moto else "(longarina/colunas)"
        alert_catalog: dict[InspectionFlagEnum, RiskAlert] = {
            InspectionFlagEnum.LEILAO: RiskAlert(
                severity=AlertSeverityEnum.CRITICAL,
                code="AUCTION_HISTORY",
                title="Passagem por leilão identificada",
                message=(
                    f"{auction_subject} de leilão têm menor liquidez na revenda e podem ter "
                    "restrição ou cobertura reduzida (70%-80% FIPE) em seguradoras."
                ),
            ),
            InspectionFlagEnum.SINISTRO: RiskAlert(
                severity=AlertSeverityEnum.CRITICAL,
                code="INSURANCE_CLAIM",
                title="Histórico de sinistro registrado",
                message=(
                    "Verifique o grau da monta (pequena, média ou grande) e confirme "
                    "previamente a aceitação em seguradora."
                ),
            ),
            InspectionFlagEnum.ESTRUTURAL: RiskAlert(
                severity=AlertSeverityEnum.CRITICAL,
                code="STRUCTURAL_DAMAGE",
                title=f"Apontamento estrutural {structural_detail}",
                message=(
                    "Danos estruturais afetam a segurança e desvalorizam fortemente "
                    "o veículo. Avalie com muito rigor antes de prosseguir."
                ),
            ),
            InspectionFlagEnum.ADULTERACAO_KM: RiskAlert(
                severity=AlertSeverityEnum.CRITICAL,
                code="ODOMETER_TAMPERING",
                title="Indício de adulteração de quilometragem",
                message=(
                    "Há divergência grave de hodômetro apontada no laudo. O desgaste real "
                    "do conjunto mecânico é desconhecido; recomenda-se desistir da compra."
                ),
            ),
            InspectionFlagEnum.MOTOR_CAMBIO_OBS: RiskAlert(
                severity=AlertSeverityEnum.WARNING,
                code="POWERTRAIN_NOTE",
                title="Observação em motor ou câmbio",
                message=(
                    "Leve o veículo a um mecânico especialista na marca para diagnóstico com "
                    "scanner e teste de rodagem antes da negociação final."
                ),
            ),
            InspectionFlagEnum.RETOQUE_PINTURA: RiskAlert(
                severity=AlertSeverityEnum.INFO,
                code="REPAINT_CHECK",
                title="Retoque de pintura apontado",
                message=(
                    "Peça o detalhe das peças repintadas no laudo para confirmar que se "
                    "trata apenas de estética sem reparo estrutural."
                ),
            ),
        }
        for flag in flags:
            if flag in alert_catalog:
                alerts.append(alert_catalog[flag])

    def _evaluate_regional(self, data: PricingInput) -> tuple[float, WaterfallItem | None]:
        impact_pct = REGIONAL_UF_ADJUSTMENTS[data.uf]
        if impact_pct == 0.0:
            return 0.0, None

        return (
            impact_pct,
            WaterfallItem(
                code="REGIONAL_UF",
                label=f"Liquidez regional ({data.uf.value})",
                category="regional",
                impact_percent=impact_pct,
                impact_brl=round(data.fipe_price_brl * (impact_pct / 100.0), 2),
                explanation="Ajuste de oferta e liquidez de mercado na UF informada.",
            ),
        )

    def _evaluate_opportunity(
        self,
        asking_price_brl: float | None,
        fair_price: FairPriceResult,
        alerts: list[RiskAlert],
    ) -> OpportunityResult | None:
        if asking_price_brl is None:
            return None

        ideal = fair_price.ideal_brl
        delta_brl = round(asking_price_brl - ideal, 2)
        delta_pct = round(((asking_price_brl - ideal) / ideal) * 100.0, 2)
        pct_text = _format_pct_ptbr(delta_pct)

        suspicious_threshold = ideal * 0.78
        expensive_threshold = ideal * 1.12

        if asking_price_brl < suspicious_threshold:
            verdict = VerdictEnum.SUSPEITO_MUITO_ABAIXO
            label = "Suspeito — muito abaixo"
            summary = (
                f"O preço pedido está {pct_text}% abaixo do valor justo estimado. "
                "Descontos extremos exigem verificação rigorosa contra golpes, leilão ou "
                "vícios ocultos."
            )
            alerts.append(
                RiskAlert(
                    severity=AlertSeverityEnum.CRITICAL,
                    code="SUSPICIOUS_LOW_PRICE",
                    title="Preço suspeitamente abaixo do mercado",
                    message=(
                        f"O valor anunciado está {pct_text}% abaixo da estimativa justa. "
                        "Desconfie de pedidos de sinal antecipado, histórico de leilão/sinistro "
                        "oculto ou pendências judiciais/documentais."
                    ),
                )
            )
        elif asking_price_brl < fair_price.min_brl:
            verdict = VerdictEnum.EXCELENTE_OPORTUNIDADE
            label = "Excelente oportunidade"
            summary = (
                f"O preço pedido está {pct_text}% abaixo do valor justo estimado para "
                "este perfil de veículo."
            )
        elif asking_price_brl <= fair_price.max_brl:
            verdict = VerdictEnum.PRECO_JUSTO
            label = "Preço justo"
            summary = (
                "O preço pedido está alinhado à faixa justa estimada para o perfil "
                "informado do veículo."
            )
        elif asking_price_brl <= expensive_threshold:
            verdict = VerdictEnum.ACIMA_DO_MERCADO
            label = "Acima do mercado"
            summary = (
                f"O preço pedido está {pct_text}% acima do valor justo estimado. "
                "Há margem clara para negociação."
            )
        else:
            verdict = VerdictEnum.CARO
            label = "Caro"
            summary = (
                f"O preço pedido está {pct_text}% acima do valor justo estimado. "
                "Considere negociar fortemente ou comparar anúncios similares."
            )

        return OpportunityResult(
            asking_price_brl=round(asking_price_brl, 2),
            delta_vs_ideal_brl=delta_brl,
            delta_vs_ideal_percent=delta_pct,
            verdict=verdict,
            label=label,
            summary=summary,
        )
