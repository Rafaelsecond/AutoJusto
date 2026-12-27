"""Testes unitários dos links visuais (YouTube/Google Imagens) e parser do Gemini."""

import json

import pytest
from pydantic import ValidationError

from app.domain.visual_links import (
    build_fallback_visual_query,
    build_visual_reference_urls,
    sanitize_visual_search_query,
)
from app.integrations.gemini_client import GeminiDossierClient
from app.schemas.common import VehicleType
from app.schemas.fipe import FipeVehicleInfo


def test_build_visual_reference_urls_sanitizes_and_escapes_special_chars() -> None:
    raw = "Fiat Argo 1.3 2021\nvazamento arrefecimento & câmara/tampa\tcomo verificar"
    video_url, image_url = build_visual_reference_urls(raw)

    assert video_url.startswith("https://www.youtube.com/results?search_query=")
    assert image_url.startswith("https://www.google.com/search?tbm=isch&q=")
    assert "\n" not in video_url
    assert "\t" not in video_url
    assert " " not in video_url
    assert "%26" in video_url  # '&' escapado corretamente
    assert "%2F" in video_url  # '/' escapado corretamente
    assert "c%C3%A2mara" in image_url  # acento UTF-8 escapado corretamente


def test_build_visual_reference_urls_rejects_blank_query() -> None:
    with pytest.raises(ValueError):
        build_visual_reference_urls("   \n\t  ")


def test_sanitize_visual_search_query_caps_at_140_chars() -> None:
    long_query = "VW Polo 1.0 200 TSI " + ("inspecao " * 30)
    sanitized = sanitize_visual_search_query(long_query)
    assert len(sanitized) <= 140
    assert sanitized.endswith("inspecao")


def test_build_fallback_visual_query_normalizes_fipe_brand() -> None:
    query = build_fallback_visual_query(
        brand="VW - VolksWagen",
        model="Polo 1.0 200 TSI Comfortline Automático",
        model_year=2020,
        component="Bicos injetores",
    )
    assert query.startswith("Volkswagen Polo 1.0 200 2020 Bicos injetores")
    assert "como verificar" in query

    moto_query = build_fallback_visual_query(
        brand="HONDA",
        model="CB 500X ABS",
        model_year=2022,
        component="Retentor de bengala",
        vehicle_type=VehicleType.MOTORCYCLES,
    )
    assert moto_query.startswith("moto HONDA CB 500X ABS 2022 Retentor de bengala")

    moto_vehicle = FipeVehicleInfo(
        fipe_code="811155-3",
        brand="HONDA",
        model="CB 500X ABS",
        model_year=2022,
        fuel="Gasolina",
        reference_month="maio de 2026",
        vehicle_type=VehicleType.MOTORCYCLES,
    )
    prompt = GeminiDossierClient.build_prompt(moto_vehicle)
    assert '"vehicle_type": "moto"' in prompt


def test_parse_gemini_response_validates_schema_and_enriches_urls() -> None:
    vehicle = FipeVehicleInfo(
        fipe_code="005509-3",
        brand="VW - VolksWagen",
        model="Polo 1.0 200 TSI Comfortline Automático",
        model_year=2020,
        fuel="Flex",
        reference_month="maio de 2026",
    )
    raw_json = json.dumps(
        {
            "executive_summary": "Hatch compacto de boa liquidez e motor 1.0 turbo eficiente.",
            "market_history": "Lançado na linha 2018 sobre a plataforma MQB com ótima procura.",
            "pros": ["Bom desempenho e economia"],
            "cons": ["Acabamento interno simples"],
            "chronic_issues": [
                {
                    "component": "Bicos injetores e bomba de alta pressão",
                    "severity": "alta",
                    "what_to_check": "Observar partida a frio e histórico de velas.",
                    "visual_search_query": "VW Polo 200 TSI 2020 bicos injetores como verificar",
                }
            ],
            "negotiation_tips": ["Solicitar notas fiscais das revisões em dia."],
        }
    )

    dossier = GeminiDossierClient.parse_gemini_response(raw_json, vehicle)
    issue = dossier.chronic_issues[0]
    assert issue.visual_search_query == "VW Polo 200 TSI 2020 bicos injetores como verificar"
    assert issue.video_search_url == (
        "https://www.youtube.com/results?search_query="
        "VW+Polo+200+TSI+2020+bicos+injetores+como+verificar"
    )
    assert issue.image_search_url == (
        "https://www.google.com/search?tbm=isch&q="
        "VW+Polo+200+TSI+2020+bicos+injetores+como+verificar"
    )


def test_parse_gemini_response_rejects_missing_visual_search_query() -> None:
    vehicle = FipeVehicleInfo(
        fipe_code="005509-3",
        brand="VW - VolksWagen",
        model="Polo 1.0 200 TSI",
        model_year=2020,
        fuel="Flex",
        reference_month="maio de 2026",
    )
    invalid_json = json.dumps(
        {
            "executive_summary": "Hatch compacto de boa liquidez e motor 1.0 turbo eficiente.",
            "market_history": "Lançado na linha 2018 sobre a plataforma MQB com ótima procura.",
            "pros": ["Bom desempenho e economia"],
            "cons": ["Acabamento interno simples"],
            "chronic_issues": [
                {
                    "component": "Bicos injetores",
                    "severity": "alta",
                    "what_to_check": "Observar partida a frio e histórico de velas.",
                }
            ],
            "negotiation_tips": ["Solicitar notas fiscais das revisões em dia."],
        }
    )

    with pytest.raises(ValidationError):
        GeminiDossierClient.parse_gemini_response(invalid_json, vehicle)
