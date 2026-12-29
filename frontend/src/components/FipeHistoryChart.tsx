import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import { ArrowDownRight, ArrowUpRight, Maximize2, Minimize2, Minus } from 'lucide-react';
import type { FipeHistoryPoint } from '../types/api';
import { formatCurrency, formatPercent } from '../utils/format';

interface FipeHistoryChartProps {
  history: FipeHistoryPoint[];
  trendPercent: number | null;
  /** Limita o fechamento por clique fora do gráfico a este contêiner (ex.: card Faixa justa). */
  dismissBoundaryRef?: RefObject<HTMLElement | null>;
}

const PT_MONTHS: Record<string, { num: number; short: string }> = {
  janeiro: { num: 1, short: 'Jan' },
  fevereiro: { num: 2, short: 'Fev' },
  marco: { num: 3, short: 'Mar' },
  março: { num: 3, short: 'Mar' },
  abril: { num: 4, short: 'Abr' },
  maio: { num: 5, short: 'Mai' },
  junho: { num: 6, short: 'Jun' },
  julho: { num: 7, short: 'Jul' },
  agosto: { num: 8, short: 'Ago' },
  setembro: { num: 9, short: 'Set' },
  outubro: { num: 10, short: 'Out' },
  novembro: { num: 11, short: 'Nov' },
  dezembro: { num: 12, short: 'Dez' },
};

function parseMonthInfo(label: string): { sortKey: number; shortLabel: string } | null {
  const match = label.trim().toLowerCase().match(/([a-zç]+)\s+de\s+(\d{4})/);
  if (!match) return null;
  const info = PT_MONTHS[match[1]];
  if (!info) return null;
  const year = Number(match[2]);
  return {
    sortKey: year * 100 + info.num,
    shortLabel: `${info.short}/${String(year).slice(-2)}`,
  };
}

function sortHistoryChronologically(points: FipeHistoryPoint[]): FipeHistoryPoint[] {
  return [...points]
    .map((point, index) => ({
      point,
      index,
      parsed: parseMonthInfo(point.month),
    }))
    .sort((a, b) => {
      if (a.parsed && b.parsed) return a.parsed.sortKey - b.parsed.sortKey;
      return a.index - b.index;
    })
    .map((entry) => entry.point);
}

function getShortMonthLabel(label: string): string {
  const parsed = parseMonthInfo(label);
  if (parsed) return parsed.shortLabel;
  return label.slice(0, 8);
}

function computeSeriesTrend(points: FipeHistoryPoint[], fallback: number | null): number | null {
  if (points.length >= 2 && points[0].price_brl > 0) {
    const first = points[0].price_brl;
    const last = points[points.length - 1].price_brl;
    return Math.round(((last - first) / first) * 1000) / 10;
  }
  return fallback;
}

/**
 * Histórico FIPE interativo com 4 cartões no estado recolhido (meses + mini-gráfico clicável).
 * Ao clicar no cartão do gráfico, a grade recolhe suavemente enquanto o gráfico de linha em SVG
 * expande na largura principal com esmaecimento simétrico (380ms). Clicar fora do gráfico
 * (ou em Recolher / Esc) executa a animação inversa com o mesmo tempo e suavidade.
 */
export function FipeHistoryChart({
  history,
  trendPercent,
  dismissBoundaryRef,
}: FipeHistoryChartProps) {
  const [isExpanded, setIsExpanded] = useState(false);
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

  useEffect(() => {
    if (!isExpanded) return;

    const boundaryEl = dismissBoundaryRef?.current ?? null;
    const listenTarget: EventTarget = boundaryEl ?? document;

    // Usa "click" (não pointerdown) para que arrastar/rolar a página para enquadrar
    // um print no celular não feche o gráfico acidentalmente.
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
  }, [isExpanded, dismissBoundaryRef]);

  if (orderedPoints.length < 2) return null;

  const prices = orderedPoints.map((p) => p.price_brl);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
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

  // Coordenadas para o mini sparkline (cartão recolhido)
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

  // Coordenadas para o gráfico expandido em SVG puro (responsivo via viewBox)
  const fullW = 460;
  const fullH = 148;
  const padLeft = 54;
  const padRight = 54;
  const padTop = 30;
  const padBottom = 30;
  const plotW = fullW - padLeft - padRight;
  const plotH = fullH - padTop - padBottom;

  // Escala vertical equilibrada (respiro mínimo de ~1,5% da média para oscilações pequenas não parecerem abismos)
  const avgPrice = prices.reduce((acc, v) => acc + v, 0) / prices.length;
  const visualMinSpan = Math.max(spread * 1.45, avgPrice * 0.015, 100);
  const midPrice = (minPrice + maxPrice) / 2;
  const domainMin = midPrice - visualMinSpan / 2;
  const domainMax = midPrice + visualMinSpan / 2;

  const fullCoords = orderedPoints.map((point, idx) => {
    const x =
      padLeft + (idx / Math.max(1, orderedPoints.length - 1)) * plotW;
    const normY = (point.price_brl - domainMin) / Math.max(1, domainMax - domainMin);
    const y = padTop + (1 - normY) * plotH;
    return {
      x,
      y,
      point,
      shortMonth: getShortMonthLabel(point.month),
      isLatest: idx === orderedPoints.length - 1,
    };
  });

  const fullLinePath = fullCoords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const baselineY = padTop + plotH + 4;
  const fullAreaPath = `${fullLinePath} L ${fullCoords[fullCoords.length - 1].x.toFixed(1)} ${baselineY} L ${fullCoords[0].x.toFixed(1)} ${baselineY} Z`;

  const chartAriaLabel = `Oscilação da Tabela FIPE nos últimos ${orderedPoints.length} meses: ${orderedPoints
    .map((p) => `${p.month} ${formatCurrency(p.price_brl)}`)
    .join(', ')}. Variação total de ${formattedTrend}.`;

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

      {/* Estado expandido: apenas o gráfico em linha em largura principal (sem cartões redundantes) */}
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
              className="rounded-md border border-primary/35 bg-surface-bright p-3.5 shadow-sm"
            >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${trendTone.badgeClass}`}
                >
                  <TrendIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-numeric">{formattedTrend}</span>
                  <span>nos últimos {orderedPoints.length} meses</span>
                </span>
              </div>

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

            <div className="mt-2 w-full">
              <svg
                role="img"
                aria-label={chartAriaLabel}
                viewBox={`0 0 ${fullW} ${fullH}`}
                className="h-auto w-full overflow-visible"
              >
                <defs>
                  <linearGradient id={`full-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={trendTone.fillStart} />
                    <stop offset="100%" stopColor={trendTone.fillEnd} />
                  </linearGradient>
                </defs>

                {/* Linhas guias horizontais sutis */}
                {[0, 0.5, 1].map((step) => {
                  const y = padTop + step * plotH;
                  return (
                    <line
                      key={step}
                      x1={padLeft - 14}
                      x2={fullW - padRight + 14}
                      y1={y}
                      y2={y}
                      stroke="rgb(var(--aj-outline-variant))"
                      strokeWidth="1"
                      strokeDasharray={step === 1 ? undefined : '3 4'}
                      opacity="0.7"
                    />
                  );
                })}

                {/* Área em degradê + linha da evolução FIPE */}
                <path d={fullAreaPath} fill={`url(#full-${gradientId})`} />
                <path
                  d={fullLinePath}
                  fill="none"
                  stroke={trendTone.stroke}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Pontos com valores R$ acima e meses abreviados abaixo */}
                {fullCoords.map((item) => (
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
                      fontSize="11.5"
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
                      y={fullH - 8}
                      textAnchor="middle"
                      fontSize="11"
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
    </div>
  );
}
