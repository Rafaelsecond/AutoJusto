"""Testes unitários de custos iniciais, links de mercado e parser de preço FIPE."""

import pytest

from app.domain.costs import IPVA_RATES_BY_UF, TRANSFER_FEES_BY_UF, calculate_initial_costs
from app.domain.market_links import build_market_links
from app.integrations.fipe_client import parse_brl_price
from app.schemas.common import UF


def test_all_27_brazilian_states_have_ipva_and_transfer_fee() -> None:
    assert len(UF) == 27
    for state in UF:
        assert state in IPVA_RATES_BY_UF
        assert state in TRANSFER_FEES_BY_UF
        assert 1.0 <= IPVA_RATES_BY_UF[state] <= 5.0
        assert TRANSFER_FEES_BY_UF[state] > 0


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
