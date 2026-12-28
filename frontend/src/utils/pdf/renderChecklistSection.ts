import {
  getChecklistItemsForVehicle,
  getChronicItemId,
  getTotalChecklistCount,
  getValidChecklistIds,
} from '../../data/checklistItems';
import type { ChronicIssue, VehicleType } from '../../types/api';
import {
  COLORS,
  CONTENT_WIDTH,
  MARGIN_TOP,
  MARGIN_X,
  type PdfCursor,
  sanitizePdfText,
} from './primitives';

export interface RenderChecklistSectionParams {
  sectionNumber: string;
  vehicleType: VehicleType;
  sortedChronic: ChronicIssue[];
  checkedChecklistIds: string[];
}

/**
 * Renderiza o Checklist de Vistoria Presencial (Carro / Moto).
 * Sempre inicia em página própria para evitar título órfão no fim da página
 * anterior e funcionar como folha dedicada para levar à vistoria.
 */
export function renderChecklistSection(
  cursor: PdfCursor,
  { sectionNumber, vehicleType, sortedChronic, checkedChecklistIds }: RenderChecklistSectionParams,
): void {
  const { doc } = cursor;
  const isMoto = vehicleType === 'motorcycles';
  const checklistCategories = getChecklistItemsForVehicle(vehicleType);
  const validIds = getValidChecklistIds(sortedChronic, vehicleType);
  const checkedSet = new Set(checkedChecklistIds.filter((id) => validIds.has(id)));
  const totalChecklist = getTotalChecklistCount(sortedChronic, vehicleType);

  if (cursor.y > MARGIN_TOP + 2) {
    doc.addPage();
    cursor.y = MARGIN_TOP;
  }

  cursor.drawSectionTitle(
    `${sectionNumber} CHECKLIST DE VISTORIA PRESENCIAL (${isMoto ? 'MOTO' : 'CARRO'})`,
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
      8 +
      chronicRows.reduce((acc, row) => acc + Math.max(4.4, row.lines.length * 3.6) + 1.4, 0) +
      2;

    cursor.ensureSpace(chronicBoxH + 3);
    doc.setFillColor(...COLORS.primary95);
    doc.setDrawColor(...COLORS.primary);
    doc.setLineWidth(0.28);
    doc.roundedRect(MARGIN_X, cursor.y, CONTENT_WIDTH, chronicBoxH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.onPrimaryContainer);
    doc.text(
      sanitizePdfText('Pontos crônicos da Avaliação AutoJusto IA'),
      MARGIN_X + 3,
      cursor.y + 5,
    );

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
}
