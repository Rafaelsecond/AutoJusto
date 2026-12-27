"""Geração segura de links pré-filtrados para conferência em portais de anúncios reais."""

import re
import unicodedata
from urllib.parse import quote_plus

from app.schemas.common import VehicleType
from app.schemas.evaluation import MarketLink

_BRAND_ALIASES: dict[str, str] = {
    "vw - volkswagen": "Volkswagen",
    "gm - chevrolet": "Chevrolet",
    "caoa chery": "Caoa Chery",
    "caoa chery/chery": "Caoa Chery",
    "mercedes-benz": "Mercedes-Benz",
    "land rover": "Land Rover",
    "harley-davidson": "Harley-Davidson",
    "royal enfield": "Royal Enfield",
}


def _normalize_brand(brand: str) -> str:
    cleaned = " ".join(brand.strip().split())
    return _BRAND_ALIASES.get(cleaned.lower(), cleaned)


def _extract_short_model(model: str) -> str:
    """Extrai o nome principal do modelo (primeiras 2 palavras) para buscas mais amplas."""
    tokens = [token for token in model.strip().split() if token]
    if not tokens:
        return ""
    return " ".join(tokens[:2])


def _slugify(value: str) -> str:
    """Converte texto para slug ASCII seguro em paths de URL."""
    normalized = unicodedata.normalize("NFKD", value)
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text).strip("-")
    return slug or "veiculo"


def build_market_links(
    brand: str,
    model: str,
    model_year: int,
    vehicle_type: VehicleType = VehicleType.CARS,
) -> list[MarketLink]:
    """Monta URLs sanitizadas com quote_plus para portais reais de carros ou motos."""
    clean_brand = _normalize_brand(brand)
    short_model = _extract_short_model(model)
    first_model_token = short_model.split()[0] if short_model else "veiculo"

    brand_slug = _slugify(clean_brand)
    model_slug = _slugify(first_model_token)
    query_full = quote_plus(f"{clean_brand} {short_model} {model_year}".strip())
    query_model = quote_plus(f"{short_model} {model_year}".strip())
    ml_slug = _slugify(f"{clean_brand} {short_model} {model_year}")

    if vehicle_type == VehicleType.MOTORCYCLES:
        return [
            MarketLink(
                portal="Webmotors",
                url=(
                    f"https://www.webmotors.com.br/motos/estoque/"
                    f"{brand_slug}/{model_slug}?anomodelo={model_year}"
                ),
            ),
            MarketLink(
                portal="OLX",
                url=f"https://www.olx.com.br/autos-e-pecas/motos?q={query_full}",
            ),
            MarketLink(
                portal="Mercado Livre",
                url=f"https://lista.mercadolivre.com.br/veiculos/motos/{ml_slug}",
            ),
            MarketLink(
                portal="MOTO.com.br",
                url=f"https://www.moto.com.br/comprar?q={query_full}",
            ),
        ]

    return [
        MarketLink(
            portal="Webmotors",
            url=(
                f"https://www.webmotors.com.br/carros/estoque/"
                f"{brand_slug}/{model_slug}?anomodelo={model_year}"
            ),
        ),
        MarketLink(
            portal="OLX",
            url=(f"https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios?q={query_full}"),
        ),
        MarketLink(
            portal="Mercado Livre",
            url=(f"https://lista.mercadolivre.com.br/veiculos/carros-caminhonetes/{ml_slug}"),
        ),
        MarketLink(
            portal="iCarros",
            url=(f"https://www.icarros.com.br/ache/listaanuncios.jsp?bid=0&q={query_model}"),
        ),
    ]
