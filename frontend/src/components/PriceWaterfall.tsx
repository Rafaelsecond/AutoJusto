import {
  BookOpen,
  FileCheck2,
  Gauge,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import type { FairPriceRange, WaterfallItem } from '../types/api';
import { formatCurrency, formatPercent, formatSignedCurrency } from '../utils/format';

interface PriceWaterfallProps {
  items: WaterfallItem[];
  fairPrice: FairPriceRange;
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'base':
      return BookOpen;
    case 'mileage':
      return Gauge;
    case 'condition':
      return Wrench;
    case 'history':
      return FileCheck2;
    case 'inspection':
      return ShieldCheck;
    case 'regional':
      return MapPin;
    default:
      return SlidersHorizontal;
  }
}

export function PriceWaterfall({ items, fairPrice }: PriceWaterfallProps) {
  return (
    <section
      aria-label="Composição transparente do preço"
      className="rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-6"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
          Conta aberta e transparente na hora
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-on-background">
          Cada ajuste explicado passo a passo
        </h2>
      </div>

      <ol className="mt-5 divide-y divide-outline-variant/80">
        {items.map((item) => {
          const Icon = getCategoryIcon(item.category);
          const isBase = item.category === 'base' || item.code === 'FIPE_BASE';
          const isPositive = !isBase && item.impact_brl > 0;
          const isNegative = !isBase && item.impact_brl < 0;

          const valueColor = isBase
            ? 'text-on-background'
            : isPositive
              ? 'text-success'
              : isNegative
                ? 'text-error'
                : 'text-surface-on-variant';

          return (
            <li
              key={`${item.code}-${item.label}`}
              className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-low text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-on-background">{item.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-surface-on-variant">
                    {item.explanation}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-baseline justify-between gap-3 pl-12 sm:flex-col sm:items-end sm:pl-0">
                <span className={`font-numeric text-sm font-semibold ${valueColor}`}>
                  {isBase
                    ? formatCurrency(item.impact_brl)
                    : formatSignedCurrency(item.impact_brl)}
                </span>
                {!isBase && (
                  <span className={`font-numeric text-xs font-medium ${valueColor}`}>
                    {formatPercent(item.impact_percent)}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/30 bg-primary-95/60 px-4 py-3.5">
        <div>
          <p className="text-sm font-semibold text-primary-on-container">
            Valor ideal estimado final
          </p>
          <p className="text-xs text-primary-on-container/80">
            Arredondado para facilitar a conversa na negociação
          </p>
        </div>
        <p className="font-numeric text-xl font-semibold text-primary-on-container">
          {formatCurrency(fairPrice.ideal_brl)}
        </p>
      </div>
    </section>
  );
}
