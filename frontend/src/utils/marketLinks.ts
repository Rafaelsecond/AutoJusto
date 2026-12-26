const ALLOWED_MARKET_HOSTS = new Set([
  'www.webmotors.com.br',
  'www.olx.com.br',
  'lista.mercadolivre.com.br',
  'www.icarros.com.br',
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
