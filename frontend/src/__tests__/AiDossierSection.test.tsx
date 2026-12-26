import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AiDossierSection } from '../components/AiDossierSection';
import type { DossierResponse } from '../types/api';

const READY_DOSSIER: DossierResponse = {
  status: 'ready',
  cached: true,
  cached_until: '2026-06-25T17:30:00Z',
  model_used: 'gemini-2.5-flash',
  disclaimer: 'Conteúdo gerado por IA como apoio informativo.',
  dossier: {
    executive_summary: 'Hatch compacto eficiente e com ótima revenda.',
    market_history: 'Plataforma MQB com alta procura no mercado de usados.',
    pros: ['Consumo equilibrado', 'Boa segurança estrutural'],
    cons: ['Acabamento interno simples'],
    chronic_issues: [
      {
        component: 'Bicos injetores e bomba de alta',
        severity: 'alta',
        what_to_check: 'Avaliar marcha lenta a frio e histórico de combustível.',
      },
    ],
    negotiation_tips: ['Peça notas fiscais da revisão de 60 mil km.'],
  },
};

describe('AiDossierSection', () => {
  it('exibe conteúdo estruturado e permite navegar entre abas quando status é ready', async () => {
    const user = userEvent.setup();
    render(
      <AiDossierSection
        status="loaded"
        data={READY_DOSSIER}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByText('Hatch compacto eficiente e com ótima revenda.')).toBeInTheDocument();
    expect(screen.getByText('gemini-2.5-flash')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Prós & Contras/i }));
    expect(screen.getByText('Consumo equilibrado')).toBeInTheDocument();
    expect(screen.getByText('Acabamento interno simples')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Pontos Crônicos/i }));
    expect(screen.getByText('Bicos injetores e bomba de alta')).toBeInTheDocument();
    expect(screen.getByText('Severidade alta')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Dicas de Negociação/i }));
    expect(screen.getByText('Peça notas fiscais da revisão de 60 mil km.')).toBeInTheDocument();
  });

  it('faz degradação graciosa elegante quando status é unavailable e aciona retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const unavailableResponse: DossierResponse = {
      status: 'unavailable',
      cached: false,
      cached_until: null,
      model_used: null,
      disclaimer:
        'O Dossiê Inteligente por IA está temporariamente indisponível. A avaliação numérica FIPE segue 100% disponível.',
      dossier: null,
    };

    render(
      <AiDossierSection
        status="loaded"
        data={unavailableResponse}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByTestId('dossier-unavailable')).toBeInTheDocument();
    expect(screen.getByText(/temporariamente indisponível/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tentar carregar dossiê novamente/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
