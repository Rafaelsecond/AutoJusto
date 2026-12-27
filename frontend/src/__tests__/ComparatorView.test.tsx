import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ComparatorView } from '../pages/ComparatorView';
import type { EvaluationResponse, SavedComparisonItem } from '../types/api';

function buildEvaluation(id: string, model: string): EvaluationResponse {
  return {
    evaluation_id: id,
    vehicle: {
      vehicle_type: 'cars',
      fipe_code: '005509-3',
      brand: 'VW - VolksWagen',
      model,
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
      ideal_brl: 74500,
      max_brl: 78000,
      engine_version: 'heuristic-v1',
    },
    opportunity: {
      asking_price_brl: 71900,
      delta_vs_ideal_brl: -2600,
      delta_vs_ideal_percent: -3.5,
      verdict: 'preco_justo',
      label: 'Preço justo',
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
  };
}

function buildComparisonItem(id: string, model: string): SavedComparisonItem {
  return {
    id,
    savedAt: '2026-05-01T12:00:00Z',
    inputSnapshot: {
      vehicle_type: 'cars',
      mileage_km: 60000,
      uf: 'SP',
      condition: 'bom',
      asking_price_brl: 71900,
      inspection_status: 'aprovado',
      inspection_flags: [],
    },
    evaluation: buildEvaluation(id, model),
  };
}

describe('ComparatorView', () => {
  it('permite adicionar o veículo do laudo atual diretamente pela tela do Comparador', async () => {
    const user = userEvent.setup();
    const onAddCurrent = vi.fn();
    const currentEvaluation = buildEvaluation('eval-polo', 'Polo 1.0 TSI Comfortline');

    render(
      <ComparatorView
        items={[]}
        currentEvaluation={currentEvaluation}
        currentEvaluationInComparator={false}
        onAddCurrentEvaluation={onAddCurrent}
        onOpenEvaluation={vi.fn()}
        onRemoveItem={vi.fn()}
        onNewEvaluation={vi.fn()}
        onOpenExportModal={vi.fn()}
      />,
    );

    expect(screen.getByText(/Laudo atual pronto para comparar/i)).toBeInTheDocument();
    expect(screen.getByText(/VW - VolksWagen Polo 1.0 TSI Comfortline/i)).toBeInTheDocument();

    const addButton = screen.getByRole('button', { name: /Adicionar ao comparador/i });
    await user.click(addButton);

    expect(onAddCurrent).toHaveBeenCalledTimes(1);
  });

  it('oculta o atalho quando o laudo atual já está no comparador', () => {
    const currentEvaluation = buildEvaluation('eval-polo', 'Polo 1.0 TSI Comfortline');

    render(
      <ComparatorView
        items={[buildComparisonItem('eval-polo', 'Polo 1.0 TSI Comfortline')]}
        currentEvaluation={currentEvaluation}
        currentEvaluationInComparator={true}
        onAddCurrentEvaluation={vi.fn()}
        onOpenEvaluation={vi.fn()}
        onRemoveItem={vi.fn()}
        onNewEvaluation={vi.fn()}
        onOpenExportModal={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Laudo atual pronto para comparar/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Adicionar ao comparador/i })).not.toBeInTheDocument();
  });

  it('avisa sobre limite 4/4 sem exibir botão quando o comparador já está cheio', () => {
    const currentEvaluation = buildEvaluation('eval-5', 'Civic EXL');
    const items = [
      buildComparisonItem('eval-1', 'Polo'),
      buildComparisonItem('eval-2', 'Onix'),
      buildComparisonItem('eval-3', 'HB20'),
      buildComparisonItem('eval-4', 'Corolla'),
    ];

    render(
      <ComparatorView
        items={items}
        currentEvaluation={currentEvaluation}
        currentEvaluationInComparator={false}
        onAddCurrentEvaluation={vi.fn()}
        onOpenEvaluation={vi.fn()}
        onRemoveItem={vi.fn()}
        onNewEvaluation={vi.fn()}
        onOpenExportModal={vi.fn()}
      />,
    );

    expect(screen.getByText(/Limite de 4\/4 atingido/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Adicionar ao comparador/i })).not.toBeInTheDocument();
  });
});
