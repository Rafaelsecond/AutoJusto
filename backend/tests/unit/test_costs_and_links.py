"""Testes unitários de custos iniciais, links de mercado e parser de preço FIPE."""

import pytest

from app.domain.costs import (
    IPVA_RATES_BY_UF,
    IPVA_RATES_BY_UF_MOTORCYCLE,
    TRANSFER_FEES_BY_UF,
    TRANSFER_FEES_BY_UF_MOTORCYCLE,
    calculate_initial_costs,
)
from app.domain.market_links import build_market_links
from app.integrations.fipe_client import parse_brl_price
from app.schemas.common import UF, VehicleType


def test_all_27_brazilian_states_have_ipva_and_transfer_fee() -> None:
    assert len(UF) == 27
    for state in UF:
        assert state in IPVA_RATES_BY_UF
        assert state in TRANSFER_FEES_BY_UF
        assert 1.0 <= IPVA_RATES_BY_UF[state] <= 5.0
        assert TRANSFER_FEES_BY_UF[state] > 0
        assert state in IPVA_RATES_BY_UF_MOTORCYCLE
        assert state in TRANSFER_FEES_BY_UF_MOTORCYCLE
        assert 1.0 <= IPVA_RATES_BY_UF_MOTORCYCLE[state] <= 4.0
        assert TRANSFER_FEES_BY_UF_MOTORCYCLE[state] > 0


def test_calculate_initial_costs_motorcycle_sp_and_sc() -> None:
    sp_moto = calculate_initial_costs(39_500.0, UF.SP, vehicle_type=VehicleType.MOTORCYCLES)
    assert sp_moto.ipva_rate_percent == 2.0
    assert sp_moto.estimated_ipva_brl == 790.0
    assert sp_moto.transfer_fee_brl == 320.0
    assert sp_moto.preventive_reserve_brl == 1_185.0
    assert sp_moto.total_estimated_brl == 2_295.0
    assert "170cc" in sp_moto.disclaimer

    sc_moto = calculate_initial_costs(20_000.0, UF.SC, vehicle_type=VehicleType.MOTORCYCLES)
    assert sc_moto.ipva_rate_percent == 1.0
    assert sc_moto.estimated_ipva_brl == 200.0


def test_calculate_initial_costs_sp_and_sc() -> None:
    sp_costs = calculate_initial_costs(76_450.0, UF.SP)
    assert sp_costs.uf == UF.SP
    assert sp_costs.ipva_rate_percent == 4.0
    assert sp_costs.estimated_ipva_brl == 3_058.0
    assert sp_costs.transfer_fee_brl == 390.0
    assert sp_costs.preventive_reserve_brl == 2_293.5
    assert sp_costs.total_estimated_brl == 5_741.5

    sc_costs = calculate_initial_costs(100_000.0, UF.SC)
    assert sc_costs.ipva_rate_percent == 2.0
    assert sc_costs.estimated_ipva_brl == 2_000.0
    assert sc_costs.preventive_reserve_brl == 3_000.0
    assert sc_costs.total_estimated_brl == 5_350.0


def test_build_market_links_sanitizes_urls_and_returns_four_portals() -> None:
    links = build_market_links(
        brand="VW - VolksWagen",
        model="Polo 1.0 200 TSI Comfortline Automático",
        model_year=2020,
    )
    portals = [link.portal for link in links]
    assert portals == ["Webmotors", "OLX", "Mercado Livre", "iCarros"]

    for link in links:
        assert link.url.startswith("https://")
        assert " " not in link.url
        assert "2020" in link.url

    assert "volkswagen/polo" in links[0].url
    assert "Volkswagen+Polo+1.0+2020" in links[1].url


def test_build_market_links_for_motorcycles_returns_four_moto_portals() -> None:
    links = build_market_links(
        brand="HONDA",
        model="CB 500X ABS",
        model_year=2022,
        vehicle_type=VehicleType.MOTORCYCLES,
    )
    assert [link.portal for link in links] == [
        "Webmotors",
        "OLX",
        "Mercado Livre",
        "MOTO.com.br",
    ]
    assert links[0].url == "https://www.webmotors.com.br/motos/estoque/honda/cb?anomodelo=2022"
    assert links[1].url.startswith("https://www.olx.com.br/autos-e-pecas/motos?q=")
    assert links[2].url == "https://lista.mercadolivre.com.br/veiculos/motos/honda-cb-500x-2022"
    assert links[3].url.startswith("https://www.moto.com.br/comprar?q=")


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("R$ 76.450,00", 76_450.0),
        ("R$\xa0120.500,50", 120_500.5),
        ("45000,00", 45_000.0),
        (82_100, 82_100.0),
    ],
)
def test_parse_brl_price_valid_values(raw: str | int, expected: float) -> None:
    assert parse_brl_price(raw) == expected


@pytest.mark.parametrize("raw", ["", "R$ 0,00", "-100", "sem preço"])
def test_parse_brl_price_rejects_invalid_values(raw: str) -> None:
    with pytest.raises(ValueError):
        parse_brl_price(raw)
