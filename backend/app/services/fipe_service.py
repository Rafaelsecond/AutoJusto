"""Serviço FIPE com read-through cache SQLite e resiliência stale-while-error."""

import json
import logging
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import FipeUnavailableError
from app.db.models import FipeCache
from app.integrations.fipe_client import FipeClient
from app.schemas.common import VehicleType
from app.schemas.fipe import (
    FipeCatalogItem,
    FipeCatalogResponse,
    FipeHistoryPoint,
    FipePriceResponse,
    FipeVehicleInfo,
)

logger = logging.getLogger("autojusto.fipe_service")


def _ensure_utc(dt: datetime) -> datetime:
    """Normaliza datetimes naive retornados pelo SQLite para UTC timezone-aware."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


class FipeService:
    """Orquestra consultas FIPE com cache em banco e fallback stale-while-error."""

    def __init__(
        self,
        *,
        db: Session,
        fipe_client: FipeClient,
        catalog_ttl_days: int = 7,
        price_ttl_hours: int = 24,
    ) -> None:
        self.db = db
        self.fipe_client = fipe_client
        self.catalog_ttl = timedelta(days=catalog_ttl_days)
        self.price_ttl = timedelta(hours=price_ttl_hours)

    @staticmethod
    def _official_cache_key(
        vehicle_type: VehicleType,
        fipe_code: str,
        model_year: int,
    ) -> str:
        """Chave indexada O(1) para metadados oficiais FIPE isolados por tipo de veículo."""
        return f"{vehicle_type.value}:official:{fipe_code}:{model_year}"

    def _get_cache_entry(self, cache_key: str) -> FipeCache | None:
        stmt = select(FipeCache).where(FipeCache.cache_key == cache_key)
        return self.db.scalar(stmt)

    def _upsert_cache(
        self,
        *,
        cache_key: str,
        source: str,
        payload: dict[str, Any],
        ttl: timedelta,
        reference_month: str | None = None,
        commit: bool = True,
    ) -> None:
        now = datetime.now(UTC)
        expires_at = now + ttl
        serialized = json.dumps(payload, ensure_ascii=False)

        existing = self._get_cache_entry(cache_key)
        if existing is not None:
            existing.source = source
            existing.reference_month = reference_month
            existing.payload_json = serialized
            existing.fetched_at = now
            existing.expires_at = expires_at
        else:
            self.db.add(
                FipeCache(
                    cache_key=cache_key,
                    source=source,
                    reference_month=reference_month,
                    payload_json=serialized,
                    fetched_at=now,
                    expires_at=expires_at,
                )
            )
        if commit:
            self.db.commit()

    @staticmethod
    def _is_fresh(entry: FipeCache) -> bool:
        return _ensure_utc(entry.expires_at) > datetime.now(UTC)

    @staticmethod
    def _catalog_from_cache(entry: FipeCache, *, stale: bool) -> FipeCatalogResponse:
        raw = json.loads(entry.payload_json)
        items = [FipeCatalogItem.model_validate(item) for item in raw.get("items", [])]
        return FipeCatalogResponse(
            source=entry.source,
            cached=True,
            stale=stale,
            items=items,
        )

    @staticmethod
    def _price_from_cache(entry: FipeCache, *, stale: bool) -> FipePriceResponse:
        raw = json.loads(entry.payload_json)
        return FipePriceResponse(
            source=entry.source,
            cached=True,
            stale=stale,
            vehicle=FipeVehicleInfo.model_validate(raw["vehicle"]),
            price_brl=float(raw["price_brl"]),
            history=[FipeHistoryPoint.model_validate(pt) for pt in raw.get("history", [])],
            trend_percent=raw.get("trend_percent"),
        )

    async def get_brands(
        self,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipeCatalogResponse:
        """Retorna todas as marcas (cache 7d + fallback + stale-while-error)."""
        cache_key = f"{vehicle_type.value}:brands"
        cached_entry = self._get_cache_entry(cache_key)
        if cached_entry is not None and self._is_fresh(cached_entry):
            return self._catalog_from_cache(cached_entry, stale=False)

        try:
            fetched = await self.fipe_client.fetch_brands(vehicle_type=vehicle_type)
        except FipeUnavailableError:
            if cached_entry is not None:
                logger.warning(
                    "Servindo cache stale para %s devido a indisponibilidade.",
                    cache_key,
                )
                return self._catalog_from_cache(cached_entry, stale=True)
            raise

        self._upsert_cache(
            cache_key=cache_key,
            source=fetched.source,
            payload={"items": [item.model_dump() for item in fetched.items]},
            ttl=self.catalog_ttl,
        )
        return FipeCatalogResponse(
            source=fetched.source,
            cached=False,
            stale=False,
            items=fetched.items,
        )

    async def get_models(
        self,
        brand_code: str,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipeCatalogResponse:
        """Retorna os modelos de uma marca (cache 7d + stale-while-error)."""
        cache_key = f"{vehicle_type.value}:models:{brand_code}"
        cached_entry = self._get_cache_entry(cache_key)
        if cached_entry is not None and self._is_fresh(cached_entry):
            return self._catalog_from_cache(cached_entry, stale=False)

        try:
            fetched = await self.fipe_client.fetch_models(
                brand_code,
                vehicle_type=vehicle_type,
            )
        except FipeUnavailableError:
            if cached_entry is not None:
                logger.warning(
                    "Servindo cache stale para %s devido a indisponibilidade.",
                    cache_key,
                )
                return self._catalog_from_cache(cached_entry, stale=True)
            raise

        self._upsert_cache(
            cache_key=cache_key,
            source=fetched.source,
            payload={"items": [item.model_dump() for item in fetched.items]},
            ttl=self.catalog_ttl,
        )
        return FipeCatalogResponse(
            source=fetched.source,
            cached=False,
            stale=False,
            items=fetched.items,
        )

    async def get_years(
        self,
        brand_code: str,
        model_code: str,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipeCatalogResponse:
        """Retorna anos/combustíveis de um modelo (cache 7d + stale-while-error)."""
        cache_key = f"{vehicle_type.value}:years:{brand_code}:{model_code}"
        cached_entry = self._get_cache_entry(cache_key)
        if cached_entry is not None and self._is_fresh(cached_entry):
            return self._catalog_from_cache(cached_entry, stale=False)

        try:
            fetched = await self.fipe_client.fetch_years(
                brand_code,
                model_code,
                vehicle_type=vehicle_type,
            )
        except FipeUnavailableError:
            if cached_entry is not None:
                logger.warning(
                    "Servindo cache stale para %s devido a indisponibilidade.",
                    cache_key,
                )
                return self._catalog_from_cache(cached_entry, stale=True)
            raise

        self._upsert_cache(
            cache_key=cache_key,
            source=fetched.source,
            payload={"items": [item.model_dump() for item in fetched.items]},
            ttl=self.catalog_ttl,
        )
        return FipeCatalogResponse(
            source=fetched.source,
            cached=False,
            stale=False,
            items=fetched.items,
        )

    @staticmethod
    def _has_consistent_history(price: FipePriceResponse) -> bool:
        """Invalida cache legado cujo histórico não inclui o mês de referência atual."""
        if len(price.history) < 2:
            return True
        ref_month = price.vehicle.reference_month.strip().lower()
        if not ref_month or ref_month == "atual":
            return True
        return any(pt.month.strip().lower() == ref_month for pt in price.history)

    async def get_price(
        self,
        brand_code: str,
        model_code: str,
        year_code: str,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipePriceResponse:
        """Retorna a cotação FIPE detalhada (cache 24h + fallback BrasilAPI + stale-while-error)."""
        cache_key = f"{vehicle_type.value}:price:{brand_code}:{model_code}:{year_code}"
        cached_entry = self._get_cache_entry(cache_key)
        if cached_entry is not None and self._is_fresh(cached_entry):
            cached_price = self._price_from_cache(cached_entry, stale=False)
            if self._has_consistent_history(cached_price):
                return cached_price

        known_fipe_code: str | None = None
        if cached_entry is not None:
            try:
                known_fipe_code = json.loads(cached_entry.payload_json)["vehicle"]["fipe_code"]
            except (ValueError, KeyError, TypeError):
                known_fipe_code = None

        try:
            fetched = await self.fipe_client.fetch_price(
                brand_code,
                model_code,
                year_code,
                vehicle_type=vehicle_type,
                known_fipe_code=known_fipe_code,
            )
        except FipeUnavailableError:
            if cached_entry is not None:
                logger.warning(
                    "Servindo cache stale para %s devido a indisponibilidade.",
                    cache_key,
                )
                return self._price_from_cache(cached_entry, stale=True)
            raise

        vehicle_payload = fetched.vehicle.model_dump()
        payload = {
            "vehicle": vehicle_payload,
            "price_brl": fetched.price_brl,
            "history": [point.model_dump() for point in fetched.history],
            "trend_percent": fetched.trend_percent,
        }
        # Grava em transação única tanto a cotação quanto o índice oficial O(1) usado pelo Dossiê.
        self._upsert_cache(
            cache_key=cache_key,
            source=fetched.source,
            payload=payload,
            ttl=self.price_ttl,
            reference_month=fetched.vehicle.reference_month,
            commit=False,
        )
        self._upsert_cache(
            cache_key=self._official_cache_key(
                vehicle_type,
                fetched.vehicle.fipe_code,
                fetched.vehicle.model_year,
            ),
            source=fetched.source,
            payload=vehicle_payload,
            ttl=self.price_ttl,
            reference_month=fetched.vehicle.reference_month,
            commit=True,
        )
        return FipePriceResponse(
            source=fetched.source,
            cached=False,
            stale=False,
            vehicle=fetched.vehicle,
            price_brl=fetched.price_brl,
            history=fetched.history,
            trend_percent=fetched.trend_percent,
        )

    async def resolve_official_vehicle(
        self,
        fipe_code: str,
        model_year: int,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipeVehicleInfo:
        """Resolve metadados oficiais FIPE no servidor (anti-cache-poisoning e anti-injection)."""
        official_cache_key = self._official_cache_key(vehicle_type, fipe_code, model_year)
        official_entry = self._get_cache_entry(official_cache_key)
        if official_entry is not None and self._is_fresh(official_entry):
            return FipeVehicleInfo.model_validate(json.loads(official_entry.payload_json))

        # Fallback compatível para caches antigos sem a chave indexada 'official' gravada.
        cached_from_price = self._find_vehicle_in_price_cache(
            fipe_code,
            model_year,
            vehicle_type=vehicle_type,
        )
        if cached_from_price is not None:
            self._upsert_cache(
                cache_key=official_cache_key,
                source="cache-backfill",
                payload=cached_from_price.model_dump(),
                ttl=self.price_ttl,
                reference_month=cached_from_price.reference_month,
            )
            return cached_from_price

        try:
            fetched = await self.fipe_client.fetch_price_by_fipe_code(
                fipe_code,
                target_year=model_year,
                vehicle_type=vehicle_type,
            )
        except FipeUnavailableError:
            if official_entry is not None:
                logger.warning(
                    "Servindo veículo oficial stale para %s devido a indisponibilidade.",
                    official_cache_key,
                )
                return FipeVehicleInfo.model_validate(json.loads(official_entry.payload_json))
            raise

        self._upsert_cache(
            cache_key=official_cache_key,
            source=fetched.source,
            payload=fetched.vehicle.model_dump(),
            ttl=self.price_ttl,
            reference_month=fetched.vehicle.reference_month,
        )
        return fetched.vehicle

    def _find_vehicle_in_price_cache(
        self,
        fipe_code: str,
        model_year: int,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipeVehicleInfo | None:
        """Busca metadados oficiais já cacheados nas entradas '{vehicle_type}:price:*'."""
        stmt = (
            select(FipeCache)
            .where(FipeCache.cache_key.like(f"{vehicle_type.value}:price:%"))
            .order_by(FipeCache.fetched_at.desc())
        )
        for entry in self.db.scalars(stmt):
            try:
                raw_vehicle = json.loads(entry.payload_json).get("vehicle")
                if not isinstance(raw_vehicle, dict):
                    continue
                if (
                    raw_vehicle.get("fipe_code") == fipe_code
                    and int(raw_vehicle.get("model_year", 0)) == model_year
                ):
                    return FipeVehicleInfo.model_validate(raw_vehicle)
            except (ValueError, TypeError):
                continue
        return None
