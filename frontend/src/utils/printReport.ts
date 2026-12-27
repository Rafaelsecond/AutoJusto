import type { PrintReportJob } from '../types/budget';

function sanitizeTitlePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildPrintDocumentTitle(job: PrintReportJob): string {
  if (job.mode === 'single') {
    const v = job.item.evaluation.vehicle;
    const label = sanitizeTitlePart(`${v.brand} ${v.model} ${v.model_year}`).slice(0, 60);
    return `AutoJusto - ${label || 'Laudo'}`;
  }
  const count = job.items.length;
  return `AutoJusto - Comparativo ${count} ${count === 1 ? 'veiculo' : 'veiculos'}`;
}

/**
 * Ajusta o título do documento (usado pelos navegadores como nome sugerido do PDF),
 * aguarda a renderização do componente de impressão e dispara window.print().
 */
export function triggerBrowserPrint(
  suggestedTitle: string,
  onAfterPrint?: () => void,
): () => void {
  const originalTitle = document.title;
  document.title = suggestedTitle;

  let cleanedUp = false;
  let fallbackTimer: number | undefined;
  let printTimer: number | undefined;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    document.title = originalTitle;
    window.removeEventListener('afterprint', handleAfterPrint);
    if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
    if (printTimer !== undefined) window.clearTimeout(printTimer);
    onAfterPrint?.();
  };

  const handleAfterPrint = () => {
    cleanup();
  };

  window.addEventListener('afterprint', handleAfterPrint);

  const rafId = window.requestAnimationFrame(() => {
    printTimer = window.setTimeout(() => {
      try {
        window.print();
      } finally {
        // Fallback caso o navegador não dispare afterprint em ambientes headless/restritos
        fallbackTimer = window.setTimeout(cleanup, 1500);
      }
    }, 80);
  });

  return () => {
    window.cancelAnimationFrame(rafId);
    cleanup();
  };
}
