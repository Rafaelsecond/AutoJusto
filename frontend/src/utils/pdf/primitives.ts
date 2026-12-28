import { jsPDF } from 'jspdf';
import type { ChronicSeverity, SavedComparisonItem } from '../../types/api';
import type { ReportVehicleEntry } from '../../types/budget';
import { isSafeMarketUrl, isSafeVisualReferenceUrl } from '../marketLinks';

export type RgbTuple = [number, number, number];

// Paleta oficial do Design System AutoJusto (Claro Minimalista Editorial)
export const COLORS = {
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

export const PAGE_WIDTH = 210;
export const PAGE_HEIGHT = 297;
export const MARGIN_X = 14;
export const MARGIN_TOP = 14;
export const FOOTER_RESERVED = 14;
export const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 182mm
export const MAX_Y = PAGE_HEIGHT - FOOTER_RESERVED;

export const CHRONIC_SEVERITY_LABEL: Record<ChronicSeverity, string> = {
  alta: 'Severidade alta',
  media: 'Severidade média',
  baixa: 'Severidade baixa',
};

export type AutoTableDoc = jsPDF & { lastAutoTable?: { finalY: number } };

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

export function formatIssuedDateTime(iso: string): string {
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

export function formatRiskAlertCount(count: number, criticalCount: number): string {
  if (count === 0) return 'Nenhum alerta';
  const base = `${count} ${count === 1 ? 'alerta' : 'alertas'}`;
  if (criticalCount <= 0) return base;
  return `${base} (${criticalCount} ${criticalCount === 1 ? 'crítico' : 'críticos'})`;
}

export function toComparisonShape(entry: ReportVehicleEntry): SavedComparisonItem {
  return {
    id: entry.id,
    savedAt: '',
    inputSnapshot: entry.inputSnapshot,
    evaluation: entry.evaluation,
    dossier: entry.dossier,
  };
}

export class PdfCursor {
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

export function addPageNumbersToAllPages(doc: jsPDF): void {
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
    doc.text(
      sanitizePdfText(`Página ${page} de ${totalPages}`),
      PAGE_WIDTH - MARGIN_X,
      PAGE_HEIGHT - 6.8,
      { align: 'right' },
    );
  }
}
