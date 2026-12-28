"""Serviço do Dossiê Inteligente IA (Velocidade 2): validação FIPE + cache 30d + degradação."""

import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import FipeUnavailableError
from app.db.models import AiDossierCache
from app.domain.visual_links import enrich_dossier_visual_references
from app.integrations.gemini_client import GeminiDossierClient
from app.schemas.dossier import DossierContent, DossierRequest, DossierResponse
from app.services.fipe_service import FipeService

logger = logging.getLogger("autojusto.dossier_service")

READY_DISCLAIMER = (
    "Conteúdo gerado por Inteligência Artificial como apoio informativo. "
    "Confirme itens mecânicos e documentais com mecânico de confiança e laudo cautelar."
)

UNAVAILABLE_DISCLAIMER = (
    "O Dossiê Inteligente por IA está temporariamente indisponível. "
    "A avaliação numérica FIPE, custos e checklist seguem 100% disponíveis."
)


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


class DossierService:
    """Gerencia validação FIPE oficial, cache persistente de 30 dias e degradação graciosa."""

    def __init__(
        self,
        *,
        db: Session,
        fipe_service: FipeService,
        gemini_client: GeminiDossierClient,
        prompt_version: str = "v4",
        cache_ttl_days: int = 30,
    ) -> None:
        self.db = db
        self.fipe_service = fipe_service
        self.gemini_client = gemini_client
        self.prompt_version = prompt_version
        self.cache_ttl = timedelta(days=cache_ttl_days)

    def _find_cache_entry(
        self,
        *,
        fipe_code: str,
        model_year: int,
        fuel_key: str,
    ) -> AiDossierCache | None:
        stmt = select(AiDossierCache).where(
            AiDossierCache.fipe_code == fipe_code,
            AiDossierCache.model_year == model_year,
            AiDossierCache.fuel == fuel_key,
            AiDossierCache.prompt_version == self.prompt_version,
        )
        return self.db.scalar(stmt)

    async def get_or_generate(self, request: DossierRequest) -> DossierResponse:
        """Resolve veículo oficial FIPE, consulta cache (30d), gera via Gemini ou degrada."""
        # Nunca confia em brand/model/fuel do cliente para chave de cache ou prompt.
        # VehicleNotFoundError propaga (HTTP 404); FipeUnavailableError degrada graciosamente.
        try:
            official_vehicle = await self.fipe_service.resolve_official_vehicle(
                request.fipe_code,
                request.model_year,
                vehicle_type=request.vehicle_type,
            )
        except FipeUnavailableError:
            logger.warning(
                "FIPE indisponível ao validar veículo %s/%s para dossiê; degradando sem chamar IA.",
                request.fipe_code,
                request.model_year,
            )
            return self._unavailable_response()

        fuel_key = official_vehicle.fuel.strip().lower()
        now = datetime.now(UTC)

        cached_entry = self._find_cache_entry(
            fipe_code=official_vehicle.fipe_code,
            model_year=official_vehicle.model_year,
            fuel_key=fuel_key,
        )
        if cached_entry is not None and _ensure_utc(cached_entry.expires_at) > now:
            content = enrich_dossier_visual_references(
                DossierContent.model_validate_json(cached_entry.payload_json),
                brand=official_vehicle.brand,
                model=official_vehicle.model,
                model_year=official_vehicle.model_year,
                vehicle_type=official_vehicle.vehicle_type,
            )
            return DossierResponse(
                status="ready",
                cached=True,
                cached_until=_ensure_utc(cached_entry.expires_at),
                model_used=cached_entry.model_used,
                disclaimer=READY_DISCLAIMER,
                dossier=content,
            )

        if not self.gemini_client.is_configured:
            return self._unavailable_response()

        generated = await self.gemini_client.generate_dossier(official_vehicle)
        if generated is None:
            return self._unavailable_response()

        enriched = enrich_dossier_visual_references(
            generated,
            brand=official_vehicle.brand,
            model=official_vehicle.model,
            model_year=official_vehicle.model_year,
            vehicle_type=official_vehicle.vehicle_type,
        )

        model_used = getattr(self.gemini_client, "last_model_used", None) or (
            self.gemini_client.model_name
        )
        expires_at = now + self.cache_ttl
        payload_json = enriched.model_dump_json()

        if cached_entry is not None:
            cached_entry.model_used = model_used
            cached_entry.payload_json = payload_json
            cached_entry.created_at = now
            cached_entry.expires_at = expires_at
        else:
            self.db.add(
                AiDossierCache(
                    fipe_code=official_vehicle.fipe_code,
                    model_year=official_vehicle.model_year,
                    fuel=fuel_key,
                    prompt_version=self.prompt_version,
                    model_used=model_used,
                    payload_json=payload_json,
                    created_at=now,
                    expires_at=expires_at,
                )
            )
        self.db.commit()

        return DossierResponse(
            status="ready",
            cached=False,
            cached_until=expires_at,
            model_used=model_used,
            disclaimer=READY_DISCLAIMER,
            dossier=enriched,
        )

    @staticmethod
    def _unavailable_response() -> DossierResponse:
        return DossierResponse(
            status="unavailable",
            cached=False,
            cached_until=None,
            model_used=None,
            disclaimer=UNAVAILABLE_DISCLAIMER,
            dossier=None,
        )
