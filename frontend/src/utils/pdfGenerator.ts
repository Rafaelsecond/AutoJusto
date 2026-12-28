import { jsPDF } from 'jspdf';
import type { PrintReportJob } from '../types/budget';
import { addPageNumbersToAllPages, MARGIN_TOP, PdfCursor, sanitizePdfText } from './pdf/primitives';
import { renderComparisonOverviewPage } from './pdf/renderComparisonPage';
import { renderVehicleSheet } from './pdf/renderVehicleSheet';
import { buildPrintDocumentTitle } from './printReport';

export { sanitizePdfText };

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
