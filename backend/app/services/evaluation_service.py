"""Serviço de avaliação completa (Velocidade 1): FIPE + Pricing + Custos + Telemetria anônima."""

import json
import uuid

from sqlalchemy.orm import Session

from app.db.models import AnonymousEvaluation
from app.domain.costs import calculate_initial_costs
from app.domain.market_links import build_market_links
from app.domain.pricing import HeuristicPricingEngine, PricingInput, PricingStrategy
from app.schemas.evaluation import (
    EvaluationRequest,
    EvaluationResponse,
    FipeSummary,
)
from app.services.fipe_service import FipeService


class EvaluationService:
    """Coordena a avaliação síncrona instantânea e grava telemetria 100% anônima."""

    def __init__(
        self,
        *,
        db: Session,
        fipe_service: FipeService,
        pricing_engine: PricingStrategy | None = None,
    ) -> None:
        self.db = db
        self.fipe_service = fipe_service
        self.pricing_engine: PricingStrategy = pricing_engine or HeuristicPricingEngine()

    async def evaluate(self, request: EvaluationRequest) -> EvaluationResponse:
        """Executa o fluxo completo da Velocidade 1 e persiste telemetria sem PII."""
        fipe_data = await self.fipe_service.get_price(
            request.brand_code,
            request.model_code,
            request.year_code,
            vehicle_type=request.vehicle_type,
        )

        pricing_output = self.pricing_engine.evaluate(
            PricingInput(
                fipe_price_brl=fipe_data.price_brl,
                model_year=fipe_data.vehicle.model_year,
                reference_month=fipe_data.vehicle.reference_month,
                mileage_km=request.mileage_km,
                uf=request.uf,
                condition=request.condition,
                history=request.history,
                inspection=request.inspection,
                asking_price_brl=request.asking_price_brl,
                vehicle_type=request.vehicle_type,
            )
        )

        initial_costs = calculate_initial_costs(
            fipe_data.price_brl,
            request.uf,
            vehicle_type=request.vehicle_type,
        )
        market_links = build_market_links(
            brand=fipe_data.vehicle.brand,
            model=fipe_data.vehicle.model,
            model_year=fipe_data.vehicle.model_year,
            vehicle_type=request.vehicle_type,
        )

        evaluation_id = str(uuid.uuid4())
        self._persist_anonymous_telemetry(
            evaluation_id=evaluation_id,
            request=request,
            fipe_price_brl=fipe_data.price_brl,
            fipe_code=fipe_data.vehicle.fipe_code,
            brand_name=fipe_data.vehicle.brand,
            model_name=fipe_data.vehicle.model,
            model_year=fipe_data.vehicle.model_year,
            fuel=fipe_data.vehicle.fuel,
            fair_min_brl=pricing_output.fair_price.min_brl,
            fair_ideal_brl=pricing_output.fair_price.ideal_brl,
            fair_max_brl=pricing_output.fair_price.max_brl,
            verdict=(
                pricing_output.opportunity.verdict.value
                if pricing_output.opportunity is not None
                else None
            ),
            engine_version=pricing_output.fair_price.engine_version,
        )

        return EvaluationResponse(
            evaluation_id=evaluation_id,
            vehicle=fipe_data.vehicle,
            fipe=FipeSummary(
                price_brl=fipe_data.price_brl,
                source=fipe_data.source,
                cached=fipe_data.cached,
                stale=fipe_data.stale,
                history=fipe_data.history,
                trend_percent=fipe_data.trend_percent,
            ),
            fair_price=pricing_output.fair_price,
            opportunity=pricing_output.opportunity,
            waterfall=pricing_output.waterfall,
            risk_alerts=pricing_output.risk_alerts,
            initial_costs=initial_costs,
            market_links=market_links,
        )

    def _persist_anonymous_telemetry(
        self,
        *,
        evaluation_id: str,
        request: EvaluationRequest,
        fipe_price_brl: float,
        fipe_code: str,
        brand_name: str,
        model_name: str,
        model_year: int,
        fuel: str,
        fair_min_brl: float,
        fair_ideal_brl: float,
        fair_max_brl: float,
        verdict: str | None,
        engine_version: str,
    ) -> None:
        record = AnonymousEvaluation(
            id=evaluation_id,
            vehicle_type=request.vehicle_type.value,
            fipe_code=fipe_code,
            brand_name=brand_name,
            model_name=model_name,
            model_year=model_year,
            fuel=fuel,
            uf=request.uf.value,
            fipe_price_brl=fipe_price_brl,
            asking_price_brl=request.asking_price_brl,
            mileage_km=request.mileage_km,
            condition=request.condition.value,
            inspection_status=request.inspection.status.value,
            inspection_flags_json=json.dumps([flag.value for flag in request.inspection.flags]),
            fair_min_brl=fair_min_brl,
            fair_ideal_brl=fair_ideal_brl,
            fair_max_brl=fair_max_brl,
            verdict=verdict,
            engine_version=engine_version,
        )
        self.db.add(record)
        self.db.commit()
