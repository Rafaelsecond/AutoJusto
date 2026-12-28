import autoTable from 'jspdf-autotable';
import type { ReportVehicleEntry } from '../../types/budget';
import { findBestOpportunityId, findLowestInitialCostsId } from '../comparator';
import { formatCurrency, formatMileage, formatPercent, VERDICT_LABELS } from '../format';
import {
  COLORS,
  CONTENT_WIDTH,
  FOOTER_RESERVED,
  formatIssuedDateTime,
  formatRiskAlertCount,
  MARGIN_X,
  PAGE_WIDTH,
  type PdfCursor,
  sanitizePdfText,
  toComparisonShape,
} from './primitives';

/**
 * Renderiza a Página 1 do Relatório Comparativo Unificado (Quadro Comparativo Lado a Lado).
 */
export function renderComparisonOverviewPage(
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
    return sanitizePdfText(
      `${tags.join(' - ')}${nick}\n${v.brand} ${v.model}\n${v.model_year} - ${entry.inputSnapshot.uf}`,
    );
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
      ...items.map((entry) =>
        sanitizePdfText(formatCurrency(entry.evaluation.fair_price.ideal_brl)),
      ),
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
        const critical = entry.evaluation.risk_alerts.filter(
          (a) => a.severity === 'critical',
        ).length;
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
