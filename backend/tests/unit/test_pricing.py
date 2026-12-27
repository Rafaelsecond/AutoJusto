"""Testes unitários exaustivos do HeuristicPricingEngine (v1)."""

import pytest

from app.domain.pricing import HeuristicPricingEngine, PricingInput
from app.schemas.common import UF, VehicleType
from app.schemas.evaluation import (
    AlertSeverityEnum,
    ConditionEnum,
    InspectionFlagEnum,
    InspectionInput,
    InspectionStatusEnum,
    VehicleHistoryInput,
    VerdictEnum,
)


def _base_input(**overrides: object) -> PricingInput:
    """Cria um cenário base neutro (MG=0%, bom=0%, 6 anos x 13.500 km = 81.000 km)."""
    defaults: dict[str, object] = {
        "fipe_price_brl": 100_000.0,
        "model_year": 2020,
        "reference_year": 2026,
        "reference_month": "maio de 2026",
        "mileage_km": 81_000,
        "uf": UF.MG,
        "condition": ConditionEnum.BOM,
        "history": VehicleHistoryInput(),
        "inspection": InspectionInput(status=InspectionStatusEnum.NAO_FEITO),
        "asking_price_brl": None,
    }
    defaults.update(overrides)
    return PricingInput(**defaults)  # type: ignore[arg-type]


class TestHeuristicPricingEngine:
    def setup_method(self) -> None:
        self.engine = HeuristicPricingEngine()

    def test_neutral_vehicle_keeps_fipe_and_rounds_to_100(self) -> None:
        output = self.engine.evaluate(_base_input(fipe_price_brl=76_450.0))

        assert output.fair_price.engine_version == "heuristic-v1"
        assert output.fair_price.ideal_brl == 76_400.0
        assert output.fair_price.min_brl == 72_600.0
        assert output.fair_price.max_brl == 79_500.0
        assert output.fair_price.ideal_brl % 100 == 0
        assert output.fair_price.min_brl % 100 == 0
        assert output.fair_price.max_brl % 100 == 0
        assert output.opportunity is None
        assert any(alert.code == "NO_INSPECTION" for alert in output.risk_alerts)

    @pytest.mark.parametrize(
        ("asking_price", "expected_verdict"),
        [
            (70_000.0, VerdictEnum.SUSPEITO_MUITO_ABAIXO),
            (85_000.0, VerdictEnum.EXCELENTE_OPORTUNIDADE),
            (100_000.0, VerdictEnum.PRECO_JUSTO),
            (108_000.0, VerdictEnum.ACIMA_DO_MERCADO),
            (118_000.0, VerdictEnum.CARO),
        ],
    )
    def test_all_five_thermometer_bands(
        self,
        asking_price: float,
        expected_verdict: VerdictEnum,
    ) -> None:
        output = self.engine.evaluate(_base_input(asking_price_brl=asking_price))

        assert output.opportunity is not None
        assert output.opportunity.verdict == expected_verdict
        assert output.opportunity.asking_price_brl == asking_price
        if expected_verdict == VerdictEnum.SUSPEITO_MUITO_ABAIXO:
            assert any(
                alert.code == "SUSPICIOUS_LOW_PRICE"
                and alert.severity == AlertSeverityEnum.CRITICAL
                for alert in output.risk_alerts
            )

    def test_low_mileage_bonus_and_odometer_alert_without_service_history(self) -> None:
        # 6 anos, 12.000 km -> 2.000 km/ano (< 4.500 km/ano) sem revisões em dia
        output = self.engine.evaluate(_base_input(mileage_km=12_000))

        mileage_item = next(item for item in output.waterfall if item.code == "MILEAGE")
        assert mileage_item.impact_percent > 0
        assert mileage_item.impact_percent <= 5.0
        assert any(alert.code == "ODOMETER_CHECK" for alert in output.risk_alerts)

    def test_low_mileage_with_dealership_service_suppresses_odometer_alert(self) -> None:
        output = self.engine.evaluate(
            _base_input(
                mileage_km=12_000,
                history=VehicleHistoryInput(dealership_service=True),
            )
        )

        assert not any(alert.code == "ODOMETER_CHECK" for alert in output.risk_alerts)

    def test_high_mileage_penalizes_up_to_18_percent(self) -> None:
        # 6 anos, 300.000 km -> 50.000 km/ano -> satura em -18%
        output = self.engine.evaluate(_base_input(mileage_km=300_000))

        mileage_item = next(item for item in output.waterfall if item.code == "MILEAGE")
        assert mileage_item.impact_percent == -18.0
        assert any(alert.code == "HIGH_MILEAGE_USAGE" for alert in output.risk_alerts)

    @pytest.mark.parametrize(
        ("condition", "expected_pct"),
        [
            (ConditionEnum.EXCELENTE, 4.0),
            (ConditionEnum.REGULAR, -7.0),
            (ConditionEnum.PRECISA_REPAROS, -15.0),
        ],
    )
    def test_condition_adjustments(self, condition: ConditionEnum, expected_pct: float) -> None:
        output = self.engine.evaluate(_base_input(condition=condition))
        item = next(entry for entry in output.waterfall if entry.code == "CONDITION")
        assert item.impact_percent == expected_pct
        if condition == ConditionEnum.PRECISA_REPAROS:
            assert any(alert.code == "REPAIRS_NEEDED" for alert in output.risk_alerts)

    def test_documented_history_adds_5_5_percent(self) -> None:
        output = self.engine.evaluate(
            _base_input(
                history=VehicleHistoryInput(
                    single_owner=True,
                    dealership_service=True,
                    has_manual_spare_key=True,
                )
            )
        )
        history_item = next(entry for entry in output.waterfall if entry.code == "HISTORY")
        assert history_item.impact_percent == 5.5
        assert history_item.impact_brl == 5_500.0

    def test_inspection_approved_adds_bonus_and_has_no_warning(self) -> None:
        output = self.engine.evaluate(
            _base_input(inspection=InspectionInput(status=InspectionStatusEnum.APROVADO))
        )
        inspection_item = next(entry for entry in output.waterfall if entry.code == "INSPECTION")
        assert inspection_item.impact_percent == 1.5
        assert not any(alert.code == "NO_INSPECTION" for alert in output.risk_alerts)

    def test_inspection_with_flags_applies_penalties_and_alerts(self) -> None:
        output = self.engine.evaluate(
            _base_input(
                inspection=InspectionInput(
                    status=InspectionStatusEnum.APROVADO_COM_APONTAMENTOS,
                    flags=[InspectionFlagEnum.RETOQUE_PINTURA, InspectionFlagEnum.LEILAO],
                )
            )
        )
        inspection_item = next(entry for entry in output.waterfall if entry.code == "INSPECTION")
        assert inspection_item.impact_percent == -23.0
        alert_codes = {alert.code for alert in output.risk_alerts}
        assert {"REPAINT_CHECK", "AUCTION_HISTORY"}.issubset(alert_codes)
        # Alertas críticos devem aparecer ordenados antes de info
        assert output.risk_alerts[0].severity == AlertSeverityEnum.CRITICAL

    def test_inspection_reproved_enforces_minimum_25_percent_penalty(self) -> None:
        output = self.engine.evaluate(
            _base_input(
                inspection=InspectionInput(
                    status=InspectionStatusEnum.REPROVADO,
                    flags=[InspectionFlagEnum.RETOQUE_PINTURA],
                )
            )
        )
        inspection_item = next(entry for entry in output.waterfall if entry.code == "INSPECTION")
        assert inspection_item.impact_percent == -25.0
        assert any(alert.code == "INSPECTION_FAILED" for alert in output.risk_alerts)

    def test_global_upper_cap_at_plus_15_percent(self) -> None:
        # Soma bruta = +5% (km) +4% (excelente) +5.5% (histórico) +1.5% (laudo) +2% (AM) = +18%
        # O teto global deve limitar a +15%.
        output = self.engine.evaluate(
            _base_input(
                mileage_km=0,
                uf=UF.AM,
                condition=ConditionEnum.EXCELENTE,
                history=VehicleHistoryInput(
                    single_owner=True,
                    dealership_service=True,
                    has_manual_spare_key=True,
                ),
                inspection=InspectionInput(status=InspectionStatusEnum.APROVADO),
            )
        )
        assert output.fair_price.ideal_brl == 115_000.0
        assert any(item.code == "GLOBAL_CAP" for item in output.waterfall)

    def test_global_lower_cap_at_minus_55_percent(self) -> None:
        # Soma bruta ultrapassa -55% com km extrema, precisa reparos e flags críticas.
        output = self.engine.evaluate(
            _base_input(
                mileage_km=400_000,
                uf=UF.SP,
                condition=ConditionEnum.PRECISA_REPAROS,
                inspection=InspectionInput(
                    status=InspectionStatusEnum.REPROVADO,
                    flags=[
                        InspectionFlagEnum.SINISTRO,
                        InspectionFlagEnum.LEILAO,
                        InspectionFlagEnum.ESTRUTURAL,
                        InspectionFlagEnum.ADULTERACAO_KM,
                    ],
                ),
            )
        )
        assert output.fair_price.ideal_brl == 45_000.0
        assert any(item.code == "GLOBAL_CAP" for item in output.waterfall)

    def test_motorcycle_mileage_reference_and_odometer_alert(self) -> None:
        # Moto 2022 em 2026 = 4 anos; referência 9.000 km/ano -> esperado ~36.000 km.
        # 36.000 km (9.000 km/ano) está na faixa neutra 5.000..12.000 km/ano -> 0%.
        neutral_moto = self.engine.evaluate(
            _base_input(
                vehicle_type=VehicleType.MOTORCYCLES,
                fipe_price_brl=39_500.0,
                model_year=2022,
                mileage_km=36_000,
            )
        )
        mileage_item = next(item for item in neutral_moto.waterfall if item.code == "MILEAGE")
        assert mileage_item.impact_percent == 0.0
        assert "36.000 km" in mileage_item.explanation

        # Moto 2024 em 2026 (2 anos) com 2.000 km (1.000 km/ano < 1.500) sem revisões -> alerta
        low_km_moto = self.engine.evaluate(
            _base_input(
                vehicle_type=VehicleType.MOTORCYCLES,
                fipe_price_brl=25_000.0,
                model_year=2024,
                mileage_km=2_000,
                inspection=InspectionInput(
                    status=InspectionStatusEnum.APROVADO_COM_APONTAMENTOS,
                    flags=[InspectionFlagEnum.ESTRUTURAL],
                ),
            )
        )
        odometer_alert = next(
            alert for alert in low_km_moto.risk_alerts if alert.code == "ODOMETER_CHECK"
        )
        assert "manoplas" in odometer_alert.message
        structural_alert = next(
            alert for alert in low_km_moto.risk_alerts if alert.code == "STRUCTURAL_DAMAGE"
        )
        assert "chassi" in structural_alert.title
