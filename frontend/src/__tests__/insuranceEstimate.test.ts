import { describe, expect, it } from 'vitest';
import { estimateAnnualInsuranceRange } from '../utils/insuranceEstimate';

describe('estimateAnnualInsuranceRange', () => {
  it('calcula faixas anuais e mensais realistas para carros nos três perfis de risco', () => {
    const baixo = estimateAnnualInsuranceRange(80000, 'cars', 'baixo');
    expect(baixo.riskLabel).toBe('Perfil baixo');
    expect(baixo.minPercent).toBe(3.5);
    expect(baixo.maxPercent).toBe(5.5);
    expect(baixo.minAnnualBrl).toBe(2800);
    expect(baixo.maxAnnualBrl).toBe(4400);
    expect(baixo.minAnnualBrl % 50).toBe(0);
    expect(baixo.maxAnnualBrl % 50).toBe(0);
    expect(baixo.minMonthlyBrl % 10).toBe(0);
    expect(baixo.maxMonthlyBrl % 10).toBe(0);

    const medio = estimateAnnualInsuranceRange(75000, 'cars', 'medio');
    expect(medio.riskLabel).toBe('Perfil médio');
    expect(medio.minAnnualBrl).toBe(3400); // 75000 * 4.5% = 3375 -> 3400
    expect(medio.maxAnnualBrl).toBe(5250); // 75000 * 7.0% = 5250

    const alto = estimateAnnualInsuranceRange(80000, 'cars', 'alto');
    expect(alto.riskLabel).toBe('Perfil alto');
    expect(alto.minAnnualBrl).toBe(5200);
    expect(alto.maxAnnualBrl).toBe(8000);
  });

  it('calcula faixas específicas para motos nos três perfis de risco', () => {
    const baixo = estimateAnnualInsuranceRange(25000, 'motorcycles', 'baixo');
    expect(baixo.riskLabel).toBe('Perfil baixo');
    expect(baixo.minAnnualBrl).toBe(1250); // 25000 * 5% = 1250
    expect(baixo.maxAnnualBrl).toBe(2000); // 25000 * 8% = 2000

    const medio = estimateAnnualInsuranceRange(22000, 'motorcycles', 'medio');
    expect(medio.riskLabel).toBe('Perfil médio');
    expect(medio.minAnnualBrl).toBe(1450); // 22000 * 6.5% = 1430 -> 1450
    expect(medio.maxAnnualBrl).toBe(2300); // 22000 * 10.5% = 2310 -> 2300

    const alto = estimateAnnualInsuranceRange(22000, 'motorcycles', 'alto');
    expect(alto.riskLabel).toBe('Perfil alto');
    expect(alto.minAnnualBrl).toBe(2000); // 22000 * 9.0% = 1980 -> 2000
    expect(alto.maxAnnualBrl).toBe(3200); // 22000 * 14.5% = 3190 -> 3200
  });

  it('aplica pisos mínimos para veículos mais baratos (carros e motos)', () => {
    const carroBarato = estimateAnnualInsuranceRange(15000, 'cars', 'medio');
    expect(carroBarato.minAnnualBrl).toBe(1600);
    expect(carroBarato.maxAnnualBrl).toBe(2500);

    const motoBarata = estimateAnnualInsuranceRange(8000, 'motorcycles', 'baixo');
    expect(motoBarata.minAnnualBrl).toBe(900);
    expect(motoBarata.maxAnnualBrl).toBe(1500);

    const motoRiscoAltoBarata = estimateAnnualInsuranceRange(10000, 'motorcycles', 'alto');
    expect(motoRiscoAltoBarata.minAnnualBrl).toBe(1600);
    expect(motoRiscoAltoBarata.maxAnnualBrl).toBe(2600);
  });

  it('trata valores inválidos ou negativos com segurança', () => {
    expect(estimateAnnualInsuranceRange(0, 'cars', 'medio').minAnnualBrl).toBe(0);
    expect(estimateAnnualInsuranceRange(-10000, 'motorcycles', 'alto').maxAnnualBrl).toBe(0);
    expect(estimateAnnualInsuranceRange(Number.NaN, 'cars', 'baixo').minMonthlyBrl).toBe(0);
  });
});
