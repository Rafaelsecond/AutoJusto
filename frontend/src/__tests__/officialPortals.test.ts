import { describe, expect, it } from 'vitest';
import { BRAZILIAN_UFS } from '../types/api';
import {
  getOfficialCheckLinks,
  isSafeOfficialPortalUrl,
  OFFICIAL_DETRAN_PORTALS,
  SENATRAN_PORTAL_URL,
} from '../utils/officialPortals';

describe('officialPortals', () => {
  it('mapeia todas as 27 UFs com URLs HTTPS oficiais .gov.br válidas', () => {
    expect(Object.keys(OFFICIAL_DETRAN_PORTALS)).toHaveLength(27);

    for (const uf of BRAZILIAN_UFS) {
      const portal = OFFICIAL_DETRAN_PORTALS[uf];
      expect(portal).toBeDefined();
      expect(portal.detranUrl.startsWith('https://')).toBe(true);
      expect(new URL(portal.detranUrl).hostname.endsWith('.gov.br')).toBe(true);
      expect(isSafeOfficialPortalUrl(portal.detranUrl)).toBe(true);

      const links = getOfficialCheckLinks(uf);
      expect(links).toHaveLength(2);
      expect(links[0].title).toContain(`DETRAN-${uf}`);
      expect(links[1].url).toBe(SENATRAN_PORTAL_URL);
    }
  });

  it('rejeita HTTP inseguro, javascript:, domínios comerciais e spoofing de subdomínio', () => {
    expect(isSafeOfficialPortalUrl('http://www.detran.sp.gov.br/')).toBe(false);
    expect(isSafeOfficialPortalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialPortalUrl('https://detran-sp.com.br/')).toBe(false);
    expect(isSafeOfficialPortalUrl('https://www.detran.sp.gov.br.evil.com/')).toBe(false);
    expect(isSafeOfficialPortalUrl('https://desconhecido.gov.br/')).toBe(false);
    expect(isSafeOfficialPortalUrl('url-invalida')).toBe(false);
  });
});
