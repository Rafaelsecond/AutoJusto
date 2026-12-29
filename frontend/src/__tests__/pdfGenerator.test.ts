import { describe, expect, it, vi } from 'vitest';
import { getChronicItemId, sortChronicIssues } from '../data/checklistItems';
import type { ChronicIssue } from '../types/api';
import type { PrintReportJob, ReportVehicleEntry } from '../types/budget';
import {
  buildPdfDocument,
  downloadPdfReport,
  sanitizePdfText,
} from '../utils/pdfGenerator';

function makeEntry(
  id: string,
  options: {
    vehicleType?: 'cars' | 'motorcycles';
    brand?: string;
    model?: string;
    modelYear?: number;
    nickname?: string;
    unsafeLink?: boolean;
  } = {},
): ReportVehicleEntry {
  const vehicleType = options.vehicleType ?? 'motorcycles';
  const isMoto = vehicleType === 'motorcycles';
  return {
    id,
    nickname: options.nickname ?? 'Fazer azul loja do centro',
    checkedChecklistIds: isMoto ? ['moto-doc-chassi', 'moto-relacao'] : ['doc-renavam'],
    inputSnapshot: {
      vehicle_type: vehicleType,
      mileage_km: isMoto ? 24000 : 68000,
      uf: 'SP',
      condition: 'bom',
      asking_price_brl: isMoto ? 19500 : 71900,
      inspection_status: 'aprovado',
      inspection_flags: [],
    },
    evaluation: {
      evaluation_id: id,
      vehicle: {
        vehicle_type: vehicleType,
        fipe_code: isMoto ? '827112-4' : '005509-3',
        brand: options.brand ?? 'YAMAHA',
        model: options.model ?? 'FZ25 FAZER ABS',
        model_year: options.modelYear ?? 2023,
        fuel: 'Gasolina',
        reference_month: 'dezembro de 2026',
      },
      fipe: {
        price_brl: isMoto ? 20500 : 76450,
        source: 'parallelum',
        cached: true,
        stale: false,
        history: [],
        trend_percent: -1.4,
      },
      fair_price: {
        min_brl: isMoto ? 19300 : 73800,
        ideal_brl: isMoto ? 20300 : 77700,
        max_brl: isMoto ? 21100 : 80800,
        engine_version: 'heuristic-v1',
      },
      opportunity: {
        asking_price_brl: isMoto ? 19500 : 71900,
        delta_vs_ideal_brl: isMoto ? -800 : -5800,
        delta_vs_ideal_percent: isMoto ? -3.9 : -7.5,
        verdict: 'excelente_oportunidade',
        label: 'Excelente oportunidade',
        summary: 'Preço pedido abaixo do valor ideal estimado.',
      },
      waterfall: [
        {
          code: 'FIPE_BASE',
          label: 'Valor Base Tabela FIPE',
          category: 'base',
          impact_percent: 0,
          impact_brl: isMoto ? 20500 : 76450,
          explanation: 'Referência oficial do mês.',
        },
        {
          code: 'HISTORY',
          label: 'Histórico documentado',
          category: 'history',
          impact_percent: 2.0,
          impact_brl: 410,
          explanation: 'Único dono com revisões em dia.',
        },
      ],
      risk_alerts: [
        {
          severity: 'warning',
          code: 'CHECK_CHAIN',
          title: 'Conferir kit relação',
          message: 'Verifique folga da corrente e desgaste da coroa.',
        },
      ],
      initial_costs: {
        uf: 'SP',
        ipva_rate_percent: 2.0,
        estimated_ipva_brl: 410,
        transfer_fee_brl: 390,
        preventive_reserve_brl: 615,
        total_estimated_brl: 1415,
        disclaimer: 'Valores estimados para planejamento.',
      },
      market_links: [
        {
          portal: 'MOTO.com.br',
          url: 'https://www.moto.com.br/comprar?q=Yamaha+FZ25+2023',
        },
        {
          portal: 'Webmotors',
          url: 'https://www.webmotors.com.br/motos/estoque/yamaha/fz25',
        },
        ...(options.unsafeLink
          ? [{ portal: 'Malicioso', url: 'javascript:alert(1)' }]
          : []),
      ],
    },
    dossier: {
      status: 'ready',
      cached: false,
      cached_until: null,
      model_used: 'gemini-2.5-flash',
      disclaimer: 'Conteúdo gerado por IA como apoio informativo.',
      dossier: {
        executive_summary: 'Naked 250cc confiável — ótima liquidez e manutenção simples.',
        market_history: 'Evolução da consagrada Fazer 250 com freios ABS.',
        pros: ['Motor resistente', 'Boa revenda'],
        cons: ['Suspensão traseira firme'],
        chronic_issues: [
          {
            component: 'Retentores das bengalas',
            severity: 'alta',
            what_to_check: 'Verificar se há marcas de óleo nos tubos dianteiros.',
            video_search_url:
              'https://www.youtube.com/results?search_query=Yamaha+FZ25+retentor+bengala',
            image_search_url:
              'https://www.google.com/search?tbm=isch&q=Yamaha+FZ25+retentor+bengala',
          },
          ...(options.unsafeLink
            ? [
                {
                  component: 'Link inseguro',
                  severity: 'baixa' as const,
                  what_to_check: 'Não deve virar URI clicável no PDF.',
                  video_search_url: 'javascript:alert(1)',
                  image_search_url: 'https://evil.example.com/phishing',
                },
              ]
            : []),
        ],
        negotiation_tips: ['Confira data DOT dos pneus antes de fechar.'],
        quick_specs: {
          engine: '249 cc monocilíndrico (21,5 cv)',
          transmission: 'Manual de 5 marchas',
          fuel_consumption: '30 km/l cidade · 28 km/l estrada',
          capacity_label: 'Tanque',
          capacity_value: '14 litros',
        },
        insurance_profile: {
          risk_level: 'alto',
          summary: 'Naked 250 muito visada para furto em capitais.',
        },
      },
    },
  };
}

function pdfBufferToLatin1(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let result = '';
  for (let i = 0; i < bytes.length; i += 1) {
    result += String.fromCharCode(bytes[i]);
  }
  return result;
}

describe('pdfGenerator', () => {
  it('sanitiza caracteres fora do Latin-1 preservando acentos do português', () => {
    const clean = sanitizePdfText('Avaliação — preço justo • único dono ✓ “ótimo” → conferir…');
    expect(clean).toBe('Avaliação - preço justo - único dono OK "ótimo" -> conferir...');
    expect(clean).not.toMatch(/[^\x20-\x7E\xA0-\xFF]/);
  });

  it('gera PDF vetorial real com links nativos /URI clicáveis, título "3. AVALIAÇÃO AUTOJUSTO IA" e bloqueia URLs inseguras', () => {
    const job: PrintReportJob = {
      mode: 'single',
      issuedAt: '2026-12-26T18:30:00Z',
      item: makeEntry('moto-1', { unsafeLink: true }),
    };

    const doc = buildPdfDocument(job);
    const rawPdf = pdfBufferToLatin1(doc.output('arraybuffer'));

    // Header PDF válido
    expect(rawPdf.startsWith('%PDF-')).toBe(true);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);

    // Anotações nativas clicáveis (/Subtype /Link + /URI) para YouTube, Google Imagens e portais
    expect(rawPdf).toContain('/Subtype /Link');
    expect(rawPdf).toContain(
      '/URI (https://www.youtube.com/results?search_query=Yamaha+FZ25+retentor+bengala)',
    );
    expect(rawPdf).toContain(
      '/URI (https://www.google.com/search?tbm=isch&q=Yamaha+FZ25+retentor+bengala)',
    );
    expect(rawPdf).toContain('/URI (https://www.moto.com.br/comprar?q=Yamaha+FZ25+2023)');
    expect(rawPdf).toContain('/URI (https://www.webmotors.com.br/motos/estoque/yamaha/fz25)');

    // URLs perigosas / fora da allowlist NÃO podem entrar como URI clicável
    expect(rawPdf).not.toContain('javascript:alert(1)');
    expect(rawPdf).not.toContain('evil.example.com');

    // Título exato solicitado ("3. AVALIAÇÃO AUTOJUSTO IA") e bloco v4 sem mojibake UTF-8
    expect(rawPdf).toContain('(3. AVALIAÇÃO AUTOJUSTO IA)');
    expect(rawPdf).toContain('(FICHA RÁPIDA, CONSUMO E SEGURO \\(REFERÊNCIA\\))');
    expect(rawPdf).not.toMatch(/Ã[§£©³¡ªº]|â€/);
  });

  it('gera PDF comparativo multipáginas e retorna o nome exato AutoJusto_<marca>_<orcamento>_<DD-MM-AAAA>.pdf', () => {
    const singleJob: PrintReportJob = {
      mode: 'single',
      issuedAt: '2026-12-26T15:00:00Z',
      item: makeEntry('moto-single', {
        brand: 'YAMAHA',
        nickname: 'Fazer azul loja do centro',
      }),
    };

    const comparisonJob: PrintReportJob = {
      mode: 'comparison',
      issuedAt: '2026-12-26T15:00:00Z',
      items: [
        makeEntry('cmp-1', { vehicleType: 'motorcycles', brand: 'YAMAHA', model: 'FZ25' }),
        makeEntry('cmp-2', {
          vehicleType: 'cars',
          brand: 'Fiat',
          model: 'Argo Drive',
          nickname: 'Argo branco',
        }),
      ],
    };

    const comparisonDoc = buildPdfDocument(comparisonJob);
    // Página 1 (Quadro Comparativo) + pelo menos 1 página por veículo = >= 3 páginas
    expect(comparisonDoc.getNumberOfPages()).toBeGreaterThanOrEqual(3);

    const saveSpy = vi.fn();
    const singleFilename = downloadPdfReport(singleJob, saveSpy);
    expect(singleFilename).toBe('AutoJusto_YAMAHA_Fazer-azul-loja-do-centro_26-12-2026.pdf');

    const comparisonFilename = downloadPdfReport(comparisonJob, saveSpy);
    expect(comparisonFilename).toBe('AutoJusto_YAMAHA-Fiat_Comparativo-2-veiculos_26-12-2026.pdf');

    expect(saveSpy).toHaveBeenNthCalledWith(1, expect.anything(), singleFilename);
    expect(saveSpy).toHaveBeenNthCalledWith(2, expect.anything(), comparisonFilename);
  });

  it('quebra títulos longos de pontos crônicos (150 chars) e mantém IDs consistentes com sortChronicIssues', () => {
    const longComponentTitle =
      'Conjunto completo de corrente de comando, tensor hidráulico, guias plásticas superiores e bomba de alta pressão do sistema de injeção eletrônica direta';
    expect(longComponentTitle.length).toBeGreaterThanOrEqual(150);

    const unsortedIssues: ChronicIssue[] = [
      {
        component: 'Acabamento plástico lateral',
        severity: 'baixa',
        what_to_check: 'Verificar encaixes.',
      },
      {
        component: longComponentTitle,
        severity: 'alta',
        what_to_check: 'Ouvir ruído metálico na partida a frio.',
      },
      {
        component: 'Retentores de bengala',
        severity: 'media',
        what_to_check: 'Conferir ausência de óleo nos tubos.',
      },
    ];

    const sorted = sortChronicIssues(unsortedIssues);
    expect(sorted.map((i) => i.severity)).toEqual(['alta', 'media', 'baixa']);

    // Marca exatamente o item de severidade alta (índice 0 após sortChronicIssues)
    const highItemId = getChronicItemId(sorted[0], 0);
    const entry = makeEntry('moto-long-chronic', { vehicleType: 'motorcycles' });
    entry.checkedChecklistIds = [highItemId];
    entry.dossier = {
      ...entry.dossier!,
      dossier: {
        ...entry.dossier!.dossier!,
        chronic_issues: unsortedIssues,
      },
    };

    const doc = buildPdfDocument({
      mode: 'single',
      issuedAt: '2026-12-26T18:30:00Z',
      item: entry,
    });
    const rawPdf = pdfBufferToLatin1(doc.output('arraybuffer'));

    // Confirma que o texto longo foi quebrado em múltiplas linhas no PDF (não ficou em uma linha única)
    expect(rawPdf).toContain('Conjunto completo de corrente de comando');
    expect(rawPdf).toContain('direta');
    expect(rawPdf).not.toContain(`(${longComponentTitle})`);
    // Confirma que o item crônico marcado via sortChronicIssues foi contabilizado (1 de 21 conferidos)
    expect(rawPdf).toContain('(1 de 21 conferidos)');
  });

  it('inclui o gráfico vetorial amplo de evolução FIPE (últimos 6 meses) no PDF quando há série histórica', () => {
    const entry = makeEntry('car-fipe-chart', {
      vehicleType: 'cars',
      brand: 'Fiat',
      model: 'ARGO HGT 1.8 16V Flex Aut.',
      modelYear: 2020,
    });
    entry.evaluation.fipe.history = [
      { month: 'dezembro de 2026', price_brl: 69138 },
      { month: 'novembro de 2026', price_brl: 71370 },
      { month: 'outubro de 2026', price_brl: 70137 },
      { month: 'setembro de 2026', price_brl: 69995 },
      { month: 'agosto de 2026', price_brl: 70388 },
      { month: 'julho de 2026', price_brl: 70733 },
    ];
    entry.evaluation.fipe.trend_percent = -2.3;

    const doc = buildPdfDocument({
      mode: 'single',
      issuedAt: '2026-12-29T18:30:00Z',
      item: entry,
    });
    const rawPdf = pdfBufferToLatin1(doc.output('arraybuffer'));

    expect(rawPdf).toContain('Tabela FIPE');
    expect(rawPdf).toContain('Jul/26');
    expect(rawPdf).toContain('Dez/26');
    expect(rawPdf).toContain('Queda: -2,3%');
  });
});
