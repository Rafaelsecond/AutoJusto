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
 * Aceita estritamente HTTPS nos domínios permitidos.
 */
export function isSafeVisualReferenceUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      ALLOWED_VISUAL_REFERENCE_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}
