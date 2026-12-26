import { describe, expect, it } from 'vitest';
import { isSafeMarketUrl } from '../utils/marketLinks';

describe('isSafeMarketUrl', () => {
  it('aceita URLs HTTPS dos portais oficiais na allowlist', () => {
    expect(isSafeMarketUrl('https://www.webmotors.com.br/carros/estoque/vw/polo')).toBe(true);
    expect(isSafeMarketUrl('https://www.olx.com.br/autos-e-pecas?q=polo')).toBe(true);
    expect(isSafeMarketUrl('https://lista.mercadolivre.com.br/veiculos/polo')).toBe(true);
    expect(isSafeMarketUrl('https://www.icarros.com.br/ache/listaanuncios.jsp')).toBe(true);
  });

  it('rejeita protocolos perigosos, HTTP inseguro e domínios não autorizados', () => {
    expect(isSafeMarketUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeMarketUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeMarketUrl('http://www.olx.com.br/autos-e-pecas')).toBe(false);
    expect(isSafeMarketUrl('https://evil.example.com/webmotors')).toBe(false);
    expect(isSafeMarketUrl('https://www.olx.com.br.evil.com/carros')).toBe(false);
    expect(isSafeMarketUrl('nao-e-uma-url')).toBe(false);
  });
});
