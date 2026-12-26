import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OpportunityThermometer } from '../components/OpportunityThermometer';
import type { FairPriceRange, OpportunityAnalysis } from '../types/api';

const FAIR_PRICE: FairPriceRange = {
  min_brl: 73800,
  ideal_brl: 77700,
  max_brl: 80800,
  engine_version: 'heuristic-v1',
};

describe('OpportunityThermometer', () => {
  it('renderiza badge acessível e medidor ARIA para excelente oportunidade', () => {
    const opportunity: OpportunityAnalysis = {
      asking_price_brl: 71900,
      delta_vs_ideal_brl: -5800,
      delta_vs_ideal_percent: -7.46,
      verdict: 'excelente_oportunidade',
      label: 'Excelente oportunidade',
      summary: 'O preço pedido está 7,5% abaixo do valor justo estimado.',
    };

    render(<OpportunityThermometer opportunity={opportunity} fairPrice={FAIR_PRICE} />);

    expect(screen.getByTestId('verdict-badge')).toHaveTextContent('Excelente oportunidade');
    expect(screen.getByText('R$ 71.900')).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute(
      'aria-valuetext',
      'Excelente oportunidade (R$ 71.900)',
    );
  });

  it('renderiza alerta visual e textual quando o veredito é suspeito', () => {
    const opportunity: OpportunityAnalysis = {
      asking_price_brl: 52000,
      delta_vs_ideal_brl: -25700,
      delta_vs_ideal_percent: -33.1,
      verdict: 'suspeito_muito_abaixo',
      label: 'Suspeito',
      summary: 'Valor muito abaixo do mercado: redobre a atenção.',
    };

    render(<OpportunityThermometer opportunity={opportunity} fairPrice={FAIR_PRICE} />);

    expect(screen.getByTestId('verdict-badge')).toHaveTextContent('Suspeito');
    expect(screen.getByText(opportunity.summary)).toBeInTheDocument();
  });

  it('exibe orientação amigável quando o usuário não informou preço pedido', () => {
    render(<OpportunityThermometer opportunity={null} fairPrice={FAIR_PRICE} />);

    expect(screen.getByText(/Você ainda não informou o preço pedido/i)).toBeInTheDocument();
    expect(screen.getByText(/R\$ 73\.800/)).toBeInTheDocument();
  });
});
