import type { PageNavAction } from '../components/PageNavBar';
import type { AppView } from '../types/api';

export interface PageNavConfig {
  back?: PageNavAction;
  next?: PageNavAction;
  stepIndicator: string;
  compactStepIndicator?: string;
}

interface BuildPageNavParams {
  currentView: AppView;
  hasCurrentEvaluation: boolean;
  comparisonsCount: number;
  onOpenMenu: () => void;
  onNavigate: (view: AppView) => void;
}

/**
 * Monta a configuração da barra discreta de navegação (← Voltar / Avançar →)
 * conforme a tela atual e o estado da avaliação/comparador.
 */
export function buildPageNavConfig({
  currentView,
  hasCurrentEvaluation,
  comparisonsCount,
  onOpenMenu,
  onNavigate,
}: BuildPageNavParams): PageNavConfig {
  switch (currentView) {
    case 'input':
      return {
        back: {
          label: 'Voltar ao menu',
          compactLabel: 'Menu',
          onClick: onOpenMenu,
        },
        next: hasCurrentEvaluation
          ? { label: 'Avançar para o laudo', onClick: () => onNavigate('result') }
          : comparisonsCount > 0
            ? { label: 'Avançar para comparador', onClick: () => onNavigate('comparator') }
            : { label: 'Avançar para o laudo', disabled: true },
        stepIndicator: 'Etapa 1 de 4 · Entrada',
        compactStepIndicator: 'Etapa 1 de 4 · Entrada',
      };
    case 'result':
      return {
        back: { label: 'Voltar para a entrada', onClick: () => onNavigate('input') },
        next: { label: 'Avançar para o checklist', onClick: () => onNavigate('checklist') },
        stepIndicator: 'Etapa 2 de 4 · Laudo Inteligente',
        compactStepIndicator: 'Etapa 2 de 4 · Laudo',
      };
    case 'checklist':
      return {
        back: { label: 'Voltar para o laudo', onClick: () => onNavigate('result') },
        next: { label: 'Avançar para o comparador', onClick: () => onNavigate('comparator') },
        stepIndicator: 'Etapa 3 de 4 · Checklist Presencial',
        compactStepIndicator: 'Etapa 3 de 4 · Checklist',
      };
    case 'comparator':
      return {
        back: hasCurrentEvaluation
          ? { label: 'Voltar para o checklist', onClick: () => onNavigate('checklist') }
          : { label: 'Voltar para a entrada', onClick: () => onNavigate('input') },
        next: {
          label: 'Nova avaliação',
          compactLabel: 'Nova avaliação',
          emphasis: true,
          onClick: () => onNavigate('input'),
        },
        stepIndicator: 'Etapa 4 de 4 · Comparador',
        compactStepIndicator: 'Etapa 4/4 · Comparador',
      };
    case 'budgets':
      return {
        back: hasCurrentEvaluation
          ? { label: 'Voltar para o laudo', onClick: () => onNavigate('result') }
          : { label: 'Voltar para a entrada', onClick: () => onNavigate('input') },
        next: { label: 'Ir para o comparador', onClick: () => onNavigate('comparator') },
        stepIndicator: 'Meus Orçamentos salvos',
        compactStepIndicator: 'Orçamentos salvos',
      };
    case 'guide':
      return {
        back: {
          label: 'Voltar ao menu',
          compactLabel: 'Menu',
          onClick: onOpenMenu,
        },
        next: {
          label: 'Nova avaliação',
          compactLabel: 'Nova avaliação',
          emphasis: true,
          onClick: () => onNavigate('input'),
        },
        stepIndicator: 'Guia prático · Como usar',
        compactStepIndicator: 'Guia prático',
      };
  }
}
