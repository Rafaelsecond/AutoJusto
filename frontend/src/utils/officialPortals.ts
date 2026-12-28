import type { UF } from '../types/api';

export interface OfficialDetranPortal {
  name: string;
  detranUrl: string;
}

export interface OfficialCheckLink {
  id: 'detran' | 'senatran';
  title: string;
  description: string;
  url: string;
}

export const SENATRAN_PORTAL_URL = 'https://portalservicos.senatran.serpro.gov.br/';

export const OFFICIAL_DETRAN_PORTALS: Record<UF, OfficialDetranPortal> = {
  AC: { name: 'Acre', detranUrl: 'https://www.detran.ac.gov.br/' },
  AL: { name: 'Alagoas', detranUrl: 'https://www.detran.al.gov.br/' },
  AP: { name: 'Amapá', detranUrl: 'https://www.detran.ap.gov.br/' },
  AM: { name: 'Amazonas', detranUrl: 'https://www.detran.am.gov.br/' },
  BA: { name: 'Bahia', detranUrl: 'https://www.detran.ba.gov.br/' },
  CE: { name: 'Ceará', detranUrl: 'https://www.detran.ce.gov.br/' },
  DF: { name: 'Distrito Federal', detranUrl: 'https://www.detran.df.gov.br/' },
  ES: { name: 'Espírito Santo', detranUrl: 'https://detran.es.gov.br/' },
  GO: { name: 'Goiás', detranUrl: 'https://www.detran.go.gov.br/' },
  MA: { name: 'Maranhão', detranUrl: 'https://www.detran.ma.gov.br/' },
  MT: { name: 'Mato Grosso', detranUrl: 'https://www.detran.mt.gov.br/' },
  MS: { name: 'Mato Grosso do Sul', detranUrl: 'https://www.detran.ms.gov.br/' },
  MG: { name: 'Minas Gerais', detranUrl: 'https://transito.mg.gov.br/' },
  PA: { name: 'Pará', detranUrl: 'https://www.detran.pa.gov.br/' },
  PB: { name: 'Paraíba', detranUrl: 'https://detran.pb.gov.br/' },
  PR: { name: 'Paraná', detranUrl: 'https://www.detran.pr.gov.br/' },
  PE: { name: 'Pernambuco', detranUrl: 'https://www.detran.pe.gov.br/' },
  PI: { name: 'Piauí', detranUrl: 'https://www.detran.pi.gov.br/' },
  RJ: { name: 'Rio de Janeiro', detranUrl: 'https://www.detran.rj.gov.br/' },
  RN: { name: 'Rio Grande do Norte', detranUrl: 'https://www.detran.rn.gov.br/' },
  RS: { name: 'Rio Grande do Sul', detranUrl: 'https://www.detran.rs.gov.br/' },
  RO: { name: 'Rondônia', detranUrl: 'https://www.detran.ro.gov.br/' },
  RR: { name: 'Roraima', detranUrl: 'https://www.detran.rr.gov.br/' },
  SC: { name: 'Santa Catarina', detranUrl: 'https://www.detran.sc.gov.br/' },
  SP: { name: 'São Paulo', detranUrl: 'https://www.detran.sp.gov.br/' },
  SE: { name: 'Sergipe', detranUrl: 'https://www.detran.se.gov.br/' },
  TO: { name: 'Tocantins', detranUrl: 'https://www.detran.to.gov.br/' },
};

const ALLOWED_OFFICIAL_HOSTS: Set<string> = (() => {
  const hosts = new Set<string>();
  for (const portal of Object.values(OFFICIAL_DETRAN_PORTALS)) {
    hosts.add(new URL(portal.detranUrl).hostname.toLowerCase());
  }
  hosts.add(new URL(SENATRAN_PORTAL_URL).hostname.toLowerCase());
  return hosts;
})();

/**
 * Valida estritamente se uma URL pertence à allowlist oficial de portais governamentais
 * (HTTPS + hostname oficial do DETRAN estadual ou Portal SENATRAN .gov.br).
 */
export function isSafeOfficialPortalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase().endsWith('.gov.br') &&
      ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export function getOfficialCheckLinks(uf: UF): OfficialCheckLink[] {
  const portal = OFFICIAL_DETRAN_PORTALS[uf] ?? OFFICIAL_DETRAN_PORTALS.SP;

  const links: OfficialCheckLink[] = [
    {
      id: 'detran',
      title: `DETRAN-${uf} (${portal.name})`,
      description: 'Consulte débitos de IPVA, multas, licenciamento, gravame e restrições estaduais.',
      url: portal.detranUrl,
    },
    {
      id: 'senatran',
      title: 'Portal SENATRAN (Gov.br)',
      description: 'Confira oficialmente recalls pendentes, queixa de roubo/furto e infrações RENAINF.',
      url: SENATRAN_PORTAL_URL,
    },
  ];

  return links.filter((link) => isSafeOfficialPortalUrl(link.url));
}
