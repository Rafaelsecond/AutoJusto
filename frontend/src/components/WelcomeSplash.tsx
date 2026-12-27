import { useCallback, useEffect, useRef, useState } from 'react';
import { Scale } from 'lucide-react';

interface WelcomeSplashProps {
  /** Duração (em ms) antes de iniciar o fade-out suave. */
  durationMs: number;
}

const FADE_OUT_MS = 350;

/**
 * Splash de abertura não-bloqueante.
 * O App já monta e carrega as marcas da FIPE por baixo durante a transição.
 * Na primeira abertura dura um pouco mais para leitura confortável;
 * em recarregamentos ou cliques no logo AutoJusto repete de forma mais ágil.
 */
export function WelcomeSplash({ durationMs }: WelcomeSplashProps) {
  const [visible, setVisible] = useState<boolean>(() => import.meta.env.MODE !== 'test');
  const [fadingOut, setFadingOut] = useState(false);
  const [progressActive, setProgressActive] = useState(false);
  const dismissedRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const effectiveDurationMs = prefersReducedMotion ? 350 : durationMs;
  const barTransitionMs = Math.max(280, effectiveDurationMs - 70);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      setVisible(false);
    }, FADE_OUT_MS);
  }, []);

  useEffect(() => {
    if (!visible) return;

    let innerRafId = 0;
    const outerRafId = window.requestAnimationFrame(() => {
      innerRafId = window.requestAnimationFrame(() => {
        setProgressActive(true);
      });
    });

    const hideTimer = window.setTimeout(() => {
      dismiss();
    }, effectiveDurationMs);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        dismiss();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(outerRafId);
      window.cancelAnimationFrame(innerRafId);
      window.clearTimeout(hideTimer);
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [visible, effectiveDurationMs, dismiss]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={dismiss}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-background px-6 text-center transition-all duration-[350ms] ease-out no-print ${
        fadingOut ? 'pointer-events-none -translate-y-2 opacity-0' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-on shadow-sm">
        <Scale className="h-8 w-8" aria-hidden="true" />
      </div>

      <p className="mt-4 font-display text-3xl font-semibold tracking-tight text-primary">
        AutoJusto
      </p>

      <h2 className="mt-2 max-w-sm font-display text-2xl font-semibold leading-snug text-on-background sm:text-3xl">
        Descubra o preço em 30 segundos
      </h2>

      <div
        aria-hidden="true"
        className="mt-6 h-1 w-44 overflow-hidden rounded-full bg-surface-container"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] ease-out"
          style={{
            width: progressActive ? '100%' : '12%',
            transitionDuration: `${barTransitionMs}ms`,
          }}
        />
      </div>

      <p className="mt-4 text-xs text-surface-on-variant">
        Toque em qualquer lugar para continuar
      </p>
    </div>
  );
}
