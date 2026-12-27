import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PrintableReport } from '../components/PrintableReport';
import { buildPrintDocumentTitle } from '../utils/printReport';
import type { PrintReportJob, ReportVehicleEntry } from '../types/budget';

function makeEntry(
  id: string,
  options: {
    vehicleType?: 'cars' | 'motorcycles';
    brand?: string;
    model?: string;
    nickname?: string;
    askingPrice?: number;
    idealPrice?: number;
    deltaPercent?: number;
    totalInitial?: number;
  } = {},
): ReportVehicleEntry {
  const vehicleType = options.vehicleType ?? 'cars';
  return {
    id,
    nickname: options.nickname ?? '',
    checkedChecklistIds: vehicleType === 'motorcycles' ? ['moto-doc-chassi'] : ['doc-renavam'],
    inputSnapshot: {
      vehicle_type: vehicleType,
      mileage_km: vehicleType === 'motorcycles' ? 22000 : 68000,
      uf: 'SP',
      condition: 'bom',
      asking_price_brl: options.askingPrice ?? 71900,
      inspection_status: 'aprovado',
      inspection_flags: [],
    },
    evaluation: {
      evaluation_id: id,
      vehicle: {
        vehicle_type: vehicleType,
        fipe_code: vehicleType === 'motorcycles' ? '827112-4' : '005509-3',
        brand: options.brand ?? 'VW - VolksWagen',
        model: options.model ?? 'Polo 1.0 200 TSI',
        model_year: 2022,
        fuel: 'Flex',
        reference_month: 'maio de 2026',
      },
      fipe: {
        price_brl: 76450,
        source: 'parallelum',
        cached: true,
        stale: false,
        history: [],
        trend_percent: -1.2,
      },
      fair_price: {
        min_brl: 73800,
        ideal_brl: options.idealPrice ?? 77700,
        max_brl: 80800,
        engine_version: 'heuristic-v1',
      },
      opportunity: {
        asking_price_brl: options.askingPrice ?? 71900,
        delta_vs_ideal_brl: -5800,
        delta_vs_ideal_percent: options.deltaPercent ?? -7.5,
        verdict: 'excelente_oportunidade',
        label: 'Excelente oportunidade',
        summary: 'Abaixo do valor ideal estimado.',
      },
      waterfall: [
        {
          code: 'FIPE_BASE',
          label: 'Valor Base Tabela FIPE',
          category: 'base',
          impact_percent: 0,
          impact_brl: 76450,
          explanation: 'Referência oficial.',
        },
      ],
      risk_alerts: [
        {
          severity: 'info',
          code: 'INFO_CHECK',
          title: 'Revisar notas fiscais',
          message: 'Confirme histórico de revisões.',
        },
      ],
      initial_costs: {
        uf: 'SP',
        ipva_rate_percent: 4,
        estimated_ipva_brl: 3058,
        transfer_fee_brl: 390,
        preventive_reserve_brl: 2293.5,
        total_estimated_brl: options.totalInitial ?? 5741.5,
        disclaimer: 'Valores estimados.',
      },
      market_links: [
        { portal: 'Webmotors', url: 'https://www.webmotors.com.br/carros/estoque/vw/polo' },
      ],
    },
    dossier: {
      status: 'ready',
      cached: true,
      cached_until: null,
      model_used: 'gemini-2.5-flash',
      disclaimer: 'Conteúdo gerado por IA.',
      dossier: {
        executive_summary: 'Excelente conjunto mecânico e revenda forte.',
        market_history: 'Plataforma consolidada no mercado brasileiro.',
        pros: ['Boa segurança'],
        cons: ['Acabamento simples'],
        chronic_issues: [
          {
            component: 'Bicos injetores',
            severity: 'alta',
            what_to_check: 'Testar partida a frio.',
            video_search_url: 'https://www.youtube.com/results?search_query=polo+bicos',
            image_search_url: 'https://www.google.com/search?tbm=isch&q=polo+bicos',
          },
        ],
        negotiation_tips: ['Verifique estado dos pneus.'],
      },
    },
  };
}

describe('PrintableReport', () => {
  it('renderiza ficha completa no modo single com FIPE, waterfall, Dossiê IA, custos, checklist e aviso ético', () => {
    const job: PrintReportJob = {
      mode: 'single',
      issuedAt: '2026-05-10T14:30:00Z',
      item: makeEntry('single-1', { nickname: 'Polo prata loja centro' }),
    };

    render(<PrintableReport job={job} />);

    expect(screen.getByTestId('printable-sheet-single-1')).toBeInTheDocument();
    expect(screen.getByText(/Apelido: Polo prata loja centro/i)).toBeInTheDocument();
    expect(screen.getByText('Valor Base Tabela FIPE')).toBeInTheDocument();
    expect(screen.getByText(/Excelente conjunto mecânico/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver vídeos no YouTube/i })).toBeInTheDocument();
    expect(screen.getByText(/1 de \d+ conferidos/i)).toBeInTheDocument();
    expect(screen.getByText(/Aviso ético e de transparência/i)).toBeInTheDocument();
  });

  it('renderiza quadro comparativo e fichas individuais no modo comparison', () => {
    const car = makeEntry('cmp-car', {
      vehicleType: 'cars',
      brand: 'VW',
      model: 'Polo TSI',
      deltaPercent: -7.5,
      totalInitial: 5700,
    });
    const moto = makeEntry('cmp-moto', {
      vehicleType: 'motorcycles',
      brand: 'Yamaha',
      model: 'Fazer FZ25',
      deltaPercent: -2.0,
      totalInitial: 1500,
    });

    const job: PrintReportJob = {
      mode: 'comparison',
      issuedAt: '2026-05-10T14:30:00Z',
      items: [car, moto],
    };

    render(<PrintableReport job={job} />);

    expect(screen.getByTestId('printable-comparison-overview')).toBeInTheDocument();
    expect(screen.getByText('Quadro Comparativo Lado a Lado')).toBeInTheDocument();
    expect(screen.getByText('Melhor oportunidade')).toBeInTheDocument();
    expect(screen.getByText('Menor custo inicial')).toBeInTheDocument();

    expect(screen.getByTestId('printable-sheet-cmp-car')).toHaveClass('print-break-before');
    expect(screen.getByTestId('printable-sheet-cmp-moto')).toHaveClass('print-break-before');
    expect(screen.getByText(/Chassi, Carenagem e Sinais de Queda/i)).toBeInTheDocument();
    expect(screen.getAllByText('1 alerta')).toHaveLength(2);
  });

  it('gera nome de arquivo PDF no padrão AutoJusto_marca_orcamento_data', () => {
    const singleWithNickname: PrintReportJob = {
      mode: 'single',
      issuedAt: '2026-12-26T15:30:00-03:00',
      item: makeEntry('s-1', {
        vehicleType: 'motorcycles',
        brand: 'YAMAHA',
        model: 'FZ25 250 FAZER FLEX',
        nickname: 'Fazer azul loja do centro',
      }),
    };
    expect(buildPrintDocumentTitle(singleWithNickname)).toBe(
      'AutoJusto_YAMAHA_Fazer-azul-loja-do-centro_26-12-2026',
    );

    const singleWithoutNickname: PrintReportJob = {
      mode: 'single',
      issuedAt: '2026-12-26T15:30:00-03:00',
      item: makeEntry('s-2', {
        brand: 'VW - VolksWagen',
        model: 'Polo 1.0 200 TSI',
      }),
    };
    expect(buildPrintDocumentTitle(singleWithoutNickname)).toBe(
      'AutoJusto_VW_Polo-1-0-200-TSI-2022_26-12-2026',
    );

    const comparisonJob: PrintReportJob = {
      mode: 'comparison',
      issuedAt: '2026-12-26T15:30:00-03:00',
      items: [
        makeEntry('c-1', { brand: 'YAMAHA', model: 'FZ25' }),
        makeEntry('c-2', { brand: 'Fiat', model: 'Argo' }),
      ],
    };
    expect(buildPrintDocumentTitle(comparisonJob)).toBe(
      'AutoJusto_YAMAHA-Fiat_Comparativo-2-veiculos_26-12-2026',
    );
  });
});
