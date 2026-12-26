import { beforeEach, describe, expect, it } from 'vitest';
import type { EvaluationResponse, SavedComparisonItem } from '../types/api';
import {
  clearChecklistProgress,
  clearComparisons,
  isInComparison,
  loadChecklistProgress,
  loadComparisons,
  loadLastEvaluation,
  MAX_COMPARISON_ITEMS,
  removeComparison,
  saveComparison,
  saveLastEvaluation,
  toggleChecklistItem,
} from '../utils/storage';

function makeComparisonItem(id: string, model: string): SavedComparisonItem {
  const evaluation: EvaluationResponse = {
    evaluation_id: id,
    vehicle: {
      fipe_code: '005509-3',
      brand: 'VW - VolksWagen',
      model,
      model_year: 2020,
      fuel: 'Flex',
      reference_month: 'maio de 2026',
    },
    fipe: {
      price_brl: 76450,
      source: 'parallelum',
      cached: true,
      stale: false,
      history: [],
      trend_percent: -1.1,
    },
    fair_price: {
      min_brl: 73800,
      ideal_brl: 77700,
      max_brl: 80800,
      engine_version: 'heuristic-v1',
    },
    opportunity: {
      asking_price_brl: 71900,
      delta_vs_ideal_brl: -5800,
      delta_vs_ideal_percent: -7.46,
      verdict: 'excelente_oportunidade',
      label: 'Excelente oportunidade',
      summary: 'Abaixo do valor justo estimado.',
    },
    waterfall: [],
    risk_alerts: [],
    initial_costs: {
      uf: 'SP',
      ipva_rate_percent: 4,
      estimated_ipva_brl: 3058,
      transfer_fee_brl: 390,
      preventive_reserve_brl: 2293.5,
      total_estimated_brl: 5741.5,
      disclaimer: 'Estimativa.',
    },
    market_links: [],
  };

  return {
    id,
    savedAt: '2026-05-01T12:00:00Z',
    inputSnapshot: {
      mileage_km: 68000,
      uf: 'SP',
      condition: 'bom',
      asking_price_brl: 71900,
      inspection_status: 'aprovado',
      inspection_flags: [],
    },
    evaluation,
  };
}

describe('storage utils', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('salva até o limite de 4 veículos no comparador e rejeita duplicatas e excesso', () => {
    expect(MAX_COMPARISON_ITEMS).toBe(4);

    for (let i = 1; i <= 4; i += 1) {
      const res = saveComparison(makeComparisonItem(`eval-${i}`, `Polo ${i}`));
      expect(res.added).toBe(true);
      expect(res.items).toHaveLength(i);
    }

    const dup = saveComparison(makeComparisonItem('eval-2', 'Polo 2'));
    expect(dup.added).toBe(false);
    expect(dup.reason).toBe('duplicate');

    const overflow = saveComparison(makeComparisonItem('eval-5', 'Polo 5'));
    expect(overflow.added).toBe(false);
    expect(overflow.reason).toBe('limit');
    expect(loadComparisons()).toHaveLength(4);
    expect(isInComparison('eval-3')).toBe(true);

    const afterRemove = removeComparison('eval-2');
    expect(afterRemove).toHaveLength(3);
    expect(isInComparison('eval-2')).toBe(false);

    clearComparisons();
    expect(loadComparisons()).toHaveLength(0);
  });

  it('persiste e alterna itens do checklist de vistoria por veículo', () => {
    const evalId = 'eval-checklist-1';
    expect(loadChecklistProgress(evalId).checkedIds).toEqual([]);

    const step1 = toggleChecklistItem(evalId, 'doc-renavam');
    expect(step1.checkedIds).toEqual(['doc-renavam']);

    const step2 = toggleChecklistItem(evalId, 'mec-partida');
    expect(step2.checkedIds).toEqual(['doc-renavam', 'mec-partida']);

    const step3 = toggleChecklistItem(evalId, 'doc-renavam');
    expect(step3.checkedIds).toEqual(['mec-partida']);

    const cleared = clearChecklistProgress(evalId);
    expect(cleared.checkedIds).toEqual([]);
  });

  it('salva e recupera a última avaliação realizada', () => {
    const item = makeComparisonItem('eval-last', 'Corolla XEi');
    saveLastEvaluation({
      evaluation: item.evaluation,
      inputSnapshot: item.inputSnapshot,
      savedAt: item.savedAt,
    });

    const loaded = loadLastEvaluation();
    expect(loaded?.evaluation.evaluation_id).toBe('eval-last');
    expect(loaded?.evaluation.vehicle.model).toBe('Corolla XEi');
  });
});
