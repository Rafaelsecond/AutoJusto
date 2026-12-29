import autoTable from 'jspdf-autotable';
import { sortChronicIssues } from '../../data/checklistItems';
import type { ReportVehicleEntry } from '../../types/budget';
import {
  formatCurrency,
  formatMileage,
  formatPercent,
  formatSignedCurrency,
  UF_NAMES,
  VERDICT_LABELS,
} from '../format';
import { isSafeMarketUrl } from '../marketLinks';
import {
  COLORS,
  CONTENT_WIDTH,
  FOOTER_RESERVED,
  formatIssuedDateTime,
  MARGIN_X,
  PAGE_WIDTH,
  type PdfCursor,
  sanitizePdfText,
} from './primitives';
import { renderChecklistSection } from './renderChecklistSection';
import { renderDossierSection } from './renderDossierSection';
import { renderFipeHistoryChartPdf } from './renderFipeChart';

/**
 * Renderiza a ficha editorial completa de um veículo (seções 1 a 5 + rodapé ético).
 */
export function renderVehicleSheet(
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

  cursor.y += verdictBoxH + 4.5;

  // Gráfico vetorial amplo de evolução da Tabela FIPE (quando houver 2+ meses)
  renderFipeHistoryChartPdf(cursor, fipe.history, fipe.trend_percent);

  cursor.y += 1.5;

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
  // 3. AVALIAÇÃO AUTOJUSTO IA
  // --------------------------------------------------------------------------
  if (readyDossier) {
    renderDossierSection(cursor, {
      readyDossier,
      sortedChronic,
      disclaimer: dossier?.disclaimer,
      fipePriceBrl: fipe.price_brl,
      vehicleType,
    });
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
  // --------------------------------------------------------------------------
  renderChecklistSection(cursor, {
    sectionNumber: readyDossier ? '5.' : '4.',
    vehicleType,
    sortedChronic,
    checkedChecklistIds,
  });

  cursor.y += 1.5;
  cursor.drawEthicalFooterBox();
}
