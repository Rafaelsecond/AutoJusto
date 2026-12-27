import { ArrowDownRight, ArrowUpRight, Minus, Handshake, Clock } from 'lucide-react';
import type { EvaluationResponse } from '../types/api';
import { formatCurrency, formatPercent } from '../utils/format';

interface FairPriceRangeCardProps {
  evaluation: EvaluationResponse;
}

export function FairPriceRangeCard({ evaluation }: FairPriceRangeCardProps) {
  const { fair_price, fipe, opportunity } = evaluation;
  const isMotorcycle = (evaluation.vehicle.vehicle_type ?? 'cars') === 'motorcycles';
  const vehicleNoun = isMotorcycle ? 'esta moto' : 'este carro';
  const trend = fipe.trend_percent;

  const negotiationTip = (() => {
    if (!opportunity) {
      return `Comece a negociação perto de ${formatCurrency(fair_price.min_brl)} e evite passar do teto de ${formatCurrency(fair_price.max_brl)}.`;
    }
    if (opportunity.verdict === 'suspeito_muito_abaixo') {
      return 'Preço muito abaixo do esperado: antes de dar sinal, faça laudo cautelar completo e cheque gravame/sinistro.';
    }
    if (opportunity.verdict === 'excelente_oportunidade') {
      return `Ótima margem! Se a vistoria presencial confirmar tudo em dia, vale tentar fechar entre ${formatCurrency(Math.min(opportunity.asking_price_brl, fair_price.min_brl))} e ${formatCurrency(opportunity.asking_price_brl)}.`;
    }
    if (opportunity.verdict === 'preco_justo') {
      return `O valor está alinhado ao perfil ${isMotorcycle ? 'da moto' : 'do veículo'}. Usar pequenos gastos (${isMotorcycle ? 'pneus, kit relação ou transferência' : 'pneus, revisão ou transferência'}) pode ajudar a puxar para perto de ${formatCurrency(fair_price.min_brl)}.`;
    }
    return `Há espaço para negociar: tente levar a conversa para a casa de ${formatCurrency(fair_price.ideal_brl)} mostrando os ajustes de quilometragem e histórico.`;
  })();

  const historyPrices = fipe.history.map((point) => point.price_brl);
  const minHist = historyPrices.length > 0 ? Math.min(...historyPrices) : 0;
  const maxHist = historyPrices.length > 0 ? Math.max(...historyPrices) : 0;
  const histSpread = Math.max(1, maxHist - minHist);

  return (
    <section
      aria-label="Faixa justa estimada"
      className="rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
            Faixa justa estimada
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-on-background">
            Quanto vale pagar neste perfil
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fipe.stale && (
            <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning-container px-2.5 py-1 text-xs font-medium text-warning-on-container">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Referência em cache
            </span>
          )}
          <span className="rounded-full bg-surface-container px-2.5 py-1 text-xs font-medium text-surface-on-variant">
            Motor {fair_price.engine_version}
          </span>
        </div>
      </div>

      {/* 3 blocos: Mínimo / Ideal / Teto */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
        <div className="min-w-0 rounded-md border border-outline-variant bg-surface-low p-4">
          <p className="text-xs font-medium text-surface-on-variant">Mínimo justo</p>
          <p className="font-numeric mt-1 whitespace-nowrap text-lg font-semibold text-on-background xl:text-xl">
            {formatCurrency(fair_price.min_brl)}
          </p>
          <p className="mt-1 text-xs text-surface-on-variant">Alvo bom para contraproposta</p>
        </div>

        <div className="min-w-0 rounded-md border-2 border-primary bg-primary-95/60 p-4">
          <p className="text-xs font-semibold text-primary-on-container">Valor ideal estimado</p>
          <p className="font-numeric mt-1 whitespace-nowrap text-xl font-semibold text-primary-on-container xl:text-2xl">
            {formatCurrency(fair_price.ideal_brl)}
          </p>
          <p className="mt-1 text-xs text-primary-on-container/85">
            Ponto de equilíbrio para {vehicleNoun}
          </p>
        </div>

        <div className="min-w-0 rounded-md border border-outline-variant bg-surface-low p-4">
          <p className="text-xs font-medium text-surface-on-variant">Teto recomendado</p>
          <p className="font-numeric mt-1 whitespace-nowrap text-lg font-semibold text-on-background xl:text-xl">
            {formatCurrency(fair_price.max_brl)}
          </p>
          <p className="mt-1 text-xs text-surface-on-variant">Acima disso, negocie ou compare</p>
        </div>
      </div>

      {/* Referência FIPE + Tendência histórica */}
      <div className="mt-5 rounded-md border border-outline-variant bg-surface-low p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-surface-on-variant">
              Tabela FIPE oficial ({evaluation.vehicle.reference_month})
            </p>
            <p className="font-numeric mt-0.5 text-lg font-semibold text-on-background">
              {formatCurrency(fipe.price_brl)}
            </p>
          </div>

          {trend !== null && (
            <div
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                trend > 0.2
                  ? 'bg-warning-container text-warning-on-container'
                  : trend < -0.2
                    ? 'bg-great-deal-container text-great-deal-on-container'
                    : 'bg-surface-container text-surface-on-variant'
              }`}
            >
              {trend > 0.2 ? (
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : trend < -0.2 ? (
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="font-numeric">{formatPercent(trend)}</span>
              <span>nos últimos meses</span>
            </div>
          )}
        </div>

        {fipe.history.length > 1 && (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {fipe.history.slice(-4).map((point) => {
                const heightPercent =
                  maxHist === minHist
                    ? 65
                    : Math.round(35 + ((point.price_brl - minHist) / histSpread) * 65);
                return (
                  <div
                    key={point.month}
                    className="rounded border border-outline-variant/80 bg-surface-bright p-2.5"
                  >
                    <div className="flex h-7 items-end">
                      <div
                        className="w-full rounded-sm bg-primary/25"
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                    <p className="font-numeric mt-1.5 text-xs font-semibold text-on-background">
                      {formatCurrency(point.price_brl)}
                    </p>
                    <p className="truncate text-[11px] capitalize text-surface-on-variant">
                      {point.month}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Dica prática de negociação */}
      <div className="mt-4 flex items-start gap-2.5 rounded-md border border-primary/20 bg-primary-95/50 p-3.5 text-sm text-primary-on-container">
        <Handshake className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Dica de negociação:</strong> {negotiationTip}
        </p>
      </div>
    </section>
  );
}
