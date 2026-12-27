import { describe, expect, it } from 'vitest';
import { isSafeMarketUrl, isSafeVisualReferenceUrl } from '../utils/marketLinks';

describe('isSafeMarketUrl', () => {
  it('aceita URLs HTTPS dos portais oficiais na allowlist', () => {
    expect(isSafeMarketUrl('https://www.webmotors.com.br/carros/estoque/vw/polo')).toBe(true);
    expect(isSafeMarketUrl('https://www.olx.com.br/autos-e-pecas?q=polo')).toBe(true);
    expect(isSafeMarketUrl('https://lista.mercadolivre.com.br/veiculos/polo')).toBe(true);
    expect(isSafeMarketUrl('https://www.icarros.com.br/ache/listaanuncios.jsp')).toBe(true);
    expect(isSafeMarketUrl('https://www.moto.com.br/comprar?q=Yamaha+Fazer+2022')).toBe(true);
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

describe('isSafeVisualReferenceUrl', () => {
  it('aceita links HTTPS do YouTube e Google Imagens', () => {
    expect(
      isSafeVisualReferenceUrl(
        'https://www.youtube.com/results?search_query=VW+Polo+bicos+injetores',
      ),
    ).toBe(true);
    expect(
      isSafeVisualReferenceUrl(
        'https://www.google.com/search?tbm=isch&q=VW+Polo+bicos+injetores',
      ),
    ).toBe(true);
  });

  it('bloqueia javascript:, HTTP inseguro, domínios fora da allowlist e valores vazios', () => {
    expect(isSafeVisualReferenceUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeVisualReferenceUrl('http://www.youtube.com/results?search_query=teste')).toBe(
      false,
    );
    expect(isSafeVisualReferenceUrl('https://vimeo.com/12345')).toBe(false);
    expect(isSafeVisualReferenceUrl('https://www.youtube.com.evil.com/watch')).toBe(false);
    // Bloqueio explícito de open redirects no Google (/url) e YouTube (/redirect)
    expect(isSafeVisualReferenceUrl('https://www.google.com/url?q=https://evil.com')).toBe(false);
    expect(isSafeVisualReferenceUrl('https://www.youtube.com/redirect?q=https://evil.com')).toBe(
      false,
    );
    expect(isSafeVisualReferenceUrl('https://www.google.com/search?q=sem+tbm+isch')).toBe(false);
    expect(isSafeVisualReferenceUrl('https://www.youtube.com/results')).toBe(false);
    expect(isSafeVisualReferenceUrl(null)).toBe(false);
    expect(isSafeVisualReferenceUrl(undefined)).toBe(false);
    expect(isSafeVisualReferenceUrl('')).toBe(false);
  });
});
