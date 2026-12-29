import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, X } from 'lucide-react';

interface InfoPopoverProps {
  label: string;
  children: ReactNode;
  align?: 'left' | 'right';
  size?: 'md' | 'sm';
}

/**
 * Botão discreto com ícone circular de exclamação (!) que abre explicações sob demanda.
 * Renderiza o balão via Portal em document.body quando há coordenadas reais de viewport,
 * evitando deslocamentos causados por ancestrais com transform/animation (ex.: .panel-enter).
 */
export function InfoPopover({
  label,
  children,
  align = 'left',
  size = 'md',
}: InfoPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [fixedStyle, setFixedStyle] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      const btn = buttonRef.current;
      if (!btn || typeof window === 'undefined') return;
      const rect = btn.getBoundingClientRect();
      // Em jsdom/testes rect pode ser zerado; nesse caso usa fallback CSS relativo
      if (rect.width === 0 && rect.height === 0) {
        setFixedStyle(null);
        return;
      }
      const viewportW = document.documentElement.clientWidth || window.innerWidth;
      const viewportH = document.documentElement.clientHeight || window.innerHeight;
      const maxWidth = Math.min(312, viewportW - 32);
      const preferredLeft = align === 'right' ? rect.right - maxWidth : rect.left;
      const clampedLeft = Math.max(16, Math.min(preferredLeft, viewportW - maxWidth - 16));

      const estimatedHeight = popoverRef.current?.offsetHeight || 132;
      const spaceBelow = viewportH - rect.bottom - 16;
      const top =
        spaceBelow < estimatedHeight && rect.top - 8 - estimatedHeight >= 16
          ? rect.top - 8 - estimatedHeight
          : Math.min(rect.bottom + 8, Math.max(16, viewportH - estimatedHeight - 16));

      setFixedStyle({ top: Math.max(16, top), left: clampedLeft, width: maxWidth });
    };

    updatePosition();
    const rafId = window.requestAnimationFrame(updatePosition);

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const clickedInsideTrigger = containerRef.current?.contains(target) ?? false;
      const clickedInsidePopover = popoverRef.current?.contains(target) ?? false;
      if (!clickedInsideTrigger && !clickedInsidePopover) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, align]);

  const popoverNode = isOpen ? (
    <div
      ref={popoverRef}
      id={popoverId}
      role="dialog"
      aria-label={label}
      style={
        fixedStyle
          ? {
              position: 'fixed',
              top: `${fixedStyle.top}px`,
              left: `${fixedStyle.left}px`,
              width: `${fixedStyle.width}px`,
            }
          : undefined
      }
      className={`${
        fixedStyle
          ? 'z-50'
          : `absolute top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] ${
              align === 'right' ? 'right-0' : 'left-0'
            }`
      } rounded-md border border-outline-variant bg-surface-bright p-3.5 text-left text-xs leading-relaxed text-surface-on-variant shadow-md`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">{children}</div>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Fechar explicação"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-outline hover:bg-surface-low hover:text-on-background focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        aria-controls={popoverId}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex shrink-0 items-center justify-center rounded-full border focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'
        } ${
          isOpen
            ? 'border-primary bg-primary-95 text-primary'
            : 'border-outline-variant bg-surface-low text-surface-on-variant hover:border-primary hover:bg-primary-95/60 hover:text-primary'
        }`}
      >
        <AlertCircle className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
      </button>

      {popoverNode && fixedStyle && typeof document !== 'undefined'
        ? createPortal(popoverNode, document.body)
        : popoverNode}
    </div>
  );
}
