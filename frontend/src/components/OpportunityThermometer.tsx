import {
  AlertOctagon,
  AlertTriangle,
  BadgeCheck,
  Sparkles,
  TrendingUp,
  Info,
} from 'lucide-react';
import type { FairPriceRange, OpportunityAnalysis, OpportunityVerdict } from '../types/api';
import { formatCurrency, formatPercent, formatSignedCurrency, VERDICT_LABELS } from '../utils/format';

interface OpportunityThermometerProps {
  opportunity: OpportunityAnalysis | null;
  fairPrice: FairPriceRange;
}

const VERDICT_CONFIG: Record<
  OpportunityVerdict,
  {
    label: string;
    shortLabel: string;
    badgeClasses: string;
    dotColor: string;
    Icon: typeof BadgeCheck;
  }
> = {
  suspeito_muito_abaixo: {
    label: VERDICT_LABELS.suspeito_muito_abaixo,
    shortLabel: 'Suspeito',
    badgeClasses: 'border-suspicious/30 bg-suspicious-container text-suspicious-on-container',
    dotColor: 'bg-suspicious',
    Icon: AlertOctagon,
  },
  excelente_oportunidade: {
    label: VERDICT_LABELS.excelente_oportunidade,
    shortLabel: 'Excelente',
    badgeClasses: 'border-great-deal/30 bg-great-deal-container text-great-deal-on-container',
    dotColor: 'bg-great-deal',
    Icon: Sparkles,
  },
  preco_justo: {
    label: VERDICT_LABELS.preco_justo,
    shortLabel: 'Justo',
    badgeClasses: 'border-success/30 bg-success-container text-success-on-container',
    dotColor: 'bg-success',
    Icon: BadgeCheck,
  },
  acima_do_mercado: {
    label: VERDICT_LABELS.acima_do_mercado,
    shortLabel: 'Acima',
    badgeClasses: 'border-warning/30 bg-warning-container text-warning-on-container',
    dotColor: 'bg-warning',
    Icon: TrendingUp,
  },
  caro: {
    label: VERDICT_LABELS.caro,
    shortLabel: 'Caro',
    badgeClasses: 'border-error/30 bg-error-container text-error-on-container',
    dotColor: 'bg-error',
    Icon: AlertTriangle,
  },
};

const BANDS: Array<{
  verdict: OpportunityVerdict;
  label: string;
  barClass: string;
}> = [
  { verdict: 'suspeito_muito_abaixo', label: 'Suspeito', barClass: 'bg-suspicious' },
  { verdict: 'excelente_oportunidade', label: 'Excelente', barClass: 'bg-great-deal' },
  { verdict: 'preco_justo', label: 'Justo', barClass: 'bg-success' },
  { verdict: 'acima_do_mercado', label: 'Acima', barClass: 'bg-warning' },
  { verdict: 'caro', label: 'Caro', barClass: 'bg-error' },
];

/**
 * Converte o desvio percentual frente ao valor ideal em uma posição visual (9% a 91%)
 * alinhada às 5 faixas iguais da barra de oportunidade, com clamp para não vazar nas bordas em 360px.
 */
function calculateMarkerPosition(opportunity: OpportunityAnalysis): number {
  const delta = opportunity.delta_vs_ideal_percent;
  let rawPosition: number;

  if (opportunity.verdict === 'suspeito_muito_abaixo') {
    const ratio = Math.max(0, Math.min(1, (delta + 40) / 18));
    rawPosition = 9 + ratio * 9;
  } else if (opportunity.verdict === 'excelente_oportunidade') {
    const ratio = Math.max(0, Math.min(1, (delta + 22) / 17));
    rawPosition = 22 + ratio * 16;
  } else if (opportunity.verdict === 'preco_justo') {
    const ratio = Math.max(0, Math.min(1, (delta + 5) / 9));
    rawPosition = 42 + ratio * 16;
  } else if (opportunity.verdict === 'acima_do_mercado') {
    const ratio = Math.max(0, Math.min(1, (delta - 4) / 8));
    rawPosition = 62 + ratio * 16;
  } else {
    const ratio = Math.max(0, Math.min(1, (delta - 12) / 18));
    rawPosition = 82 + ratio * 9;
  }

  return Math.max(9, Math.min(91, rawPosition));
}

export function OpportunityThermometer({ opportunity, fairPrice }: OpportunityThermometerProps) {
  if (!opportunity) {
    return (
      <section
        aria-label="Termômetro de oportunidade"
        className="rounded-lg border border-outline-variant bg-surface-bright p-5"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-95 text-primary">
            <Info className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-on-background">
              Termômetro de Oportunidade
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-surface-on-variant">
              Você ainda não informou o preço pedido do anúncio. Use nossa{' '}
              <strong>Faixa Justa</strong> ({formatCurrency(fairPrice.min_brl)} a{' '}
              {formatCurrency(fairPrice.max_brl)}) como referência para avaliar ofertas e negociar
              com segurança.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const config = VERDICT_CONFIG[opportunity.verdict];
  const VerdictIcon = config.Icon;
  const markerLeft = calculateMarkerPosition(opportunity);
  const displayLabel = opportunity.label || config.label;

  return (
    <section
      aria-label="Termômetro de oportunidade"
      className="rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
            Termômetro de oportunidade
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <span
              data-testid="verdict-badge"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold ${config.badgeClasses}`}
            >
              <VerdictIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{displayLabel}</span>
            </span>

            <span className="font-numeric text-sm font-semibold text-on-background">
              {formatSignedCurrency(opportunity.delta_vs_ideal_brl)} (
              {formatPercent(opportunity.delta_vs_ideal_percent)})
            </span>
          </div>
        </div>

        <div className="rounded-md border border-outline-variant bg-surface-low px-3.5 py-2 text-left sm:text-right">
          <p className="text-xs text-surface-on-variant">Preço pedido</p>
          <p className="font-numeric text-lg font-semibold text-on-background">
            {formatCurrency(opportunity.asking_price_brl)}
          </p>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-surface-on-variant">{opportunity.summary}</p>

      {/* Barra acessível de 5 faixas com marcador posicionado */}
      <div className="mt-6">
        <div
          className="relative pt-6"
          role="meter"
          aria-label={`Classificação do preço pedido: ${displayLabel}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(markerLeft)}
          aria-valuetext={`${displayLabel} (${formatCurrency(opportunity.asking_price_brl)})`}
        >
          {/* Marcador */}
          <div
            className="absolute top-0 z-10 -translate-x-1/2"
            style={{ left: `${markerLeft}%` }}
          >
            <div className="flex flex-col items-center">
              <span className="whitespace-nowrap rounded bg-inverse-surface px-2 py-0.5 text-[11px] font-semibold text-inverse-on-surface">
                Pedido
              </span>
              <span
                className="mt-0.5 h-2.5 w-2.5 rotate-45 bg-inverse-surface"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="grid h-3.5 grid-cols-5 gap-1 overflow-hidden rounded-full bg-surface-container p-0.5">
            {BANDS.map((band) => {
              const isActive = band.verdict === opportunity.verdict;
              return (
                <div
                  key={band.verdict}
                  className={`h-full rounded-full ${band.barClass} ${
                    isActive ? 'opacity-100 ring-2 ring-on-background/25' : 'opacity-35'
                  }`}
                  title={band.label}
                />
              );
            })}
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-5 gap-1 text-center text-[11px] sm:text-xs">
          {BANDS.map((band) => {
            const isActive = band.verdict === opportunity.verdict;
            return (
              <span
                key={band.verdict}
                className={`truncate ${
                  isActive ? 'font-semibold text-on-background' : 'text-surface-on-variant'
                }`}
              >
                {band.label}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
