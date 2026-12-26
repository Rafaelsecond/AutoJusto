"""Cálculo de custos iniciais pós-compra (IPVA real por UF, transferência e reserva preventiva)."""

from app.schemas.common import UF
from app.schemas.evaluation import InitialCostsResult

# Alíquotas típicas de IPVA (%) para automóveis de passeio em cada uma das 27 UFs do Brasil.
IPVA_RATES_BY_UF: dict[UF, float] = {
    UF.AC: 2.0,
    UF.AL: 3.0,
    UF.AP: 3.0,
    UF.AM: 3.0,
    UF.BA: 2.5,
    UF.CE: 3.0,
    UF.DF: 3.5,
    UF.ES: 2.0,
    UF.GO: 3.75,
    UF.MA: 2.5,
    UF.MT: 3.0,
    UF.MS: 3.0,
    UF.MG: 4.0,
    UF.PA: 2.5,
    UF.PB: 2.5,
    UF.PR: 3.5,
    UF.PE: 2.4,
    UF.PI: 2.5,
    UF.RJ: 4.0,
    UF.RN: 3.0,
    UF.RS: 3.0,
    UF.RO: 3.0,
    UF.RR: 3.0,
    UF.SC: 2.0,
    UF.SP: 4.0,
    UF.SE: 2.5,
    UF.TO: 2.0,
}

# Estimativa média de taxa de transferência + vistoria DETRAN (R$) por UF.
TRANSFER_FEES_BY_UF: dict[UF, float] = {
    UF.AC: 310.0,
    UF.AL: 320.0,
    UF.AP: 300.0,
    UF.AM: 330.0,
    UF.BA: 340.0,
    UF.CE: 340.0,
    UF.DF: 360.0,
    UF.ES: 350.0,
    UF.GO: 360.0,
    UF.MA: 310.0,
    UF.MT: 350.0,
    UF.MS: 350.0,
    UF.MG: 380.0,
    UF.PA: 330.0,
    UF.PB: 310.0,
    UF.PR: 370.0,
    UF.PE: 340.0,
    UF.PI: 300.0,
    UF.RJ: 420.0,
    UF.RN: 320.0,
    UF.RS: 390.0,
    UF.RO: 320.0,
    UF.RR: 310.0,
    UF.SC: 350.0,
    UF.SP: 390.0,
    UF.SE: 320.0,
    UF.TO: 310.0,
}

PREVENTIVE_RESERVE_RATE = 0.03

COSTS_DISCLAIMER = (
    "Valores estimados para planejamento. Taxas estaduais, alíquotas por combustível/idade "
    "e eventuais débitos devem ser conferidos no DETRAN e SEFAZ da UF."
)


def calculate_initial_costs(fipe_price_brl: float, uf: UF) -> InitialCostsResult:
    """Calcula estimativa de IPVA anual, transferência/vistoria e reserva preventiva (3%)."""
    ipva_rate_percent = IPVA_RATES_BY_UF[uf]
    estimated_ipva_brl = round(fipe_price_brl * (ipva_rate_percent / 100.0), 2)
    transfer_fee_brl = round(TRANSFER_FEES_BY_UF[uf], 2)
    preventive_reserve_brl = round(fipe_price_brl * PREVENTIVE_RESERVE_RATE, 2)
    total_estimated_brl = round(
        estimated_ipva_brl + transfer_fee_brl + preventive_reserve_brl,
        2,
    )

    return InitialCostsResult(
        uf=uf,
        ipva_rate_percent=ipva_rate_percent,
        estimated_ipva_brl=estimated_ipva_brl,
        transfer_fee_brl=transfer_fee_brl,
        preventive_reserve_brl=preventive_reserve_brl,
        total_estimated_brl=total_estimated_brl,
        disclaimer=COSTS_DISCLAIMER,
    )
