"""Testes unitários de segurança, rate limiter, cliente FIPE e cliente Gemini."""

from datetime import date

import httpx
import pytest
from pydantic import ValidationError

from app.core.exceptions import FipeUnavailableError, InvalidRequestError
from app.core.rate_limit import InMemoryRateLimiter
from app.integrations.fipe_client import FipeClient, normalize_fipe_model_year
from app.integrations.gemini_client import _SYSTEM_INSTRUCTION, GeminiDossierClient
from app.schemas.dossier import ChronicIssue, ChronicIssueSeverity, DossierContent
from app.schemas.fipe import FipeVehicleInfo


def test_rate_limiter_cleans_expired_buckets_and_enforces_max_keys() -> None:
    current_time = 100.0

    def fake_clock() -> float:
        return current_time

    limiter = InMemoryRateLimiter(
        general_limit=2,
        dossier_limit=1,
        window_seconds=60.0,
        max_keys=3,
        cleanup_interval_seconds=30.0,
        time_fn=fake_clock,
    )

    assert limiter.check_and_record("10.0.0.1", "general") == (True, 0)
    assert limiter.check_and_record("10.0.0.2", "general") == (True, 0)
    assert limiter.check_and_record("10.0.0.3", "general") == (True, 0)
    assert limiter.active_bucket_count == 3

    # Ao inserir uma 4ª chave ativa, evicção FIFO mantém o teto max_keys=3
    assert limiter.check_and_record("10.0.0.4", "general") == (True, 0)
    assert limiter.active_bucket_count == 3
    assert "general:10.0.0.1" not in limiter._buckets

    # Após a janela expirar, cleanup remove todas as chaves antigas da memória
    current_time = 200.0
    removed = limiter.cleanup_expired()
    assert removed == 3
    assert limiter.active_bucket_count == 0


def test_normalize_fipe_zero_km_year() -> None:
    assert normalize_fipe_model_year(32000) == date.today().year
    assert normalize_fipe_model_year(2020) == 2020


async def test_fipe_client_validates_codes_and_disables_redirects() -> None:
    def fail_if_called(request: httpx.Request) -> httpx.Response:
        raise AssertionError(f"Não deveria fazer requisição HTTP: {request.url}")

    client = FipeClient(transport=httpx.MockTransport(fail_if_called))

    with pytest.raises(InvalidRequestError):
        await client.fetch_models("../etc/passwd")

    with pytest.raises(InvalidRequestError):
        await client.fetch_price_by_fipe_code("INVALID-CODE")

    async with client._build_client() as http_client:
        assert http_client.follow_redirects is False


async def test_fipe_client_fetch_models_does_not_generate_synthetic_codes_on_error() -> None:
    def failing_parallelum(request: httpx.Request) -> httpx.Response:
        if "fipe.parallelum.com.br" in str(request.url):
            return httpx.Response(503, json={"error": "down"})
        raise AssertionError("fetch_models não deve chamar BrasilAPI com códigos sintéticos")

    client = FipeClient(transport=httpx.MockTransport(failing_parallelum))
    with pytest.raises(FipeUnavailableError):
        await client.fetch_models("59")


def test_gemini_prompt_encapsulates_vehicle_data_in_xml_tags() -> None:
    vehicle = FipeVehicleInfo(
        fipe_code="005509-3",
        brand="VW - VolksWagen",
        model="Polo 1.0 200 TSI",
        model_year=2020,
        fuel="Flex",
        reference_month="maio de 2026",
    )
    prompt = GeminiDossierClient.build_prompt(vehicle)
    assert "<vehicle_data>" in prompt
    assert "</vehicle_data>" in prompt
    assert '"fipe_code": "005509-3"' in prompt
    assert "<vehicle_data>" in _SYSTEM_INSTRUCTION


def test_dossier_content_enforces_item_length_bounds() -> None:
    base_kwargs = {
        "executive_summary": "Resumo executivo com tamanho válido para o dossiê.",
        "market_history": "Histórico de mercado com tamanho válido para o dossiê.",
        "pros": ["Bom consumo de combustível na cidade"],
        "cons": ["Acabamento simples em plástico rígido"],
        "chronic_issues": [
            ChronicIssue(
                component="Bicos injetores",
                severity=ChronicIssueSeverity.ALTA,
                what_to_check="Avaliar marcha lenta a frio e histórico de velas.",
            )
        ],
        "negotiation_tips": ["Solicitar notas fiscais das revisões periódicas."],
    }

    assert DossierContent(**base_kwargs)

    with pytest.raises(ValidationError):
        DossierContent(**{**base_kwargs, "pros": ["OK"]})

    with pytest.raises(ValidationError):
        DossierContent(**{**base_kwargs, "negotiation_tips": ["x" * 301]})
