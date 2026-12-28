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
from app.schemas.dossier import DossierContent, InsuranceRiskLevel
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
    assert "'Tanque'" in prompt
    assert "quick_specs" in prompt
    assert "insurance_profile" in prompt

    car_vehicle = FipeVehicleInfo(
        fipe_code="005509-3",
        brand="VW - VolksWagen",
        model="Polo 1.0 200 TSI Comfortline Automático",
        model_year=2020,
        fuel="Flex",
        reference_month="maio de 2026",
        vehicle_type=VehicleType.CARS,
    )
    car_prompt = GeminiDossierClient.build_prompt(car_vehicle)
    assert '"vehicle_type": "carro"' in car_prompt
    assert "'Porta-malas'" in car_prompt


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
            "quick_specs": {
                "engine": "1.0 Turbo Flex · 128 cv",
                "transmission": "Automático de 6 marchas",
                "fuel_consumption": (
                    "Cidade: ~11,5 km/L (G) / ~8,0 km/L (E) · Estrada: ~14,5 km/L (G)"
                ),
                "capacity_label": "Porta-malas",
                "capacity_value": "~300 litros",
            },
            "insurance_profile": {
                "risk_level": "medio",
                "summary": (
                    "Seguro em patamar médio para hatches compactos, com boa disponibilidade "
                    "de peças de manutenção."
                ),
            },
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
    assert dossier.quick_specs is not None
    assert dossier.quick_specs.capacity_label == "Porta-malas"
    assert dossier.quick_specs.engine == "1.0 Turbo Flex · 128 cv"
    assert dossier.insurance_profile is not None
    assert dossier.insurance_profile.risk_level == InsuranceRiskLevel.MEDIO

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


def test_parse_gemini_response_rejects_missing_quick_specs_or_invalid_risk_level() -> None:
    vehicle = FipeVehicleInfo(
        fipe_code="811155-3",
        brand="HONDA",
        model="CB 500X ABS",
        model_year=2022,
        fuel="Gasolina",
        reference_month="maio de 2026",
        vehicle_type=VehicleType.MOTORCYCLES,
    )
    base_payload = {
        "executive_summary": "Crossover bicilíndrica confiável e versátil para cidade e estrada.",
        "market_history": "Referência consolidada entre as médias cilindradas no Brasil.",
        "quick_specs": {
            "engine": "471 cc bicilíndrico · ~50,2 cv",
            "transmission": "Manual de 6 marchas",
            "fuel_consumption": "Média: ~25–28 km/L (gasolina)",
            "capacity_label": "Tanque",
            "capacity_value": "~17,7 litros",
        },
        "insurance_profile": {
            "risk_level": "alto",
            "summary": "Alta procura em capitais eleva o risco de sinistralidade e seguro.",
        },
        "pros": ["Motor suave e confiável"],
        "cons": ["Carenagens caras na reposição"],
        "chronic_issues": [
            {
                "component": "Retentor de bengala",
                "severity": "media",
                "what_to_check": "Checar vazamento de óleo na suspensão dianteira.",
                "visual_search_query": "moto Honda CB 500X 2022 retentor bengala",
            }
        ],
        "negotiation_tips": ["Checar estado do kit relação e pneus."],
    }

    # Payload completo de moto passa com sucesso
    parsed_moto = GeminiDossierClient.parse_gemini_response(json.dumps(base_payload), vehicle)
    assert parsed_moto.quick_specs is not None
    assert parsed_moto.quick_specs.capacity_label == "Tanque"
    assert parsed_moto.insurance_profile is not None
    assert parsed_moto.insurance_profile.risk_level == InsuranceRiskLevel.ALTO

    # Sem quick_specs -> falha de validação no schema do Gemini
    without_specs = {k: v for k, v in base_payload.items() if k != "quick_specs"}
    with pytest.raises(ValidationError):
        GeminiDossierClient.parse_gemini_response(json.dumps(without_specs), vehicle)

    # Sem insurance_profile -> falha de validação no schema do Gemini
    without_insurance = {k: v for k, v in base_payload.items() if k != "insurance_profile"}
    with pytest.raises(ValidationError):
        GeminiDossierClient.parse_gemini_response(json.dumps(without_insurance), vehicle)

    # risk_level fora de baixo|medio|alto -> falha de validação
    invalid_risk = {
        **base_payload,
        "insurance_profile": {
            "risk_level": "extremo",
            "summary": "Texto válido mas nível de risco não permitido.",
        },
    }
    with pytest.raises(ValidationError):
        GeminiDossierClient.parse_gemini_response(json.dumps(invalid_risk), vehicle)


def test_dossier_content_remains_backward_compatible_without_v4_fields() -> None:
    legacy_payload = {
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
    parsed = DossierContent.model_validate(legacy_payload)
    assert parsed.quick_specs is None
    assert parsed.insurance_profile is None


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
