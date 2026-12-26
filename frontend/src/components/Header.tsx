import { HelpCircle, Scale } from 'lucide-react';
import type { AppView } from '../types/api';
import { MAX_COMPARISON_ITEMS } from '../utils/storage';

interface HeaderProps {
  currentView: AppView;
  comparisonCount: number;
  onNavigateHome: () => void;
  onOpenComparator: () => void;
  onOpenHowItWorks: () => void;
}

export function Header({
  currentView,
  comparisonCount,
  onNavigateHome,
  onOpenComparator,
  onOpenHowItWorks,
}: HeaderProps) {
  const isComparatorActive = currentView === 'comparator';

  return (
    <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-bright/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-content flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onNavigateHome}
          className="group flex min-h-[44px] items-center gap-2.5 rounded px-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="AutoJusto — voltar para a tela inicial"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-on">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-xl font-semibold tracking-tight text-on-background group-hover:text-primary sm:text-2xl">
              AutoJusto
            </span>
            <span className="hidden text-[11px] font-medium text-surface-on-variant sm:block">
              Avaliador transparente de usados
            </span>
          </span>
        </button>

        <nav
          aria-label="Ações principais"
          className="flex flex-wrap items-center justify-end gap-2 sm:gap-3"
        >
          <button
            type="button"
            onClick={onOpenHowItWorks}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-surface-on-variant hover:bg-surface-low hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[44px] sm:text-sm"
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Como calculamos</span>
          </button>

          <button
            type="button"
            onClick={onOpenComparator}
            aria-current={isComparatorActive ? 'page' : undefined}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[44px] sm:px-4 sm:text-sm ${
              isComparatorActive
                ? 'border-primary bg-primary text-primary-on'
                : comparisonCount > 0
                  ? 'border-primary/40 bg-primary-95 text-primary-on-container hover:border-primary'
                  : 'border-outline-variant bg-surface-lowest text-on-background hover:bg-surface-low'
            }`}
          >
            <span>Comparador</span>
            <span
              className={`font-numeric rounded-full px-1.5 py-0.5 text-xs font-semibold ${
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
