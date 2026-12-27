import type { ChronicIssue, ChronicSeverity, VehicleType } from '../types/api';

const CHRONIC_SEVERITY_ORDER: Record<ChronicSeverity, number> = {
  alta: 0,
  media: 1,
  baixa: 2,
};

/**
 * Ordenação canônica única para pontos crônicos em todo o app (Alta -> Média -> Baixa),
 * garantindo que IDs marcados no checklist batam 100% entre tela, impressão e PDF.
 */
export function sortChronicIssues(issues: ChronicIssue[]): ChronicIssue[] {
  return [...issues].sort(
    (a, b) => (CHRONIC_SEVERITY_ORDER[a.severity] ?? 1) - (CHRONIC_SEVERITY_ORDER[b.severity] ?? 1),
  );
}

export interface ChecklistItemDefinition {
  id: string;
  label: string;
  hint: string;
}

export interface ChecklistCategoryDefinition {
  id: string;
  title: string;
  subtitle: string;
  items: ChecklistItemDefinition[];
}

export const BASE_CHECKLIST_CATEGORIES: ChecklistCategoryDefinition[] = [
  {
    id: 'documentacao',
    title: 'Documentação e procedência',
    subtitle: 'Confirme antes de dar qualquer sinal',
    items: [
      {
        id: 'doc-renavam',
        label: 'CRLV-e, placa, chassi e número do motor conferem',
        hint: 'Compare os números nos vidros, batente da porta e documento oficial.',
      },
      {
        id: 'doc-debitos',
        label: 'Consulta de multas, IPVA, licenciamento e gravame no DETRAN',
        hint: 'Garanta que não existe restrição judicial, bloqueio ou financiamento em aberto.',
      },
      {
        id: 'doc-cautelar',
        label: 'Laudo cautelar independente (histórico de leilão e sinistro)',
        hint: 'Prefira escolher a empresa vistoriadora por conta própria.',
      },
      {
        id: 'doc-manual',
        label: 'Manual do proprietário, chave reserva e notas de revisão',
        hint: 'Verifique se as datas e quilometragens das revisões fazem sentido.',
      },
    ],
  },
  {
    id: 'lataria',
    title: 'Lataria e estrutura',
    subtitle: 'Olhe o veículo sob luz natural e de vários ângulos',
    items: [
      {
        id: 'lat-alinhamento',
        label: 'Vãos de portas, capô e porta-malas alinhados por igual',
        hint: 'Frestas desalinhadas podem indicar batida mal reparada.',
      },
      {
        id: 'lat-pintura',
        label: 'Uniformidade de cor e textura da pintura',
        hint: 'Diferença de tom ou efeito "casca de laranja" indica repintura.',
      },
      {
        id: 'lat-longarinas',
        label: 'Longarinas, painel frontal e caixa de estepe sem soldas estranhas',
        hint: 'Levante o tapete do porta-malas e olhe o cofre do motor com lanterna.',
      },
      {
        id: 'lat-pneus',
        label: 'Desgaste uniforme dos 4 pneus + estepe e macaco completos',
        hint: 'Desgaste só nas bordas sugere suspensão ou geometria fora de ordem.',
      },
    ],
  },
  {
    id: 'mecanica',
    title: 'Mecânica e motor',
    subtitle: 'Peça para ligar o motor ainda frio',
    items: [
      {
        id: 'mec-partida',
        label: 'Partida a frio limpa, sem falhas ou ruídos metálicos',
        hint: 'Observe marcha lenta estável nos primeiros 2 minutos.',
      },
      {
        id: 'mec-fluidos',
        label: 'Nível e aspecto do óleo do motor e líquido de arrefecimento',
        hint: 'Água com ferrugem ou óleo com "borra" cor de café com leite são sinais graves.',
      },
      {
        id: 'mec-vazamentos',
        label: 'Ausência de vazamentos visíveis sob o motor e câmbio',
        hint: 'Olhe o chão onde o carro estava estacionado e a parte de baixo do protetor de cárter.',
      },
      {
        id: 'mec-escapamento',
        label: 'Escapamento sem fumaça azulada ou branca excessiva',
        hint: 'Acelere levemente com o motor aquecido e observe a saída do escapamento.',
      },
    ],
  },
  {
    id: 'interior',
    title: 'Interior e elétrica',
    subtitle: 'Teste cada comando com calma',
    items: [
      {
        id: 'int-painel',
        label: 'Luzes de painel (airbag, ABS, injeção) acendem na chave e apagam depois',
        hint: 'Luz que nunca acende pode indicar lâmpada desligada de propósito.',
      },
      {
        id: 'int-desgaste',
        label: 'Desgaste de volante, pedais e bancos compatível com a quilometragem',
        hint: 'Carro com 50 mil km não costuma ter pedal liso e volante descascado.',
      },
      {
        id: 'int-ar',
        label: 'Ar-condicionado gela rápido, vidros, travas, retrovisores e multimídia funcionam',
        hint: 'Teste todas as portas, desembaçador, faróis e setas.',
      },
    ],
  },
  {
    id: 'testdrive',
    title: 'Test-Drive',
    subtitle: 'Rode em rua lisa e em piso irregular',
    items: [
      {
        id: 'td-cambio',
        label: 'Trocas de marcha suaves (sem trancos, patinação ou engates duros)',
        hint: 'Em automáticos, teste também engate de ré (R) e Drive (D) parado.',
      },
      {
        id: 'td-direcao',
        label: 'Direção firme, sem puxar para os lados ou folga no volante',
        hint: 'Teste em linha reta e esterçando totalmente em baixa velocidade.',
      },
      {
        id: 'td-freios',
        label: 'Frenagem segura, sem vibração no pedal ou chiados',
        hint: 'Avalie resposta progressiva em velocidade moderada.',
      },
      {
        id: 'td-suspensao',
        label: 'Suspensão sem batidas secas em lombadas e buracos',
        hint: 'Desligue o som para ouvir melhor ruídos internos e de suspensão.',
      },
    ],
  },
];

export const MOTORCYCLE_CHECKLIST_ITEMS: ChecklistCategoryDefinition[] = [
  {
    id: 'moto-documentacao',
    title: 'Documentação',
    subtitle: 'Confirme tudo antes de dar qualquer sinal',
    items: [
      {
        id: 'moto-doc-chassi',
        label: 'CRLV-e, numeração de motor e chassi no quadro sem rasuras',
        hint: 'Confira a gravação no tubo da direção e no bloco do motor com lanterna.',
      },
      {
        id: 'moto-doc-debitos',
        label: 'Ausência de débitos, multas, IPVA atrasado ou alienação no DETRAN',
        hint: 'Verifique se não há restrição judicial, sinistro ou financiamento em aberto.',
      },
      {
        id: 'moto-doc-manual',
        label: 'Manual do proprietário, chave reserva e notas de revisão',
        hint: 'Datas e quilometragens carimbadas ajudam a validar o histórico real da moto.',
      },
    ],
  },
  {
    id: 'moto-chassi-carenagem',
    title: 'Chassi, Carenagem e Sinais de Queda',
    subtitle: 'Inspecione com calma sob luz natural',
    items: [
      {
        id: 'moto-batentes',
        label: 'Batentes de guidão íntegros e sem marcas de impacto ou amassados',
        hint: 'Batente amassado ou soldado é forte indício de queda grave ou colisão frontal.',
      },
      {
        id: 'moto-alinhamento',
        label: 'Alinhamento de mesa, guidão e bengalas dianteiras',
        hint: 'Olhe a moto de frente e confira se a roda está centrada com o para-lama e o guidão.',
      },
      {
        id: 'moto-raspados',
        label: 'Ausência de raspados em pedaleiras, manetes, pesos de guidão e escapamento',
        hint: 'Pequenos ralados nas extremidades revelam tombos mesmo quando a carenagem foi trocada.',
      },
      {
        id: 'moto-tanque',
        label: 'Interior do tanque de combustível limpo e sem ferrugem',
        hint: 'Abra a tampa e ilumine o fundo — ferrugem entope bomba e bico injetor.',
      },
    ],
  },
  {
    id: 'moto-motor-relacao',
    title: 'Motor, Transmissão e Relação',
    subtitle: 'Peça para ligar a moto ainda fria',
    items: [
      {
        id: 'moto-relacao',
        label: 'Kit relação (coroa sem dentes pontiagudos, corrente e pinhão sem folga excessiva)',
        hint: 'Puxe a corrente atrás da coroa: se expor metade do dente, o kit já está no fim.',
      },
      {
        id: 'moto-partida',
        label: 'Partida a frio limpa, sem fumaça azulada/branca ou ruído metálico',
        hint: 'Escute corrente de comando, válvulas e marcha lenta estável.',
      },
      {
        id: 'moto-vazamentos',
        label: 'Ausência de vazamento nas juntas do motor e nos retentores das bengalas',
        hint: 'Passe o dedo nos tubos das bengalas — óleo ali exige troca dos retentores.',
      },
      {
        id: 'moto-embreagem',
        label: 'Embreagem progressiva, sem patinar em acelerações fortes',
        hint: 'Observe também a folga do manete e suavidade do cabo ou acionamento hidráulico.',
      },
    ],
  },
  {
    id: 'moto-rodas-freios-eletrica',
    title: 'Rodas, Pneus, Freios e Elétrica',
    subtitle: 'Segurança direta na pilotagem',
    items: [
      {
        id: 'moto-pneus',
        label: 'Estado e data (DOT) dos 2 pneus sem desgaste irregular ou "quadrado"',
        hint: 'Pneus ressecados ou próximos do TWI representam gasto imediato relevante.',
      },
      {
        id: 'moto-aros',
        label: 'Aros e rodas sem empeno, trinca ou raios frouxos',
        hint: 'Gire as rodas se possível e inspecione as bordas contra amassados de buracos.',
      },
      {
        id: 'moto-freios',
        label: 'Pastilhas, discos de freio (sem degrau acentuado) e luz de ABS funcionando',
        hint: 'A luz do ABS deve acender na chave e apagar ao começar a rodar.',
      },
      {
        id: 'moto-eletrica',
        label: 'Bateria firme e funcionamento de farol alto/baixo, setas, luz de freio, painel e buzina',
        hint: 'Teste os interruptores dos dois punhos e o sensor de descanso lateral.',
      },
    ],
  },
  {
    id: 'moto-testdrive',
    title: 'Test-Drive',
    subtitle: 'Rode em baixa e média velocidade em rua segura',
    items: [
      {
        id: 'moto-td-marchas',
        label: 'Engate suave de todas as marchas e facilidade para achar o neutro',
        hint: 'Dificuldade para achar o neutro parado pode indicar ajuste de embreagem ou câmbio gasto.',
      },
      {
        id: 'moto-td-direcao',
        label: 'Direção firme, sem puxar para os lados ou vibrar (shimmy)',
        hint: 'Rolamento de caixa de direção com "calo" trava levemente no centro ao esterçar.',
      },
      {
        id: 'moto-td-freio-suspensao',
        label: 'Frenagem estável (sem trepidar) e suspensão dianteira/traseira sem fim de curso',
        hint: 'Passe por piso irregular e observe se o amortecedor traseiro balança demais.',
      },
    ],
  },
];

export function getChecklistItemsForVehicle(
  vehicleType: VehicleType = 'cars',
): ChecklistCategoryDefinition[] {
  return vehicleType === 'motorcycles' ? MOTORCYCLE_CHECKLIST_ITEMS : BASE_CHECKLIST_CATEGORIES;
}

export function getChronicItemId(issue: ChronicIssue, index: number): string {
  const slug = issue.component
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  return `chronic-${index}-${slug || 'item'}`;
}

export function getValidChecklistIds(
  chronicIssues: ChronicIssue[] = [],
  vehicleType: VehicleType = 'cars',
): Set<string> {
  const ids = new Set<string>();
  getChecklistItemsForVehicle(vehicleType).forEach((cat) =>
    cat.items.forEach((item) => ids.add(item.id)),
  );
  sortChronicIssues(chronicIssues).forEach((issue, index) =>
    ids.add(getChronicItemId(issue, index)),
  );
  return ids;
}

export function getTotalChecklistCount(
  chronicIssues: ChronicIssue[] = [],
  vehicleType: VehicleType = 'cars',
): number {
  const baseCount = getChecklistItemsForVehicle(vehicleType).reduce(
    (sum, cat) => sum + cat.items.length,
    0,
  );
  return baseCount + chronicIssues.length;
}
