import autoTable from 'jspdf-autotable';
import type { ChronicIssue, DossierContent, VehicleType } from '../../types/api';
import { formatCurrency } from '../format';
import { estimateAnnualInsuranceRange } from '../insuranceEstimate';
import { isSafeVisualReferenceUrl } from '../marketLinks';
import {
  CHRONIC_SEVERITY_LABEL,
  COLORS,
  CONTENT_WIDTH,
  FOOTER_RESERVED,
  MARGIN_X,
  PAGE_WIDTH,
  type PdfCursor,
  sanitizePdfText,
} from './primitives';

export interface RenderDossierSectionParams {
  readyDossier: DossierContent;
  sortedChronic: ChronicIssue[];
  disclaimer?: string;
  fipePriceBrl: number;
  vehicleType: VehicleType;
}

/**
 * Renderiza a seção "3. AVALIAÇÃO AUTOJUSTO IA" completa:
 * resumo executivo, ficha rápida/consumo/seguro (v4), prós & contras,
 * pontos crônicos com links nativos clicáveis, dicas de negociação e aviso IA.
 */
export function renderDossierSection(
  cursor: PdfCursor,
  { readyDossier, sortedChronic, disclaimer, fipePriceBrl, vehicleType }: RenderDossierSectionParams,
): void {
  const { doc } = cursor;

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
    pdfInsuranceProfile && fipePriceBrl > 0
      ? estimateAnnualInsuranceRange(fipePriceBrl, vehicleType, pdfInsuranceProfile.risk_level)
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
          0: {
            cellWidth: 27,
            fontStyle: 'bold',
            fillColor: COLORS.surfaceLow,
            textColor: COLORS.textMuted,
          },
          1: { cellWidth: 64 },
          2: {
            cellWidth: 27,
            fontStyle: 'bold',
            fillColor: COLORS.surfaceLow,
            textColor: COLORS.textMuted,
          },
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

  if (disclaimer) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.textMuted);
    const discLines = doc.splitTextToSize(sanitizePdfText(disclaimer), CONTENT_WIDTH) as string[];
    cursor.ensureSpace(discLines.length * 3.4 + 3);
    doc.text(discLines, MARGIN_X, cursor.y + 2);
    cursor.y += discLines.length * 3.4 + 5;
  }
}
