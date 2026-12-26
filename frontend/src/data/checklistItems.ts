import type { ChronicIssue } from '../types/api';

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
    subtitle: 'Olhe o carro sob luz natural e de vários ângulos',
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

export function getChronicItemId(issue: ChronicIssue, index: number): string {
  const slug = issue.component
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  return `chronic-${index}-${slug || 'item'}`;
}

export function getValidChecklistIds(chronicIssues: ChronicIssue[] = []): Set<string> {
  const ids = new Set<string>();
  BASE_CHECKLIST_CATEGORIES.forEach((cat) => cat.items.forEach((item) => ids.add(item.id)));
  chronicIssues.forEach((issue, index) => ids.add(getChronicItemId(issue, index)));
  return ids;
}

export function getTotalChecklistCount(chronicIssues: ChronicIssue[] = []): number {
  const baseCount = BASE_CHECKLIST_CATEGORIES.reduce((sum, cat) => sum + cat.items.length, 0);
  return baseCount + chronicIssues.length;
}
