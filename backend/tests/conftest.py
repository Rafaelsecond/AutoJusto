"""Fixtures compartilhadas para testes unitários e de integração."""

from collections.abc import Callable
from typing import Any

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.rate_limit import InMemoryRateLimiter
from app.integrations.fipe_client import FipeClient
from app.integrations.gemini_client import GeminiDossierClient
from app.main import create_app
from app.schemas.dossier import (
    ChronicIssue,
    ChronicIssueSeverity,
    DossierContent,
    DossierRequest,
    InsuranceProfile,
    InsuranceRiskLevel,
    QuickSpecs,
)
from app.schemas.fipe import FipeVehicleInfo


def sample_dossier_content() -> DossierContent:
    """Retorna um objeto DossierContent válido e realista para mocks de carros."""
    return DossierContent(
        executive_summary=(
            "Hatch compacto com boa liquidez no mercado brasileiro, motor 1.0 turbo eficiente "
            "e bom pacote de segurança ativa e passiva."
        ),
        market_history=(
            "Lançado na linha 2018 sobre a plataforma MQB, consolidou-se entre os seminovos "
            "mais procurados da categoria pela combinação de desempenho e consumo."
        ),
        quick_specs=QuickSpecs(
            engine="1.0 Turbo Flex · 128 cv",
            transmission="Automático de 6 marchas",
            fuel_consumption="Cidade: ~11,5 km/L (G) / ~8,0 km/L (E) · Estrada: ~14,5 km/L (G)",
            capacity_label="Porta-malas",
            capacity_value="~300 litros",
        ),
        insurance_profile=InsuranceProfile(
            risk_level=InsuranceRiskLevel.MEDIO,
            summary=(
                "Custo de seguro moderado no Brasil, com boa oferta de peças mecânicas "
                "mas faróis e componentes eletrônicos de reposição mais caros."
            ),
        ),
        pros=[
            "Desempenho e consumo equilibrados no motor 200 TSI",
            "Controles de estabilidade e boa nota estrutural",
            "Boa liquidez de revenda nas grandes capitais",
        ],
        cons=[
            "Acabamento interno predominante em plástico rígido",
            "Injeção direta exige combustível de boa procedência",
        ],
        chronic_issues=[
            ChronicIssue(
                component="Bicos injetores e bomba de alta pressão",
                severity=ChronicIssueSeverity.ALTA,
                what_to_check=(
                    "Observar partida a frio, marcha lenta estável e histórico de trocas de velas."
                ),
                visual_search_query="VW Polo 200 TSI 2020 bicos injetores como verificar",
            ),
            ChronicIssue(
                component="Acabamento interno de painel e portas",
                severity=ChronicIssueSeverity.BAIXA,
                what_to_check="Testar em piso irregular para identificar ruídos excessivos.",
            ),
        ],
        negotiation_tips=[
            "Peça notas fiscais de revisões e troca de velas a cada 40-60 mil km.",
            "Verifique desgaste de pneus e use eventual substituição como argumento de desconto.",
        ],
    )


def sample_moto_dossier_content() -> DossierContent:
    """Retorna um objeto DossierContent válido e realista para mocks de motos."""
    return DossierContent(
        executive_summary=(
            "Crossover bicilíndrica versátil para uso urbano e rodoviário, reconhecida pela "
            "confiabilidade mecânica e excelente liquidez."
        ),
        market_history=(
            "Atualizada com roda dianteira aro 19 e suspensão de curso maior, consolidou-se "
            "como referência entre as médias cilindradas no Brasil."
        ),
        quick_specs=QuickSpecs(
            engine="471 cc bicilíndrico · ~50,2 cv",
            transmission="Manual de 6 marchas",
            fuel_consumption="Média: ~25–28 km/L (gasolina)",
            capacity_label="Tanque",
            capacity_value="~17,7 litros",
        ),
        insurance_profile=InsuranceProfile(
            risk_level=InsuranceRiskLevel.ALTO,
            summary=(
                "Modelo muito visado em grandes capitais brasileiras, com seguro mais sensível "
                "ao CEP e carenagens originais de custo elevado."
            ),
        ),
        pros=[
            "Motor bicilíndrico suave e confiável",
            "Ótima ergonomia para viagens",
        ],
        cons=[
            "Custo elevado de carenagens e peças originais",
            "Visada para furto em regiões metropolitanas",
        ],
        chronic_issues=[
            ChronicIssue(
                component="Retentores de bengala dianteira",
                severity=ChronicIssueSeverity.MEDIA,
                what_to_check="Inspecionar tubos da suspensão buscando marcas de óleo.",
                visual_search_query="moto Honda CB 500X 2022 retentor bengala vazamento",
            ),
            ChronicIssue(
                component="Kit relação e rolamentos da caixa de direção",
                severity=ChronicIssueSeverity.BAIXA,
                what_to_check="Verificar folga no guidão e alinhamento da corrente.",
            ),
        ],
        negotiation_tips=[
            "Conferir estado de pneus, pastilhas e kit relação para abater manutenção imediata.",
        ],
    )


class FakeGeminiClient(GeminiDossierClient):
    """Mock determinístico do GeminiDossierClient para testes de serviço e integração."""

    def __init__(
        self,
        *,
        configured: bool = True,
        result: DossierContent | None = None,
        model_name: str = "gemini-3.5-flash-lite",
    ) -> None:
        super().__init__(
            api_key="test-fake-key" if configured else None,
            model_name=model_name,
        )
        self._result = result
        self.call_count = 0
        self.received_vehicles: list[FipeVehicleInfo | DossierRequest] = []

    async def generate_dossier(
        self,
        vehicle: FipeVehicleInfo | DossierRequest,
    ) -> DossierContent | None:
        self.call_count += 1
        self.received_vehicles.append(vehicle)
        return self._result


def build_default_fipe_transport(
    *,
    parallelum_fail: bool = False,
    brasilapi_fail: bool = False,
    not_found_paths: set[str] | None = None,
    call_counter: dict[str, int] | None = None,
) -> httpx.MockTransport:
    """Cria MockTransport determinístico simulando Parallelum v2 e BrasilAPI."""
    not_found = not_found_paths or set()

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if call_counter is not None:
            call_counter[url] = call_counter.get(url, 0) + 1

        if any(path in request.url.path for path in not_found):
            return httpx.Response(404, json={"error": "not found"})

        if "fipe.parallelum.com.br" in url:
            if parallelum_fail:
                return httpx.Response(503, json={"error": "parallelum unavailable"})

            if request.url.path.endswith("/cars/brands"):
                return httpx.Response(
                    200,
                    json=[
                        {"code": "21", "name": "Fiat"},
                        {"code": "59", "name": "VW - VolksWagen"},
                    ],
                )
            if request.url.path.endswith("/cars/brands/59/models"):
                return httpx.Response(
                    200,
                    json=[
                        {"code": "8123", "name": "Polo 1.0 200 TSI Comfortline Automático"},
                    ],
                )
            if request.url.path.endswith("/cars/brands/59/models/8123/years"):
                return httpx.Response(
                    200,
                    json=[
                        {"code": "2020-5", "name": "2020 Flex"},
                        {"code": "32000-5", "name": "Zero KM Flex"},
                    ],
                )
            if request.url.path.endswith("/cars/brands/59/models/8123/years/2020-5"):
                return httpx.Response(
                    200,
                    json={
                        "codeFipe": "005509-3",
                        "brand": "VW - VolksWagen",
                        "model": "Polo 1.0 200 TSI Comfortline Automático",
                        "modelYear": 2020,
                        "fuel": "Flex",
                        "referenceMonth": "maio de 2026",
                        "price": "R$ 76.450,00",
                    },
                )
            if request.url.path.endswith("/cars/brands/59/models/8123/years/32000-5"):
                return httpx.Response(
                    200,
                    json={
                        "codeFipe": "005509-3",
                        "brand": "VW - VolksWagen",
                        "model": "Polo 1.0 200 TSI Comfortline Automático",
                        "modelYear": 32000,
                        "fuel": "Flex",
                        "referenceMonth": "maio de 2026",
                        "price": "R$ 98.900,00",
                    },
                )
            if request.url.path.endswith("/cars/005509-3/years/2020-5/history"):
                return httpx.Response(
                    200,
                    json={
                        "priceHistory": [
                            {"month": "março de 2026", "price": "R$ 77.300,00"},
                            {"month": "abril de 2026", "price": "R$ 76.800,00"},
                            {"month": "maio de 2026", "price": "R$ 76.450,00"},
                        ]
                    },
                )
            if request.url.path.endswith("/motorcycles/brands"):
                return httpx.Response(
                    200,
                    json=[
                        {"code": "80", "name": "HONDA"},
                        {"code": "101", "name": "YAMAHA"},
                    ],
                )
            if request.url.path.endswith("/motorcycles/brands/80/models"):
                return httpx.Response(
                    200,
                    json=[
                        {"code": "123", "name": "CB 500X ABS"},
                    ],
                )
            if request.url.path.endswith("/motorcycles/brands/80/models/123/years"):
                return httpx.Response(
                    200,
                    json=[
                        {"code": "2022-1", "name": "2022 Gasolina"},
                    ],
                )
            if request.url.path.endswith("/motorcycles/brands/80/models/123/years/2022-1"):
                return httpx.Response(
                    200,
                    json={
                        "codeFipe": "811155-3",
                        "brand": "HONDA",
                        "model": "CB 500X ABS",
                        "modelYear": 2022,
                        "fuel": "Gasolina",
                        "referenceMonth": "maio de 2026",
                        "price": "R$ 39.500,00",
                    },
                )
            if request.url.path.endswith("/cars/005509-3/years"):
                return httpx.Response(
                    200,
                    json=[
                        {"code": "2020-5", "name": "2020 Flex"},
                        {"code": "32000-5", "name": "32000 Flex"},
                    ],
                )
            if request.url.path.endswith("/cars/005509-3/years/2020-5"):
                return httpx.Response(
                    200,
                    json={
                        "vehicleType": 1,
                        "codeFipe": "005509-3",
                        "brand": "VW - VolksWagen",
                        "model": "Polo 1.0 200 TSI Comfortline Automático",
                        "modelYear": 2020,
                        "fuel": "Flex",
                        "referenceMonth": "maio de 2026",
                        "price": "R$ 76.450,00",
                    },
                )
            if request.url.path.endswith("/cars/005509-3/years/32000-5"):
                return httpx.Response(
                    200,
                    json={
                        "vehicleType": 1,
                        "codeFipe": "005509-3",
                        "brand": "VW - VolksWagen",
                        "model": "Polo 1.0 200 TSI Comfortline Automático",
                        "modelYear": 32000,
                        "fuel": "Flex",
                        "referenceMonth": "maio de 2026",
                        "price": "R$ 98.900,00",
                    },
                )
            if request.url.path.endswith("/motorcycles/811155-3/years"):
                return httpx.Response(
                    200,
                    json=[
                        {"code": "2022-1", "name": "2022 Gasolina"},
                    ],
                )
            if request.url.path.endswith("/motorcycles/811155-3/years/2022-1"):
                return httpx.Response(
                    200,
                    json={
                        "vehicleType": 2,
                        "codeFipe": "811155-3",
                        "brand": "HONDA",
                        "model": "CB 500X ABS",
                        "modelYear": 2022,
                        "fuel": "Gasolina",
                        "referenceMonth": "maio de 2026",
                        "price": "R$ 39.500,00",
                    },
                )
            if request.url.path.endswith("/motorcycles/811155-3/years/2022-1/history"):
                return httpx.Response(
                    200,
                    json={
                        "priceHistory": [
                            {"month": "abril de 2026", "price": "R$ 39.900,00"},
                            {"month": "maio de 2026", "price": "R$ 39.500,00"},
                        ]
                    },
                )
            return httpx.Response(404, json={"error": "unknown parallelum route"})

        if "brasilapi.com.br" in url:
            if brasilapi_fail:
                return httpx.Response(503, json={"message": "brasilapi unavailable"})

            if request.url.path.endswith("/marcas/v1/carros"):
                return httpx.Response(
                    200,
                    json=[
                        {"valor": "21", "nome": "Fiat"},
                        {"valor": "59", "nome": "VW - VolksWagen"},
                    ],
                )
            if request.url.path.endswith("/marcas/v1/motos"):
                return httpx.Response(
                    200,
                    json=[
                        {"valor": "80", "nome": "HONDA"},
                        {"valor": "101", "nome": "YAMAHA"},
                    ],
                )
            if request.url.path.endswith("/preco/v1/811155-3"):
                return httpx.Response(
                    200,
                    json=[
                        {
                            "valor": "R$ 39.500,00",
                            "marca": "HONDA",
                            "modelo": "CB 500X ABS",
                            "anoModelo": 2022,
                            "combustivel": "Gasolina",
                            "codigoFipe": "811155-3",
                            "mesReferencia": "maio de 2026",
                            "tipoVeiculo": 2,
                        }
                    ],
                )
            if request.url.path.endswith("/veiculos/v1/carros/59"):
                return httpx.Response(
                    200,
                    json=[
                        {"codigo": "8123", "modelo": "Polo 1.0 200 TSI Comfortline Automático"},
                    ],
                )
            if request.url.path.endswith("/preco/v1/005509-3"):
                return httpx.Response(
                    200,
                    json=[
                        {
                            "valor": "R$ 76.200,00",
                            "marca": "VW - VolksWagen",
                            "modelo": "Polo 1.0 200 TSI Comfortline Automático",
                            "anoModelo": 2020,
                            "combustivel": "Flex",
                            "codigoFipe": "005509-3",
                            "mesReferencia": "maio de 2026",
                            "tipoVeiculo": 1,
                        },
                        {
                            "valor": "R$ 98.900,00",
                            "marca": "VW - VolksWagen",
                            "modelo": "Polo 1.0 200 TSI Comfortline Automático",
                            "anoModelo": 32000,
                            "combustivel": "Flex",
                            "codigoFipe": "005509-3",
                            "mesReferencia": "maio de 2026",
                            "tipoVeiculo": 1,
                        },
                    ],
                )
            return httpx.Response(404, json={"message": "not found"})

        return httpx.Response(500, json={"error": f"unexpected host: {url}"})

    return httpx.MockTransport(handler)


@pytest.fixture
def make_test_app() -> Callable[..., FastAPI]:
    """Fábrica de instâncias FastAPI isoladas com SQLite in-memory e clientes mockáveis."""

    def _factory(
        *,
        fipe_transport: httpx.AsyncBaseTransport | None = None,
        gemini_client: GeminiDossierClient | None = None,
        gemini_api_key: str | None = None,
        rate_limit_enabled: bool = False,
        rate_limit_per_minute: int = 60,
        dossier_rate_limit_per_minute: int = 10,
        extra_settings: dict[str, Any] | None = None,
    ) -> FastAPI:
        settings_kwargs: dict[str, Any] = {
            "app_env": "test",
            "database_url": "sqlite:///:memory:",
            "gemini_api_key": gemini_api_key,
            "rate_limit_enabled": rate_limit_enabled,
            "rate_limit_per_minute": rate_limit_per_minute,
            "dossier_rate_limit_per_minute": dossier_rate_limit_per_minute,
        }
        if extra_settings:
            settings_kwargs.update(extra_settings)

        settings = Settings(_env_file=None, **settings_kwargs)
        transport = fipe_transport or build_default_fipe_transport()
        fipe_client = FipeClient(
            parallelum_base_url=settings.fipe_api_base_url,
            brasilapi_base_url=settings.brasil_api_base_url,
            timeout_seconds=settings.fipe_http_timeout_seconds,
            transport=transport,
        )
        limiter = InMemoryRateLimiter(
            general_limit=settings.rate_limit_per_minute,
            dossier_limit=settings.dossier_rate_limit_per_minute,
            trusted_proxy_ips=settings.trusted_proxy_ips_set,
            enabled=settings.rate_limit_enabled,
        )
        return create_app(
            settings=settings,
            fipe_client=fipe_client,
            gemini_client=gemini_client,
            rate_limiter=limiter,
        )

    return _factory


@pytest.fixture
def client(make_test_app: Callable[..., FastAPI]) -> TestClient:
    """TestClient padrão com banco em memória e rate limit desabilitado."""
    app = make_test_app()
    with TestClient(app) as test_client:
        yield test_client
