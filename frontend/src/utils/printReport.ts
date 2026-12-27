import type { PrintReportJob } from '../types/budget';

const DEFAULT_DOCUMENT_TITLE =
  'AutoJusto — Descubra se o preço do veículo é justo em 30 segundos';

function sanitizeFileSegment(value: string, maxLength = 40): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

function normalizeBrandSegment(brand: string): string {
  // Simplifica nomes compostos da Tabela FIPE (ex.: "VW - VolksWagen" -> "VW", "GM - Chevrolet" -> "Chevrolet")
  const trimmed = brand.trim();
  if (/^vw\s*-\s*/i.test(trimmed)) return 'VW';
  if (/^gm\s*-\s*/i.test(trimmed)) return 'Chevrolet';
  return sanitizeFileSegment(trimmed, 24) || 'Veiculo';
}

function formatDateSegment(isoDate: string): string {
  const parsed = new Date(isoDate);
  const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/**
 * Monta o nome sugerido do arquivo PDF no padrão:
 * AutoJusto_<marca>_<orcamento>_<DD-MM-AAAA>
 */
export function buildPrintDocumentTitle(job: PrintReportJob): string {
  const dateSegment = formatDateSegment(job.issuedAt);

  if (job.mode === 'single') {
    const v = job.item.evaluation.vehicle;
    const brandSegment = normalizeBrandSegment(v.brand);
    const budgetRaw = job.item.nickname?.trim() || `${v.model} ${v.model_year}`;
    const budgetSegment = sanitizeFileSegment(budgetRaw, 42) || 'Orcamento';
    return `AutoJusto_${brandSegment}_${budgetSegment}_${dateSegment}`;
  }

  const uniqueBrands = Array.from(
    new Set(job.items.map((item) => normalizeBrandSegment(item.evaluation.vehicle.brand))),
  );
  const brandsSegment = sanitizeFileSegment(uniqueBrands.slice(0, 3).join('-'), 32) || 'Veiculos';
  const count = job.items.length;
  const budgetSegment = `Comparativo-${count}-${count === 1 ? 'veiculo' : 'veiculos'}`;
  return `AutoJusto_${brandsSegment}_${budgetSegment}_${dateSegment}`;
}

/**
 * Ajusta o título do documento (usado pelos navegadores como nome sugerido do PDF),
 * aguarda a renderização do componente de impressão e dispara window.print().
 *
 * Mantém o título sugerido ativo durante todo o diálogo de impressão/salvamento,
 * restaurando apenas após o evento `afterprint` para evitar que o navegador perca
 * o nome do arquivo enquanto o usuário escolhe onde salvar o PDF.
 */
export function triggerBrowserPrint(
  suggestedTitle: string,
  onAfterPrint?: () => void,
): () => void {
  document.title = suggestedTitle;

  let cleanedUp = false;
  let restoreTimer: number | undefined;
  let printTimer: number | undefined;

  const restoreTitle = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    document.title = DEFAULT_DOCUMENT_TITLE;
    window.removeEventListener('afterprint', handleAfterPrint);
    if (restoreTimer !== undefined) window.clearTimeout(restoreTimer);
    if (printTimer !== undefined) window.clearTimeout(printTimer);
    onAfterPrint?.();
  };

  const handleAfterPrint = () => {
    // Pequeno respiro para o diálogo nativo de "Salvar como" do SO capturar o nome do documento
    restoreTimer = window.setTimeout(restoreTitle, 600);
  };

  window.addEventListener('afterprint', handleAfterPrint);

  const rafId = window.requestAnimationFrame(() => {
    printTimer = window.setTimeout(() => {
      window.print();
    }, 100);
  });

  return () => {
    window.cancelAnimationFrame(rafId);
    restoreTitle();
  };
}
