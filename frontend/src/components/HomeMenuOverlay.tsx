import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type TouchEvent } from 'react';
import { ArrowRight, Bookmark, BookOpen, ChevronUp, Scale, Search } from 'lucide-react';

export type HomeMenuDestination = 'input' | 'result' | 'budgets' | 'comparator' | 'guide';

interface HomeMenuOverlayProps {
  /** Controla se a tela-menu está aberta sobre o app. */
  isOpen: boolean;
  /** Quantidade de orçamentos salvos exibida no botão "Orçamentos salvos (x)". */
  savedBudgetsCount: number;
  /** Quantidade de veículos no comparador (atalho discreto opcional quando > 0). */
  comparisonCount: number;
  /** Destino ao arrastar a tela para cima ('result' se já há laudo na sessão; senão 'input'). */
  swipeDestination?: 'input' | 'result';
  /** Permite fechar com Esc quando o menu foi reaberto a partir de uma tela interna. */
  canDismiss?: boolean;
  /** Chamado imediatamente ao escolher uma opção para atualizar a tela de destino por baixo. */
  onSelectDestination: (destination: HomeMenuDestination) => void;
  /** Chamado após a transição de subida concluir (ou fechar via Esc). */
  onCloseComplete: () => void;
}

const SLIDE_UP_DURATION_MS = 880;
const REDUCED_MOTION_MS = 180;
const DRAG_ACTIVATION_PX = 10;
const SWIPE_COMMIT_DISTANCE_PX = 72;
const SWIPE_FAST_DISTANCE_PX = 32;
const SWIPE_FAST_VELOCITY_PX_MS = 0.45;

/**
 * Tela-menu inicial em camada cheia sobre o app com marca d'água verde-clara da logo AutoJusto,
 * suporte a gesto de arrastar para cima e transição deslizante estilo liquid glass.
 */
export function HomeMenuOverlay({
  isOpen,
  savedBudgetsCount,
  comparisonCount,
  swipeDestination = 'input',
  canDismiss = false,
  onSelectDestination,
  onCloseComplete,
}: HomeMenuOverlayProps) {
  const [rendered, setRendered] = useState(isOpen);
  const [phase, setPhase] = useState<'entering' | 'open' | 'exiting'>(isOpen ? 'open' : 'exiting');
  const [selectedAction, setSelectedAction] = useState<HomeMenuDestination | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState<number | null>(null);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ y: number; time: number; dragging: boolean } | null>(null);
  const suppressNextClickRef = useRef(false);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }

    if (isOpen) {
      setSelectedAction(null);
      setDragOffsetY(null);
      dragStartRef.current = null;
      setRendered(true);
      setPhase('entering');

      let innerRaf = 0;
      const outerRaf = window.requestAnimationFrame(() => {
        innerRaf = window.requestAnimationFrame(() => {
          setPhase('open');
        });
      });

      return () => {
        window.cancelAnimationFrame(outerRaf);
        window.cancelAnimationFrame(innerRaf);
      };
    }

    if (rendered) {
      setDragOffsetY(null);
      setPhase('exiting');
      const duration = prefersReducedMotion ? REDUCED_MOTION_MS : SLIDE_UP_DURATION_MS;
      exitTimerRef.current = window.setTimeout(() => {
        setRendered(false);
      }, duration);
    }

    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, [isOpen, rendered, prefersReducedMotion]);

  useEffect(() => {
    if (!rendered || phase === 'exiting' || !canDismiss) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDragOffsetY(null);
        setPhase('exiting');
        const duration = prefersReducedMotion ? REDUCED_MOTION_MS : SLIDE_UP_DURATION_MS;
        exitTimerRef.current = window.setTimeout(() => {
          onCloseComplete();
        }, duration);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [rendered, phase, canDismiss, prefersReducedMotion, onCloseComplete]);

  if (!rendered) return null;

  const isExiting = phase === 'exiting';
  const isEntering = phase === 'entering';

  function handleChoose(destination: HomeMenuDestination) {
    if (isExiting) return;
    setDragOffsetY(null);
    dragStartRef.current = null;
    setSelectedAction(destination);
    // Troca a tela de destino imediatamente por baixo para ela aparecer através do liquid glass
    onSelectDestination(destination);
    setPhase('exiting');

    const duration = prefersReducedMotion ? REDUCED_MOTION_MS : SLIDE_UP_DURATION_MS;
    exitTimerRef.current = window.setTimeout(() => {
      onCloseComplete();
    }, duration);
  }

  function isScrolledToBottom(): boolean {
    const el = overlayRef.current;
    if (!el) return true;
    return el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
  }

  function beginDrag(clientY: number) {
    if (isExiting || !isScrolledToBottom()) return;
    dragStartRef.current = { y: clientY, time: Date.now(), dragging: false };
    suppressNextClickRef.current = false;
  }

  function updateDrag(clientY: number) {
    const start = dragStartRef.current;
    if (!start || isExiting) return;

    const deltaY = clientY - start.y;
    if (deltaY < -DRAG_ACTIVATION_PX) {
      start.dragging = true;
      suppressNextClickRef.current = true;
      const maxTravel = typeof window !== 'undefined' ? window.innerHeight : 900;
      setDragOffsetY(Math.max(-maxTravel, deltaY));
    } else if (start.dragging) {
      setDragOffsetY(Math.min(0, deltaY));
    }
  }

  function endDrag() {
    const start = dragStartRef.current;
    const currentOffset = dragOffsetY;
    dragStartRef.current = null;

    if (!start || !start.dragging || currentOffset === null) {
      setDragOffsetY(null);
      return;
    }

    const distance = Math.abs(currentOffset);
    const elapsedMs = Math.max(1, Date.now() - start.time);
    const velocity = distance / elapsedMs;

    if (
      distance >= SWIPE_COMMIT_DISTANCE_PX ||
      (distance >= SWIPE_FAST_DISTANCE_PX && velocity >= SWIPE_FAST_VELOCITY_PX_MS)
    ) {
      handleChoose(swipeDestination);
    } else {
      setDragOffsetY(null);
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    if (event.touches.length !== 1) return;
    beginDrag(event.touches[0].clientY);
  }

  function handleTouchMove(event: TouchEvent<HTMLDivElement>) {
    if (event.touches.length !== 1) return;
    updateDrag(event.touches[0].clientY);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    beginDrag(event.clientY);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || !dragStartRef.current) return;
    updateDrag(event.clientY);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || !dragStartRef.current) return;
    endDrag();
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }

  const isDragging = dragOffsetY !== null && !isExiting;
  const dragStyle = isDragging
    ? {
        transform: `translateY(${dragOffsetY}px)`,
        opacity: Math.max(0.24, 1 - Math.abs(dragOffsetY) / 360),
        transition: 'none',
      }
    : undefined;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Menu inicial do AutoJusto"
      data-testid="home-menu-overlay"
      data-phase={phase}
      style={dragStyle}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={endDrag}
      onTouchCancel={endDrag}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClickCapture={handleClickCapture}
      className={`fixed inset-0 z-40 flex select-none flex-col items-center justify-center overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-8 no-print home-menu-curtain ${
        isExiting
          ? 'home-menu-curtain--exiting pointer-events-none'
          : isEntering
            ? 'home-menu-curtain--entering'
            : 'home-menu-curtain--open'
      }`}
    >
      {/* Brilho sutil superior + reflexo inferior estilo liquid glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(16,185,129,0.09),transparent_58%),radial-gradient(circle_at_50%_88%,rgba(13,83,107,0.08),transparent_55%)]"
      />

      {/* Marca d'água grande da logo AutoJusto em verde claro preenchendo o fundo */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-all duration-700 ease-out ${
          isExiting ? '-translate-y-6 scale-105 opacity-0' : 'translate-y-0 scale-100 opacity-100'
        }`}
      >
        <Scale
          strokeWidth={1.05}
          className="h-[118vw] max-h-[680px] w-[118vw] max-w-[680px] text-[#10B981]/[0.20] sm:h-[640px] sm:w-[640px]"
        />
      </div>

      {/* Conteúdo central do menu */}
      <div
        className={`relative z-10 flex w-full max-w-md flex-col items-center transition-all duration-700 ease-out ${
          isExiting ? '-translate-y-10 scale-[0.97] opacity-0' : 'translate-y-0 scale-100 opacity-100'
        }`}
      >
        {/* Identidade suave no topo */}
        <div className="mb-7 flex flex-col items-center text-center sm:mb-9">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#006A63]/15 bg-[#E5F7F5]/85 text-[#006A63] shadow-sm backdrop-blur-md">
            <Scale className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            AutoJusto
          </h1>
          <p className="mt-1 text-sm font-medium text-surface-on-variant">
            Por onde você quer começar?
          </p>
        </div>

        {/* Dois botões grandes, intensos e translúcidos (deixando a logo do fundo transparecer) */}
        <div className="grid w-full auto-rows-fr grid-cols-1 gap-4 sm:gap-5">
          <button
            type="button"
            onClick={() => handleChoose('input')}
            className={`group relative flex min-h-[112px] w-full items-center justify-between gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B4B62]/80 via-[#1B6078]/75 to-[#29748E]/70 p-4 text-left text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_18px_38px_-14px_rgba(13,83,107,0.48)] ring-1 ring-white/35 backdrop-blur-[5px] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#0B4B62]/85 hover:via-[#1B6078]/80 hover:to-[#29748E]/75 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_22px_42px_-12px_rgba(13,83,107,0.58)] active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/40 sm:min-h-[126px] sm:gap-4 sm:p-6 ${
              selectedAction === 'input' ? 'scale-[0.99] brightness-110' : ''
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/15 blur-xl transition-transform duration-300 group-hover:scale-125"
            />

            <div className="relative flex min-w-0 items-center gap-3 sm:gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/30 backdrop-blur-sm sm:h-14 sm:w-14">
                <Search className="h-5 w-5 sm:h-7 sm:w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <span className="block font-display text-[21px] font-semibold leading-tight tracking-tight drop-shadow-sm sm:text-[26px]">
                  Nova avaliação
                </span>
                <span className="mt-1 block text-xs text-white/90 sm:text-sm">
                  Consulte carros e motos pela FIPE
                </span>
              </div>
            </div>

            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/25 transition-transform duration-200 group-hover:translate-x-1 sm:h-10 sm:w-10">
              <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleChoose('budgets')}
            className={`group relative flex min-h-[112px] w-full items-center justify-between gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-[#005950]/80 via-[#006F64]/75 to-[#04887A]/70 p-4 text-left text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_18px_38px_-14px_rgba(0,106,99,0.46)] ring-1 ring-white/35 backdrop-blur-[5px] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#005950]/85 hover:via-[#006F64]/80 hover:to-[#04887A]/75 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_22px_42px_-12px_rgba(0,106,99,0.56)] active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-great-deal/40 sm:min-h-[126px] sm:gap-4 sm:p-6 ${
              selectedAction === 'budgets' ? 'scale-[0.99] brightness-110' : ''
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/15 blur-xl transition-transform duration-300 group-hover:scale-125"
            />

            <div className="relative flex min-w-0 items-center gap-3 sm:gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/30 backdrop-blur-sm sm:h-14 sm:w-14">
                <Bookmark className="h-5 w-5 sm:h-7 sm:w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display text-[21px] font-semibold leading-tight tracking-tight drop-shadow-sm sm:text-[26px]">
                    Orçamentos salvos
                  </span>
                  <span className="font-numeric inline-flex items-center rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold text-white ring-1 ring-white/35 sm:px-2.5 sm:text-sm">
                    ({savedBudgetsCount})
                  </span>
                </div>
                <span className="mt-1 block text-xs text-white/90 sm:text-sm">
                  {savedBudgetsCount > 0
                    ? 'Retome análises, relatórios ou backups'
                    : 'Acesse suas análises salvas e backups'}
                </span>
              </div>
            </div>

            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/25 transition-transform duration-200 group-hover:translate-x-1 sm:h-10 sm:w-10">
              <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </span>
          </button>
        </div>

        {/* 3º botão compacto em vidro claro: Como usar o AutoJusto */}
        <button
          type="button"
          onClick={() => handleChoose('guide')}
          className={`btn-glass-soft group mt-3.5 flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/35 sm:mt-4 sm:px-5 ${
            selectedAction === 'guide' ? 'scale-[0.99]' : ''
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block font-display text-lg font-semibold leading-tight text-primary-on-container sm:text-xl">
                Como usar o AutoJusto
              </span>
              <span className="mt-0.5 block text-xs text-surface-on-variant">
                Passo a passo para cada situação
              </span>
            </div>
          </div>

          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform duration-200 group-hover:translate-x-1">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        {/* Atalho discreto para o Comparador somente se já houver itens lá */}
        {comparisonCount > 0 && (
          <button
            type="button"
            onClick={() => handleChoose('comparator')}
            className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-outline-variant/80 bg-white/80 px-4 py-1.5 text-xs font-semibold text-primary shadow-sm backdrop-blur-sm hover:border-primary hover:bg-primary-95/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span>Ir direto ao Comparador ({comparisonCount}/4)</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        {/* Indicador discreto de gesto arrastar para cima (clicável também no desktop) */}
        <button
          type="button"
          onClick={() => handleChoose(swipeDestination)}
          className="group mt-6 flex flex-col items-center gap-1 rounded-full px-4 py-1.5 text-xs font-medium text-surface-on-variant/85 transition-colors hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ChevronUp
            className="h-4 w-4 text-primary/70 transition-transform duration-200 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
          <span>
            {swipeDestination === 'result'
              ? 'Arraste para cima para voltar ao laudo'
              : 'Arraste para cima para começar'}
          </span>
          <span
            aria-hidden="true"
            className="mt-0.5 h-1 w-10 rounded-full bg-primary/25 transition-colors group-hover:bg-primary/45"
          />
        </button>
      </div>

      {/* Borda inferior refrativa (efeito lâmina de vidro ao subir) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent"
      />
    </div>
  );
}
