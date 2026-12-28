import type { AlertSeverity, InspectionFlag, InspectionStatus } from '../types/api';

export const MAX_CAUTELAR_TEXT_LENGTH = 20_000;

export interface CautelarFinding {
  code: string;
  severity: AlertSeverity;
  title: string;
  translation: string;
  pricingFlag?: InspectionFlag;
}

export interface CautelarParseResult {
  suggestedStatus: InspectionStatus;
  flags: InspectionFlag[];
  findings: CautelarFinding[];
  hasAnyDetection: boolean;
}

interface CautelarRule {
  code: string;
  severity: AlertSeverity;
  title: string;
  translation: string;
  pricingFlag?: InspectionFlag;
  checkStructuralIntegrity?: boolean;
  pattern: RegExp;
}

function normalizeForMatching(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const PRE_NEGATION_REGEX =
  /\b(sem|nao|nada\s+consta|nao\s+consta|nao\s+ha|nao\s+houve|nao\s+apresenta|nao\s+possui|nao\s+foram\s+encontrad\w*|inexistente|nenhum[ao]?|ausencia\s+de|livre\s+de|isento\s+de|zero|negativo)\b/;

// Ancorada estritamente no início da janela posterior para nunca capturar negação de outro campo vizinho
const POST_TABULAR_NEGATION_REGEX =
  /^\s*(?:\([^)]{1,30}\)|\))?\s*[:\-–—]?\s*(?:nao\s+consta|nada\s+consta|inexistente|nenhum[ao]?|sem\s+restric|sem\s+apont|sem\s+ocorrenc|sem\s+debito|sem\s+pendenc|quitad[oa]|baixad[oa]|negativo|nao\b)/;

const STRUCTURAL_INTEGRITY_REGEX =
  /\b(integr[oa]s?|origina(?:l|is)|preservad[oa]s?|intact[oa]s?|sem\s+(?:reparos?|danos?|avarias?|soldas?|intervencao|alteracao|sinistro|vestigios?\s+de\s+(?:colisao|reparo|solda)))\b/;

const FOLLOWING_COMMA_NO_DAMAGE_REGEX =
  /^,\s*(?:preservad[oa]s?|origina(?:l|is)|integr[oa]s?|sem\s+(?:reparos?|danos?|avarias?|soldas?|intervencao|alteracao|sinistro))\b/;

/**
 * Verifica se o trecho encontrado em `normalized` está negado na mesma cláusula
 * (ex.: "sem passagem por leilão", "não consta sinistro", "Gravame: NADA CONSTA"),
 * sem permitir que negações de campos vizinhos (separados por vírgula ou outro valor)
 * anulem um achado positivo.
 */
function isNegatedMatch(
  normalized: string,
  matchStart: number,
  matchEnd: number,
  checkStructuralIntegrity = false,
): boolean {
  // 1. Janela anterior (até 45 chars, limitada à mesma cláusula incluindo vírgula)
  const rawBefore = normalized.slice(Math.max(0, matchStart - 45), matchStart);
  const clauseBreakBefore = Math.max(
    rawBefore.lastIndexOf(','),
    rawBefore.lastIndexOf('.'),
    rawBefore.lastIndexOf(';'),
    rawBefore.lastIndexOf('\n'),
    rawBefore.lastIndexOf('!'),
    rawBefore.lastIndexOf('?'),
    rawBefore.lastIndexOf('|'),
  );
  const beforeClause =
    clauseBreakBefore >= 0 ? rawBefore.slice(clauseBreakBefore + 1) : rawBefore;

  if (PRE_NEGATION_REGEX.test(beforeClause)) {
    return true;
  }

  // 2. Janela posterior (até 45 chars, limitada à mesma cláusula incluindo vírgula)
  const rawAfter = normalized.slice(matchEnd, Math.min(normalized.length, matchEnd + 45));
  const clauseBreakAfter = rawAfter.search(/[.,;\n!?|]/);
  const afterClause = clauseBreakAfter >= 0 ? rawAfter.slice(0, clauseBreakAfter) : rawAfter;

  if (POST_TABULAR_NEGATION_REGEX.test(afterClause)) {
    return true;
  }

  // 3. Para componentes estruturais (longarina, coluna, etc.), ignora descrições de integridade/normalidade
  if (checkStructuralIntegrity) {
    if (
      STRUCTURAL_INTEGRITY_REGEX.test(beforeClause) ||
      STRUCTURAL_INTEGRITY_REGEX.test(afterClause)
    ) {
      return true;
    }
    const afterCommaSegment =
      clauseBreakAfter >= 0 ? rawAfter.slice(clauseBreakAfter) : '';
    if (FOLLOWING_COMMA_NO_DAMAGE_REGEX.test(afterCommaSegment)) {
      return true;
    }
  }

  return false;
}

function hasPositiveMatch(
  normalized: string,
  pattern: RegExp,
  checkStructuralIntegrity = false,
): boolean {
  const globalPattern = new RegExp(
    pattern.source,
    pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`,
  );
  let match: RegExpExecArray | null = globalPattern.exec(normalized);
  while (match !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (!isNegatedMatch(normalized, start, end, checkStructuralIntegrity)) {
      return true;
    }
    match = globalPattern.exec(normalized);
  }
  return false;
}

const CAUTELAR_RULES: CautelarRule[] = [
  // Flags de precificação (6 flags exatos do backend)
  {
    code: 'CAUTELAR_AUCTION',
    severity: 'warning',
    title: 'Passagem por leilão identificada',
    translation:
      'O veículo já foi ofertado em leilão (financeira, frota ou seguradora). Isso reduz o valor de revenda e pode restringir a aceitação ou cobertura de seguro.',
    pricingFlag: 'leilao',
    pattern: /\b(passagem\s+por\s+leilao|leilao|leiloado|arrematado\s+em\s+leilao|remarketing)\b/g,
  },
  {
    code: 'CAUTELAR_SINISTRO',
    severity: 'critical',
    title: 'Registro de sinistro / monta',
    translation:
      'Consta histórico de sinistro, indenização integral, perda total (PT) ou classificação de monta (pequena, média ou grande). Exige forte cautela e consulta prévia na sua seguradora.',
    pricingFlag: 'sinistro',
    pattern:
      /(?:\(pt\)|\b(?:sinistro|sinistrado|indenizacao\s+integral|pequena\s+monta|media\s+monta|grande\s+monta|(?:peq\.?|med\.?|gd\.?|gr\.?)\s+monta|perda\s+total|recuperado\s+de\s+seguradora|historico\s+de\s+pt|sinistro\s+pt|consta\s+pt|pt\s+(?:de\s+|em\s+)?seguradora)\b)/g,
  },
  {
    code: 'CAUTELAR_STRUCTURAL',
    severity: 'critical',
    title: 'Apontamento estrutural (chassi, longarina ou coluna)',
    translation:
      'Indício de dano, solda, empeno ou reparo em área estrutural do veículo (longarina, coluna, assoalho ou painel estrutural). Pode afetar segurança e desvalorizar bastante.',
    pricingFlag: 'estrutural',
    checkStructuralIntegrity: true,
    pattern:
      /\b(dano\s+estrutural|reparo\s+estrutural|apontamento\s+estrutural|estrutura\s+comprometida|longarina\w*|coluna\s+[abc]|assoalho\s+(?:reparad|danificad|soldad|substituid)\w*|painel\s+(?:traseiro|frontal)\s+(?:reparad|danificad|soldad|substituid|trocad)\w*|monobloco\s+(?:reparad|danificad|avaria)\w*|chassi\s+(?:empenad|soldad|avaria)\w*)\b/g,
  },
  {
    code: 'CAUTELAR_REPAINT',
    severity: 'info',
    title: 'Retoque de pintura ou funilaria',
    translation:
      'Foram identificados sinais de repintura, massa ou retoque estético. Quando não envolve estrutura, o impacto é moderado — vale usar na negociação.',
    pricingFlag: 'retoque_pintura',
    pattern:
      /\b(retoque\w*|repintura\w*|massa\s+plastica|funilaria|pintura\s+nao\s+original|micragem\s+(?:alta|elevada|acima)|camada\s+de\s+tinta\s+acima)\b/g,
  },
  {
    code: 'CAUTELAR_ENGINE_GEARBOX',
    severity: 'warning',
    title: 'Observação na numeração ou conjunto de motor/câmbio',
    translation:
      'Consta divergência, remarcação ou observação relevante em motor ou câmbio. Confirme a regularização documental no DETRAN e faça inspeção mecânica.',
    pricingFlag: 'motor_cambio_obs',
    pattern:
      /\b(divergencia\s+(?:de\s+)?(?:numeracao\s+(?:do|de)\s+)?(?:motor|cambio)|motor\s+(?:remarcad|trocad|substituid|sem\s+cadastro|divergente|ilegivel)\w*|numeracao\s+(?:do|de)\s+motor\s+(?:ilegivel|adulterad|divergente|oxidada|remarcada)|cambio\s+(?:com\s+vazamento|avaria|divergente|remarcad)\w*)\b/g,
  },
  {
    code: 'CAUTELAR_ODOMETER',
    severity: 'critical',
    title: 'Suspeita de divergência ou adulteração de hodômetro',
    translation:
      'Os registros históricos mostram inconsistência na quilometragem marcada no painel. Alto risco de desgaste oculto e perda severa de valor.',
    pricingFlag: 'adulteracao_km',
    pattern:
      /\b(divergencia\s+(?:de\s+)?(?:hodometro|odometro|km|quilometragem)|km\s+adulterad\w*|adulteracao\s+(?:de\s+)?(?:km|quilometragem|hodometro|odometro)|regressao\s+(?:de\s+)?(?:hodometro|odometro|km)|(?:hodometro|odometro)\s+(?:adulterad|voltad|inconsistente)\w*)\b/g,
  },

  // Achados documentais e jurídicos (informativos/críticos no tradutor)
  {
    code: 'DOC_RENAJUD',
    severity: 'critical',
    title: 'Restrição judicial / RENAJUD',
    translation:
      'Há bloqueio judicial ou restrição RENAJUD impedindo a transferência ou circulação do veículo. Não feche negócio nem dê sinal até a baixa oficial no DETRAN.',
    pattern:
      /\b(restricao\s+judicial(?:\s*\/?\s*renajud)?|bloqueio\s+judicial(?:\s*\/?\s*renajud)?|impedimento\s+judicial|renajud|penhora|busca\s+e\s+apreensao)\b/g,
  },
  {
    code: 'DOC_THEFT',
    severity: 'critical',
    title: 'Queixa ou alerta de roubo/furto',
    translation:
      'Consta alerta ativo de roubo ou furto associado ao veículo. Interrompa imediatamente a negociação e confirme a situação nas autoridades competentes.',
    pattern:
      /\b(queixa\s+de\s+roubo|alerta\s+de\s+roubo|registro\s+de\s+roubo|roubo\s*\/\s*furto|furto\s*\/\s*roubo|veiculo\s+(?:roubado|furtado))\b/g,
  },
  {
    code: 'DOC_GRAVAME',
    severity: 'warning',
    title: 'Gravame / alienação fiduciária ativa',
    translation:
      'O veículo está financiado (alienado a um banco/financeira). Só pode ser transferido após a quitação total e a baixa oficial do gravame.',
    pattern:
      /\b(gravame(?:\s+ativo)?|alienacao\s+fiduciaria(?:\s+ativa)?|reserva\s+de\s+dominio|financiamento\s+ativo)\b/g,
  },
  {
    code: 'DOC_RECALL',
    severity: 'warning',
    title: 'Recall pendente / em aberto',
    translation:
      'Existe campanha de recall da montadora ainda não realizada. O reparo é gratuito em concessionária, mas pode bloquear o licenciamento se ficar pendente.',
    pattern:
      /\b(recall\s+(?:pendente|em\s+aberto|nao\s+atendido|obrigatorio)|campanha\s+de\s+recall\s+(?:pendente|em\s+aberto))\b/g,
  },
  {
    code: 'DOC_DEBTS',
    severity: 'warning',
    title: 'Débitos de IPVA, multas ou licenciamento',
    translation:
      'Constam pendências financeiras junto ao DETRAN. Exija a quitação comprovada antes da transferência ou abata o valor integral do preço combinado.',
    pattern:
      /\b(debitos?\s+(?:de\s+)?(?:ipva|multas?|licenciamento|detran|ativos?|pendentes?)|multas?\s+(?:pendentes?|vencidas?|em\s+aberto)|ipva\s+(?:atrasado|pendente|em\s+aberto)|licenciamento\s+(?:atrasado|pendente|vencido)|divida\s+ativa)\b/g,
  },
];

const CRITICAL_STATUS_CODES = new Set([
  'CAUTELAR_STRUCTURAL',
  'CAUTELAR_SINISTRO',
  'CAUTELAR_ODOMETER',
  'DOC_RENAJUD',
  'DOC_THEFT',
]);

const REPROVED_REGEX = /\b(laudo\s+reprovado|reprovado|nao\s+recomendado)\b/g;
const APPROVED_WITH_NOTES_REGEX =
  /\b(aprovado\s+com\s+(?:apontamentos?|restricoes?|ressalvas?|observacoes?))\b/g;
// Sem flag /g para evitar bug de lastIndex em chamadas .test() consecutivas
const CLEAN_APPROVED_REGEX =
  /\b(aprovado\s+sem\s+(?:apontamentos?|restricoes?)|laudo\s+aprovado|vistoria\s+aprovada|sem\s+restricoes|nada\s+consta)\b/;

/**
 * Interpreta o texto colado de um laudo cautelar ou consulta DETRAN/SENATRAN 100% localmente
 * no navegador (zero envio para servidores), traduzindo termos técnicos e filtrando negações.
 */
export function parseCautelarText(rawText: string): CautelarParseResult {
  const bounded = rawText.slice(0, MAX_CAUTELAR_TEXT_LENGTH).trim();
  if (!bounded) {
    return {
      suggestedStatus: 'nao_feito',
      flags: [],
      findings: [],
      hasAnyDetection: false,
    };
  }

  const normalized = normalizeForMatching(bounded);
  const findings: CautelarFinding[] = [];
  const flagSet = new Set<InspectionFlag>();

  for (const rule of CAUTELAR_RULES) {
    if (hasPositiveMatch(normalized, rule.pattern, Boolean(rule.checkStructuralIntegrity))) {
      findings.push({
        code: rule.code,
        severity: rule.severity,
        title: rule.title,
        translation: rule.translation,
        pricingFlag: rule.pricingFlag,
      });
      if (rule.pricingFlag) {
        flagSet.add(rule.pricingFlag);
      }
    }
  }

  const explicitReproved = hasPositiveMatch(normalized, REPROVED_REGEX);
  const explicitApprovedWithNotes = hasPositiveMatch(normalized, APPROVED_WITH_NOTES_REGEX);
  const explicitCleanApproved = CLEAN_APPROVED_REGEX.test(normalized);

  const hasCriticalCode = findings.some((item) => CRITICAL_STATUS_CODES.has(item.code));

  let suggestedStatus: InspectionStatus = 'nao_feito';
  if (hasCriticalCode || explicitReproved) {
    suggestedStatus = 'reprovado';
  } else if (findings.length > 0 || explicitApprovedWithNotes) {
    suggestedStatus = 'aprovado_com_apontamentos';
  } else if (explicitCleanApproved) {
    suggestedStatus = 'aprovado';
  }

  const hasAnyDetection = findings.length > 0 || suggestedStatus !== 'nao_feito';

  return {
    suggestedStatus,
    flags: Array.from(flagSet),
    findings,
    hasAnyDetection,
  };
}
