"""Geração determinística e segura de links visuais (YouTube e Google Imagens)."""

import re
from urllib.parse import quote_plus

from app.domain.market_links import _normalize_brand
from app.schemas.common import VehicleType
from app.schemas.dossier import ChronicIssue, DossierContent

MAX_VISUAL_QUERY_LENGTH = 140
MIN_VISUAL_QUERY_LENGTH = 6

_CONTROL_CHARS_RE = re.compile(r"[\r\n\t\x00-\x1f\x7f]+")


def sanitize_visual_search_query(raw_query: str) -> str:
    """Remove caracteres de controle, normaliza espaços e limita o tamanho da busca."""
    without_control = _CONTROL_CHARS_RE.sub(" ", raw_query)
    normalized = " ".join(without_control.strip().split())
    if len(normalized) <= MAX_VISUAL_QUERY_LENGTH:
        return normalized
    # Evita cortar no meio de uma palavra quando possível.
    truncated = normalized[:MAX_VISUAL_QUERY_LENGTH].rsplit(" ", 1)[0].strip()
    return truncated or normalized[:MAX_VISUAL_QUERY_LENGTH]


def build_fallback_visual_query(
    *,
    brand: str,
    model: str,
    model_year: int,
    component: str,
    vehicle_type: VehicleType = VehicleType.CARS,
) -> str:
    """Monta consulta de fallback clara em pt-BR caso a IA não forneça termo suficiente."""
    clean_brand = _normalize_brand(brand)
    short_model = " ".join(model.strip().split()[:3])
    prefix = "moto " if vehicle_type == VehicleType.MOTORCYCLES else ""
    raw = f"{prefix}{clean_brand} {short_model} {model_year} {component} como verificar"
    return sanitize_visual_search_query(raw)


def build_visual_reference_urls(query: str) -> tuple[str, str]:
    """Constrói URLs seguras para busca no YouTube e Google Imagens via quote_plus."""
    clean_query = sanitize_visual_search_query(query)
    if not clean_query:
        raise ValueError("A consulta de busca visual não pode ser vazia.")
    encoded = quote_plus(clean_query)
    video_search_url = f"https://www.youtube.com/results?search_query={encoded}"
    image_search_url = f"https://www.google.com/search?tbm=isch&q={encoded}"
    return video_search_url, image_search_url


def enrich_dossier_visual_references(
    dossier: DossierContent,
    *,
    brand: str,
    model: str,
    model_year: int,
    vehicle_type: VehicleType = VehicleType.CARS,
) -> DossierContent:
    """Garante query sanitizada e URLs determinísticas do servidor em cada ponto crônico."""
    enriched_issues: list[ChronicIssue] = []
    for issue in dossier.chronic_issues:
        candidate_query = sanitize_visual_search_query(issue.visual_search_query or "")
        if len(candidate_query) < MIN_VISUAL_QUERY_LENGTH:
            candidate_query = build_fallback_visual_query(
                brand=brand,
                model=model,
                model_year=model_year,
                component=issue.component,
                vehicle_type=vehicle_type,
            )
        video_url, image_url = build_visual_reference_urls(candidate_query)
        enriched_issues.append(
            ChronicIssue(
                component=issue.component,
                severity=issue.severity,
                what_to_check=issue.what_to_check,
                visual_search_query=candidate_query,
                video_search_url=video_url,
                image_search_url=image_url,
            )
        )

    return dossier.model_copy(update={"chronic_issues": enriched_issues})
