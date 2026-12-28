import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface PageNavAction {
  label: string;
  compactLabel?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** Destaca permanentemente o botão com fundo suave (ex.: "Nova avaliação" na etapa final). */
  emphasis?: boolean;
}

interface PageNavBarProps {
  back?: PageNavAction;
  next?: PageNavAction;
  stepIndicator?: string;
  compactStepIndicator?: string;
}

const SCROLL_COLLAPSE_THRESHOLD_PX = 24;

/**
 * Faixa fixa dedicada para navegação entre etapas (← Voltar | Etapa X de 4 | Avançar →),
 * sempre alinhada em uma única linha logo abaixo do Header.
 * Ao rolar a página, a faixa ganha transparência mais intensa e o indicador "Etapa X de 4"
 * sobe e sai suavemente da tela, enquanto os botões Voltar e Avançar permanecem nítidos.
 */
export function PageNavBar({
  back,
  next,
  stepIndicator,
  compactStepIndicator,
}: PageNavBarProps) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > SCROLL_COLLAPSE_THRESHOLD_PX;
      setIsScrolled((prev) => (prev === scrolled ? prev : scrolled));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const getButtonSurfaceClasses = (
    disabled?: boolean,
    variant: 'back' | 'next' = 'back',
    emphasis?: boolean,
  ) => {
    if (disabled) {
      return isScrolled
        ? 'cursor-not-allowed bg-surface-bright/85 text-outline/70 ring-1 ring-outline-variant/50 shadow-sm backdrop-blur-sm'
        : 'cursor-not-allowed text-outline/50';
    }

    if (variant === 'next' && emphasis) {
      return isScrolled
        ? 'bg-primary-95/95 text-primary-on-container ring-1 ring-primary/30 shadow-sm backdrop-blur-sm hover:bg-primary-container/70'
        : 'bg-primary-95 text-primary-on-container ring-1 ring-primary/15 shadow-sm hover:bg-primary-container/60';
    }

    if (variant === 'next') {
      return isScrolled
        ? 'bg-surface-bright/92 text-primary ring-1 ring-primary/30 shadow-sm backdrop-blur-sm hover:bg-primary-95 hover:text-primary-on-container'
        : 'text-primary hover:bg-primary-95 hover:text-primary-on-container';
    }

    return isScrolled
      ? 'bg-surface-bright/92 text-on-background ring-1 ring-outline-variant/70 shadow-sm backdrop-blur-sm hover:bg-surface-low hover:text-primary'
      : 'text-surface-on-variant hover:bg-surface-low hover:text-primary';
  };

  return (
    <nav
      aria-label="Navegação entre etapas"
      className={`overflow-hidden border-b transition-all duration-300 ease-out motion-reduce:transition-none ${
        isScrolled
          ? 'pointer-events-none border-outline-variant/20 bg-background/15 backdrop-blur-[2px]'
          : 'border-outline-variant/80 bg-background/95 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto grid w-full max-w-content grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 px-2.5 py-1.5 sm:gap-3 sm:px-6 sm:py-2">
        <div className="pointer-events-auto min-w-0">
          {back ? (
            <button
              type="button"
              onClick={back.onClick}
              disabled={back.disabled}
              aria-label={back.label}
              className={`inline-flex min-h-[38px] items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none sm:min-h-[40px] sm:gap-1.5 sm:px-3 sm:text-sm ${getButtonSurfaceClasses(
                back.disabled,
                'back',
              )}`}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="sm:hidden">{back.compactLabel ?? 'Voltar'}</span>
              <span className="hidden truncate sm:inline">{back.label}</span>
            </button>
          ) : (
            <span className="inline-block min-h-[38px] sm:min-h-[40px]" aria-hidden="true" />
          )}
        </div>

        <div
          aria-hidden={isScrolled || undefined}
          className={`min-w-0 text-center transition-all duration-300 ease-out motion-reduce:transition-none ${
            isScrolled
              ? 'pointer-events-none -translate-y-6 opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
        >
          {stepIndicator && (
            <>
              <span className="block truncate text-[11px] font-medium text-surface-on-variant sm:hidden">
                {compactStepIndicator ?? stepIndicator}
              </span>
              <span className="hidden truncate text-xs font-medium text-surface-on-variant sm:block">
                {stepIndicator}
              </span>
            </>
          )}
        </div>

        <div className="pointer-events-auto min-w-0 justify-self-end">
          {next ? (
            <button
              type="button"
              onClick={next.onClick}
              disabled={next.disabled}
              aria-label={next.label}
              className={`inline-flex min-h-[38px] items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none sm:min-h-[40px] sm:gap-1.5 sm:px-3 sm:text-sm ${getButtonSurfaceClasses(
                next.disabled,
                'next',
                next.emphasis,
              )}`}
            >
              <span className="sm:hidden">{next.compactLabel ?? 'Avançar'}</span>
              <span className="hidden truncate sm:inline">{next.label}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
            </button>
          ) : (
            <span className="inline-block min-h-[38px] sm:min-h-[40px]" aria-hidden="true" />
          )}
        </div>
      </div>
    </nav>
  );
}
