import { Bookmark, HelpCircle, Scale } from 'lucide-react';
import type { AppView } from '../types/api';
import { MAX_COMPARISON_ITEMS } from '../utils/storage';

interface HeaderProps {
  currentView: AppView;
  comparisonCount: number;
  savedBudgetsCount: number;
  onNavigateHome: () => void;
  onOpenBudgets: () => void;
  onOpenComparator: () => void;
  onOpenHowItWorks: () => void;
}

export function Header({
  currentView,
  comparisonCount,
  savedBudgetsCount,
  onNavigateHome,
  onOpenBudgets,
  onOpenComparator,
  onOpenHowItWorks,
}: HeaderProps) {
  const isComparatorActive = currentView === 'comparator';
  const isBudgetsActive = currentView === 'budgets';

  return (
    <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-bright/95 backdrop-blur-sm no-print">
      <div className="mx-auto flex w-full max-w-content flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <button
          type="button"
          onClick={onNavigateHome}
          className="group flex min-h-[42px] items-center gap-2 rounded px-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[44px] sm:gap-2.5"
          aria-label="AutoJusto — voltar para a tela inicial"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-on sm:h-9 sm:w-9">
            <Scale className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-lg font-semibold tracking-tight text-on-background group-hover:text-primary sm:text-2xl">
              AutoJusto
            </span>
            <span className="hidden text-[11px] font-medium text-surface-on-variant md:block">
              Avaliador transparente de usados
            </span>
          </span>
        </button>

        <nav
          aria-label="Ações principais"
          className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2.5"
        >
          <button
            type="button"
            onClick={onOpenHowItWorks}
            aria-label="Como calculamos"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-surface-on-variant hover:bg-surface-low hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[44px] sm:px-3 sm:text-sm"
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Como calculamos</span>
          </button>

          <button
            type="button"
            onClick={onOpenBudgets}
            aria-current={isBudgetsActive ? 'page' : undefined}
            aria-label={`Meus Orçamentos (${savedBudgetsCount})`}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[44px] sm:px-3.5 sm:text-sm ${
              isBudgetsActive
                ? 'border-primary bg-primary text-primary-on'
                : savedBudgetsCount > 0
                  ? 'border-primary/40 bg-primary-95/70 text-primary-on-container hover:border-primary'
                  : 'border-outline-variant bg-surface-lowest text-on-background hover:bg-surface-low'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>Orçamentos</span>
            <span
              className={`font-numeric rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                isBudgetsActive
                  ? 'bg-primary-on/20 text-primary-on'
                  : 'bg-surface-container text-primary-on-container'
              }`}
            >
              {savedBudgetsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenComparator}
            aria-current={isComparatorActive ? 'page' : undefined}
            aria-label={`Comparador (${comparisonCount} de ${MAX_COMPARISON_ITEMS})`}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[44px] sm:px-3.5 sm:text-sm ${
              isComparatorActive
                ? 'border-primary bg-primary text-primary-on'
                : comparisonCount > 0
                  ? 'border-primary/40 bg-primary-95 text-primary-on-container hover:border-primary'
                  : 'border-outline-variant bg-surface-lowest text-on-background hover:bg-surface-low'
            }`}
          >
            <span>Comparador</span>
            <span
              className={`font-numeric rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                isComparatorActive
                  ? 'bg-primary-on/20 text-primary-on'
                  : 'bg-surface-container text-primary-on-container'
              }`}
            >
              {comparisonCount}/{MAX_COMPARISON_ITEMS}
            </span>
          </button>
        </nav>
      </div>
    </header>
  );
}
