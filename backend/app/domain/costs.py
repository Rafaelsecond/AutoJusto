"""Cálculo de custos iniciais pós-compra (IPVA real por UF para carros e motos + reserva)."""

from app.schemas.common import UF, VehicleType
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

# Alíquotas típicas de IPVA (%) para motocicletas nas 27 UFs do Brasil.
IPVA_RATES_BY_UF_MOTORCYCLE: dict[UF, float] = {
    UF.AC: 1.0,
    UF.AL: 2.0,
    UF.AP: 1.5,
    UF.AM: 2.0,
    UF.BA: 2.5,
    UF.CE: 2.0,
    UF.DF: 2.0,
    UF.ES: 1.0,
    UF.GO: 3.0,
    UF.MA: 2.0,
    UF.MT: 2.5,
    UF.MS: 2.0,
    UF.MG: 2.0,
    UF.PA: 1.0,
    UF.PB: 2.5,
    UF.PR: 2.0,
    UF.PE: 2.0,
    UF.PI: 2.0,
    UF.RJ: 2.0,
    UF.RN: 2.0,
    UF.RS: 2.0,
    UF.RO: 2.0,
    UF.RR: 2.0,
    UF.SC: 1.0,
    UF.SP: 2.0,
    UF.SE: 2.0,
    UF.TO: 2.0,
}

# Estimativa média de taxa de transferência + vistoria DETRAN (R$) por UF para carros.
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

# Estimativa média de taxa de transferência + vistoria DETRAN (R$) por UF para motos.
TRANSFER_FEES_BY_UF_MOTORCYCLE: dict[UF, float] = {
    UF.AC: 250.0,
    UF.AL: 260.0,
    UF.AP: 240.0,
    UF.AM: 270.0,
    UF.BA: 280.0,
    UF.CE: 280.0,
    UF.DF: 300.0,
    UF.ES: 290.0,
    UF.GO: 300.0,
    UF.MA: 250.0,
    UF.MT: 290.0,
    UF.MS: 290.0,
    UF.MG: 310.0,
    UF.PA: 270.0,
    UF.PB: 250.0,
    UF.PR: 300.0,
    UF.PE: 280.0,
    UF.PI: 240.0,
    UF.RJ: 350.0,
    UF.RN: 260.0,
    UF.RS: 320.0,
    UF.RO: 260.0,
    UF.RR: 250.0,
    UF.SC: 290.0,
    UF.SP: 320.0,
    UF.SE: 260.0,
    UF.TO: 250.0,
}

PREVENTIVE_RESERVE_RATE = 0.03

COSTS_DISCLAIMER = (
    "Valores estimados para planejamento. Taxas estaduais, alíquotas por combustível/idade "
    "e eventuais débitos devem ser conferidos no DETRAN e SEFAZ da UF."
)

COSTS_DISCLAIMER_MOTORCYCLE = (
    "Valores estimados para planejamento. Motos de baixa cilindrada (ex.: até 170cc) podem ter "
    "isenção de IPVA conforme a legislação estadual; confira alíquotas, taxas e débitos no "
    "DETRAN e SEFAZ da UF."
)


def calculate_initial_costs(
    fipe_price_brl: float,
    uf: UF,
    vehicle_type: VehicleType = VehicleType.CARS,
) -> InitialCostsResult:
    """Calcula estimativa de IPVA anual, transferência/vistoria e reserva preventiva (3%)."""
    is_moto = vehicle_type == VehicleType.MOTORCYCLES
    ipva_table = IPVA_RATES_BY_UF_MOTORCYCLE if is_moto else IPVA_RATES_BY_UF
    transfer_table = TRANSFER_FEES_BY_UF_MOTORCYCLE if is_moto else TRANSFER_FEES_BY_UF
    disclaimer = COSTS_DISCLAIMER_MOTORCYCLE if is_moto else COSTS_DISCLAIMER

    ipva_rate_percent = ipva_table[uf]
    estimated_ipva_brl = round(fipe_price_brl * (ipva_rate_percent / 100.0), 2)
    transfer_fee_brl = round(transfer_table[uf], 2)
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
        disclaimer=disclaimer,
    )
