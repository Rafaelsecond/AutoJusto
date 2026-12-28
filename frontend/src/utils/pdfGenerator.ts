import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  getChecklistItemsForVehicle,
  getChronicItemId,
  getTotalChecklistCount,
  getValidChecklistIds,
  sortChronicIssues,
} from '../data/checklistItems';
import type { ChronicSeverity, SavedComparisonItem } from '../types/api';
import type { PrintReportJob, ReportVehicleEntry } from '../types/budget';
import { findBestOpportunityId, findLowestInitialCostsId } from './comparator';
import {
  formatCurrency,
  formatMileage,
  formatPercent,
  formatSignedCurrency,
  UF_NAMES,
  VERDICT_LABELS,
} from './format';
import { estimateAnnualInsuranceRange } from './insuranceEstimate';
import { isSafeMarketUrl, isSafeVisualReferenceUrl } from './marketLinks';
import { buildPrintDocumentTitle } from './printReport';

type RgbTuple = [number, number, number];

// Paleta oficial do Design System AutoJusto (Claro Minimalista Editorial)
const COLORS = {
  primary: [41, 102, 126] as RgbTuple, // #29667E
  onPrimaryContainer: [13, 83, 107] as RgbTuple, // #0D536B
  primary95: [224, 244, 255] as RgbTuple, // #E0F4FF
  text: [21, 29, 33] as RgbTuple, // #151D21
  textMuted: [64, 72, 77] as RgbTuple, // #40484D
  outline: [87, 96, 100] as RgbTuple, // #576064
  border: [207, 216, 223] as RgbTuple, // #CFD8DF
  surfaceLow: [243, 246, 250] as RgbTuple, // #F3F6FA
  white: [255, 255, 255] as RgbTuple, // #FFFFFF
  success: [0, 109, 48] as RgbTuple, // #006D30
  successBg: [230, 246, 236] as RgbTuple, // #E6F6EC
  successText: [0, 33, 10] as RgbTuple, // #00210A
  greatDeal: [0, 106, 99] as RgbTuple, // #006A63
  greatDealBg: [229, 247, 245] as RgbTuple, // #E5F7F5
  warning: [155, 69, 0] as RgbTuple, // #9B4500
  warningBg: [255, 241, 232] as RgbTuple, // #FFF1E8
  warningText: [51, 18, 0] as RgbTuple, // #331200
  error: [186, 29, 29] as RgbTuple, // #BA1D1D
  errorBg: [255, 237, 234] as RgbTuple, // #FFEDEA
  errorText: [87, 0, 3] as RgbTuple, // #570003
};

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_X = 14;
const MARGIN_TOP = 14;
const FOOTER_RESERVED = 14;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 182mm
const MAX_Y = PAGE_HEIGHT - FOOTER_RESERVED;

const CHRONIC_SEVERITY_LABEL: Record<ChronicSeverity, string> = {
  alta: 'Severidade alta',
  media: 'Severidade média',
  baixa: 'Severidade baixa',
};

type AutoTableDoc = jsPDF & { lastAutoTable?: { finalY: number } };

/**
 * Garante texto 100% seguro para fontes padrão Latin-1/WinAnsi do jsPDF.
 * Preserva todos os acentos do português (á, é, í, ó, ú, ã, õ, ç, â, ê, ô, à)
 * e converte símbolos fora do Latin-1 (—, –, •, ✓, →, aspas curvas, emojis)
 * para equivalentes limpos, evitando qualquer caractere corrompido no PDF.
 */
export function sanitizePdfText(raw: string): string {
  return raw
    .replace(/\u00A0/g, ' ')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2713|\u2714/g, 'OK')
    // Remove caracteres fora do intervalo Latin-1 imprimível (ex.: emojis)
    .replace(/[^\x20-\x7E\xA0-\xFF\n\r\t]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function formatIssuedDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return sanitizePdfText(
    date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  );
}

function formatRiskAlertCount(count: number, criticalCount: number): string {
  if (count === 0) return 'Nenhum alerta';
  const base = `${count} ${count === 1 ? 'alerta' : 'alertas'}`;
  if (criticalCount <= 0) return base;
  return `${base} (${criticalCount} ${criticalCount === 1 ? 'crítico' : 'críticos'})`;
}

function toComparisonShape(entry: ReportVehicleEntry): SavedComparisonItem {
  return {
    id: entry.id,
    savedAt: '',
    inputSnapshot: entry.inputSnapshot,
    evaluation: entry.evaluation,
    dossier: entry.dossier,
  };
}

class PdfCursor {
  readonly doc: AutoTableDoc;
  y: number;

  constructor(doc: jsPDF) {
    this.doc = doc as AutoTableDoc;
    this.y = MARGIN_TOP;
  }

  ensureSpace(neededMm: number): void {
    if (this.y + neededMm > MAX_Y) {
      this.doc.addPage();
      this.y = MARGIN_TOP;
    }
  }

  drawSectionTitle(title: string, rightText?: string, minFollowingMm = 24): void {
    this.ensureSpace(minFollowingMm);
    const safeTitle = sanitizePdfText(title);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...COLORS.primary);
    this.doc.text(safeTitle, MARGIN_X, this.y);

    if (rightText) {
      this.doc.setFont('courier', 'bold');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(...COLORS.text);
      this.doc.text(sanitizePdfText(rightText), PAGE_WIDTH - MARGIN_X, this.y, {
        align: 'right',
      });
    }

    this.y += 4.2;
  }

  drawCheckbox(x: number, yTop: number, checked: boolean): void {
    const size = 3.2;
    this.doc.setLineWidth(0.3);
    if (checked) {
      this.doc.setFillColor(...COLORS.success);
      this.doc.setDrawColor(...COLORS.success);
      this.doc.roundedRect(x, yTop, size, size, 0.6, 0.6, 'FD');

      // Visto vetorial branco com 2 segmentos (evita glifo Unicode fora do Latin-1)
      this.doc.setDrawColor(...COLORS.white);
      this.doc.setLineWidth(0.45);
      this.doc.line(x + 0.7, yTop + 1.65, x + 1.35, yTop + 2.35);
      this.doc.line(x + 1.35, yTop + 2.35, x + 2.55, yTop + 0.9);
      this.doc.setLineWidth(0.25);
    } else {
      this.doc.setFillColor(...COLORS.white);
      this.doc.setDrawColor(...COLORS.outline);
      this.doc.roundedRect(x, yTop, size, size, 0.6, 0.6, 'FD');
    }
  }

  drawBullet(x: number, yCenter: number, color: RgbTuple): void {
    this.doc.setFillColor(...color);
    this.doc.circle(x, yCenter, 0.7, 'F');
  }

  drawClickableLink(label: string, url: string, x: number, yBaseline: number): number {
    // Guarda defensiva em profundidade: bloqueia qualquer URL fora das allowlists oficiais
    if (!isSafeMarketUrl(url) && !isSafeVisualReferenceUrl(url)) {
      return 0;
    }
    const safeLabel = sanitizePdfText(label);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8);
    this.doc.setTextColor(...COLORS.primary);
    this.doc.textWithLink(safeLabel, x, yBaseline, { url });
    const textWidth = this.doc.getTextWidth(safeLabel);
    this.doc.setDrawColor(...COLORS.primary);
    this.doc.setLineWidth(0.22);
    this.doc.line(x, yBaseline + 0.7, x + textWidth, yBaseline + 0.7);
    return textWidth;
  }

  drawEthicalFooterBox(): void {
    const notice = sanitizePdfText(
      'Aviso ético e de transparência (AutoJusto): As estimativas deste relatório apoiam sua pesquisa e negociação com base na Tabela FIPE e nos dados informados, mas não substituem vistoria mecânica profissional, consulta oficial de débitos/gravames no DETRAN nem laudo cautelar certificado.',
    );
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(7.5);
    const lines = this.doc.splitTextToSize(notice, CONTENT_WIDTH - 6) as string[];
    const boxHeight = lines.length * 3.5 + 5.5;

    this.ensureSpace(boxHeight + 2);
    this.doc.setFillColor(...COLORS.surfaceLow);
    this.doc.setDrawColor(...COLORS.border);
    this.doc.setLineWidth(0.25);
    this.doc.roundedRect(MARGIN_X, this.y, CONTENT_WIDTH, boxHeight, 1.5, 1.5, 'FD');
    this.doc.setTextColor(...COLORS.textMuted);
    this.doc.text(lines, MARGIN_X + 3, this.y + 4.2);
    this.y += boxHeight + 3;
  }
}

function renderVehicleSheet(
  cursor: PdfCursor,
  entry: ReportVehicleEntry,
  issuedAt: string,
): void {
  const { doc } = cursor;
  const { evaluation, dossier, inputSnapshot, nickname, checkedChecklistIds } = entry;
  const { vehicle, fipe, fair_price, opportunity, waterfall, risk_alerts, initial_costs } =
    evaluation;

  const vehicleType = vehicle.vehicle_type ?? inputSnapshot.vehicle_type ?? 'cars';
  const isMoto = vehicleType === 'motorcycles';
  const safeMarketLinks = evaluation.market_links.filter((link) => isSafeMarketUrl(link.url));
  const readyDossier = dossier?.status === 'ready' && dossier.dossier ? dossier.dossier : null;
  const sortedChronic = readyDossier ? sortChronicIssues(readyDossier.chronic_issues) : [];

  // --------------------------------------------------------------------------
  // Cabeçalho Institucional
  // --------------------------------------------------------------------------
  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...COLORS.primary);
  doc.text('AutoJusto', MARGIN_X, cursor.y + 4);

  const brandWidth = doc.getTextWidth('AutoJusto');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    sanitizePdfText('Relatório Editorial de Avaliação de Veículo Usado'),
    MARGIN_X + brandWidth + 3,
    cursor.y + 4,
  );

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(`Emitido em ${formatIssuedDateTime(issuedAt)}`, PAGE_WIDTH - MARGIN_X, cursor.y + 4, {
    align: 'right',
  });

  cursor.y += 7;
  doc.setDrawColor(...COLORS.primary);
  doc.setLineWidth(0.65);
  doc.line(MARGIN_X, cursor.y, PAGE_WIDTH - MARGIN_X, cursor.y);
  cursor.y += 5;

  if (nickname?.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.primary);
    doc.text(sanitizePdfText(`APELIDO: ${nickname.trim()}`), MARGIN_X, cursor.y);
    cursor.y += 6.5;
  }

  // Título do Veículo + Pill Moto/Carro
  const titleText = sanitizePdfText(`${vehicle.brand} ${vehicle.model} ${vehicle.model_year}`);
  doc.setFont('times', 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(...COLORS.text);
  const maxTitleWidth = CONTENT_WIDTH - 22;
  const titleLines = doc.splitTextToSize(titleText, maxTitleWidth) as string[];
  doc.text(titleLines, MARGIN_X, cursor.y);

  const badgeLabel = isMoto ? 'Moto' : 'Carro';
  const badgeW = 16;
  const badgeX = PAGE_WIDTH - MARGIN_X - badgeW;
  const badgeY = cursor.y - 4.2;
  doc.setFillColor(...COLORS.primary95);
  doc.setDrawColor(...COLORS.primary);
  doc.setLineWidth(0.3);
  doc.roundedRect(badgeX, badgeY, badgeW, 5.6, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.onPrimaryContainer);
  doc.text(badgeLabel, badgeX + badgeW / 2, badgeY + 3.8, { align: 'center' });

  cursor.y += titleLines.length * 5.8 + 0.5;

  // Linha de metadados técnicos
  const metaLine = sanitizePdfText(
    `FIPE ${vehicle.fipe_code}  |  ${vehicle.fuel}  |  ${formatMileage(inputSnapshot.mileage_km)}  |  UF ${inputSnapshot.uf}  |  Ref. ${vehicle.reference_month}`,
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(metaLine, MARGIN_X, cursor.y);
  cursor.y += 6.5;

  // --------------------------------------------------------------------------
  // 1. DIAGNÓSTICO DE PREÇO E FAIXA JUSTA
  // --------------------------------------------------------------------------
  cursor.drawSectionTitle('1. DIAGNÓSTICO DE PREÇO E FAIXA JUSTA');

  const cardGap = 3;
  const cardW = (CONTENT_WIDTH - cardGap * 3) / 4;
  const cardH = 18.5;
  cursor.ensureSpace(cardH + 16);

  const priceCards: Array<{
    label: string;
    value: string;
    sub?: string;
    highlight?: boolean;
  }> = [
    {
      label: 'Tabela FIPE',
      value: formatCurrency(fipe.price_brl),
      sub:
        fipe.trend_percent !== null
          ? `Tendência: ${formatPercent(fipe.trend_percent)}`
          : undefined,
    },
    {
      label: 'Mínimo justo',
      value: formatCurrency(fair_price.min_brl),
      sub: 'Alvo de negociação',
    },
    {
      label: 'Valor ideal',
      value: formatCurrency(fair_price.ideal_brl),
      sub: 'Equilíbrio estimado',
      highlight: true,
    },
    {
      label: 'Teto recomendado',
      value: formatCurrency(fair_price.max_brl),
      sub: 'Limite sugerido',
    },
  ];

  priceCards.forEach((card, index) => {
    const x = MARGIN_X + index * (cardW + cardGap);
    if (card.highlight) {
      doc.setFillColor(...COLORS.primary95);
      doc.setDrawColor(...COLORS.primary);
      doc.setLineWidth(0.55);
    } else {
      doc.setFillColor(...COLORS.surfaceLow);
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.25);
    }
    doc.roundedRect(x, cursor.y, cardW, cardH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', card.highlight ? 'bold' : 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...(card.highlight ? COLORS.onPrimaryContainer : COLORS.textMuted));
    doc.text(sanitizePdfText(card.label), x + 3, cursor.y + 4.8);

    doc.setFont('courier', 'bold');
    doc.setFontSize(card.highlight ? 11.5 : 10.5);
    doc.setTextColor(...(card.highlight ? COLORS.onPrimaryContainer : COLORS.text));
    doc.text(sanitizePdfText(card.value), x + 3, cursor.y + 11.4);

    if (card.sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(sanitizePdfText(card.sub), x + 3, cursor.y + 16);
    }
  });

  cursor.y += cardH + 3;

  // Caixa de Veredito
  const verdictLine = opportunity
    ? sanitizePdfText(
        `Veredito: ${opportunity.label || VERDICT_LABELS[opportunity.verdict]} - ${opportunity.summary}`,
      )
    : sanitizePdfText(
        'Preço pedido não informado - utilize a Faixa Justa acima como referência de negociação.',
      );
  const askingLine = opportunity
    ? sanitizePdfText(
        `Preço pedido: ${formatCurrency(opportunity.asking_price_brl)} (${formatSignedCurrency(opportunity.delta_vs_ideal_brl)} / ${formatPercent(opportunity.delta_vs_ideal_percent)} vs. ideal)`,
      )
    : '';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  const verdictWrapped = doc.splitTextToSize(verdictLine, CONTENT_WIDTH - 6) as string[];
  const verdictBoxH = verdictWrapped.length * 3.9 + (askingLine ? 5.2 : 0) + 5;
  cursor.ensureSpace(verdictBoxH + 3);

  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_X, cursor.y, CONTENT_WIDTH, verdictBoxH, 1.8, 1.8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.text);
  doc.text(verdictWrapped, MARGIN_X + 3, cursor.y + 4.8);

  if (askingLine) {
    doc.setFont('courier', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.primary);
    doc.text(askingLine, MARGIN_X + 3, cursor.y + 4.8 + verdictWrapped.length * 3.9 + 1.2);
  }

  cursor.y += verdictBoxH + 6;

  // --------------------------------------------------------------------------
  // 2. COMPOSIÇÃO DO VALOR JUSTO (CONTA ABERTA) + ALERTAS
  // --------------------------------------------------------------------------
  cursor.drawSectionTitle('2. COMPOSIÇÃO DO VALOR JUSTO (CONTA ABERTA)');

  autoTable(doc, {
    startY: cursor.y,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: FOOTER_RESERVED },
    head: [['Fator', 'Explicação', '%', 'Impacto (R$)']],
    body: waterfall.map((item) => {
      const isBase = item.category === 'base' || item.code === 'FIPE_BASE';
      return [
        sanitizePdfText(item.label),
        sanitizePdfText(item.explanation),
        isBase ? 'Base' : sanitizePdfText(formatPercent(item.impact_percent)),
        sanitizePdfText(
          isBase ? formatCurrency(item.impact_brl) : formatSignedCurrency(item.impact_brl),
        ),
      ];
    }),
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.2,
      textColor: COLORS.text,
      lineColor: COLORS.border,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: COLORS.surfaceLow,
      textColor: COLORS.textMuted,
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: 'bold' },
      1: { cellWidth: 'auto', textColor: COLORS.textMuted },
      2: { cellWidth: 18, halign: 'right', font: 'courier' },
      3: { cellWidth: 28, halign: 'right', font: 'courier', fontStyle: 'bold' },
    },
  });

  cursor.y = (doc.lastAutoTable?.finalY ?? cursor.y + 15) + 4.5;

  if (risk_alerts.length > 0) {
    cursor.ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.warning);
    doc.text(sanitizePdfText('ALERTAS DE RISCO E LAUDO CAUTELAR'), MARGIN_X, cursor.y);
    cursor.y += 3.5;

    for (const alert of risk_alerts) {
      const bg =
        alert.severity === 'critical'
          ? COLORS.errorBg
          : alert.severity === 'warning'
            ? COLORS.warningBg
            : COLORS.primary95;
      const border =
        alert.severity === 'critical'
          ? COLORS.error
          : alert.severity === 'warning'
            ? COLORS.warning
            : COLORS.primary;
      const textColor =
        alert.severity === 'critical'
          ? COLORS.errorText
          : alert.severity === 'warning'
            ? COLORS.warningText
            : COLORS.onPrimaryContainer;

      const text = sanitizePdfText(`${alert.title}: ${alert.message}`);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 6) as string[];
      const boxH = lines.length * 3.8 + 4.6;
      cursor.ensureSpace(boxH + 2);

      doc.setFillColor(...bg);
      doc.setDrawColor(...border);
      doc.setLineWidth(0.28);
      doc.roundedRect(MARGIN_X, cursor.y, CONTENT_WIDTH, boxH, 1.5, 1.5, 'FD');
      doc.setTextColor(...textColor);
      doc.text(lines, MARGIN_X + 3, cursor.y + 4.2);
      cursor.y += boxH + 2.2;
    }
    cursor.y += 2.5;
  }

  // --------------------------------------------------------------------------
  // 3. AVALIAÇÃO AUTOJUSTO IA (título exato aprovado)
  // --------------------------------------------------------------------------
  if (readyDossier) {
    cursor.drawSectionTitle('3. AVALIAÇÃO AUTOJUSTO IA');

    // Caixa Resumo Executivo + Histórico e Mercado
    const execText = sanitizePdfText(`Resumo executivo: ${readyDossier.executive_summary}`);
    const histText = sanitizePdfText(`Histórico e mercado: ${readyDossier.market_history}`);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    const execLines = doc.splitTextToSize(execText, CONTENT_WIDTH - 6) as string[];
    const histLines = doc.splitTextToSize(histText, CONTENT_WIDTH - 6) as string[];
    const summaryH = (execLines.length + histLines.length) * 3.9 + 7.5;

    cursor.ensureSpace(summaryH + 4);
    doc.setFillColor(...COLORS.surfaceLow);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGIN_X, cursor.y, CONTENT_WIDTH, summaryH, 1.8, 1.8, 'FD');
    doc.setTextColor(...COLORS.text);
    doc.text(execLines, MARGIN_X + 3, cursor.y + 4.6);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(histLines, MARGIN_X + 3, cursor.y + 4.6 + execLines.length * 3.9 + 2);
    cursor.y += summaryH + 3.5;

    // Ficha rápida, consumo e estimativa de seguro (referência) — Dossiê v4
    const pdfQuickSpecs = readyDossier.quick_specs ?? null;
    const pdfInsuranceProfile = readyDossier.insurance_profile ?? null;
    const pdfInsuranceEst =
      pdfInsuranceProfile && fipe.price_brl > 0
        ? estimateAnnualInsuranceRange(fipe.price_brl, vehicleType, pdfInsuranceProfile.risk_level)
        : null;

    if (pdfQuickSpecs || pdfInsuranceEst) {
      cursor.ensureSpace(22);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(
        sanitizePdfText('FICHA RÁPIDA, CONSUMO E SEGURO (REFERÊNCIA)'),
        MARGIN_X,
        cursor.y,
      );
      cursor.y += 3.2;

      if (pdfQuickSpecs) {
        autoTable(doc, {
          startY: cursor.y,
          margin: { left: MARGIN_X, right: MARGIN_X, bottom: FOOTER_RESERVED },
          body: [
            [
              'Motor',
              sanitizePdfText(pdfQuickSpecs.engine),
              'Câmbio',
              sanitizePdfText(pdfQuickSpecs.transmission),
            ],
            [
              'Consumo médio',
              sanitizePdfText(pdfQuickSpecs.fuel_consumption),
              sanitizePdfText(pdfQuickSpecs.capacity_label),
              sanitizePdfText(pdfQuickSpecs.capacity_value),
            ],
          ],
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 7.8,
            cellPadding: 2,
            textColor: COLORS.text,
            lineColor: COLORS.border,
            lineWidth: 0.2,
          },
          columnStyles: {
            0: { cellWidth: 27, fontStyle: 'bold', fillColor: COLORS.surfaceLow, textColor: COLORS.textMuted },
            1: { cellWidth: 64 },
            2: { cellWidth: 27, fontStyle: 'bold', fillColor: COLORS.surfaceLow, textColor: COLORS.textMuted },
            3: { cellWidth: 64 },
          },
        });

        cursor.y = (doc.lastAutoTable?.finalY ?? cursor.y + 14) + 2.8;
      }

      if (pdfInsuranceProfile && pdfInsuranceEst) {
        const insHeadline = sanitizePdfText(
          `Seguro anual estimado (${pdfInsuranceEst.riskLabel}): ${formatCurrency(pdfInsuranceEst.minAnnualBrl)} a ${formatCurrency(pdfInsuranceEst.maxAnnualBrl)} / ano (~${formatCurrency(pdfInsuranceEst.minMonthlyBrl)} a ${formatCurrency(pdfInsuranceEst.maxMonthlyBrl)} / mês)`,
        );
        const insNote = sanitizePdfText(
          `${pdfInsuranceProfile.summary} Referência indicativa: o valor real varia conforme idade, CEP, garagem e bônus.`,
        );
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        const insHeadlineLines = doc.splitTextToSize(insHeadline, CONTENT_WIDTH - 6) as string[];
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.6);
        const insNoteLines = doc.splitTextToSize(insNote, CONTENT_WIDTH - 6) as string[];
        const insBoxH = 2.6 + insHeadlineLines.length * 3.8 + insNoteLines.length * 3.6 + 2.4;
        cursor.ensureSpace(insBoxH + 3);

        const insBg =
          pdfInsuranceEst.riskLevel === 'baixo'
            ? COLORS.successBg
            : pdfInsuranceEst.riskLevel === 'alto'
              ? COLORS.errorBg
              : COLORS.warningBg;
        const insBorder =
          pdfInsuranceEst.riskLevel === 'baixo'
            ? COLORS.success
            : pdfInsuranceEst.riskLevel === 'alto'
              ? COLORS.error
              : COLORS.warning;

        doc.setFillColor(...insBg);
        doc.setDrawColor(...insBorder);
        doc.setLineWidth(0.25);
        doc.roundedRect(MARGIN_X, cursor.y, CONTENT_WIDTH, insBoxH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...COLORS.text);
        doc.text(insHeadlineLines, MARGIN_X + 3, cursor.y + 4.6);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...COLORS.textMuted);
        doc.text(insNoteLines, MARGIN_X + 3, cursor.y + 4.6 + insHeadlineLines.length * 3.8);

        cursor.y += insBoxH + 3.5;
      } else {
        cursor.y += 1.2;
      }
    }

    // 2 Colunas: Pontos Fortes | Pontos de Atenção
    const colGap = 4;
    const colW = (CONTENT_WIDTH - colGap) / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    const prosWrapped = readyDossier.pros.map(
      (pro) => doc.splitTextToSize(sanitizePdfText(pro), colW - 9) as string[],
    );
    const consWrapped = readyDossier.cons.map(
      (con) => doc.splitTextToSize(sanitizePdfText(con), colW - 9) as string[],
    );

    const prosHeight =
      8.5 + prosWrapped.reduce((acc, lines) => acc + lines.length * 3.7 + 1.4, 0) + 2;
    const consHeight =
      8.5 + consWrapped.reduce((acc, lines) => acc + lines.length * 3.7 + 1.4, 0) + 2;
    const pairHeight = Math.max(prosHeight, consHeight, 16);

    cursor.ensureSpace(pairHeight + 4);

    // Coluna esquerda: Pontos fortes
    doc.setFillColor(...COLORS.successBg);
    doc.setDrawColor(...COLORS.success);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGIN_X, cursor.y, colW, pairHeight, 1.8, 1.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.successText);
    doc.text('Pontos fortes', MARGIN_X + 3, cursor.y + 5);

    let leftY = cursor.y + 9.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    doc.setTextColor(...COLORS.text);
    for (const lines of prosWrapped) {
      cursor.drawBullet(MARGIN_X + 4.2, leftY - 1, COLORS.success);
      doc.text(lines, MARGIN_X + 6.8, leftY);
      leftY += lines.length * 3.7 + 1.4;
    }

    // Coluna direita: Pontos de atenção
    const rightX = MARGIN_X + colW + colGap;
    doc.setFillColor(...COLORS.warningBg);
    doc.setDrawColor(...COLORS.warning);
    doc.setLineWidth(0.25);
    doc.roundedRect(rightX, cursor.y, colW, pairHeight, 1.8, 1.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.warningText);
    doc.text(sanitizePdfText('Pontos de atenção'), rightX + 3, cursor.y + 5);

    let rightY = cursor.y + 9.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    doc.setTextColor(...COLORS.text);
    for (const lines of consWrapped) {
      cursor.drawBullet(rightX + 4.2, rightY - 1, COLORS.warning);
      doc.text(lines, rightX + 6.8, rightY);
      rightY += lines.length * 3.7 + 1.4;
    }

    cursor.y += pairHeight + 4.5;

    // Pontos Crônicos com Links Nativos Clicáveis
    if (sortedChronic.length > 0) {
      cursor.ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(
        sanitizePdfText('PONTOS CRÔNICOS CONHECIDOS (ORDENADOS POR GRAVIDADE)'),
        MARGIN_X,
        cursor.y,
      );
      cursor.y += 3.5;

      for (const issue of sortedChronic) {
        const hasVideo = isSafeVisualReferenceUrl(issue.video_search_url);
        const hasImage = isSafeVisualReferenceUrl(issue.image_search_url);
        const sevLabel = CHRONIC_SEVERITY_LABEL[issue.severity] ?? 'Severidade média';
        const sevBg =
          issue.severity === 'alta'
            ? COLORS.errorBg
            : issue.severity === 'media'
              ? COLORS.warningBg
              : COLORS.primary95;
        const sevColor =
          issue.severity === 'alta'
            ? COLORS.errorText
            : issue.severity === 'media'
              ? COLORS.warningText
              : COLORS.onPrimaryContainer;

        // Calcula largura da pill ANTES de quebrar o título do componente para evitar colisão
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        const pillW = doc.getTextWidth(sanitizePdfText(sevLabel)) + 6;
        const pillX = PAGE_WIDTH - MARGIN_X - 3 - pillW;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        const maxComponentWidth = Math.max(40, CONTENT_WIDTH - pillW - 10);
        const componentLines = doc.splitTextToSize(
          sanitizePdfText(issue.component),
          maxComponentWidth,
        ) as string[];
        const componentHeight = componentLines.length * 4.1;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        const checkLines = doc.splitTextToSize(
          sanitizePdfText(`O que checar: ${issue.what_to_check}`),
          CONTENT_WIDTH - 6,
        ) as string[];
        const linksExtra = hasVideo || hasImage ? 5.8 : 0;
        const checkTopOffset = 4.6 + componentHeight + 1.4;
        const cardHeight = checkTopOffset + checkLines.length * 3.8 + linksExtra + 2.5;

        cursor.ensureSpace(cardHeight + 2);
        doc.setFillColor(...COLORS.white);
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.25);
        doc.roundedRect(MARGIN_X, cursor.y, CONTENT_WIDTH, cardHeight, 1.6, 1.6, 'FD');

        // Nome do componente com quebra limpa
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...COLORS.text);
        doc.text(componentLines, MARGIN_X + 3, cursor.y + 5.2);

        // Pill de severidade à direita
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setFillColor(...sevBg);
        doc.setDrawColor(...COLORS.border);
        doc.roundedRect(pillX, cursor.y + 1.8, pillW, 4.6, 2, 2, 'FD');
        doc.setTextColor(...sevColor);
        doc.text(sanitizePdfText(sevLabel), pillX + pillW / 2, cursor.y + 4.9, {
          align: 'center',
        });

        // Texto "O que checar" posicionado abaixo de todas as linhas do título
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...COLORS.textMuted);
        doc.text(checkLines, MARGIN_X + 3, cursor.y + checkTopOffset);

        // Links nativos clicáveis (YouTube e Google Imagens)
        if (hasVideo || hasImage) {
          const linkY = cursor.y + checkTopOffset + checkLines.length * 3.8 + 1.5;
          let linkX = MARGIN_X + 3;
          if (hasVideo && issue.video_search_url) {
            const w = cursor.drawClickableLink(
              'Ver vídeos no YouTube',
              issue.video_search_url,
              linkX,
              linkY,
            );
            linkX += w + 8;
          }
          if (hasImage && issue.image_search_url) {
            cursor.drawClickableLink(
              'Ver fotos de referência',
              issue.image_search_url,
              linkX,
              linkY,
            );
          }
        }

        cursor.y += cardHeight + 2.5;
      }
      cursor.y += 1.5;
    }

    // Dicas práticas de negociação
    if (readyDossier.negotiation_tips.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const tipsWrapped = readyDossier.negotiation_tips.map(
        (tip) => doc.splitTextToSize(sanitizePdfText(tip), CONTENT_WIDTH - 10) as string[],
      );
      const tipsH =
        8.5 + tipsWrapped.reduce((acc, lines) => acc + lines.length * 3.8 + 1.2, 0) + 2;

      cursor.ensureSpace(tipsH + 5);
      doc.setFillColor(...COLORS.surfaceLow);
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(MARGIN_X, cursor.y, CONTENT_WIDTH, tipsH, 1.8, 1.8, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLORS.text);
      doc.text(sanitizePdfText('Dicas práticas de negociação'), MARGIN_X + 3, cursor.y + 5);

      let tipY = cursor.y + 9.2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.textMuted);
      for (const lines of tipsWrapped) {
        cursor.drawBullet(MARGIN_X + 4.2, tipY - 1, COLORS.primary);
        doc.text(lines, MARGIN_X + 7, tipY);
        tipY += lines.length * 3.8 + 1.2;
      }
      cursor.y += tipsH + 2.5;
    }

    if (dossier?.disclaimer) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.2);
      doc.setTextColor(...COLORS.textMuted);
      const discLines = doc.splitTextToSize(
        sanitizePdfText(dossier.disclaimer),
        CONTENT_WIDTH,
      ) as string[];
      cursor.ensureSpace(discLines.length * 3.4 + 3);
      doc.text(discLines, MARGIN_X, cursor.y + 2);
      cursor.y += discLines.length * 3.4 + 5;
    }
  }

  // --------------------------------------------------------------------------
  // 4. CUSTOS INICIAIS ESTIMADOS + LINKS DE PORTAIS CLICÁVEIS
  // --------------------------------------------------------------------------
  const costsSectionNumber = readyDossier ? '4.' : '3.';
  cursor.drawSectionTitle(
    `${costsSectionNumber} CUSTOS INICIAIS ESTIMADOS (${initial_costs.uf} - ${UF_NAMES[initial_costs.uf]})`,
    undefined,
    38,
  );

  const costCardH = 16;
  cursor.ensureSpace(costCardH + 14);
  const costCards: Array<{ label: string; value: string; highlight?: boolean }> = [
    {
      label: `IPVA (${formatPercent(initial_costs.ipva_rate_percent, false)})`,
      value: formatCurrency(initial_costs.estimated_ipva_brl),
    },
    {
      label: 'Transferência',
      value: formatCurrency(initial_costs.transfer_fee_brl),
    },
    {
      label: 'Reserva preventiva (3%)',
      value: formatCurrency(initial_costs.preventive_reserve_brl),
    },
    {
      label: 'Total inicial',
      value: formatCurrency(initial_costs.total_estimated_brl),
      highlight: true,
    },
  ];

  costCards.forEach((card, index) => {
    const x = MARGIN_X + index * (cardW + cardGap);
    if (card.highlight) {
      doc.setFillColor(...COLORS.primary95);
      doc.setDrawColor(...COLORS.primary);
      doc.setLineWidth(0.5);
    } else {
      doc.setFillColor(...COLORS.surfaceLow);
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.25);
    }
    doc.roundedRect(x, cursor.y, cardW, costCardH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', card.highlight ? 'bold' : 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...(card.highlight ? COLORS.onPrimaryContainer : COLORS.textMuted));
    doc.text(sanitizePdfText(card.label), x + 3, cursor.y + 5);

    doc.setFont('courier', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...(card.highlight ? COLORS.onPrimaryContainer : COLORS.text));
    doc.text(sanitizePdfText(card.value), x + 3, cursor.y + 12);
  });

  cursor.y += costCardH + 3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...COLORS.textMuted);
  const costDiscLines = doc.splitTextToSize(
    sanitizePdfText(initial_costs.disclaimer),
    CONTENT_WIDTH,
  ) as string[];
  cursor.ensureSpace(costDiscLines.length * 3.4 + 4);
  doc.text(costDiscLines, MARGIN_X, cursor.y + 2);
  cursor.y += costDiscLines.length * 3.4 + 3.5;

  // Links clicáveis de portais de mercado
  if (safeMarketLinks.length > 0) {
    cursor.ensureSpace(8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.text);
    const prefix = sanitizePdfText('Anúncios de referência:');
    doc.text(prefix, MARGIN_X, cursor.y + 2);
    let linkX = MARGIN_X + doc.getTextWidth(prefix) + 1.5;
    let linkY = cursor.y + 2;

    safeMarketLinks.forEach((link, idx) => {
      const label = sanitizePdfText(link.portal);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      const neededW = doc.getTextWidth(label) + (idx > 0 ? 6 : 0);
      if (linkX + neededW > PAGE_WIDTH - MARGIN_X) {
        linkX = MARGIN_X;
        linkY += 4.8;
      }
      if (idx > 0 && linkX > MARGIN_X) {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...COLORS.textMuted);
        doc.text(' | ', linkX, linkY);
        linkX += doc.getTextWidth(' | ');
      }
      const w = cursor.drawClickableLink(label, link.url, linkX, linkY);
      linkX += w;
    });

    cursor.y = linkY + 4.5;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      sanitizePdfText(
        'Dica: ao abrir o PDF no computador, segure Ctrl + clique (ou clique com o botão do meio) para abrir os links em uma nova aba.',
      ),
      MARGIN_X,
      cursor.y,
    );
    cursor.y += 4;
  } else {
    cursor.y += 2;
  }

  // --------------------------------------------------------------------------
  // 5. CHECKLIST DE VISTORIA PRESENCIAL (CARRO / MOTO)
  // Sempre inicia em uma página própria para evitar título órfão no fim da página
  // anterior e funcionar como folha dedicada de vistoria presencial.
  // --------------------------------------------------------------------------
  const checklistSectionNumber = readyDossier ? '5.' : '4.';
  const checklistCategories = getChecklistItemsForVehicle(vehicleType);
  const validIds = getValidChecklistIds(sortedChronic, vehicleType);
  const checkedSet = new Set(checkedChecklistIds.filter((id) => validIds.has(id)));
  const totalChecklist = getTotalChecklistCount(sortedChronic, vehicleType);

  if (cursor.y > MARGIN_TOP + 2) {
    doc.addPage();
    cursor.y = MARGIN_TOP;
  }

  cursor.drawSectionTitle(
    `${checklistSectionNumber} CHECKLIST DE VISTORIA PRESENCIAL (${isMoto ? 'MOTO' : 'CARRO'})`,
    `${checkedSet.size} de ${totalChecklist} conferidos`,
  );

  // Bloco de pontos crônicos da IA no checklist
  if (sortedChronic.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const chronicRows = sortedChronic.map((issue, idx) => {
      const id = getChronicItemId(issue, idx);
      const checked = checkedSet.has(id);
      const text = sanitizePdfText(`${issue.component} - ${issue.what_to_check}`);
      const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 11) as string[];
      return { id, checked, lines };
    });

    const chronicBoxH =
      8 + chronicRows.reduce((acc, row) => acc + Math.max(4.4, row.lines.length * 3.6) + 1.4, 0) + 2;

    cursor.ensureSpace(chronicBoxH + 3);
    doc.setFillColor(...COLORS.primary95);
    doc.setDrawColor(...COLORS.primary);
    doc.setLineWidth(0.28);
    doc.roundedRect(MARGIN_X, cursor.y, CONTENT_WIDTH, chronicBoxH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.onPrimaryContainer);
    doc.text(sanitizePdfText('Pontos crônicos da Avaliação AutoJusto IA'), MARGIN_X + 3, cursor.y + 5);

    let rowY = cursor.y + 9;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.text);
    for (const row of chronicRows) {
      cursor.drawCheckbox(MARGIN_X + 3, rowY - 2.6, row.checked);
      doc.text(row.lines, MARGIN_X + 8, rowY);
      rowY += Math.max(4.4, row.lines.length * 3.6) + 1.4;
    }

    cursor.y += chronicBoxH + 3.5;
  }

  // Categorias do checklist em pares (2 colunas limpas, sem cortar cards)
  const checkColGap = 3.5;
  const checkColW = (CONTENT_WIDTH - checkColGap) / 2;

  for (let i = 0; i < checklistCategories.length; i += 2) {
    const pair = checklistCategories.slice(i, i + 2);
    const isSingleFull = pair.length === 1;
    const cardWidth = isSingleFull ? CONTENT_WIDTH : checkColW;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);

    const measured = pair.map((cat) => {
      const items = cat.items.map((item) => {
        const lines = doc.splitTextToSize(sanitizePdfText(item.label), cardWidth - 10.5) as string[];
        return {
          checked: checkedSet.has(item.id),
          lines,
        };
      });
      const height =
        8 + items.reduce((acc, it) => acc + Math.max(4.2, it.lines.length * 3.5) + 1.3, 0) + 2;
      return { cat, items, height };
    });

    const rowHeight = Math.max(...measured.map((m) => m.height));
    cursor.ensureSpace(rowHeight + 3);

    measured.forEach((entryCard, colIdx) => {
      const cardX = MARGIN_X + colIdx * (checkColW + checkColGap);
      doc.setFillColor(...COLORS.white);
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(cardX, cursor.y, cardWidth, rowHeight, 1.6, 1.6, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.text);
      doc.text(sanitizePdfText(entryCard.cat.title), cardX + 3, cursor.y + 5);

      let itemY = cursor.y + 9;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...COLORS.textMuted);
      for (const item of entryCard.items) {
        cursor.drawCheckbox(cardX + 3, itemY - 2.6, item.checked);
        doc.text(item.lines, cardX + 7.8, itemY);
        itemY += Math.max(4.2, item.lines.length * 3.5) + 1.3;
      }
    });

    cursor.y += rowHeight + 3;
  }

  cursor.y += 1.5;
  cursor.drawEthicalFooterBox();
}

function renderComparisonOverviewPage(
  cursor: PdfCursor,
  items: ReportVehicleEntry[],
  issuedAt: string,
): void {
  const { doc } = cursor;
  const comparisonItems = items.map(toComparisonShape);
  const bestId = findBestOpportunityId(comparisonItems);
  const lowestCostId = findLowestInitialCostsId(comparisonItems);

  // Cabeçalho institucional
  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...COLORS.primary);
  doc.text('AutoJusto', MARGIN_X, cursor.y + 4);

  const brandWidth = doc.getTextWidth('AutoJusto');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    sanitizePdfText(`Relatório Comparativo Unificado (${items.length} veículos)`),
    MARGIN_X + brandWidth + 3,
    cursor.y + 4,
  );

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(`Emitido em ${formatIssuedDateTime(issuedAt)}`, PAGE_WIDTH - MARGIN_X, cursor.y + 4, {
    align: 'right',
  });

  cursor.y += 7;
  doc.setDrawColor(...COLORS.primary);
  doc.setLineWidth(0.65);
  doc.line(MARGIN_X, cursor.y, PAGE_WIDTH - MARGIN_X, cursor.y);
  cursor.y += 6;

  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.text);
  doc.text('Quadro Comparativo Lado a Lado', MARGIN_X, cursor.y);
  cursor.y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.textMuted);
  const introLines = doc.splitTextToSize(
    sanitizePdfText(
      'Resumo consolidado das opções avaliadas. Nas páginas seguintes, confira a ficha técnica completa, Avaliação AutoJusto IA com links clicáveis, custos iniciais e checklist presencial de cada veículo.',
    ),
    CONTENT_WIDTH,
  ) as string[];
  doc.text(introLines, MARGIN_X, cursor.y);
  cursor.y += introLines.length * 4 + 4;

  // Cabeçalhos das colunas da tabela comparativa
  const vehicleHeaders = items.map((entry) => {
    const v = entry.evaluation.vehicle;
    const isMoto = (v.vehicle_type ?? entry.inputSnapshot.vehicle_type ?? 'cars') === 'motorcycles';
    const tags: string[] = [isMoto ? 'Moto' : 'Carro'];
    if (entry.id === bestId) tags.push('Melhor oportunidade');
    if (entry.id === lowestCostId) tags.push('Menor custo inicial');
    const nick = entry.nickname?.trim() ? `\n${entry.nickname.trim()}` : '';
    return sanitizePdfText(`${tags.join(' - ')}${nick}\n${v.brand} ${v.model}\n${v.model_year} - ${entry.inputSnapshot.uf}`);
  });

  const rows: string[][] = [
    [
      'Veredito',
      ...items.map((entry) =>
        entry.evaluation.opportunity
          ? sanitizePdfText(
              `${entry.evaluation.opportunity.label || VERDICT_LABELS[entry.evaluation.opportunity.verdict]} (${formatPercent(entry.evaluation.opportunity.delta_vs_ideal_percent)})`,
            )
          : 'Sem preço pedido',
      ),
    ],
    [
      'Preço pedido',
      ...items.map((entry) =>
        entry.evaluation.opportunity
          ? sanitizePdfText(formatCurrency(entry.evaluation.opportunity.asking_price_brl))
          : '-',
      ),
    ],
    [
      'Valor ideal',
      ...items.map((entry) => sanitizePdfText(formatCurrency(entry.evaluation.fair_price.ideal_brl))),
    ],
    [
      'Faixa justa',
      ...items.map((entry) =>
        sanitizePdfText(
          `${formatCurrency(entry.evaluation.fair_price.min_brl)} a ${formatCurrency(entry.evaluation.fair_price.max_brl)}`,
        ),
      ),
    ],
    [
      'Tabela FIPE',
      ...items.map((entry) => sanitizePdfText(formatCurrency(entry.evaluation.fipe.price_brl))),
    ],
    [
      'Quilometragem',
      ...items.map((entry) => sanitizePdfText(formatMileage(entry.inputSnapshot.mileage_km))),
    ],
    [
      'Custos iniciais',
      ...items.map((entry) =>
        sanitizePdfText(formatCurrency(entry.evaluation.initial_costs.total_estimated_brl)),
      ),
    ],
    [
      'Alertas de risco',
      ...items.map((entry) => {
        const count = entry.evaluation.risk_alerts.length;
        const critical = entry.evaluation.risk_alerts.filter((a) => a.severity === 'critical').length;
        return sanitizePdfText(formatRiskAlertCount(count, critical));
      }),
    ],
  ];

  autoTable(doc, {
    startY: cursor.y,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: FOOTER_RESERVED },
    head: [['Critério', ...vehicleHeaders]],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 2.5,
      textColor: COLORS.text,
      lineColor: COLORS.border,
      lineWidth: 0.22,
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLORS.surfaceLow,
      textColor: COLORS.text,
      fontStyle: 'bold',
      fontSize: 7.4,
      valign: 'top',
    },
    columnStyles: {
      0: { cellWidth: 32, fontStyle: 'bold', textColor: COLORS.textMuted },
    },
    didParseCell(hookData) {
      // Destaque na linha "Valor ideal" (índice 2)
      if (hookData.section === 'body' && hookData.row.index === 2) {
        hookData.cell.styles.fillColor = COLORS.primary95;
        hookData.cell.styles.textColor = COLORS.onPrimaryContainer;
        hookData.cell.styles.fontStyle = 'bold';
      }
    },
  });

  cursor.y = (doc.lastAutoTable?.finalY ?? cursor.y + 40) + 6;
  cursor.drawEthicalFooterBox();
}

function addPageNumbersToAllPages(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(MARGIN_X, PAGE_HEIGHT - 10.5, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 10.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      sanitizePdfText('AutoJusto - Relatório Editorial de Avaliação Transparente'),
      MARGIN_X,
      PAGE_HEIGHT - 6.8,
    );

    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.text(sanitizePdfText(`Página ${page} de ${totalPages}`), PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 6.8, {
      align: 'right',
    });
  }
}

/**
 * Constrói o documento jsPDF vetorial completo (100% testável sem disparar download).
 */
export function buildPdfDocument(job: PrintReportJob): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: false,
  });

  const cursor = new PdfCursor(doc);

  if (job.mode === 'single') {
    renderVehicleSheet(cursor, job.item, job.issuedAt);
  } else {
    renderComparisonOverviewPage(cursor, job.items, job.issuedAt);
    for (const entry of job.items) {
      doc.addPage();
      cursor.y = MARGIN_TOP;
      renderVehicleSheet(cursor, entry, job.issuedAt);
    }
  }

  addPageNumbersToAllPages(doc);
  return doc;
}

/**
 * Gera o arquivo PDF vetorial real com links clicáveis e dispara o download direto
 * com o nome exato no padrão AutoJusto_<marca>_<orcamento>_<DD-MM-AAAA>.pdf.
 */
export function downloadPdfReport(
  job: PrintReportJob,
  saver?: (doc: jsPDF, filename: string) => void,
): string {
  const doc = buildPdfDocument(job);
  const filename = `${buildPrintDocumentTitle(job)}.pdf`;
  if (saver) {
    saver(doc, filename);
  } else {
    doc.save(filename);
  }
  return filename;
}
