import { beforeEach, describe, expect, it } from 'vitest';
import type { DossierResponse, EvaluationResponse, SavedComparisonItem } from '../types/api';
import type { SavedBudget } from '../types/budget';
import {
  clearChecklistProgress,
  clearComparisons,
  isInComparison,
  loadChecklistProgress,
  loadComparisons,
  loadLastEvaluation,
  loadSavedBudgets,
  MAX_BACKUP_BYTES,
  MAX_COMPARISON_ITEMS,
  MAX_NICKNAME_LENGTH,
  MAX_SAVED_BUDGETS,
  mergeImportedBudgets,
  parseBudgetsBackup,
  removeComparison,
  removeSavedBudget,
  saveBudget,
  saveComparison,
  saveLastEvaluation,
  serializeBudgetsBackup,
  toggleChecklistItem,
  updateBudgetDossier,
  updateBudgetNickname,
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

  it('salva, atualiza apelido/dossiê, remove e impõe limite de 20 em Meus Orçamentos', () => {
    expect(MAX_SAVED_BUDGETS).toBe(20);

    for (let i = 1; i <= 20; i += 1) {
      const base = makeComparisonItem(`budget-${i}`, `Modelo ${i}`);
      const budget: SavedBudget = {
        id: base.id,
        savedAt: base.savedAt,
        nickname: `Apelido ${i}`,
        evaluation: base.evaluation,
        dossier: null,
        inputSnapshot: base.inputSnapshot,
      };
      const res = saveBudget(budget);
      expect(res.saved).toBe(true);
    }

    expect(loadSavedBudgets()).toHaveLength(20);

    const overflowBase = makeComparisonItem('budget-21', 'Modelo 21');
    const overflow = saveBudget({
      id: overflowBase.id,
      savedAt: overflowBase.savedAt,
      nickname: 'Excedente',
      evaluation: overflowBase.evaluation,
      dossier: null,
      inputSnapshot: overflowBase.inputSnapshot,
    });
    expect(overflow.saved).toBe(false);
    expect(overflow.reason).toBe('limit');

    const longNickname = 'A'.repeat(90);
    updateBudgetNickname('budget-1', longNickname);
    const updated = loadSavedBudgets().find((b) => b.id === 'budget-1');
    expect(updated?.nickname).toHaveLength(MAX_NICKNAME_LENGTH);

    const dossier: DossierResponse = {
      status: 'ready',
      cached: false,
      cached_until: null,
      model_used: 'gemini-2.5-flash',
      disclaimer: 'IA',
      dossier: {
        executive_summary: 'Resumo',
        market_history: 'Mercado',
        pros: ['Bom'],
        cons: ['Simples'],
        chronic_issues: [],
        negotiation_tips: ['Negocie'],
      },
    };
    updateBudgetDossier('budget-1', dossier);
    expect(loadSavedBudgets().find((b) => b.id === 'budget-1')?.dossier?.status).toBe('ready');

    removeSavedBudget('budget-1');
    expect(loadSavedBudgets()).toHaveLength(19);
  });

  it('serializa, valida defensivamente e importa backup JSON filtrando URLs inseguras', () => {
    const base = makeComparisonItem('budget-safe', 'Fazer FZ25');
    base.evaluation.vehicle.vehicle_type = 'motorcycles';
    base.evaluation.market_links = [
      { portal: 'Moto.com.br', url: 'https://www.moto.com.br/comprar?q=fazer' },
      { portal: 'Evil', url: 'javascript:alert(1)' },
    ];

    const budget: SavedBudget = {
      id: base.id,
      savedAt: base.savedAt,
      nickname: 'Fazer azul loja centro',
      evaluation: base.evaluation,
      dossier: {
        status: 'ready',
        cached: false,
        cached_until: null,
        model_used: 'gemini-2.5-flash',
        disclaimer: 'IA',
        dossier: {
          executive_summary: 'Moto confiável',
          market_history: 'Boa liquidez',
          pros: ['Econômica'],
          cons: ['Banco firme'],
          chronic_issues: [
            {
              component: 'Relação',
              severity: 'media',
              what_to_check: 'Coroa e corrente',
              video_search_url: 'https://www.youtube.com/results?search_query=fazer+relacao',
              image_search_url: 'https://evil.example.com/phishing',
            },
          ],
          negotiation_tips: ['Olhe pneus'],
        },
      },
      inputSnapshot: base.inputSnapshot,
    };

    const rawBackup = serializeBudgetsBackup([budget]);
    const parsed = parseBudgetsBackup(rawBackup);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.budgets).toHaveLength(1);
      expect(parsed.budgets[0].evaluation.market_links).toHaveLength(1);
      expect(parsed.budgets[0].evaluation.market_links[0].portal).toBe('Moto.com.br');
      expect(
        parsed.budgets[0].dossier?.dossier?.chronic_issues[0].video_search_url,
      ).toContain('youtube.com');
      expect(parsed.budgets[0].dossier?.dossier?.chronic_issues[0].image_search_url).toBeNull();

      const merged1 = mergeImportedBudgets(parsed.budgets);
      expect(merged1.addedCount).toBe(1);

      const merged2 = mergeImportedBudgets(parsed.budgets);
      expect(merged2.addedCount).toBe(0);
      expect(merged2.skippedDuplicates).toBe(1);
    }

    expect(parseBudgetsBackup('nao-e-json').ok).toBe(false);
    expect(parseBudgetsBackup('{"budgets":[]}').ok).toBe(false);
    expect(parseBudgetsBackup('x'.repeat(MAX_BACKUP_BYTES + 10)).ok).toBe(false);
  });
});
