import {
  BRAZILIAN_UFS,
  type AlertSeverity,
  type InspectionFlag,
  type UF,
  type VehicleType,
} from '../types/api';

export interface AdParserAlert {
  code: string;
  keyword: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  suggestedFlag?: InspectionFlag;
}

export interface ParsedAdResult {
  rawLength: number;
  detectedVehicleType: VehicleType | null;
  askingPriceBrl: number | null;
  modelYear: number | null;
  mileageKm: number | null;
  uf: UF | null;
  brandHint: string | null;
  modelHint: string | null;
  historyHints: {
    singleOwner: boolean;
    dealershipService: boolean;
    hasManualSpareKey: boolean;
  };
  alerts: AdParserAlert[];
  suggestedInspectionFlags: InspectionFlag[];
  hasAnyExtractedData: boolean;
}

export type AdExtractionResult = ParsedAdResult;

const MOTORCYCLE_ONLY_BRANDS: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'Yamaha', regex: /\byamaha\b/i },
  { canonical: 'Kawasaki', regex: /\bkawasaki\b/i },
  { canonical: 'Triumph', regex: /\btriumph\b/i },
  { canonical: 'Royal Enfield', regex: /\broyal\s+enfield\b/i },
  { canonical: 'Bajaj', regex: /\bbajaj\b/i },
  { canonical: 'Shineray', regex: /\bshineray\b/i },
  { canonical: 'Dafra', regex: /\bdafra\b/i },
  { canonical: 'Haojue', regex: /\bhaojue\b/i },
  { canonical: 'Ducati', regex: /\bducati\b/i },
  { canonical: 'KTM', regex: /\bktm\b/i },
  { canonical: 'Harley-Davidson', regex: /\b(harley[\s-]?davidson|harley)\b/i },
  { canonical: 'Vespa', regex: /\bvespa\b/i },
];

const SHARED_BRANDS: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'Honda', regex: /\bhonda\b/i },
  { canonical: 'Suzuki', regex: /\bsuzuki\b/i },
  { canonical: 'BMW', regex: /\bbmw\b/i },
];

const CAR_ONLY_BRANDS: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'VW - VolksWagen', regex: /\b(volkswagen|volks|vw)\b/i },
  { canonical: 'Fiat', regex: /\bfiat\b/i },
  { canonical: 'GM - Chevrolet', regex: /\b(chevrolet|gm)\b/i },
  { canonical: 'Toyota', regex: /\btoyota\b/i },
  { canonical: 'Hyundai', regex: /\bhyundai\b/i },
  { canonical: 'Jeep', regex: /\bjeep\b/i },
  { canonical: 'Renault', regex: /\brenault\b/i },
  { canonical: 'Nissan', regex: /\bnissan\b/i },
  { canonical: 'Ford', regex: /\bford\b/i },
  { canonical: 'Peugeot', regex: /\bpeugeot\b/i },
  { canonical: 'Citroën', regex: /\b(citroen|citroën)\b/i },
  { canonical: 'Mitsubishi', regex: /\bmitsubishi\b/i },
  { canonical: 'Kia Motors', regex: /\bkia\b/i },
  { canonical: 'CAOA Chery', regex: /\b(caoa\s*chery|chery)\b/i },
  { canonical: 'BYD', regex: /\bbyd\b/i },
  { canonical: 'Mercedes-Benz', regex: /\b(mercedes[\s-]?benz|mercedes)\b/i },
  { canonical: 'Audi', regex: /\baudi\b/i },
];

const MOTORCYCLE_MODEL_HINTS: Array<{ model: string; brand: string; regex: RegExp }> = [
  { model: 'CG', brand: 'Honda', regex: /\bcg\s*(125|150|160)?\b/i },
  { model: 'Titan', brand: 'Honda', regex: /\btitan\b/i },
  { model: 'Fan', brand: 'Honda', regex: /\bfan\s*(125|150|160)?\b/i },
  { model: 'Start', brand: 'Honda', regex: /\bstart\s*(150|160)\b/i },
  { model: 'Biz', brand: 'Honda', regex: /\bbiz\s*(100|110i?|125)?\b/i },
  { model: 'Pop', brand: 'Honda', regex: /\bpop\s*(100|110i?)\b/i },
  { model: 'Bros', brand: 'Honda', regex: /\bbros\s*(125|150|160)?\b/i },
  { model: 'XRE', brand: 'Honda', regex: /\bxre\s*(190|300)?\b/i },
  { model: 'Sahara', brand: 'Honda', regex: /\bsahara\s*(300)?\b/i },
  { model: 'CB 300', brand: 'Honda', regex: /\bcb\s*300\w?\b/i },
  { model: 'CB 500', brand: 'Honda', regex: /\bcb\s*500\w?\b/i },
  { model: 'CB 650', brand: 'Honda', regex: /\bcb\s*650\w?\b/i },
  { model: 'Twister', brand: 'Honda', regex: /\btwister\b/i },
  { model: 'PCX', brand: 'Honda', regex: /\bpcx\s*(150|160)?\b/i },
  { model: 'ADV', brand: 'Honda', regex: /\badv\s*(150|160)\b/i },
  { model: 'Fazer', brand: 'Yamaha', regex: /\b(fazer|fz\s*15|fz\s*25|ys\s*250)\b/i },
  { model: 'Factor', brand: 'Yamaha', regex: /\bfactor\s*(125|150)?\b/i },
  { model: 'Lander', brand: 'Yamaha', regex: /\blander\s*(250)?\b/i },
  { model: 'Crosser', brand: 'Yamaha', regex: /\bcrosser\s*(150)?\b/i },
  { model: 'MT-03', brand: 'Yamaha', regex: /\bmt[\s-]?03\b/i },
  { model: 'MT-07', brand: 'Yamaha', regex: /\bmt[\s-]?07\b/i },
  { model: 'MT-09', brand: 'Yamaha', regex: /\bmt[\s-]?09\b/i },
  { model: 'NMax', brand: 'Yamaha', regex: /\bnmax\s*(160)?\b/i },
  { model: 'XMax', brand: 'Yamaha', regex: /\bxmax\s*(250)?\b/i },
  { model: 'Fluo', brand: 'Yamaha', regex: /\bfluo\s*(125)?\b/i },
  { model: 'Dominar', brand: 'Bajaj', regex: /\bdominar\s*(160|200|250|400)?\b/i },
  { model: 'Meteor', brand: 'Royal Enfield', regex: /\bmeteor\s*(350|650)?\b/i },
  { model: 'Hunter', brand: 'Royal Enfield', regex: /\bhunter\s*(350)?\b/i },
  { model: 'Classic 350', brand: 'Royal Enfield', regex: /\bclassic\s*350\b/i },
  { model: 'Himalayan', brand: 'Royal Enfield', regex: /\bhimalayan\b/i },
  { model: 'Interceptor', brand: 'Royal Enfield', regex: /\binterceptor\s*(650)?\b/i },
  { model: 'Ninja', brand: 'Kawasaki', regex: /\bninja\s*(300|400|500|650|zx)?\b/i },
  { model: 'Z400', brand: 'Kawasaki', regex: /\bz\s*(400|650|900)\b/i },
  { model: 'Versys', brand: 'Kawasaki', regex: /\bversys\b/i },
  { model: 'Tiger', brand: 'Triumph', regex: /\btiger\s*(660|800|900|1200)?\b/i },
  { model: 'Street Triple', brand: 'Triumph', regex: /\bstreet\s+triple\b/i },
  { model: 'G 310', brand: 'BMW', regex: /\bg\s*310\s*(gs|r)?\b/i },
  { model: 'F 850', brand: 'BMW', regex: /\bf\s*(750|800|850|900)\s*gs\b/i },
  { model: 'R 1250', brand: 'BMW', regex: /\br\s*(1200|1250|1300)\s*gs\b/i },
  { model: 'V-Strom', brand: 'Suzuki', regex: /\bv[\s-]?strom\b/i },
  { model: 'GSX', brand: 'Suzuki', regex: /\bgsx[\s-]?\w+\b/i },
  { model: 'Burgman', brand: 'Suzuki', regex: /\bburgman\b/i },
  { model: 'Intruder', brand: 'Suzuki', regex: /\bintruder\b/i },
  { model: 'Chopper Road', brand: 'Haojue', regex: /\bchopper\s+road\b/i },
  { model: 'DK 150', brand: 'Haojue', regex: /\bdk\s*(150|160)\b/i },
  { model: 'NH 190', brand: 'Dafra', regex: /\bnh\s*(190|300)\b/i },
  { model: 'Duke', brand: 'KTM', regex: /\bduke\s*(200|250|390)\b/i },
  { model: 'Iron 883', brand: 'Harley-Davidson', regex: /\b(iron\s*883|sportster|fat\s*boy)\b/i },
];

const CAR_MODEL_HINTS: Array<{ model: string; brand: string; regex: RegExp }> = [
  { model: 'Polo', brand: 'VW - VolksWagen', regex: /\bpolo\b/i },
  { model: 'T-Cross', brand: 'VW - VolksWagen', regex: /\bt[\s-]?cross\b/i },
  { model: 'Nivus', brand: 'VW - VolksWagen', regex: /\bnivus\b/i },
  { model: 'Virtus', brand: 'VW - VolksWagen', regex: /\bvirtus\b/i },
  { model: 'Gol', brand: 'VW - VolksWagen', regex: /\bgol\b/i },
  { model: 'Voyage', brand: 'VW - VolksWagen', regex: /\bvoyage\b/i },
  { model: 'Saveiro', brand: 'VW - VolksWagen', regex: /\bsaveiro\b/i },
  { model: 'Jetta', brand: 'VW - VolksWagen', regex: /\bjetta\b/i },
  { model: 'Onix', brand: 'GM - Chevrolet', regex: /\bonix\b/i },
  { model: 'Tracker', brand: 'GM - Chevrolet', regex: /\btracker\b/i },
  { model: 'Cruze', brand: 'GM - Chevrolet', regex: /\bcruze\b/i },
  { model: 'Prisma', brand: 'GM - Chevrolet', regex: /\bprisma\b/i },
  { model: 'Spin', brand: 'GM - Chevrolet', regex: /\bspin\b/i },
  { model: 'S10', brand: 'GM - Chevrolet', regex: /\bs[\s-]?10\b/i },
  { model: 'HB20', brand: 'Hyundai', regex: /\bhb20s?\b/i },
  { model: 'Creta', brand: 'Hyundai', regex: /\bcreta\b/i },
  { model: 'Tucson', brand: 'Hyundai', regex: /\btucson\b/i },
  { model: 'Corolla', brand: 'Toyota', regex: /\bcorolla(\s+cross)?\b/i },
  { model: 'Yaris', brand: 'Toyota', regex: /\byaris\b/i },
  { model: 'Etios', brand: 'Toyota', regex: /\betios\b/i },
  { model: 'Hilux', brand: 'Toyota', regex: /\bhilux\b/i },
  { model: 'Civic', brand: 'Honda', regex: /\bcivic\b/i },
  { model: 'HR-V', brand: 'Honda', regex: /\bhr[\s-]?v\b/i },
  { model: 'Fit', brand: 'Honda', regex: /\bfit\b/i },
  { model: 'City', brand: 'Honda', regex: /\bcity\b/i },
  { model: 'Compass', brand: 'Jeep', regex: /\bcompass\b/i },
  { model: 'Renegade', brand: 'Jeep', regex: /\brenegade\b/i },
  { model: 'Commander', brand: 'Jeep', regex: /\bcommander\b/i },
  { model: 'Argo', brand: 'Fiat', regex: /\bargo\b/i },
  { model: 'Cronos', brand: 'Fiat', regex: /\bcronos\b/i },
  { model: 'Pulse', brand: 'Fiat', regex: /\bpulse\b/i },
  { model: 'Fastback', brand: 'Fiat', regex: /\bfastback\b/i },
  { model: 'Strada', brand: 'Fiat', regex: /\bstrada\b/i },
  { model: 'Toro', brand: 'Fiat', regex: /\btoro\b/i },
  { model: 'Mobi', brand: 'Fiat', regex: /\bmobi\b/i },
  { model: 'Uno', brand: 'Fiat', regex: /\buno\b/i },
  { model: 'Kwid', brand: 'Renault', regex: /\bkwid\b/i },
  { model: 'Sandero', brand: 'Renault', regex: /\bsandero\b/i },
  { model: 'Duster', brand: 'Renault', regex: /\bduster\b/i },
  { model: 'Logan', brand: 'Renault', regex: /\blogan\b/i },
  { model: 'Kicks', brand: 'Nissan', regex: /\bkicks\b/i },
  { model: 'Versa', brand: 'Nissan', regex: /\bversa\b/i },
  { model: 'Sentra', brand: 'Nissan', regex: /\bsentra\b/i },
  {
    model: '208',
    brand: 'Peugeot',
    regex: /\bpeugeot\s+208\b|\b208\s+(active|allure|griffe|like|style)\b/i,
  },
  { model: '2008', brand: 'Peugeot', regex: /\bpeugeot\s+2008\b/i },
  { model: 'C3', brand: 'Citroën', regex: /\bc3\b/i },
  { model: 'C4 Cactus', brand: 'Citroën', regex: /\bc4(\s+cactus)?\b/i },
  { model: 'Ka', brand: 'Ford', regex: /\bford\s+ka\b|\bka\s+(se|sel|freestyle|1\.0|1\.5)\b/i },
  { model: 'EcoSport', brand: 'Ford', regex: /\becosport\b/i },
  { model: 'Fiesta', brand: 'Ford', regex: /\bfiesta\b/i },
  { model: 'Ranger', brand: 'Ford', regex: /\branger\b/i },
  { model: 'Dolphin', brand: 'BYD', regex: /\bdolphin\b/i },
  { model: 'Tiggo', brand: 'CAOA Chery', regex: /\btiggo\s*\d?\w?\b/i },
];

const MOTORCYCLE_CONTEXT_REGEX =
  /(?<![\p{L}\p{N}])(moto|motocicleta|scooter|cilindradas|carenagem|kit\s+rela[cç][aã]o|guid[aã]o|motoboy|bauleto)(?![\p{L}\p{N}])/iu;

const CITY_TO_UF: Array<{ regex: RegExp; uf: UF }> = [
  {
    regex:
      /(?<![\p{L}\p{N}])(s[aã]o\s+paulo|campinas|santos|sorocaba|ribeir[aã]o\s+preto|guarulhos)(?![\p{L}\p{N}])/iu,
    uf: 'SP',
  },
  { regex: /(?<![\p{L}\p{N}])(rio\s+de\s+janeiro|niter[oó]i)(?![\p{L}\p{N}])/iu, uf: 'RJ' },
  {
    regex: /(?<![\p{L}\p{N}])(belo\s+horizonte|uberl[aâ]ndia|juiz\s+de\s+fora)(?![\p{L}\p{N}])/iu,
    uf: 'MG',
  },
  { regex: /(?<![\p{L}\p{N}])(curitiba|londrina|maring[aá])(?![\p{L}\p{N}])/iu, uf: 'PR' },
  { regex: /(?<![\p{L}\p{N}])(porto\s+alegre|caxias\s+do\s+sul)(?![\p{L}\p{N}])/iu, uf: 'RS' },
  { regex: /(?<![\p{L}\p{N}])(florian[oó]polis|joinville|blumenau)(?![\p{L}\p{N}])/iu, uf: 'SC' },
  { regex: /(?<![\p{L}\p{N}])(bras[ií]lia)(?![\p{L}\p{N}])/iu, uf: 'DF' },
  { regex: /(?<![\p{L}\p{N}])(salvador)(?![\p{L}\p{N}])/iu, uf: 'BA' },
  { regex: /(?<![\p{L}\p{N}])(fortaleza)(?![\p{L}\p{N}])/iu, uf: 'CE' },
  { regex: /(?<![\p{L}\p{N}])(recife)(?![\p{L}\p{N}])/iu, uf: 'PE' },
  { regex: /(?<![\p{L}\p{N}])(goi[aâ]nia)(?![\p{L}\p{N}])/iu, uf: 'GO' },
  { regex: /(?<![\p{L}\p{N}])(vit[oó]ria|vila\s+velha)(?![\p{L}\p{N}])/iu, uf: 'ES' },
  { regex: /(?<![\p{L}\p{N}])(manaus)(?![\p{L}\p{N}])/iu, uf: 'AM' },
  { regex: /(?<![\p{L}\p{N}])(bel[eé]m)(?![\p{L}\p{N}])/iu, uf: 'PA' },
];

const ALERT_RULES: Array<{
  code: string;
  regex: RegExp;
  severity: AlertSeverity;
  title: string;
  message: string;
  suggestedFlag?: InspectionFlag;
}> = [
  {
    code: 'AD_AUCTION',
    regex: /\b(leil[aã]o|leiloado|passagem\s+por\s+leil[aã]o)\b/i,
    severity: 'critical',
    title: 'Menção a leilão no anúncio',
    message:
      'Veículos com passagem por leilão têm desvalorização acentuada e podem ter restrição em seguradoras. Marque a flag de leilão no laudo.',
    suggestedFlag: 'leilao',
  },
  {
    code: 'AD_SINISTRO',
    regex: /\b(sinistro|sinistrado|recuperado(\s+de\s+(seguradora|financeira|roubo|furto))?)\b/i,
    severity: 'critical',
    title: 'Menção a sinistro ou veículo recuperado',
    message:
      'Confirme o histórico completo no laudo cautelar e consulte a aceitação na sua seguradora antes de fechar negócio.',
    suggestedFlag: 'sinistro',
  },
  {
    code: 'AD_MONTA',
    regex: /\b(pequena\s+monta|m[eé]dia\s+monta|grande\s+monta|dano\s+estrutural|longarina)\b/i,
    severity: 'critical',
    title: 'Possível dano estrutural (monta)',
    message:
      'Classificações de monta indicam sinistro relevante com possível impacto estrutural. Exija laudo cautelar independente.',
    suggestedFlag: 'estrutural',
  },
  {
    code: 'AD_REPASSE',
    regex: /\b(repasse|no\s+estado|sem\s+garantia|venda\s+no\s+estado)\b/i,
    severity: 'warning',
    title: 'Venda de repasse ou sem garantia',
    message:
      'Anúncios de repasse costumam transferir custos ocultos de manutenção ao comprador. Separe uma reserva maior e leve mecânico.',
  },
  {
    code: 'AD_BELOW_FIPE',
    regex: /\b(abaixo\s+da\s+fipe|bem\s+abaixo\s+da\s+fipe|torrando|urgente\s+abaixo)\b/i,
    severity: 'warning',
    title: 'Destaque de preço "abaixo da FIPE"',
    message:
      'Descontos agressivos merecem checagem dobrada de documentação, histórico de leilão/sinistro e estado mecânico.',
  },
  {
    code: 'AD_MOTO_APP_DELIVERY',
    regex: /\b(moto\s+de\s+app|motoboy|delivery|trabalhava\s+em\s+entregas|usada\s+em\s+entregas)\b/i,
    severity: 'warning',
    title: 'Uso intenso em entregas / aplicativo',
    message:
      'Motos usadas em aplicativo ou delivery costumam ter desgaste acelerado de kit relação, embreagem e motor. Avalie com atenção redobrada.',
  },
  {
    code: 'AD_MOTO_FALL',
    regex:
      /\b(carenagem\s+ralada|detalhes?\s+na\s+carenagem|caiu\s+parada|tombou|sofreu\s+queda|marcas?\s+de\s+queda|queda\s+(leve|parada|de\s+moto))\b|\bqueda\b(?!\s+(?:de\s+)?(?:pre[cç]o|valor|tabela|fipe))/i,
    severity: 'warning',
    title: 'Indício de queda ou carenagem ralada',
    message:
      'Verifique batentes de guidão, alinhamento das bengalas, pedaleiras e manetes para descartar empeno no quadro ou na mesa.',
    suggestedFlag: 'retoque_pintura',
  },
  {
    code: 'AD_BODY_DETAIL',
    regex: /\b(detalhes?\s+na\s+(lataria|pintura|funilaria)|retoque|repintura)\b/i,
    severity: 'info',
    title: 'Detalhe de lataria ou pintura mencionado',
    message:
      'Peça orçamento prévio de funilaria e confirme no laudo se houve apenas retoque estético ou dano estrutural.',
    suggestedFlag: 'retoque_pintura',
  },
  {
    code: 'AD_ENGINE_DONE',
    regex:
      /\b(motor\s+(feito|retificado|novo)|c[aâ]mbio\s+com\s+detalhe|precisa\s+fazer\s+(motor|c[aâ]mbio))\b/i,
    severity: 'warning',
    title: 'Observação em motor ou câmbio',
    message:
      'Solicite notas fiscais da retífica/serviço e faça uma avaliação mecânica antes de fechar.',
    suggestedFlag: 'motor_cambio_obs',
  },
];

function parseBrazilianNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  if (cleaned.includes('.') && cleaned.includes(',')) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    const normalized =
      parts[1]?.length === 3 ? cleaned.replace(/,/g, '') : cleaned.replace(',', '.');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    const allGroupsOfThree = parts.slice(1).every((part) => part.length === 3);
    const normalized = allGroupsOfThree ? cleaned.replace(/\./g, '') : cleaned;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractAskingPrice(text: string, isMotorcycle: boolean): number | null {
  const minPrice = isMotorcycle ? 2500 : 5000;
  const candidates: number[] = [];

  const brlRegex =
    /(parcelas?\s+de\s+|entrada\s+de\s+|ipva\s+de\s+)?R\$\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{4,7})(?:,([0-9]{2}))?/gi;
  let match: RegExpExecArray | null = brlRegex.exec(text);
  while (match !== null) {
    const prefix = match[1];
    const valuePart = match[3] ? `${match[2]},${match[3]}` : match[2];
    const parsed = parseBrazilianNumber(valuePart);
    if (!prefix && parsed !== null && parsed >= minPrice && parsed <= 10000000) {
      candidates.push(parsed);
    }
    match = brlRegex.exec(text);
  }

  const milRegex = /(?:R\$\s*)?([0-9]{1,3}(?:[.,][0-9]{1,2})?)\s*(?:mil\b|k\b)(?!\s*km)/gi;
  match = milRegex.exec(text);
  while (match !== null) {
    const parsed = parseBrazilianNumber(match[1]);
    if (parsed !== null && parsed >= (isMotorcycle ? 3 : 8) && parsed <= 2000) {
      candidates.push(Math.round(parsed * 1000));
    }
    match = milRegex.exec(text);
  }

  const labeledRegex =
    /\b(?:valor|pre[cç]o|pedida|aceito)\s*:?\s*(?:R\$\s*)?([0-9]{1,3}\.[0-9]{3}|[0-9]{4,7})(?:,([0-9]{2}))?/gi;
  match = labeledRegex.exec(text);
  while (match !== null) {
    const valuePart = match[2] ? `${match[1]},${match[2]}` : match[1];
    const parsed = parseBrazilianNumber(valuePart);
    if (parsed !== null && parsed >= minPrice && parsed <= 10000000) {
      candidates.push(parsed);
    }
    match = labeledRegex.exec(text);
  }

  if (candidates.length === 0) return null;
  return Math.max(...candidates);
}

function extractModelYear(text: string): number | null {
  const currentMaxYear = new Date().getFullYear() + 2;

  const slashFull = /\b((?:19|20)[0-9]{2})\s*\/\s*((?:19|20)[0-9]{2})\b/.exec(text);
  if (slashFull) {
    const modelYr = Number(slashFull[2]);
    if (modelYr >= 1985 && modelYr <= currentMaxYear) return modelYr;
  }

  const slashShort = /\b(?:ano\s*:?\s*)?(?:19|20)?([0-9]{2})\s*\/\s*([0-9]{2})\b/i.exec(text);
  if (slashShort) {
    const second = Number(slashShort[2]);
    const year = second >= 85 ? 1900 + second : 2000 + second;
    if (year >= 1985 && year <= currentMaxYear) return year;
  }

  const labeledYear = /\bano(?:\s+modelo)?\s*:?\s*((?:19|20)[0-9]{2})\b/i.exec(text);
  if (labeledYear) {
    const year = Number(labeledYear[1]);
    if (year >= 1985 && year <= currentMaxYear) return year;
  }

  const standaloneYears = text.match(/\b(19[89][0-9]|20[0-2][0-9])\b/g);
  if (standaloneYears) {
    for (const candidate of standaloneYears) {
      const year = Number(candidate);
      if (year >= 1985 && year <= currentMaxYear) return year;
    }
  }

  return null;
}

const MAX_MILEAGE_KM = 1_500_000;

function extractMileage(text: string): number | null {
  const milKm = /\b([0-9]{1,3}(?:[.,][0-9]{1,2})?)\s*mil\s*km\b/i.exec(text);
  if (milKm) {
    const parsed = parseBrazilianNumber(milKm[1]);
    if (parsed !== null && parsed >= 0 && parsed * 1000 <= MAX_MILEAGE_KM) {
      return Math.round(parsed * 1000);
    }
  }

  const shortK = /\b([0-9]{1,3}(?:[.,][0-9])?)\s*k\s*km\b/i.exec(text);
  if (shortK) {
    const parsed = parseBrazilianNumber(shortK[1]);
    if (parsed !== null && parsed >= 0 && parsed * 1000 <= MAX_MILEAGE_KM) {
      return Math.round(parsed * 1000);
    }
  }

  const standardKm = /\b([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{1,7})\s*km\b/i.exec(text);
  if (standardKm) {
    const parsed = parseBrazilianNumber(standardKm[1]);
    if (parsed !== null && parsed >= 0 && parsed <= MAX_MILEAGE_KM) {
      return Math.round(parsed);
    }
  }

  const prefixKm = /\b(?:km|quilometragem)\s*:?\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{3,7})\b/i.exec(
    text,
  );
  if (prefixKm) {
    const parsed = parseBrazilianNumber(prefixKm[1]);
    if (parsed !== null && parsed >= 0 && parsed <= MAX_MILEAGE_KM) {
      return Math.round(parsed);
    }
  }

  return null;
}

function extractUf(text: string): UF | null {
  const validUfs = new Set<string>(BRAZILIAN_UFS);

  // Exige delimitadores explícitos de localização antes da sigla UF
  // (- SP, /SP, (SP), UF: SP, Estado: SP, ou ", SP" encerrando trecho/linha)
  // para evitar falsos positivos em frases como "completo, SE interessar" ou "COM AC".
  const patterns: RegExp[] = [
    /\b(?:uf|UF|Uf|estado|Estado|ESTADO)\s*:?\s*([A-Z]{2})(?=[)\s.,;!?]|$)/g,
    /\(([A-Z]{2})\)/g,
    /[-/]\s*([A-Z]{2})(?=[)\s.,;!?]|$)/g,
    /,\s*([A-Z]{2})(?=[.,;!?\r\n]|$)/g,
  ];

  for (const pattern of patterns) {
    let match: RegExpExecArray | null = pattern.exec(text);
    while (match !== null) {
      const candidate = match[1];
      if (validUfs.has(candidate)) {
        return candidate as UF;
      }
      match = pattern.exec(text);
    }
  }

  for (const city of CITY_TO_UF) {
    if (city.regex.test(text)) {
      return city.uf;
    }
  }

  return null;
}

/**
 * Executa a análise de um texto de anúncio 100% localmente no navegador.
 * Nenhum dado textual do anúncio é enviado para o backend (privacidade + anti-prompt injection).
 */
export function parseAdTextLocally(rawText: string): ParsedAdResult {
  const text = rawText.trim();
  if (!text) {
    return {
      rawLength: 0,
      detectedVehicleType: null,
      askingPriceBrl: null,
      modelYear: null,
      mileageKm: null,
      uf: null,
      brandHint: null,
      modelHint: null,
      historyHints: {
        singleOwner: false,
        dealershipService: false,
        hasManualSpareKey: false,
      },
      alerts: [],
      suggestedInspectionFlags: [],
      hasAnyExtractedData: false,
    };
  }

  // Compara a posição da primeira ocorrência (match.index) entre carro e moto,
  // evitando que menções secundárias ("aceito CG 160 na troca" ou "aceito Biz na troca")
  // sobrescrevam o veículo principal anunciado no início do texto.
  type CandidateMatch = {
    vehicleType: VehicleType;
    index: number;
    brand: string;
    model: string | null;
  };

  let bestMoto: CandidateMatch | null = null;
  let bestCar: CandidateMatch | null = null;

  for (const item of MOTORCYCLE_MODEL_HINTS) {
    const m = item.regex.exec(text);
    if (m && (bestMoto === null || m.index < bestMoto.index)) {
      bestMoto = { vehicleType: 'motorcycles', index: m.index, brand: item.brand, model: item.model };
    }
  }
  for (const item of MOTORCYCLE_ONLY_BRANDS) {
    const m = item.regex.exec(text);
    if (m && (bestMoto === null || m.index < bestMoto.index)) {
      bestMoto = {
        vehicleType: 'motorcycles',
        index: m.index,
        brand: item.canonical,
        model: bestMoto?.brand === item.canonical ? bestMoto.model : null,
      };
    }
  }

  for (const item of CAR_MODEL_HINTS) {
    const m = item.regex.exec(text);
    if (m && (bestCar === null || m.index < bestCar.index)) {
      bestCar = { vehicleType: 'cars', index: m.index, brand: item.brand, model: item.model };
    }
  }
  for (const item of CAR_ONLY_BRANDS) {
    const m = item.regex.exec(text);
    if (m && (bestCar === null || m.index < bestCar.index)) {
      bestCar = {
        vehicleType: 'cars',
        index: m.index,
        brand: item.canonical,
        model: bestCar?.brand === item.canonical ? bestCar.model : null,
      };
    }
  }

  let brandHint: string | null = null;
  let modelHint: string | null = null;
  let detectedVehicleType: VehicleType | null = null;

  if (bestCar && bestMoto) {
    const winner = bestCar.index <= bestMoto.index ? bestCar : bestMoto;
    detectedVehicleType = winner.vehicleType;
    brandHint = winner.brand;
    modelHint = winner.model;
  } else if (bestMoto) {
    detectedVehicleType = 'motorcycles';
    brandHint = bestMoto.brand;
    modelHint = bestMoto.model;
  } else if (bestCar) {
    detectedVehicleType = 'cars';
    brandHint = bestCar.brand;
    modelHint = bestCar.model;
  }

  // Se o modelo de moto foi detectado após a marca exclusiva de moto (ex.: "Yamaha Fazer"),
  // preserva o modelo encontrado para aquela mesma marca.
  if (detectedVehicleType === 'motorcycles' && !modelHint) {
    for (const item of MOTORCYCLE_MODEL_HINTS) {
      if (item.regex.test(text)) {
        modelHint = item.model;
        break;
      }
    }
  } else if (detectedVehicleType === 'cars' && !modelHint) {
    for (const item of CAR_MODEL_HINTS) {
      if (item.regex.test(text)) {
        modelHint = item.model;
        break;
      }
    }
  }

  // Se ainda não casou marca, checa marcas compartilhadas (Honda, Suzuki, BMW)
  if (!brandHint) {
    for (const item of SHARED_BRANDS) {
      if (item.regex.test(text)) {
        brandHint = item.canonical;
        break;
      }
    }
  }

  // Palavras-chave de contexto de moto apenas quando não detectado como carro
  if (!detectedVehicleType && MOTORCYCLE_CONTEXT_REGEX.test(text)) {
    detectedVehicleType = 'motorcycles';
  }

  const askingPriceBrl = extractAskingPrice(text, detectedVehicleType === 'motorcycles');
  const modelYear = extractModelYear(text);
  const mileageKm = extractMileage(text);
  const uf = extractUf(text);

  const historyHints = {
    singleOwner:
      /(?<![\p{L}\p{N}])([uú]nico\s+dono|1[º°o]?\s*dono|primeiro\s+dono)(?![\p{L}\p{N}])/iu.test(
        text,
      ),
    dealershipService:
      /(?<![\p{L}\p{N}])(revis[oõ]es\s+(em\s+dia|na\s+concession[aá]ria|feitas|carimbadas)|revisado\s+na\s+concession[aá]ria|todas\s+as\s+revis[oõ]es)(?![\p{L}\p{N}])/iu.test(
        text,
      ),
    hasManualSpareKey:
      /(?<![\p{L}\p{N}])(manual\s+e\s+chave\s+reserva|chave\s+reserva|possui\s+manual|com\s+manual)(?![\p{L}\p{N}])/iu.test(
        text,
      ),
  };

  const alerts: AdParserAlert[] = [];
  const flagSet = new Set<InspectionFlag>();

  for (const rule of ALERT_RULES) {
    // Alertas específicos de motocicleta não devem disparar em anúncios identificados como carro
    if (rule.code.startsWith('AD_MOTO_') && detectedVehicleType === 'cars') {
      continue;
    }
    const found = rule.regex.exec(text);
    if (found) {
      alerts.push({
        code: rule.code,
        keyword: found[0],
        severity: rule.severity,
        title: rule.title,
        message: rule.message,
        suggestedFlag: rule.suggestedFlag,
      });
      if (rule.suggestedFlag) {
        flagSet.add(rule.suggestedFlag);
      }
    }
  }

  const hasAnyExtractedData = Boolean(
    detectedVehicleType !== null ||
      askingPriceBrl !== null ||
      modelYear !== null ||
      mileageKm !== null ||
      uf !== null ||
      brandHint !== null ||
      modelHint !== null ||
      historyHints.singleOwner ||
      historyHints.dealershipService ||
      historyHints.hasManualSpareKey ||
      alerts.length > 0,
  );

  return {
    rawLength: text.length,
    detectedVehicleType,
    askingPriceBrl,
    modelYear,
    mileageKm,
    uf,
    brandHint,
    modelHint,
    historyHints,
    alerts,
    suggestedInspectionFlags: Array.from(flagSet),
    hasAnyExtractedData,
  };
}
