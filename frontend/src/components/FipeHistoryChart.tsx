import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  Expand,
  Maximize2,
  Minimize2,
  Minus,
  X,
} from 'lucide-react';
import type { FipeHistoryPoint } from '../types/api';
import {
  computeSeriesTrend,
  getShortMonthLabel,
  sortHistoryChronologically,
} from '../utils/fipeHistory';
import { formatCurrency, formatPercent } from '../utils/format';

interface FipeHistoryChartProps {
  history: FipeHistoryPoint[];
  trendPercent: number | null;
  vehicleTitle?: string;
  referenceMonth?: string;
  /** Limita o fechamento por clique fora do gráfico a este contêiner (ex.: card Faixa justa). */
  dismissBoundaryRef?: RefObject<HTMLElement | null>;
}

interface ChartPointCoord {
  x: number;
  y: number;
  point: FipeHistoryPoint;
  shortMonth: string;
  isLatest: boolean;
}

function buildLineGeometry(
  points: FipeHistoryPoint[],
  width: number,
  height: number,
  padLeft: number,
  padRight: number,
  padTop: number,
  padBottom: number,
) {
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const prices = points.map((p) => p.price_brl);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const spread = maxPrice - minPrice;
  const avgPrice = prices.reduce((acc, v) => acc + v, 0) / prices.length;
  const visualMinSpan = Math.max(spread * 1.45, avgPrice * 0.015, 100);
  const midPrice = (minPrice + maxPrice) / 2;
  const domainMin = midPrice - visualMinSpan / 2;
  const domainMax = midPrice + visualMinSpan / 2;

  const coords: ChartPointCoord[] = points.map((point, idx) => {
    const x = padLeft + (idx / Math.max(1, points.length - 1)) * plotW;
    const normY = (point.price_brl - domainMin) / Math.max(1, domainMax - domainMin);
    const y = padTop + (1 - normY) * plotH;
    return {
      x,
      y,
      point,
      shortMonth: getShortMonthLabel(point.month),
      isLatest: idx === points.length - 1,
    };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const baselineY = padTop + plotH + 4;
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY} L ${coords[0].x.toFixed(1)} ${baselineY} Z`;

  return { coords, linePath, areaPath, plotH };
}

/**
 * Histórico FIPE interativo:
 * - Recolhido: 3 cartões dos meses mais recentes + 4º cartão clicável do mini-gráfico.
 * - Expandido no card: ocupa toda a largura útil do card com animação simétrica (380ms).
 * - Tela cheia: abre overlay amplo que gira automaticamente para paisagem em smartphones em pé.
 */
export function FipeHistoryChart({
  history,
  trendPercent,
  vehicleTitle,
  referenceMonth,
  dismissBoundaryRef,
}: FipeHistoryChartProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortraitViewport, setIsPortraitViewport] = useState(false);
  const expandedPanelRef = useRef<HTMLDivElement | null>(null);
  const gradientId = useId().replace(/:/g, '');

  const orderedPoints = useMemo(
    () => sortHistoryChronologically(history).slice(-6),
    [history],
  );
  const compactMonthPoints = useMemo(() => orderedPoints.slice(-3), [orderedPoints]);
  const computedTrend = useMemo(
    () => computeSeriesTrend(orderedPoints, trendPercent),
    [orderedPoints, trendPercent],
  );

  // Detecta orientação vertical do aparelho para girar somente o gráfico em tela cheia
  useEffect(() => {
    if (!isFullscreen || typeof window === 'undefined') return;

    const updateOrientation = () => {
      setIsPortraitViewport(window.innerHeight > window.innerWidth && window.innerWidth < 900);
    };
    updateOrientation();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsFullscreen(false);
      }
    };

    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isFullscreen]);

  // Fecha o gráfico expandido no card ao clicar dentro do limite do card (fora do gráfico) ou Esc
  useEffect(() => {
    if (!isExpanded || isFullscreen) return;

    const boundaryEl = dismissBoundaryRef?.current ?? null;
    const listenTarget: EventTarget = boundaryEl ?? document;

    const handleClick = (event: Event) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (boundaryEl && !boundaryEl.contains(target)) return;
      if (expandedPanelRef.current && !expandedPanelRef.current.contains(target)) {
        setIsExpanded(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsExpanded(false);
      }
    };

    listenTarget.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      listenTarget.removeEventListener('click', handleClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded, isFullscreen, dismissBoundaryRef]);

  if (orderedPoints.length < 2) return null;

  const prices = orderedPoints.map((p) => p.price_brl);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const latestPrice = orderedPoints[orderedPoints.length - 1].price_brl;
  const spread = maxPrice - minPrice;
  const barSpread = Math.max(1, spread);

  const trendTone =
    computedTrend !== null && computedTrend > 0.2
      ? {
          stroke: 'rgb(var(--aj-warning))',
          fillStart: 'rgb(var(--aj-warning) / 0.22)',
          fillEnd: 'rgb(var(--aj-warning) / 0.01)',
          badgeClass: 'bg-warning-container text-warning-on-container',
          Icon: ArrowUpRight,
        }
      : computedTrend !== null && computedTrend < -0.2
        ? {
            stroke: 'rgb(var(--aj-great-deal))',
            fillStart: 'rgb(var(--aj-great-deal) / 0.22)',
            fillEnd: 'rgb(var(--aj-great-deal) / 0.01)',
            badgeClass: 'bg-great-deal-container text-great-deal-on-container',
            Icon: ArrowDownRight,
          }
        : {
            stroke: 'rgb(var(--aj-primary))',
            fillStart: 'rgb(var(--aj-primary) / 0.20)',
            fillEnd: 'rgb(var(--aj-primary) / 0.01)',
            badgeClass: 'bg-primary-95 text-primary-on-container',
            Icon: Minus,
          };

  const TrendIcon = trendTone.Icon;
  const formattedTrend = computedTrend !== null ? formatPercent(computedTrend) : '0,0%';

  // Mini sparkline (cartão recolhido)
  const miniW = 112;
  const miniH = 34;
  const miniPadX = 6;
  const miniPadY = 6;
  const miniCoords = orderedPoints.map((point, idx) => {
    const x =
      miniPadX + (idx / Math.max(1, orderedPoints.length - 1)) * (miniW - miniPadX * 2);
    const ratio = spread > 0 ? (point.price_brl - minPrice) / spread : 0.5;
    const y = miniH - miniPadY - ratio * (miniH - miniPadY * 2);
    return { x, y };
  });
  const miniLinePath = miniCoords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const miniAreaPath = `${miniLinePath} L ${miniCoords[miniCoords.length - 1].x.toFixed(1)} ${miniH} L ${miniCoords[0].x.toFixed(1)} ${miniH} Z`;

  // Gráfico expandido inline (máxima largura útil horizontal dentro do card)
  const isDenseSeries = orderedPoints.length >= 4;
  const inlineW = isDenseSeries ? 520 : 460;
  const inlineH = 160;
  const inlinePadLeft = isDenseSeries ? 36 : 44;
  const inlinePadRight = isDenseSeries ? 36 : 44;
  const inlinePadTop = 30;
  const inlinePadBottom = 30;
  const inlineValueFontSize = isDenseSeries ? '10.2' : '11.5';
  const inlineMonthFontSize = isDenseSeries ? '10.2' : '11';
  const inlineGeo = buildLineGeometry(
    orderedPoints,
    inlineW,
    inlineH,
    inlinePadLeft,
    inlinePadRight,
    inlinePadTop,
    inlinePadBottom,
  );

  // Gráfico tela cheia (amplo em paisagem)
  const fsW = 760;
  const fsH = 260;
  const fsPadLeft = 56;
  const fsPadRight = 56;
  const fsPadTop = 42;
  const fsPadBottom = 42;
  const fsGeo = buildLineGeometry(
    orderedPoints,
    fsW,
    fsH,
    fsPadLeft,
    fsPadRight,
    fsPadTop,
    fsPadBottom,
  );

  const chartAriaLabel = `Oscilação da Tabela FIPE nos últimos ${orderedPoints.length} meses: ${orderedPoints
    .map((p) => `${p.month} ${formatCurrency(p.price_brl)}`)
    .join(', ')}. Variação total de ${formattedTrend}.`;

  const fullscreenModal = isFullscreen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gráfico FIPE em tela cheia"
      data-testid="fipe-history-fullscreen"
      data-rotated={isPortraitViewport ? 'true' : 'false'}
      className={`fipe-fullscreen-stage no-print ${
        isPortraitViewport ? 'fipe-fullscreen-stage--rotated' : 'p-4 sm:p-8'
      }`}
    >
      <div
        className={`mx-auto flex h-full w-full flex-col justify-between ${
          isPortraitViewport ? '' : 'max-w-6xl'
        }`}
      >
        {/* Cabeçalho do modo tela cheia */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-2.5 sm:pb-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${trendTone.badgeClass}`}
              >
                <TrendIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-numeric">{formattedTrend}</span>
                <span>nos últimos {orderedPoints.length} meses</span>
              </span>
              {referenceMonth && (
                <span className="text-xs text-surface-on-variant">
                  Ref. {referenceMonth}
                </span>
              )}
            </div>
            {vehicleTitle && (
              <h2 className="mt-1 truncate font-display text-base font-semibold text-on-background sm:text-xl">
                {vehicleTitle}
              </h2>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 text-xs sm:flex">
              <span className="rounded border border-outline-variant bg-surface-low px-2 py-1 text-surface-on-variant">
                Mín:{' '}
                <strong className="font-numeric text-on-background">
                  {formatCurrency(minPrice)}
                </strong>
              </span>
              <span className="rounded border border-outline-variant bg-surface-low px-2 py-1 text-surface-on-variant">
                Máx:{' '}
                <strong className="font-numeric text-on-background">
                  {formatCurrency(maxPrice)}
                </strong>
              </span>
              <span className="rounded border border-primary/35 bg-primary-95/60 px-2 py-1 text-primary-on-container">
                Atual:{' '}
                <strong className="font-numeric">{formatCurrency(latestPrice)}</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              aria-label="Fechar gráfico em tela cheia"
              title="Fechar tela cheia"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-bright text-on-background hover:border-primary hover:bg-primary-95 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:h-10 sm:w-10"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Gráfico SVG gigante preenchendo toda a largura paisagem */}
        <div className="my-2 flex min-h-0 flex-1 items-center justify-center rounded-lg border border-outline-variant bg-surface-bright p-2 sm:my-4 sm:p-5">
          <svg
            role="img"
            aria-label={chartAriaLabel}
            viewBox={`0 0 ${fsW} ${fsH}`}
            preserveAspectRatio="xMidYMid meet"
            className="h-full max-h-full w-full overflow-visible"
          >
            <defs>
              <linearGradient id={`fs-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={trendTone.fillStart} />
                <stop offset="100%" stopColor={trendTone.fillEnd} />
              </linearGradient>
            </defs>

            {[0, 0.5, 1].map((step) => {
              const y = fsPadTop + step * fsGeo.plotH;
              return (
                <line
                  key={step}
                  x1={fsPadLeft - 18}
                  x2={fsW - fsPadRight + 18}
                  y1={y}
                  y2={y}
                  stroke="rgb(var(--aj-outline-variant))"
                  strokeWidth="1.2"
                  strokeDasharray={step === 1 ? undefined : '4 5'}
                  opacity="0.75"
                />
              );
            })}

            <path d={fsGeo.areaPath} fill={`url(#fs-${gradientId})`} />
            <path
              d={fsGeo.linePath}
              fill="none"
              stroke={trendTone.stroke}
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {fsGeo.coords.map((item) => (
              <g key={item.point.month}>
                {item.isLatest && (
                  <circle
                    cx={item.x}
                    cy={item.y}
                    r="11"
                    fill={trendTone.stroke}
                    opacity="0.16"
                  />
                )}
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={item.isLatest ? 6 : 4.5}
                  fill={item.isLatest ? trendTone.stroke : 'rgb(var(--aj-surface-bright))'}
                  stroke={trendTone.stroke}
                  strokeWidth="2.5"
                />
                <text
                  x={item.x}
                  y={item.y - 16}
                  textAnchor="middle"
                  fontSize="14.5"
                  fontWeight={item.isLatest ? '700' : '600'}
                  fill={
                    item.isLatest
                      ? 'rgb(var(--aj-on-background))'
                      : 'rgb(var(--aj-surface-on-variant))'
                  }
                  stroke="rgb(var(--aj-surface-bright))"
                  strokeWidth="5"
                  strokeLinejoin="round"
                  style={{
                    fontFamily: '"Source Code Pro", ui-monospace, monospace',
                    paintOrder: 'stroke',
                  }}
                >
                  {formatCurrency(item.point.price_brl)}
                </text>
                <text
                  x={item.x}
                  y={fsH - 12}
                  textAnchor="middle"
                  fontSize="13.5"
                  fontWeight={item.isLatest ? '700' : '500'}
                  fill="rgb(var(--aj-outline))"
                >
                  {item.shortMonth}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* Rodapé discreto no celular paisagem com Mín / Máx / Atual */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-surface-on-variant sm:hidden">
          <span>
            Mín:{' '}
            <strong className="font-numeric text-on-background">
              {formatCurrency(minPrice)}
            </strong>
          </span>
          <span>
            Máx:{' '}
            <strong className="font-numeric text-on-background">
              {formatCurrency(maxPrice)}
            </strong>
          </span>
          <span>
            Atual:{' '}
            <strong className="font-numeric text-primary">
              {formatCurrency(latestPrice)}
            </strong>
          </span>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="mt-4">
      {/* Estado recolhido: 3 cartões de mês + 4º cartão clicável do mini-gráfico */}
      <div
        data-testid="fipe-history-collapsed"
        data-state={!isExpanded ? 'open' : 'closed'}
        aria-hidden={isExpanded}
        className={`fipe-chart-slot fipe-chart-slot--collapsed ${!isExpanded ? 'fipe-chart-slot--active' : ''}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="grid grid-cols-2 gap-2 p-0.5 sm:grid-cols-4">
            {compactMonthPoints.map((point) => {
              const heightPercent =
                maxPrice === minPrice
                  ? 65
                  : Math.round(35 + ((point.price_brl - minPrice) / barSpread) * 65);
              return (
                <div
                  key={point.month}
                  className="flex flex-col justify-between rounded border border-outline-variant/80 bg-surface-bright p-2.5"
                >
                  <div className="flex h-7 items-end">
                    <div
                      className="w-full rounded-sm bg-primary/25"
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <div className="mt-1.5">
                    <p className="font-numeric whitespace-nowrap text-xs font-semibold text-on-background">
                      {formatCurrency(point.price_brl)}
                    </p>
                    <p className="truncate text-[11px] font-medium text-surface-on-variant">
                      {getShortMonthLabel(point.month)}
                    </p>
                  </div>
                </div>
              );
            })}

            {/* 4º retângulo clicável com tendência no título e mini gráfico em linha */}
            <button
              type="button"
              tabIndex={isExpanded ? -1 : 0}
              onClick={() => setIsExpanded(true)}
              aria-expanded={isExpanded}
              aria-label={`Expandir gráfico de oscilação FIPE (${formattedTrend} nos últimos meses)`}
              className="group flex flex-col justify-between rounded border border-primary/35 bg-surface-bright p-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary-95/35 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${trendTone.badgeClass}`}
                >
                  <TrendIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="font-numeric">{formattedTrend}</span>
                </span>
                <Maximize2
                  className="h-3 w-3 shrink-0 text-primary/65 transition-transform duration-200 group-hover:scale-110 group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>

              <svg
                viewBox={`0 0 ${miniW} ${miniH}`}
                className="mt-1 h-8 w-full overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={`mini-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={trendTone.fillStart} />
                    <stop offset="100%" stopColor={trendTone.fillEnd} />
                  </linearGradient>
                </defs>
                <path d={miniAreaPath} fill={`url(#mini-${gradientId})`} />
                <path
                  d={miniLinePath}
                  fill="none"
                  stroke={trendTone.stroke}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {miniCoords.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={idx === miniCoords.length - 1 ? 3 : 2}
                    fill={
                      idx === miniCoords.length - 1
                        ? trendTone.stroke
                        : 'rgb(var(--aj-surface-bright))'
                    }
                    stroke={trendTone.stroke}
                    strokeWidth="1.5"
                  />
                ))}
              </svg>

              <p className="mt-0.5 truncate text-[10px] font-semibold text-primary">
                Ver gráfico
              </p>
            </button>
          </div>
        </div>
      </div>

      {/* Estado expandido no card: largura horizontal maximizada + botão Tela Cheia + Recolher */}
      <div
        data-testid="fipe-history-expanded"
        data-state={isExpanded ? 'open' : 'closed'}
        aria-hidden={!isExpanded}
        className={`fipe-chart-slot ${isExpanded ? 'fipe-chart-slot--active' : ''}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="p-0.5">
            <div
              ref={expandedPanelRef}
              className="rounded-md border border-primary/35 bg-surface-bright px-2 py-2.5 shadow-sm sm:px-3 sm:py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${trendTone.badgeClass}`}
                >
                  <TrendIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-numeric">{formattedTrend}</span>
                  <span>nos últimos {orderedPoints.length} meses</span>
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    tabIndex={isExpanded ? 0 : -1}
                    onClick={() => setIsFullscreen(true)}
                    aria-label="Abrir gráfico FIPE em tela cheia"
                    title="Abrir em tela cheia"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-low text-primary/80 transition-all hover:border-primary hover:bg-primary-95/60 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    tabIndex={isExpanded ? 0 : -1}
                    onClick={() => setIsExpanded(false)}
                    aria-label="Recolher gráfico de oscilação FIPE"
                    title="Recolher gráfico"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-low text-primary/80 transition-all hover:border-primary hover:bg-primary-95/60 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-2 w-full">
                <svg
                  role="img"
                  aria-label={chartAriaLabel}
                  viewBox={`0 0 ${inlineW} ${inlineH}`}
                  className="h-auto w-full overflow-visible"
                >
                  <defs>
                    <linearGradient id={`full-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={trendTone.fillStart} />
                      <stop offset="100%" stopColor={trendTone.fillEnd} />
                    </linearGradient>
                  </defs>

                  {[0, 0.5, 1].map((step) => {
                    const y = inlinePadTop + step * inlineGeo.plotH;
                    return (
                      <line
                        key={step}
                        x1={inlinePadLeft - 14}
                        x2={inlineW - inlinePadRight + 14}
                        y1={y}
                        y2={y}
                        stroke="rgb(var(--aj-outline-variant))"
                        strokeWidth="1"
                        strokeDasharray={step === 1 ? undefined : '3 4'}
                        opacity="0.7"
                      />
                    );
                  })}

                  <path d={inlineGeo.areaPath} fill={`url(#full-${gradientId})`} />
                  <path
                    d={inlineGeo.linePath}
                    fill="none"
                    stroke={trendTone.stroke}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {inlineGeo.coords.map((item) => (
                    <g key={item.point.month}>
                      {item.isLatest && (
                        <circle
                          cx={item.x}
                          cy={item.y}
                          r="8"
                          fill={trendTone.stroke}
                          opacity="0.14"
                        />
                      )}
                      <circle
                        cx={item.x}
                        cy={item.y}
                        r={item.isLatest ? 4.5 : 3.5}
                        fill={item.isLatest ? trendTone.stroke : 'rgb(var(--aj-surface-bright))'}
                        stroke={trendTone.stroke}
                        strokeWidth="2"
                      />
                      <text
                        x={item.x}
                        y={item.y - 13}
                        textAnchor="middle"
                        fontSize={inlineValueFontSize}
                        fontWeight={item.isLatest ? '700' : '600'}
                        fill={
                          item.isLatest
                            ? 'rgb(var(--aj-on-background))'
                            : 'rgb(var(--aj-surface-on-variant))'
                        }
                        stroke="rgb(var(--aj-surface-bright))"
                        strokeWidth="4"
                        strokeLinejoin="round"
                        style={{
                          fontFamily: '"Source Code Pro", ui-monospace, monospace',
                          paintOrder: 'stroke',
                        }}
                      >
                        {formatCurrency(item.point.price_brl)}
                      </text>
                      <text
                        x={item.x}
                        y={inlineH - 8}
                        textAnchor="middle"
                        fontSize={inlineMonthFontSize}
                        fontWeight={item.isLatest ? '600' : '500'}
                        fill="rgb(var(--aj-outline))"
                      >
                        {item.shortMonth}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {fullscreenModal && typeof document !== 'undefined'
        ? createPortal(fullscreenModal, document.body)
        : fullscreenModal}
    </div>
  );
}
