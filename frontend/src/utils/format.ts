import type {
  InspectionFlag,
  InspectionStatus,
  OpportunityVerdict,
  UF,
  VehicleCondition,
} from '../types/api';

const currencyFormatterNoDecimals = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const currencyFormatterWithDecimals = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 0,
});

function normalizeSpaces(value: string): string {
  // Normaliza espaço não-quebrável do Intl para espaço padrão, facilitando leitura e testes
  return value.replace(/\u00A0/g, ' ');
}

export function formatCurrency(value: number, showDecimals = false): string {
  if (!Number.isFinite(value)) return 'R$ 0';
  const formatted = showDecimals
    ? currencyFormatterWithDecimals.format(value)
    : currencyFormatterNoDecimals.format(Math.round(value));
  return normalizeSpaces(formatted);
}

export function formatSignedCurrency(value: number, showDecimals = false): string {
  if (!Number.isFinite(value) || value === 0) return 'R$ 0';
  const sign = value > 0 ? '+' : '-';
  return `${sign}${formatCurrency(Math.abs(value), showDecimals)}`;
}

export function formatMileage(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '0 km';
  return `${integerFormatter.format(Math.round(km))} km`;
}

export function formatPercent(value: number, showSign = true, decimals = 1): string {
  if (!Number.isFinite(value)) return '0,0%';
  const rounded = Number(value.toFixed(decimals));
  const absFormatted = Math.abs(rounded).toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (rounded === 0) return `${absFormatted}%`;
  const sign = rounded > 0 ? (showSign ? '+' : '') : '-';
  return `${sign}${absFormatted}%`;
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Converte entradas monetárias no formato brasileiro para número decimal.
 * Exemplos: "71.900,00" -> 71900, "71900,50" -> 71900.5, "R$ 74.900,00" -> 74900, "71.900" -> 71900.
 */
export function parseBrlInput(raw: string): number | null {
  const cleaned = raw
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim();

  if (!cleaned || /[^0-9.,]/.test(cleaned)) {
    return null;
  }

  let normalized: string;

  if (cleaned.includes('.') && cleaned.includes(',')) {
    // Formato completo pt-BR (ex.: "71.900,00"): pontos são milhares e vírgula é decimal
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    if (parts.length > 2) return null;
    // Se tiver exatamente 3 dígitos após a vírgula, provavelmente foi usada como separador de milhar
    normalized = parts[1].length === 3 ? cleaned.replace(/,/g, '') : cleaned.replace(',', '.');
  } else if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    const allGroupsOfThree = parts.slice(1).every((part) => part.length === 3);
    if (allGroupsOfThree) {
      normalized = cleaned.replace(/\./g, '');
    } else if (parts.length === 2 && parts[1].length <= 2) {
      normalized = cleaned;
    } else {
      return null;
    }
  } else {
    normalized = cleaned;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export const UF_NAMES: Record<UF, string> = {
  AC: 'Acre',
  AL: 'Alagoas',
  AP: 'Amapá',
  AM: 'Amazonas',
  BA: 'Bahia',
  CE: 'Ceará',
  DF: 'Distrito Federal',
  ES: 'Espírito Santo',
  GO: 'Goiás',
  MA: 'Maranhão',
  MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul',
  MG: 'Minas Gerais',
  PA: 'Pará',
  PB: 'Paraíba',
  PR: 'Paraná',
  PE: 'Pernambuco',
  PI: 'Piauí',
  RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul',
  RO: 'Rondônia',
  RR: 'Roraima',
  SC: 'Santa Catarina',
  SP: 'São Paulo',
  SE: 'Sergipe',
  TO: 'Tocantins',
};

export const CONDITION_OPTIONS: Array<{
  value: VehicleCondition;
  label: string;
  hint: string;
}> = [
  { value: 'excelente', label: 'Excelente', hint: 'Sem detalhes, revisado' },
  { value: 'bom', label: 'Bom', hint: 'Uso normal para o ano' },
  { value: 'regular', label: 'Regular', hint: 'Pequenos ajustes à vista' },
  { value: 'precisa_reparos', label: 'Precisa reparos', hint: 'Lataria ou mecânica pendente' },
];

export const INSPECTION_STATUS_OPTIONS: Array<{
  value: InspectionStatus;
  label: string;
  description: string;
}> = [
  {
    value: 'nao_feito',
    label: 'Ainda não feito',
    description: 'Sem laudo cautelar até o momento',
  },
  {
    value: 'aprovado',
    label: 'Aprovado',
    description: 'Estrutura e histórico sem apontamentos',
  },
  {
    value: 'aprovado_com_apontamentos',
    label: 'Com apontamentos',
    description: 'Aprovado, mas com observações registradas',
  },
  {
    value: 'reprovado',
    label: 'Reprovado',
    description: 'Restrição grave de estrutura ou procedência',
  },
];

export const INSPECTION_FLAG_OPTIONS: Array<{
  value: InspectionFlag;
  label: string;
  impactHint: string;
}> = [
  { value: 'retoque_pintura', label: 'Retoque de pintura', impactHint: 'impacto leve' },
  { value: 'motor_cambio_obs', label: 'Obs. em motor ou câmbio', impactHint: 'impacto moderado' },
  { value: 'estrutural', label: 'Reparo estrutural', impactHint: 'impacto alto' },
  { value: 'leilao', label: 'Passagem por leilão', impactHint: 'impacto alto' },
  { value: 'sinistro', label: 'Sinistro / seguradora', impactHint: 'impacto severo' },
  { value: 'adulteracao_km', label: 'Suspeita de KM adulterada', impactHint: 'alerta crítico' },
];

export const VERDICT_LABELS: Record<OpportunityVerdict, string> = {
  suspeito_muito_abaixo: 'Suspeito',
  excelente_oportunidade: 'Excelente oportunidade',
  preco_justo: 'Preço justo',
  acima_do_mercado: 'Acima do mercado',
  caro: 'Caro',
};
