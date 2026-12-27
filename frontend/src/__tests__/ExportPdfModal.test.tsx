import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ExportPdfModal } from '../components/ExportPdfModal';
import type { SavedComparisonItem } from '../types/api';

function buildComparison(id: string, brand: string, model: string): SavedComparisonItem {
  return {
    id,
    savedAt: '2026-05-01T12:00:00Z',
    inputSnapshot: {
      vehicle_type: 'cars',
      mileage_km: 50000,
      uf: 'SP',
      condition: 'bom',
      asking_price_brl: 70000,
      inspection_status: 'aprovado',
      inspection_flags: [],
    },
    evaluation: {
      evaluation_id: id,
      vehicle: {
        vehicle_type: 'cars',
        fipe_code: '005509-3',
        brand,
        model,
        model_year: 2021,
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
      opportunity: null,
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

describe('ExportPdfModal', () => {
  it('permite selecionar veículos e alternar entre Relatório Unificado e Documentos Separados', async () => {
    const user = userEvent.setup();
    const onExportUnified = vi.fn();
    const onExportSingle = vi.fn();

    const items = [
      buildComparison('item-1', 'VW', 'Polo TSI'),
      buildComparison('item-2', 'Honda', 'Civic EXL'),
    ];

    render(
      <ExportPdfModal
        isOpen
        items={items}
        nicknamesById={{ 'item-2': 'Civic azul particular' }}
        onClose={vi.fn()}
        onExportUnified={onExportUnified}
        onExportSingle={onExportSingle}
      />,
    );

    // Todos marcados por padrão -> gerar PDF unificado com 2 veículos
    await user.click(screen.getByRole('button', { name: /Gerar PDF unificado \(2 veículos\)/i }));
    expect(onExportUnified).toHaveBeenCalledTimes(1);
    expect(onExportUnified).toHaveBeenCalledWith(items);

    // Desmarca o primeiro veículo -> botão reflete 1 veículo e prévia usa o apelido do item-2
    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);
    expect(
      screen.getByRole('button', { name: /Gerar PDF unificado \(1 veículo\)/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/AutoJusto_Honda_Civic-azul-particular_/i)).toBeInTheDocument();

    // Remarca e alterna para Documentos Separados
    await user.click(checkboxes[0]);
    await user.click(screen.getByRole('tab', { name: /Documentos Separados/i }));

    const singleButtons = screen.getAllByRole('button', { name: /^Gerar PDF$/i });
    expect(singleButtons).toHaveLength(2);

    await user.click(singleButtons[0]);
    expect(onExportSingle).toHaveBeenCalledWith(items[0]);
    expect(screen.getByText('Baixado ✓')).toBeInTheDocument();
  });
});
