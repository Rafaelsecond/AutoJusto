import type { InsuranceRiskLevel, VehicleType } from '../types/api';

export interface InsuranceEstimate {
  minAnnualBrl: number;
  maxAnnualBrl: number;
  minMonthlyBrl: number;
  maxMonthlyBrl: number;
  minPercent: number;
  maxPercent: number;
  riskLevel: InsuranceRiskLevel;
  riskLabel: 'Perfil baixo' | 'Perfil médio' | 'Perfil alto';
}

interface InsuranceRule {
  minPercent: number;
  maxPercent: number;
  floorMinBrl: number;
  floorMaxBrl: number;
}

const INSURANCE_RULES: Record<VehicleType, Record<InsuranceRiskLevel, InsuranceRule>> = {
  cars: {
    baixo: { minPercent: 3.5, maxPercent: 5.5, floorMinBrl: 1300, floorMaxBrl: 2100 },
    medio: { minPercent: 4.5, maxPercent: 7.0, floorMinBrl: 1600, floorMaxBrl: 2500 },
    alto: { minPercent: 6.5, maxPercent: 10.0, floorMinBrl: 2200, floorMaxBrl: 3500 },
  },
  motorcycles: {
    baixo: { minPercent: 5.0, maxPercent: 8.0, floorMinBrl: 900, floorMaxBrl: 1500 },
    medio: { minPercent: 6.5, maxPercent: 10.5, floorMinBrl: 1200, floorMaxBrl: 1900 },
    alto: { minPercent: 9.0, maxPercent: 14.5, floorMinBrl: 1600, floorMaxBrl: 2600 },
  },
};

const RISK_LABELS: Record<InsuranceRiskLevel, InsuranceEstimate['riskLabel']> = {
  baixo: 'Perfil baixo',
  medio: 'Perfil médio',
  alto: 'Perfil alto',
};

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * Calcula uma faixa anual e mensal de referência para seguro no Brasil (% da FIPE/ano),
 * aplicando pisos mínimos para veículos mais baratos e arredondamentos honestos
 * (múltiplos de R$ 50 no anual e R$ 10 no mensal) para evitar falsa precisão.
 */
export function estimateAnnualInsuranceRange(
  fipePriceBrl: number,
  vehicleType: VehicleType,
  riskLevel: InsuranceRiskLevel = 'medio',
): InsuranceEstimate {
  const safeVehicleType: VehicleType = vehicleType === 'motorcycles' ? 'motorcycles' : 'cars';
  const safeRisk: InsuranceRiskLevel =
    riskLevel === 'baixo' || riskLevel === 'medio' || riskLevel === 'alto' ? riskLevel : 'medio';

  const rule = INSURANCE_RULES[safeVehicleType][safeRisk];
  const safePrice = Number.isFinite(fipePriceBrl) ? Math.max(0, fipePriceBrl) : 0;

  if (safePrice === 0) {
    return {
      minAnnualBrl: 0,
      maxAnnualBrl: 0,
      minMonthlyBrl: 0,
      maxMonthlyBrl: 0,
      minPercent: rule.minPercent,
      maxPercent: rule.maxPercent,
      riskLevel: safeRisk,
      riskLabel: RISK_LABELS[safeRisk],
    };
  }

  const rawMinAnnual = Math.max(rule.floorMinBrl, safePrice * (rule.minPercent / 100));
  const rawMaxAnnual = Math.max(rule.floorMaxBrl, safePrice * (rule.maxPercent / 100));

  const minAnnualBrl = roundToStep(rawMinAnnual, 50);
  const maxAnnualBrl = Math.max(minAnnualBrl, roundToStep(rawMaxAnnual, 50));

  const minMonthlyBrl = roundToStep(minAnnualBrl / 12, 10);
  const maxMonthlyBrl = Math.max(minMonthlyBrl, roundToStep(maxAnnualBrl / 12, 10));

  return {
    minAnnualBrl,
    maxAnnualBrl,
    minMonthlyBrl,
    maxMonthlyBrl,
    minPercent: rule.minPercent,
    maxPercent: rule.maxPercent,
    riskLevel: safeRisk,
    riskLabel: RISK_LABELS[safeRisk],
  };
}
