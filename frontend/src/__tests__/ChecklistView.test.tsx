import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChecklistView } from '../pages/ChecklistView';
import type { ChronicIssue, EvaluationResponse } from '../types/api';

const MOCK_EVALUATION: EvaluationResponse = {
  evaluation_id: 'eval-checklist-visual',
  vehicle: {
    fipe_code: '005509-3',
    brand: 'VW - VolksWagen',
    model: 'Polo 1.0 200 TSI',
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
  opportunity: null,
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

const MOCK_CHRONIC_ISSUES: ChronicIssue[] = [
  {
    component: 'Bicos injetores e bomba de alta',
    severity: 'alta',
    what_to_check: 'Observar partida a frio.',
    video_search_url:
      'https://www.youtube.com/results?search_query=VW+Polo+bicos+injetores',
    image_search_url: 'https://www.google.com/search?tbm=isch&q=VW+Polo+bicos+injetores',
  },
];

describe('ChecklistView — pontos crônicos com links visuais', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renderiza botões de vídeo e fotos sem acionar o checkbox ao clicar neles', async () => {
    const user = userEvent.setup();

    render(
      <ChecklistView
        evaluation={MOCK_EVALUATION}
        chronicIssues={MOCK_CHRONIC_ISSUES}
      />,
    );

    const videoLink = screen.getByRole('link', { name: /Ver vídeos no YouTube/i });
    const photoLink = screen.getByRole('link', { name: /Ver fotos/i });

    expect(videoLink).toHaveAttribute('target', '_blank');
    expect(videoLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(photoLink).toHaveAttribute('target', '_blank');
    expect(photoLink).toHaveAttribute('rel', 'noopener noreferrer');

    const chronicCheckbox = screen.getByLabelText(/Bicos injetores e bomba de alta/i);
    expect(chronicCheckbox).not.toBeChecked();

    await user.click(videoLink);
    await user.click(photoLink);
    expect(chronicCheckbox).not.toBeChecked();

    // Tocar no item em si continua marcando normalmente
    await user.click(chronicCheckbox);
    expect(chronicCheckbox).toBeChecked();
  });

  it('exibe checklist específico para motos quando vehicle_type é motorcycles', () => {
    const motoEvaluation: EvaluationResponse = {
      ...MOCK_EVALUATION,
      evaluation_id: 'eval-moto-checklist',
      vehicle: {
        ...MOCK_EVALUATION.vehicle,
        vehicle_type: 'motorcycles',
        brand: 'Yamaha',
        model: 'Fazer FZ25 ABS',
        model_year: 2022,
      },
    };

    render(<ChecklistView evaluation={motoEvaluation} chronicIssues={[]} />);

    expect(screen.getByText('Moto')).toBeInTheDocument();
    expect(screen.getByText('Chassi, Carenagem e Sinais de Queda')).toBeInTheDocument();
    expect(screen.getByText(/Batentes de guidão íntegros/i)).toBeInTheDocument();
    expect(screen.getByText(/Kit relação/i)).toBeInTheDocument();
  });
});
