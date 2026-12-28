import { useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Handshake,
  Scale,
  Search,
} from 'lucide-react';

interface GuideViewProps {
  onStartFipe: () => void;
  onStartPaste: () => void;
  onStartNegotiate: () => void;
  onOpenComparator: () => void;
  onOpenBudgets: () => void;
}

interface GuideScenario {
  id: string;
  title: string;
  subtitle: string;
  Icon: typeof Search;
  steps: string[];
  actionLabel: string;
  actionVariant: 'primary' | 'soft';
  actionKey: 'fipe' | 'paste' | 'negotiate' | 'comparator' | 'budgets';
}

const GUIDE_SCENARIOS: GuideScenario[] = [
  {
    id: 'browsing',
    title: 'Só pesquisando modelos ("zapeando")',
    subtitle: 'Ideal quando você ainda está descobrindo qual carro ou moto cabe no bolso',
    Icon: Search,
    steps: [
      'Escolha entre Carros ou Motos e selecione Marca, Modelo e Ano na Tabela FIPE oficial.',
      'Informe uma quilometragem aproximada e seu Estado (UF) — o preço pedido é opcional.',
      'Veja na hora a faixa justa, a ficha rápida de consumo/seguro e os pontos crônicos da versão.',
    ],
    actionLabel: 'Começar busca na FIPE',
    actionVariant: 'primary',
    actionKey: 'fipe',
  },
  {
    id: 'online-ad',
    title: 'Analisando um anúncio da internet (OLX, Webmotors, Moto.com, WhatsApp)',
    subtitle: 'Descubra rápido se o valor anunciado é oportunidade real ou armadilha',
    Icon: ClipboardPaste,
    steps: [
      'Copie o texto do anúncio e cole na aba "Colar Anúncio" — tudo é lido localmente no seu navegador.',
      'O AutoJusto identifica carro ou moto, preço, km, estado e destaca palavras de risco (leilão, sinistro, repasse).',
      'Confira a seleção da FIPE e clique em avaliar para ver o Termômetro de Oportunidade.',
    ],
    actionLabel: 'Colar um anúncio',
    actionVariant: 'primary',
    actionKey: 'paste',
  },
  {
    id: 'negotiating',
    title: 'Negociando com vendedor particular ou loja',
    subtitle: 'Ferramentas completas para conferir procedência, visitar o veículo e negociar com base',
    Icon: Handshake,
    steps: [
      'No laudo do veículo, abra o bloco opcional "Verifique a procedência e o laudo" para acessar DETRAN e SENATRAN oficiais.',
      'Cole o resumo do laudo cautelar ou da consulta no interpretador local e recalcule a faixa justa com os achados reais.',
      'Leve o Checklist Presencial no celular (com links de vídeos no YouTube e fotos dos pontos crônicos) e use as dicas de negociação.',
    ],
    actionLabel: 'Avaliar veículo para negociar',
    actionVariant: 'primary',
    actionKey: 'negotiate',
  },
  {
    id: 'comparing',
    title: 'Comparando finalistas (inclusive carro vs. moto)',
    subtitle: 'Coloque até 4 opções lado a lado para enxergar o melhor custo-benefício real',
    Icon: Scale,
    steps: [
      'Após avaliar cada finalista, toque em "Adicionar ao Comparador" no topo do laudo.',
      'Abra o Comparador para ver quem tem a melhor oportunidade e o menor custo inicial (IPVA, transferência e reserva).',
      'Exporte um Relatório PDF Unificado com o quadro comparativo na página 1 + a ficha completa de cada veículo.',
    ],
    actionLabel: 'Abrir Comparador',
    actionVariant: 'soft',
    actionKey: 'comparator',
  },
  {
    id: 'saving-pdf',
    title: 'Salvando orçamentos, backups e relatórios PDF',
    subtitle: 'Guarde suas pesquisas no aparelho e leve relatórios prontos para a visita',
    Icon: Bookmark,
    steps: [
      'Salve seus veículos favoritos com apelidos fáceis de lembrar (ex.: "Fazer azul loja do centro").',
      'Use "Fazer backup" e "Restaurar backup" em Meus Orçamentos para transferir suas análises para outro celular ou PC.',
      'Clique em "Exportar relatório" para baixar um PDF vetorial com links clicáveis e checklist presencial organizado.',
    ],
    actionLabel: 'Ver Meus Orçamentos',
    actionVariant: 'soft',
    actionKey: 'budgets',
  },
];

export function GuideView({
  onStartFipe,
  onStartPaste,
  onStartNegotiate,
  onOpenComparator,
  onOpenBudgets,
}: GuideViewProps) {
  const [openScenarioId, setOpenScenarioId] = useState<string>(GUIDE_SCENARIOS[0].id);

  function triggerAction(key: GuideScenario['actionKey']) {
    switch (key) {
      case 'fipe':
        onStartFipe();
        break;
      case 'paste':
        onStartPaste();
        break;
      case 'negotiate':
        onStartNegotiate();
        break;
      case 'comparator':
        onOpenComparator();
        break;
      case 'budgets':
        onOpenBudgets();
        break;
    }
  }

  return (
    <div className="panel-enter mx-auto max-w-3xl space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          Guia prático · Passo a passo
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold leading-tight text-on-background sm:text-4xl">
          O que você pode fazer no AutoJusto?
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-surface-on-variant sm:text-base">
          Escolha o cenário que mais combina com o seu momento para ver o passo a passo.
        </p>
      </header>

      <div className="space-y-3">
        {GUIDE_SCENARIOS.map((scenario, idx) => {
          const isOpen = openScenarioId === scenario.id;
          const IconComponent = scenario.Icon;

          return (
            <section
              key={scenario.id}
              className={`rounded-lg border transition-colors ${
                isOpen
                  ? 'border-primary/40 bg-surface-bright shadow-sm'
                  : 'border-outline-variant bg-surface-bright hover:border-primary/30'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenScenarioId(isOpen ? '' : scenario.id)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isOpen
                        ? 'bg-primary text-primary-on'
                        : 'bg-primary-95 text-primary'
                    }`}
                  >
                    <IconComponent className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold leading-snug text-on-background sm:text-base">
                      {idx + 1}. {scenario.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-surface-on-variant">{scenario.subtitle}</p>
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-low text-surface-on-variant"
                >
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-outline-variant/80 px-4 pb-5 pt-4 panel-enter sm:px-5">
                  <ol className="space-y-2.5 text-sm leading-relaxed text-surface-on-variant">
                    {scenario.steps.map((step, stepIndex) => (
                      <li key={step} className="flex items-start gap-2.5">
                        <span className="font-numeric mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-95 text-[11px] font-semibold text-primary-on-container">
                          {stepIndex + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => triggerAction(scenario.actionKey)}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold sm:text-sm ${
                        scenario.actionVariant === 'primary'
                          ? 'btn-glass-primary'
                          : 'btn-glass-soft'
                      }`}
                    >
                      <span>{scenario.actionLabel}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
