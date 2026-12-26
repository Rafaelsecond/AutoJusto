import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface PageNavAction {
  label: string;
  compactLabel?: string;
  onClick?: () => void;
  disabled?: boolean;
}

interface PageNavBarProps {
  back?: PageNavAction;
  next?: PageNavAction;
  stepIndicator?: string;
}

/**
 * Faixa limpa e dedicada para navegação discreta (← Voltar / Avançar →),
 * sempre em linha própria acima de títulos e badges para evitar colisões em mobile e desktop.
 */
export function PageNavBar({ back, next, stepIndicator }: PageNavBarProps) {
  return (
    <div
      aria-label="Navegação entre etapas"
      className="mb-5 border-b border-outline-variant/80 pb-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          {back ? (
            <button
              type="button"
              onClick={back.onClick}
              disabled={back.disabled}
              aria-label={back.label}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                back.disabled
                  ? 'cursor-not-allowed text-outline/50'
                  : 'text-surface-on-variant hover:bg-surface-low hover:text-primary'
              }`}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{back.compactLabel ?? 'Voltar'}</span>
              <span className="hidden truncate sm:inline">{back.label}</span>
            </button>
          ) : (
            <span className="inline-block min-h-[40px]" aria-hidden="true" />
          )}
        </div>

        {stepIndicator && (
          <span className="hidden text-xs font-medium text-surface-on-variant md:inline-block">
            {stepIndicator}
          </span>
        )}

        <div className="ml-auto min-w-0">
          {next ? (
            <button
              type="button"
              onClick={next.onClick}
              disabled={next.disabled}
              aria-label={next.label}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                next.disabled
                  ? 'cursor-not-allowed text-outline/50'
                  : 'text-primary hover:bg-primary-95 hover:text-primary-on-container'
              }`}
            >
              <span className="sm:hidden">{next.compactLabel ?? 'Avançar'}</span>
              <span className="hidden truncate sm:inline">{next.label}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <span className="inline-block min-h-[40px]" aria-hidden="true" />
          )}
        </div>
      </div>

      {stepIndicator && (
        <p className="mt-1 text-center text-xs font-medium text-surface-on-variant md:hidden">
          {stepIndicator}
        </p>
      )}
    </div>
  );
}
