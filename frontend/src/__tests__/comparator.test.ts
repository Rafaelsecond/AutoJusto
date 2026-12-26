import { describe, expect, it } from 'vitest';
import type { OpportunityVerdict, SavedComparisonItem } from '../types/api';
import { findBestOpportunityId } from '../utils/comparator';

function buildItem(
  id: string,
  verdict: OpportunityVerdict,
  deltaPercent: number,
): SavedComparisonItem {
  return {
    id,
    savedAt: '2026-05-01T12:00:00Z',
    inputSnapshot: {
      mileage_km: 60000,
      uf: 'SP',
      condition: 'bom',
      asking_price_brl: 70000,
      inspection_status: 'aprovado',
      inspection_flags: [],
    },
    evaluation: {
      evaluation_id: id,
      vehicle: {
        fipe_code: '005509-3',
        brand: 'VW - VolksWagen',
        model: `Modelo ${id}`,
        model_year: 2020,
        fuel: 'Flex',
        reference_month: 'maio de 2026',
      },
      fipe: {
        price_brl: 75000,
        source: 'parallelum',
        cached: true,
        stale: false,
        history: [],
        trend_percent: 0,
      },
      fair_price: {
        min_brl: 71000,
        ideal_brl: 75000,
        max_brl: 78000,
        engine_version: 'heuristic-v1',
      },
      opportunity: {
        asking_price_brl: 70000,
        delta_vs_ideal_brl: -5000,
        delta_vs_ideal_percent: deltaPercent,
        verdict,
        label: verdict,
        summary: 'Resumo.',
      },
      waterfall: [],
      risk_alerts: [],
      initial_costs: {
        uf: 'SP',
        ipva_rate_percent: 4,
        estimated_ipva_brl: 3000,
        transfer_fee_brl: 390,
        preventive_reserve_brl: 2250,
        total_estimated_brl: 5640,
        disclaimer: 'Estimativa.',
      },
      market_links: [],
    },
  };
}

describe('findBestOpportunityId', () => {
  it('ignora veículo suspeito e escolhe a melhor opção confiável', () => {
    const suspicious = buildItem('car-suspicious', 'suspeito_muito_abaixo', -35);
    const fair = buildItem('car-fair', 'preco_justo', -2);
    const great = buildItem('car-great', 'excelente_oportunidade', -8);

    expect(findBestOpportunityId([suspicious, fair, great])).toBe('car-great');
  });

  it('retorna null quando todos os veículos comparados são suspeitos', () => {
    const s1 = buildItem('car-s1', 'suspeito_muito_abaixo', -30);
    const s2 = buildItem('car-s2', 'suspeito_muito_abaixo', -28);

    expect(findBestOpportunityId([s1, s2])).toBeNull();
  });

  it('retorna null quando há menos de 2 veículos', () => {
    expect(findBestOpportunityId([buildItem('car-1', 'preco_justo', 0)])).toBeNull();
  });
});
