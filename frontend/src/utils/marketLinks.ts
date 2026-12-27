const ALLOWED_MARKET_HOSTS = new Set([
  'www.webmotors.com.br',
  'www.olx.com.br',
  'lista.mercadolivre.com.br',
  'www.icarros.com.br',
  'www.moto.com.br',
]);

const ALLOWED_VISUAL_REFERENCE_HOSTS = new Set([
  'www.youtube.com',
  'www.google.com',
]);

/**
 * Validação defensiva de URLs externas de portais automotivos antes da renderização.
 * Aceita exclusivamente HTTPS apontando para domínios da allowlist oficial.
 */
export function isSafeMarketUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      ALLOWED_MARKET_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

/**
 * Validação defensiva para links visuais de referência (vídeos no YouTube e fotos no Google Imagens).
 * Aceita estritamente HTTPS nos endpoints oficiais de busca, bloqueando open redirects (/url, /redirect).
 */
export function isSafeVisualReferenceUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;

    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_VISUAL_REFERENCE_HOSTS.has(host)) return false;

    if (host === 'www.youtube.com') {
      return (
        parsed.pathname === '/results' &&
        Boolean(parsed.searchParams.get('search_query')?.trim())
      );
    }

    if (host === 'www.google.com') {
      return (
        parsed.pathname === '/search' &&
        parsed.searchParams.get('tbm') === 'isch' &&
        Boolean(parsed.searchParams.get('q')?.trim())
      );
    }

    return false;
  } catch {
    return false;
  }
}
