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
        visual_search_query: 'VW Polo 200 TSI bicos injetores defeito',
        video_search_url:
          'https://www.youtube.com/results?search_query=VW+Polo+200+TSI+bicos+injetores',
        image_search_url:
          'https://www.google.com/search?tbm=isch&q=VW+Polo+200+TSI+bicos+injetores',
      },
      {
        component: 'Item com link inválido',
        severity: 'baixa',
        what_to_check: 'Testar bloqueio de URLs inseguras.',
        video_search_url: 'javascript:alert(1)',
        image_search_url: 'https://malicious.example.com/foto',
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
    expect(screen.queryByText('gemini-2.5-flash')).not.toBeInTheDocument();

    // Alerta compacto de pontos crônicos críticos já visível no Resumo & Mercado
    const summaryAlert = screen.getByTestId('summary-chronic-alert');
    expect(summaryAlert).toHaveTextContent(/1 ponto crônico de severidade alta/i);
    expect(summaryAlert).toHaveTextContent('Bicos injetores e bomba de alta');

    // Clicar no atalho do alerta leva direto para a aba Pontos Crônicos e rola até o topo da seção
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback: FrameRequestCallback) => {
        callback(0);
        return 1;
      });
    await user.click(screen.getByRole('button', { name: /Ver detalhes em Pontos Crônicos/i }));
    expect(screen.getByText('Severidade alta')).toBeInTheDocument();
    expect(scrollSpy).toHaveBeenCalledTimes(1);
    scrollSpy.mockRestore();
    rafSpy.mockRestore();

    await user.click(screen.getByRole('tab', { name: /Prós & Contras/i }));
    expect(screen.getByText('Consumo equilibrado')).toBeInTheDocument();
    expect(screen.getByText('Acabamento interno simples')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Pontos Crônicos/i }));
    expect(screen.getByText('Bicos injetores e bomba de alta')).toBeInTheDocument();
    expect(screen.getByText('Severidade alta')).toBeInTheDocument();

    const videoLinks = screen.getAllByRole('link', { name: /Ver vídeos no YouTube/i });
    const imageLinks = screen.getAllByRole('link', { name: /Ver fotos de referência/i });
    expect(videoLinks).toHaveLength(1);
    expect(imageLinks).toHaveLength(1);
    expect(videoLinks[0]).toHaveAttribute(
      'href',
      'https://www.youtube.com/results?search_query=VW+Polo+200+TSI+bicos+injetores',
    );
    expect(videoLinks[0]).toHaveAttribute('target', '_blank');
    expect(videoLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');
    expect(imageLinks[0]).toHaveAttribute(
      'href',
      'https://www.google.com/search?tbm=isch&q=VW+Polo+200+TSI+bicos+injetores',
    );
    expect(imageLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');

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

  it('exibe ficha rápida, consumo e estimativa de seguro com InfoPopovers quando presentes no Dossiê v4', async () => {
    const user = userEvent.setup();
    const v4Dossier: DossierResponse = {
      ...READY_DOSSIER,
      dossier: {
        ...READY_DOSSIER.dossier!,
        quick_specs: {
          engine: '1.0 200 TSI flex (128 cv)',
          transmission: 'Automático de 6 marchas',
          fuel_consumption: '11,5 km/l cidade · 14,2 km/l estrada (gasolina)',
          capacity_label: 'Porta-malas',
          capacity_value: '300 litros',
        },
        insurance_profile: {
          risk_level: 'medio',
          summary: 'Boa oferta de peças, mas visado em grandes capitais.',
        },
      },
    };

    render(
      <AiDossierSection
        status="loaded"
        data={v4Dossier}
        fipePriceBrl={75000}
        vehicleType="cars"
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByTestId('dossier-quick-specs')).toBeInTheDocument();
    expect(screen.getByText('1.0 200 TSI flex (128 cv)')).toBeInTheDocument();
    expect(screen.getByText('Automático de 6 marchas')).toBeInTheDocument();
    expect(screen.getByText('11,5 km/l cidade · 14,2 km/l estrada (gasolina)')).toBeInTheDocument();
    expect(screen.getByText('Porta-malas')).toBeInTheDocument();
    expect(screen.getByText('300 litros')).toBeInTheDocument();

    expect(screen.getByTestId('dossier-insurance-estimate')).toBeInTheDocument();
    expect(screen.getByText('Perfil médio')).toBeInTheDocument();
    expect(screen.getByText(/R\$ 3\.400 a R\$ 5\.250 \/ ano/)).toBeInTheDocument();
    expect(screen.getByText('Boa oferta de peças, mas visado em grandes capitais.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sobre a estimativa de seguro/i }));
    expect(screen.getByText(/pode variar até 3x/i)).toBeInTheDocument();
  });

  it('mantém retrocompatibilidade omitindo os cards v4 quando quick_specs e insurance_profile não existem', () => {
    render(
      <AiDossierSection
        status="loaded"
        data={READY_DOSSIER}
        fipePriceBrl={75000}
        vehicleType="cars"
        onRetry={vi.fn()}
      />,
    );

    expect(screen.queryByTestId('dossier-quick-specs')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dossier-insurance-estimate')).not.toBeInTheDocument();
  });
});
