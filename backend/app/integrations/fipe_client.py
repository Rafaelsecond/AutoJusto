"""Cliente assíncrono para Tabela FIPE (Parallelum v2 primária + BrasilAPI fallback)."""

import logging
import re
from dataclasses import dataclass
from datetime import date
from typing import Any

import httpx

from app.core.exceptions import FipeUnavailableError, InvalidRequestError, VehicleNotFoundError
from app.schemas.common import VehicleType
from app.schemas.fipe import FipeCatalogItem, FipeHistoryPoint, FipeVehicleInfo

logger = logging.getLogger("autojusto.fipe_client")

_PRICE_CLEAN_RE = re.compile(r"[^\d,.]")
_CATALOG_CODE_RE = re.compile(r"^[A-Za-z0-9_-]{1,20}$")
_FIPE_CODE_RE = re.compile(r"^\d{6}-\d$")

_BRASILAPI_VEHICLE_TYPE: dict[VehicleType, str] = {
    VehicleType.CARS: "carros",
    VehicleType.MOTORCYCLES: "motos",
}

# Mapeamento oficial do campo 'tipoVeiculo' da BrasilAPI (1=carro, 2=moto, 3=caminhão).
_BRASILAPI_TIPO_VEICULO: dict[VehicleType, int] = {
    VehicleType.CARS: 1,
    VehicleType.MOTORCYCLES: 2,
}

# Na Tabela FIPE, veículos 0 km utilizam o ano sentinela 32000.
FIPE_ZERO_KM_YEAR = 32000


def normalize_fipe_model_year(raw_year: int) -> int:
    """Normaliza o ano sentinela 32000 (0 km na Tabela FIPE) para o ano corrente."""
    if raw_year == FIPE_ZERO_KM_YEAR:
        return date.today().year
    return raw_year


def _validate_catalog_code(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not _CATALOG_CODE_RE.match(cleaned):
        raise InvalidRequestError(f"Código FIPE inválido para '{field_name}'.")
    return cleaned


def _validate_fipe_code(value: str) -> str:
    cleaned = value.strip()
    if not _FIPE_CODE_RE.match(cleaned):
        raise InvalidRequestError("Código FIPE inválido (esperado formato 000000-0).")
    return cleaned


def parse_brl_price(raw_price: str | int | float) -> float:
    """Converte strings monetárias brasileiras ('R$ 76.450,00') em float com segurança."""
    if isinstance(raw_price, (int, float)):
        value = float(raw_price)
        if value <= 0:
            raise ValueError("Preço FIPE numérico deve ser positivo.")
        return round(value, 2)

    raw_str = str(raw_price).strip()
    if "-" in raw_str:
        raise ValueError(f"Preço FIPE negativo não permitido: {raw_price!r}")

    cleaned = _PRICE_CLEAN_RE.sub("", raw_str)
    if not cleaned:
        raise ValueError(f"Preço FIPE inválido: {raw_price!r}")

    normalized = cleaned.replace(".", "").replace(",", ".") if "," in cleaned else cleaned

    value = float(normalized)
    if value <= 0:
        raise ValueError(f"Preço FIPE não positivo: {raw_price!r}")
    return round(value, 2)


_PT_BR_MONTHS: dict[str, int] = {
    "janeiro": 1,
    "fevereiro": 2,
    "marco": 3,
    "março": 3,
    "abril": 4,
    "maio": 5,
    "junho": 6,
    "julho": 7,
    "agosto": 8,
    "setembro": 9,
    "outubro": 10,
    "novembro": 11,
    "dezembro": 12,
}


def _parse_ptbr_month_sort_key(month_label: str) -> tuple[int, int] | None:
    """Converte rótulos como 'outubro de 2026' em (2026, 10) para ordenação cronológica."""
    cleaned = month_label.strip().lower()
    match = re.search(r"([a-zç]+)\s+de\s+(\d{4})", cleaned)
    if not match:
        return None
    month_num = _PT_BR_MONTHS.get(match.group(1))
    if month_num is None:
        return None
    return (int(match.group(2)), month_num)


def _compute_trend_percent(history: list[FipeHistoryPoint]) -> float | None:
    """Calcula a variação percentual entre o ponto mais antigo e o mais recente da série."""
    if len(history) < 2:
        return None
    first_price = history[0].price_brl
    last_price = history[-1].price_brl
    if first_price <= 0:
        return None
    return round(((last_price - first_price) / first_price) * 100.0, 2)


def _extract_year_from_code(year_code: str) -> int | None:
    """Extrai o ano numérico de códigos FIPE no formato '2020-5' (normalizando 32000)."""
    prefix = year_code.split("-", 1)[0].strip()
    if prefix.isdigit():
        return normalize_fipe_model_year(int(prefix))
    return None


def format_fipe_year_label(name: str, code: str = "") -> str:
    """Traduz o código oficial FIPE '32000' (Zero KM) para rótulo legível '0 km (Novo) · ...'."""
    cleaned = name.strip()
    if code.strip().startswith("32000-") or re.match(r"^32000\b", cleaned):
        fuel_part = re.sub(r"^32000\b[\s\-·]*", "", cleaned).strip()
        return f"0 km (Novo) · {fuel_part}" if fuel_part else "0 km (Novo)"
    return cleaned


@dataclass(frozen=True)
class FipeCatalogFetchResult:
    """Resultado bruto de consulta de catálogo (marcas, modelos ou anos)."""

    source: str
    items: list[FipeCatalogItem]


@dataclass(frozen=True)
class FipePriceFetchResult:
    """Resultado bruto de cotação FIPE com histórico e tendência."""

    source: str
    vehicle: FipeVehicleInfo
    price_brl: float
    history: list[FipeHistoryPoint]
    trend_percent: float | None


class FipeClient:
    """Cliente HTTP assíncrono com timeout curto e fallback automático Parallelum -> BrasilAPI."""

    def __init__(
        self,
        *,
        parallelum_base_url: str = "https://fipe.parallelum.com.br/api/v2",
        brasilapi_base_url: str = "https://brasilapi.com.br/api/fipe",
        parallelum_token: str | None = None,
        timeout_seconds: float = 6.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.parallelum_base_url = parallelum_base_url.rstrip("/")
        self.brasilapi_base_url = brasilapi_base_url.rstrip("/")
        self.parallelum_token = parallelum_token.strip() if parallelum_token else None
        self.timeout_seconds = timeout_seconds
        self._transport = transport

    def _build_client(self, *, use_parallelum_headers: bool = False) -> httpx.AsyncClient:
        headers = {"Accept": "application/json", "User-Agent": "AutoJusto-API/1.0"}
        if use_parallelum_headers and self.parallelum_token:
            headers["X-Subscription-Token"] = self.parallelum_token
        return httpx.AsyncClient(
            timeout=httpx.Timeout(self.timeout_seconds),
            headers=headers,
            transport=self._transport,
            follow_redirects=False,
        )

    async def _request_json(self, url: str, *, use_parallelum_headers: bool = False) -> Any:
        async with self._build_client(use_parallelum_headers=use_parallelum_headers) as client:
            response = await client.get(url)
        if response.status_code == 404:
            raise VehicleNotFoundError()
        response.raise_for_status()
        return response.json()

    async def fetch_brands(
        self,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipeCatalogFetchResult:
        """Lista marcas na Parallelum v2 com fallback automático para BrasilAPI."""
        primary_url = f"{self.parallelum_base_url}/{vehicle_type.value}/brands"
        try:
            payload = await self._request_json(primary_url, use_parallelum_headers=True)
            items = [
                FipeCatalogItem(
                    code=str(entry["code"]),
                    name=format_fipe_year_label(str(entry["name"]), str(entry["code"])),
                )
                for entry in payload
                if isinstance(entry, dict) and "code" in entry and "name" in entry
            ]
            if items:
                return FipeCatalogFetchResult(source="parallelum", items=items)
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            logger.warning(
                "Parallelum brands(%s) falhou (%s); tentando fallback BrasilAPI.",
                vehicle_type.value,
                type(exc).__name__,
            )

        brasil_type = _BRASILAPI_VEHICLE_TYPE[vehicle_type]
        fallback_url = f"{self.brasilapi_base_url}/marcas/v1/{brasil_type}"
        try:
            payload = await self._request_json(fallback_url)
            items = [
                FipeCatalogItem(code=str(entry["valor"]), name=str(entry["nome"]))
                for entry in payload
                if isinstance(entry, dict) and "valor" in entry and "nome" in entry
            ]
            if items:
                return FipeCatalogFetchResult(source="brasilapi", items=items)
        except VehicleNotFoundError:
            raise
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            logger.warning(
                "BrasilAPI brands(%s) também falhou (%s).", brasil_type, type(exc).__name__
            )

        raise FipeUnavailableError()

    async def fetch_models(
        self,
        brand_code: str,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipeCatalogFetchResult:
        """Lista modelos de uma marca na Parallelum v2 (sem códigos sintéticos incompatíveis)."""
        safe_brand = _validate_catalog_code(brand_code, "brand_code")
        primary_url = f"{self.parallelum_base_url}/{vehicle_type.value}/brands/{safe_brand}/models"
        try:
            payload = await self._request_json(primary_url, use_parallelum_headers=True)
            raw_items = payload.get("models", payload) if isinstance(payload, dict) else payload
            items = [
                FipeCatalogItem(code=str(entry["code"]), name=str(entry["name"]))
                for entry in raw_items
                if isinstance(entry, dict) and "code" in entry and "name" in entry
            ]
            return FipeCatalogFetchResult(source="parallelum", items=items)
        except VehicleNotFoundError:
            raise
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            # BrasilAPI não retorna model_code compatível com fetch_years da Parallelum;
            # deixa o FipeService aplicar stale-while-error ou retornar 503 limpo.
            logger.warning(
                "Parallelum models(%s/%s) falhou (%s).",
                vehicle_type.value,
                safe_brand,
                type(exc).__name__,
            )
            raise FipeUnavailableError() from exc

    async def fetch_years(
        self,
        brand_code: str,
        model_code: str,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> FipeCatalogFetchResult:
        """Lista anos/combustíveis disponíveis de um modelo na Parallelum v2."""
        safe_brand = _validate_catalog_code(brand_code, "brand_code")
        safe_model = _validate_catalog_code(model_code, "model_code")
        primary_url = (
            f"{self.parallelum_base_url}/{vehicle_type.value}/brands/{safe_brand}"
            f"/models/{safe_model}/years"
        )
        try:
            payload = await self._request_json(primary_url, use_parallelum_headers=True)
            items = [
                FipeCatalogItem(
                    code=str(entry["code"]),
                    name=format_fipe_year_label(str(entry["name"]), str(entry["code"])),
                )
                for entry in payload
                if isinstance(entry, dict) and "code" in entry and "name" in entry
            ]
            return FipeCatalogFetchResult(source="parallelum", items=items)
        except VehicleNotFoundError:
            raise
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            logger.warning(
                "Parallelum years(%s/%s/%s) falhou (%s).",
                vehicle_type.value,
                safe_brand,
                safe_model,
                type(exc).__name__,
            )
            raise FipeUnavailableError() from exc

    async def fetch_price(
        self,
        brand_code: str,
        model_code: str,
        year_code: str,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
        known_fipe_code: str | None = None,
    ) -> FipePriceFetchResult:
        """Consulta cotação FIPE na Parallelum v2 e recorre à BrasilAPI quando possível."""
        safe_brand = _validate_catalog_code(brand_code, "brand_code")
        safe_model = _validate_catalog_code(model_code, "model_code")
        safe_year = _validate_catalog_code(year_code, "year_code")

        primary_url = (
            f"{self.parallelum_base_url}/{vehicle_type.value}/brands/{safe_brand}"
            f"/models/{safe_model}/years/{safe_year}"
        )
        try:
            payload = await self._request_json(primary_url, use_parallelum_headers=True)
            fipe_code = _validate_fipe_code(str(payload["codeFipe"]))
            price_brl = parse_brl_price(payload["price"])
            reference_month = str(payload.get("referenceMonth", "")).strip() or "atual"
            model_year = normalize_fipe_model_year(int(payload["modelYear"]))
            vehicle = FipeVehicleInfo(
                fipe_code=fipe_code,
                brand=str(payload["brand"]).strip(),
                model=str(payload["model"]).strip(),
                model_year=model_year,
                fuel=str(payload.get("fuel", "Flex")).strip(),
                reference_month=reference_month,
                vehicle_type=vehicle_type,
            )
            history = await self.fetch_history(
                fipe_code,
                safe_year,
                vehicle_type=vehicle_type,
            )
            if not history:
                history = [FipeHistoryPoint(month=reference_month, price_brl=price_brl)]
            trend_percent = _compute_trend_percent(history)
            return FipePriceFetchResult(
                source="parallelum",
                vehicle=vehicle,
                price_brl=price_brl,
                history=history,
                trend_percent=trend_percent,
            )
        except VehicleNotFoundError:
            raise
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            logger.warning(
                "Parallelum price(%s/%s/%s/%s) falhou (%s).",
                vehicle_type.value,
                safe_brand,
                safe_model,
                safe_year,
                type(exc).__name__,
            )

        if known_fipe_code:
            return await self.fetch_price_by_fipe_code(
                known_fipe_code,
                target_year=_extract_year_from_code(safe_year),
                vehicle_type=vehicle_type,
                skip_parallelum=True,
            )

        raise FipeUnavailableError()

    async def fetch_price_by_fipe_code(
        self,
        fipe_code: str,
        *,
        target_year: int | None = None,
        vehicle_type: VehicleType = VehicleType.CARS,
        skip_parallelum: bool = False,
    ) -> FipePriceFetchResult:
        """Consulta por código FIPE: Parallelum v2 como primária e BrasilAPI como plano B."""
        safe_fipe_code = _validate_fipe_code(fipe_code)

        if not skip_parallelum:
            try:
                return await self._fetch_parallelum_price_by_fipe_code(
                    safe_fipe_code,
                    target_year=target_year,
                    vehicle_type=vehicle_type,
                )
            except VehicleNotFoundError:
                raise
            except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
                logger.warning(
                    "Parallelum price_by_fipe_code(%s/%s) falhou (%s); tentando BrasilAPI.",
                    vehicle_type.value,
                    safe_fipe_code,
                    type(exc).__name__,
                )

        return await self._fetch_brasilapi_price_by_fipe_code(
            safe_fipe_code,
            target_year=target_year,
            vehicle_type=vehicle_type,
        )

    async def _fetch_parallelum_price_by_fipe_code(
        self,
        safe_fipe_code: str,
        *,
        target_year: int | None,
        vehicle_type: VehicleType,
    ) -> FipePriceFetchResult:
        """Consulta direta na Parallelum v2 via /{vehicle_type}/{fipe_code}/years/{year_code}."""
        years_url = f"{self.parallelum_base_url}/{vehicle_type.value}/{safe_fipe_code}/years"
        years_payload = await self._request_json(years_url, use_parallelum_headers=True)
        if not isinstance(years_payload, list) or not years_payload:
            raise VehicleNotFoundError()

        selected_year_code: str | None = None
        if target_year is not None:
            normalized_target = normalize_fipe_model_year(target_year)
            for entry in years_payload:
                if not isinstance(entry, dict) or not entry.get("code"):
                    continue
                code_str = str(entry["code"]).strip()
                extracted = _extract_year_from_code(code_str)
                if (
                    extracted is not None
                    and normalize_fipe_model_year(extracted) == normalized_target
                ):
                    selected_year_code = code_str
                    break
            if selected_year_code is None:
                raise VehicleNotFoundError()
        else:
            first_valid = next(
                (
                    str(e["code"]).strip()
                    for e in years_payload
                    if isinstance(e, dict) and e.get("code")
                ),
                None,
            )
            if first_valid is None:
                raise VehicleNotFoundError()
            selected_year_code = first_valid

        safe_year_code = _validate_catalog_code(selected_year_code, "year_code")
        price_url = (
            f"{self.parallelum_base_url}/{vehicle_type.value}"
            f"/{safe_fipe_code}/years/{safe_year_code}"
        )
        payload = await self._request_json(price_url, use_parallelum_headers=True)
        if not isinstance(payload, dict):
            raise ValueError("Resposta inválida da Parallelum v2 para preço por código FIPE.")

        raw_vehicle_type = payload.get("vehicleType")
        if raw_vehicle_type is not None and (
            int(raw_vehicle_type) != _BRASILAPI_TIPO_VEICULO[vehicle_type]
        ):
            raise VehicleNotFoundError()

        price_brl = parse_brl_price(payload["price"])
        reference_month = str(payload.get("referenceMonth", "")).strip() or "atual"
        model_year = normalize_fipe_model_year(int(payload["modelYear"]))
        vehicle = FipeVehicleInfo(
            fipe_code=str(payload.get("codeFipe", safe_fipe_code)).strip(),
            brand=str(payload["brand"]).strip(),
            model=str(payload["model"]).strip(),
            model_year=model_year,
            fuel=str(payload.get("fuel", "Flex")).strip(),
            reference_month=reference_month,
            vehicle_type=vehicle_type,
        )
        history = [FipeHistoryPoint(month=reference_month, price_brl=price_brl)]
        return FipePriceFetchResult(
            source="parallelum",
            vehicle=vehicle,
            price_brl=price_brl,
            history=history,
            trend_percent=None,
        )

    async def _fetch_brasilapi_price_by_fipe_code(
        self,
        safe_fipe_code: str,
        *,
        target_year: int | None,
        vehicle_type: VehicleType,
    ) -> FipePriceFetchResult:
        """Fallback oficial BrasilAPI pelo código FIPE (com normalização de 0 km 32000)."""
        fallback_url = f"{self.brasilapi_base_url}/preco/v1/{safe_fipe_code}"
        try:
            payload = await self._request_json(fallback_url)
            if not isinstance(payload, list) or not payload:
                raise VehicleNotFoundError()

            selected: dict[str, Any] | None = None
            if target_year is not None:
                normalized_target = normalize_fipe_model_year(target_year)
                for entry in payload:
                    if not isinstance(entry, dict) or "anoModelo" not in entry:
                        continue
                    entry_year = normalize_fipe_model_year(int(entry["anoModelo"]))
                    if entry_year == normalized_target:
                        selected = entry
                        break
                if selected is None:
                    raise VehicleNotFoundError()
            else:
                selected = payload[0]

            # Valida o tipo oficial retornado pela BrasilAPI para evitar cruzamento carro/moto.
            raw_tipo_veiculo = selected.get("tipoVeiculo")
            if raw_tipo_veiculo is not None and (
                int(raw_tipo_veiculo) != _BRASILAPI_TIPO_VEICULO[vehicle_type]
            ):
                raise VehicleNotFoundError()

            price_brl = parse_brl_price(selected["valor"])
            reference_month = str(selected.get("mesReferencia", "")).strip() or "atual"
            model_year = normalize_fipe_model_year(int(selected["anoModelo"]))
            vehicle = FipeVehicleInfo(
                fipe_code=str(selected.get("codigoFipe", safe_fipe_code)).strip(),
                brand=str(selected["marca"]).strip(),
                model=str(selected["modelo"]).strip(),
                model_year=model_year,
                fuel=str(selected.get("combustivel", "Flex")).strip(),
                reference_month=reference_month,
                vehicle_type=vehicle_type,
            )
            history = [FipeHistoryPoint(month=reference_month, price_brl=price_brl)]
            return FipePriceFetchResult(
                source="brasilapi",
                vehicle=vehicle,
                price_brl=price_brl,
                history=history,
                trend_percent=None,
            )
        except VehicleNotFoundError:
            raise
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            logger.warning("BrasilAPI price(%s) falhou (%s).", safe_fipe_code, type(exc).__name__)
            raise FipeUnavailableError() from exc

    async def fetch_history(
        self,
        fipe_code: str,
        year_code: str,
        *,
        vehicle_type: VehicleType = VehicleType.CARS,
    ) -> list[FipeHistoryPoint]:
        """Busca série histórica recente (melhor esforço; não falha a cotação principal)."""
        safe_fipe = _validate_fipe_code(fipe_code)
        safe_year = _validate_catalog_code(year_code, "year_code")
        history_url = (
            f"{self.parallelum_base_url}/{vehicle_type.value}/{safe_fipe}/years/{safe_year}/history"
        )
        try:
            payload = await self._request_json(history_url, use_parallelum_headers=True)
        except (VehicleNotFoundError, httpx.HTTPError, ValueError):
            return []

        raw_points = (
            payload.get("priceHistory", [])
            if isinstance(payload, dict)
            else (payload if isinstance(payload, list) else [])
        )
        parsed_entries: list[tuple[tuple[int, int, int], FipeHistoryPoint]] = []
        for idx, entry in enumerate(raw_points):
            if not isinstance(entry, dict):
                continue
            raw_month = entry.get("month") or entry.get("reference")
            raw_price = entry.get("price")
            if not raw_month or not raw_price:
                continue
            try:
                month_str = str(raw_month).strip()
                point = FipeHistoryPoint(
                    month=month_str,
                    price_brl=parse_brl_price(raw_price),
                )
            except ValueError:
                continue

            raw_ref = str(entry.get("reference", "")).strip()
            month_key = _parse_ptbr_month_sort_key(month_str)
            if raw_ref.isdigit():
                sort_key = (0, int(raw_ref), idx)
            elif month_key is not None:
                sort_key = (1, month_key[0] * 100 + month_key[1], idx)
            else:
                sort_key = (2, idx, idx)
            parsed_entries.append((sort_key, point))

        # Ordena sempre do mês mais antigo para o mais recente (ex.: out -> nov -> dez)
        parsed_entries.sort(key=lambda item: item[0])
        return [point for _, point in parsed_entries[-6:]]
