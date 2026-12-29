import type { FipeHistoryPoint } from '../../types/api';
import {
  computeSeriesTrend,
  getShortMonthLabel,
  sortHistoryChronologically,
} from '../fipeHistory';
import { formatCurrency, formatPercent } from '../format';
import {
  COLORS,
  CONTENT_WIDTH,
  MARGIN_X,
  type PdfCursor,
  type RgbTuple,
  sanitizePdfText,
} from './primitives';

/**
 * Desenha o gráfico vetorial amplo (182mm de largura) de evolução da Tabela FIPE
 * diretamente no documento jsPDF, com máxima nitidez para leitura e impressão.
 */
export function renderFipeHistoryChartPdf(
  cursor: PdfCursor,
  history: FipeHistoryPoint[],
  fallbackTrend: number | null,
): void {
  const ordered = sortHistoryChronologically(history).slice(-6);
  if (ordered.length < 2) return;

  const { doc } = cursor;
  const boxH = 44;
  cursor.ensureSpace(boxH + 4);

  const boxX = MARGIN_X;
  const boxY = cursor.y;
  const boxW = CONTENT_WIDTH;

  const trend = computeSeriesTrend(ordered, fallbackTrend);
  const tone: { line: RgbTuple; fill: RgbTuple; pillText: RgbTuple; arrow: string } =
    trend !== null && trend > 0.2
      ? {
          line: COLORS.warning,
          fill: COLORS.warningBg,
          pillText: COLORS.warningText,
          arrow: 'Alta',
        }
      : trend !== null && trend < -0.2
        ? {
            line: COLORS.greatDeal,
            fill: COLORS.greatDealBg,
            pillText: COLORS.greatDeal,
            arrow: 'Queda',
          }
        : {
            line: COLORS.primary,
            fill: COLORS.primary95,
            pillText: COLORS.onPrimaryContainer,
            arrow: 'Estavel',
          };

  // Cartão editorial do gráfico
  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, 'FD');

  // Cabeçalho do gráfico
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.text);
  doc.text(
    sanitizePdfText(`Evolução da Tabela FIPE (últimos ${ordered.length} meses)`),
    boxX + 4,
    boxY + 5.6,
  );

  // Pill de tendência à direita
  const trendStr = trend !== null ? formatPercent(trend) : '0,0%';
  const pillText = sanitizePdfText(`${tone.arrow}: ${trendStr} no período`);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  const pillW = doc.getTextWidth(pillText) + 6;
  const pillH = 5;
  const pillX = boxX + boxW - pillW - 4;
  const pillY = boxY + 2.3;
  doc.setFillColor(...tone.fill);
  doc.setDrawColor(...tone.line);
  doc.setLineWidth(0.22);
  doc.roundedRect(pillX, pillY, pillW, pillH, 2.2, 2.2, 'FD');
  doc.setTextColor(...tone.pillText);
  doc.text(pillText, pillX + pillW / 2, pillY + 3.4, { align: 'center' });

  // Área útil do plot vetorial
  const padLeft = 17;
  const padRight = 17;
  const plotX = boxX + padLeft;
  const plotW = boxW - padLeft - padRight;
  const plotTop = boxY + 14.5;
  const plotBottom = boxY + boxH - 8.5;
  const plotH = plotBottom - plotTop;

  const prices = ordered.map((pt) => pt.price_brl);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const spread = maxPrice - minPrice;
  const avgPrice = prices.reduce((acc, v) => acc + v, 0) / prices.length;
  const visualMinSpan = Math.max(spread * 1.45, avgPrice * 0.015, 100);
  const midPrice = (minPrice + maxPrice) / 2;
  const domainMin = midPrice - visualMinSpan / 2;
  const domainMax = midPrice + visualMinSpan / 2;

  const coords = ordered.map((point, idx) => {
    const x = plotX + (idx / Math.max(1, ordered.length - 1)) * plotW;
    const normY = (point.price_brl - domainMin) / Math.max(1, domainMax - domainMin);
    const y = plotTop + (1 - normY) * plotH;
    return {
      x,
      y,
      point,
      shortMonth: sanitizePdfText(getShortMonthLabel(point.month)),
      isLatest: idx === ordered.length - 1,
    };
  });

  // Linhas guias horizontais sutis
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.2);
  [0, 0.5, 1].forEach((step) => {
    const y = plotTop + step * plotH;
    doc.line(plotX - 5, y, plotX + plotW + 5, y);
  });

  // Preenchimento suave sob a curva usando polígono fechado vetorial
  const areaSegments: Array<[number, number]> = [];
  for (let i = 1; i < coords.length; i += 1) {
    areaSegments.push([coords[i].x - coords[i - 1].x, coords[i].y - coords[i - 1].y]);
  }
  const lastCoord = coords[coords.length - 1];
  const firstCoord = coords[0];
  areaSegments.push([0, plotBottom - lastCoord.y]);
  areaSegments.push([firstCoord.x - lastCoord.x, 0]);

  doc.setFillColor(...tone.fill);
  doc.lines(areaSegments, firstCoord.x, firstCoord.y, [1, 1], 'F', true);

  // Linha principal de evolução
  doc.setDrawColor(...tone.line);
  doc.setLineWidth(0.75);
  for (let i = 1; i < coords.length; i += 1) {
    doc.line(coords[i - 1].x, coords[i - 1].y, coords[i].x, coords[i].y);
  }

  // Pontos, valores R$ acima e meses abreviados abaixo
  coords.forEach((item) => {
    if (item.isLatest) {
      doc.setFillColor(...tone.fill);
      doc.circle(item.x, item.y, 2.2, 'F');
    }

    doc.setDrawColor(...tone.line);
    doc.setLineWidth(0.5);
    if (item.isLatest) {
      doc.setFillColor(...tone.line);
      doc.circle(item.x, item.y, 1.35, 'FD');
    } else {
      doc.setFillColor(...COLORS.white);
      doc.circle(item.x, item.y, 1.15, 'FD');
    }

    // Rótulo R$ acima do ponto
    doc.setFont('courier', 'bold');
    doc.setFontSize(ordered.length >= 5 ? 7.3 : 8);
    doc.setTextColor(...(item.isLatest ? COLORS.text : COLORS.textMuted));
    doc.text(sanitizePdfText(formatCurrency(item.point.price_brl)), item.x, item.y - 2.9, {
      align: 'center',
    });

    // Mês abreviado no eixo inferior
    doc.setFont('helvetica', item.isLatest ? 'bold' : 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...(item.isLatest ? COLORS.text : COLORS.outline));
    doc.text(item.shortMonth, item.x, boxY + boxH - 2.8, { align: 'center' });
  });

  cursor.y = boxY + boxH + 4.5;
}
