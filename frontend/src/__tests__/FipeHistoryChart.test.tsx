import { useRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FipeHistoryChart } from '../components/FipeHistoryChart';
import type { FipeHistoryPoint } from '../types/api';

const INVERTED_HISTORY: FipeHistoryPoint[] = [
  { month: 'dezembro de 2026', price_brl: 100000 },
  { month: 'novembro de 2026', price_brl: 100500 },
  { month: 'outubro de 2026', price_brl: 101000 },
];

function ChartInsideCardHarness() {
  const cardRef = useRef<HTMLElement | null>(null);
  return (
    <div>
      <button type="button">Fora do card principal</button>
      <section ref={cardRef} aria-label="Faixa justa estimada">
        <button type="button">Dentro do card principal</button>
        <FipeHistoryChart
          history={INVERTED_HISTORY}
          trendPercent={1.0}
          dismissBoundaryRef={cardRef}
        />
      </section>
    </div>
  );
}

describe('FipeHistoryChart', () => {
  it('ordena meses cronologicamente, expande apenas o gráfico e só recolhe em cliques dentro do limite do card', () => {
    render(<ChartInsideCardHarness />);

    const collapsedSlot = screen.getByTestId('fipe-history-collapsed');
    const expandedSlot = screen.getByTestId('fipe-history-expanded');

    // Estado recolhido: 3 cartões de mês + 4º cartão clicável do gráfico
    expect(collapsedSlot).toHaveAttribute('data-state', 'open');
    expect(expandedSlot).toHaveAttribute('data-state', 'closed');

    const expandBtn = within(collapsedSlot).getByRole('button', {
      name: /Expandir gráfico de oscilação FIPE/i,
    });
    // Tendência recalculada corretamente na ordem cronológica (out 101k -> dez 100k = -1,0%)
    expect(expandBtn).toHaveTextContent('-1,0%');

    // Expande ao clicar no 4º retângulo: somente o gráfico fica aberto (sem cartões redundantes abaixo)
    fireEvent.click(expandBtn);
    expect(collapsedSlot).toHaveAttribute('data-state', 'closed');
    expect(expandedSlot).toHaveAttribute('data-state', 'open');
    expect(
      within(expandedSlot).getByRole('img', {
        name: /Oscilação da Tabela FIPE nos últimos 3 meses/i,
      }),
    ).toBeInTheDocument();
    // No modo expandido, cada mês aparece uma única vez (apenas no eixo do gráfico SVG)
    expect(within(expandedSlot).getAllByText('Out/26')).toHaveLength(1);
    expect(within(expandedSlot).getAllByText('Nov/26')).toHaveLength(1);
    expect(within(expandedSlot).getAllByText('Dez/26')).toHaveLength(1);

    // Clicar FORA do card "Faixa justa estimada" (ex.: ao ajustar a tela para print) NÃO recolhe
    fireEvent.click(screen.getByRole('button', { name: 'Fora do card principal' }));
    expect(expandedSlot).toHaveAttribute('data-state', 'open');
    expect(collapsedSlot).toHaveAttribute('data-state', 'closed');

    // Clicar DENTRO do card "Faixa justa estimada" fora do gráfico recolhe suavemente
    fireEvent.click(screen.getByRole('button', { name: 'Dentro do card principal' }));
    expect(collapsedSlot).toHaveAttribute('data-state', 'open');
    expect(expandedSlot).toHaveAttribute('data-state', 'closed');
  });

  it('recolhe o gráfico expandido ao pressionar Escape', () => {
    render(<FipeHistoryChart history={INVERTED_HISTORY} trendPercent={-1.0} />);

    const collapsedSlot = screen.getByTestId('fipe-history-collapsed');
    const expandedSlot = screen.getByTestId('fipe-history-expanded');

    fireEvent.click(
      within(collapsedSlot).getByRole('button', { name: /Expandir gráfico de oscilação FIPE/i }),
    );
    expect(expandedSlot).toHaveAttribute('data-state', 'open');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(collapsedSlot).toHaveAttribute('data-state', 'open');
    expect(expandedSlot).toHaveAttribute('data-state', 'closed');
  });

  it('abre modo tela cheia com título do veículo e fecha ao clicar em fechar ou pressionar Escape', () => {
    render(
      <FipeHistoryChart
        history={INVERTED_HISTORY}
        trendPercent={-1.0}
        vehicleTitle="Fiat ARGO HGT 1.8 16V Flex Aut. 2020"
        referenceMonth="dezembro de 2026"
      />,
    );

    const collapsedSlot = screen.getByTestId('fipe-history-collapsed');
    const expandedSlot = screen.getByTestId('fipe-history-expanded');

    fireEvent.click(
      within(collapsedSlot).getByRole('button', { name: /Expandir gráfico de oscilação FIPE/i }),
    );
    fireEvent.click(
      within(expandedSlot).getByRole('button', { name: /Abrir gráfico FIPE em tela cheia/i }),
    );

    const fullscreen = screen.getByTestId('fipe-history-fullscreen');
    expect(fullscreen).toBeInTheDocument();
    expect(
      within(fullscreen).getByText('Fiat ARGO HGT 1.8 16V Flex Aut. 2020'),
    ).toBeInTheDocument();

    // Escape fecha apenas a tela cheia, preservando o gráfico inline aberto
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('fipe-history-fullscreen')).not.toBeInTheDocument();
    expect(expandedSlot).toHaveAttribute('data-state', 'open');
  });

  it('não renderiza quando há menos de 2 meses de histórico', () => {
    const { container } = render(
      <FipeHistoryChart
        history={[{ month: 'dezembro de 2026', price_brl: 90000 }]}
        trendPercent={null}
      />,
    );
    expect(container.firstChild).toBeNull();
  });
});
