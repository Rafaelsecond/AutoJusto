import { Award, Bike, Car, Eye, FileDown, Plus, Scale, Trash2, AlertTriangle } from 'lucide-react';
import type { EvaluationResponse, SavedComparisonItem } from '../types/api';
import { findBestOpportunityId, findLowestInitialCostsId } from '../utils/comparator';
import {
  formatCurrency,
  formatMileage,
  formatPercent,
  VERDICT_LABELS,
} from '../utils/format';
import { MAX_COMPARISON_ITEMS } from '../utils/storage';

interface ComparatorViewProps {
  items: SavedComparisonItem[];
  currentEvaluation?: EvaluationResponse | null;
  currentEvaluationInComparator?: boolean;
  onAddCurrentEvaluation?: () => void;
  onOpenEvaluation: (item: SavedComparisonItem) => void;
  onRemoveItem: (evaluationId: string) => void;
  onNewEvaluation: () => void;
  onOpenExportModal: () => void;
}

export function ComparatorView({
  items,
  currentEvaluation = null,
  currentEvaluationInComparator = false,
  onAddCurrentEvaluation,
  onOpenEvaluation,
  onRemoveItem,
  onNewEvaluation,
  onOpenExportModal,
}: ComparatorViewProps) {
  const bestOpportunityId = findBestOpportunityId(items);
  const lowestCostId = findLowestInitialCostsId(items);
  const limitReached = items.length >= MAX_COMPARISON_ITEMS;
  const hasUnaddedCurrentEvaluation = Boolean(currentEvaluation && !currentEvaluationInComparator);
  const canAddCurrentEvaluation = Boolean(
    hasUnaddedCurrentEvaluation && onAddCurrentEvaluation && !limitReached,
  );
  const currentIsMoto = (currentEvaluation?.vehicle.vehicle_type ?? 'cars') === 'motorcycles';

  return (
    <div className="panel-enter space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Comparador salvo no seu navegador ({items.length}/{MAX_COMPARISON_ITEMS})
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-on-background sm:text-4xl">
            Compare suas opções lado a lado
          </h1>
          <p className="mt-1.5 text-sm text-surface-on-variant">
            Coloque de 2 a 4 veículos frente a frente para enxergar qual oferece o melhor custo-benefício real.
          </p>
        </div>

        <div
          className={
            items.length > 0 && !limitReached
              ? 'grid w-full grid-cols-2 gap-2.5 sm:gap-3 lg:w-auto lg:min-w-[400px]'
              : 'grid w-full grid-cols-1 lg:w-auto'
          }
        >
          {items.length > 0 && (
            <button
              type="button"
              onClick={onOpenExportModal}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded border border-primary/40 bg-primary-95/70 px-2.5 py-2.5 text-center text-xs font-semibold leading-tight text-primary-on-container hover:border-primary hover:bg-primary-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-2 sm:px-4 sm:text-sm"
            >
              <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Exportar relatório</span>
            </button>
          )}

          {!limitReached && (
            <button
              type="button"
              onClick={onNewEvaluation}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded bg-primary px-2.5 py-2.5 text-center text-xs font-semibold leading-tight text-primary-on hover:bg-primary-on-container focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-2 sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Avaliar outro veículo</span>
            </button>
          )}
        </div>
      </div>

      {/* Atalho para adicionar o veículo do laudo atual sem precisar voltar de tela */}
      {hasUnaddedCurrentEvaluation && currentEvaluation && (
        <section
          aria-label="Adicionar veículo do laudo atual ao comparador"
          className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary-95/55 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-bright text-primary shadow-sm ring-1 ring-primary/20">
              {currentIsMoto ? (
                <Bike className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Car className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                Laudo atual pronto para comparar
              </p>
              <p className="truncate font-display text-lg font-semibold text-on-background">
                {currentEvaluation.vehicle.brand} {currentEvaluation.vehicle.model}{' '}
                <span className="font-numeric text-sm font-medium text-surface-on-variant">
                  ({currentEvaluation.vehicle.model_year})
                </span>
              </p>
              <p className="text-xs text-surface-on-variant">
                Valor ideal estimado:{' '}
                <strong className="font-numeric font-semibold text-primary-on-container">
                  {formatCurrency(currentEvaluation.fair_price.ideal_brl)}
                </strong>
                {limitReached && ' · Limite de 4/4 atingido — remova um veículo abaixo para incluir este.'}
              </p>
            </div>
          </div>

          {canAddCurrentEvaluation && (
            <button
              type="button"
              onClick={onAddCurrentEvaluation}
              className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-1.5 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-on hover:bg-primary-on-container focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Adicionar ao comparador</span>
            </button>
          )}
        </section>
      )}

      {/* Estado vazio / menos de 2 veículos */}
      {items.length < 2 && (
        <section className="rounded-lg border border-outline-variant bg-surface-bright p-6 text-center sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-95 text-primary">
            <Scale className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-2xl font-semibold text-on-background">
            {items.length === 0
              ? 'Seu comparador ainda está vazio'
              : 'Falta só mais 1 veículo para comparar'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-surface-on-variant">
            {canAddCurrentEvaluation
              ? 'Você já tem um laudo aberto acima — adicione-o ao comparador com um toque ou avalie outro veículo para colocar opções lado a lado.'
              : items.length === 0
                ? 'Avalie um veículo e clique em "+ Adicionar ao comparador" para começar a montar sua lista lado a lado.'
                : 'Você já salvou 1 veículo. Avalie pelo menos mais uma opção para comparar faixa justa, alertas e custos iniciais lado a lado.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onNewEvaluation}
              className="inline-flex min-h-[44px] items-center gap-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-primary-on hover:bg-primary-on-container"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{items.length === 0 ? 'Avaliar primeiro veículo' : 'Avaliar segundo veículo'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Card único salvo (quando há exatamente 1) ou Cards empilháveis em Mobile/Tablet (< lg) */}
      {items.length > 0 && (
        <div className={items.length >= 2 ? 'space-y-4 lg:hidden' : 'mx-auto max-w-xl space-y-4'}>
          {items.map((item) => {
            const { evaluation, inputSnapshot } = item;
            const isBest = item.id === bestOpportunityId;
            const isLowestCost = item.id === lowestCostId;
            const isMoto =
              (evaluation.vehicle.vehicle_type ?? inputSnapshot.vehicle_type ?? 'cars') ===
              'motorcycles';
            const criticalAlerts = evaluation.risk_alerts.filter(
              (a) => a.severity === 'critical',
            ).length;

            return (
              <article
                key={item.id}
                className={`rounded-lg border bg-surface-bright p-5 ${
                  isBest ? 'border-great-deal ring-1 ring-great-deal/25' : 'border-outline-variant'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface-low px-2.5 py-0.5 text-xs font-semibold text-surface-on-variant">
                        {isMoto ? (
                          <Bike className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        ) : (
                          <Car className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        )}
                        <span>{isMoto ? 'Moto' : 'Carro'}</span>
                      </span>
                      {isBest && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-great-deal px-2.5 py-0.5 text-xs font-semibold text-great-deal-on">
                          <Award className="h-3.5 w-3.5" aria-hidden="true" />
                          Melhor oportunidade
                        </span>
                      )}
                      {isLowestCost && (
                        <span className="inline-flex items-center rounded-full bg-primary-95 px-2.5 py-0.5 text-xs font-semibold text-primary-on-container">
                          Menor custo inicial
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-xl font-semibold text-on-background">
                      {evaluation.vehicle.brand} {evaluation.vehicle.model}
                    </h3>
                    <p className="text-xs text-surface-on-variant">
                      <span className="font-numeric">{evaluation.vehicle.model_year}</span> ·{' '}
                      {evaluation.vehicle.fuel} ·{' '}
                      <span className="font-numeric">{formatMileage(inputSnapshot.mileage_km)}</span>{' '}
                      · {inputSnapshot.uf}
                    </p>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded bg-surface-low p-3">
                    <dt className="text-xs text-surface-on-variant">Preço pedido</dt>
                    <dd className="font-numeric mt-0.5 font-semibold text-on-background">
                      {evaluation.opportunity
                        ? formatCurrency(evaluation.opportunity.asking_price_brl)
                        : 'Não informado'}
                    </dd>
                  </div>

                  <div className="rounded bg-surface-low p-3">
                    <dt className="text-xs text-surface-on-variant">Valor ideal</dt>
                    <dd className="font-numeric mt-0.5 font-semibold text-primary-on-container">
                      {formatCurrency(evaluation.fair_price.ideal_brl)}
                    </dd>
                  </div>

                  <div className="rounded bg-surface-low p-3">
                    <dt className="text-xs text-surface-on-variant">Tabela FIPE</dt>
                    <dd className="font-numeric mt-0.5 font-medium text-on-background">
                      {formatCurrency(evaluation.fipe.price_brl)}
                    </dd>
                  </div>

                  <div className="rounded bg-surface-low p-3">
                    <dt className="text-xs text-surface-on-variant">Custos iniciais</dt>
                    <dd className="font-numeric mt-0.5 font-medium text-on-background">
                      {formatCurrency(evaluation.initial_costs.total_estimated_brl)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-on-background">
                    Veredito:{' '}
                    {evaluation.opportunity
                      ? `${evaluation.opportunity.label || VERDICT_LABELS[evaluation.opportunity.verdict]} (${formatPercent(evaluation.opportunity.delta_vs_ideal_percent)})`
                      : 'Sem preço pedido'}
                  </span>
                  {criticalAlerts > 0 && (
                    <span className="inline-flex items-center gap-1 font-semibold text-error">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {criticalAlerts} alerta(s) crítico(s)
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-outline-variant pt-4">
                  <button
                    type="button"
                    onClick={() => onOpenEvaluation(item)}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded bg-primary px-3 py-2 text-xs font-semibold text-primary-on hover:bg-primary-on-container"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Abrir laudo
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold text-error hover:bg-error-container"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Remover
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Tabela Comparativa Limpa no Desktop (lg+) quando há 2 a 4 veículos */}
      {items.length >= 2 && (
        <div className="hidden overflow-x-auto rounded-lg border border-outline-variant bg-surface-bright lg:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-low align-top">
                <th className="w-48 px-4 py-4 text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
                  Critério
                </th>
                {items.map((item) => {
                  const isBest = item.id === bestOpportunityId;
                  const isLowestCost = item.id === lowestCostId;
                  const isMoto =
                    (item.evaluation.vehicle.vehicle_type ??
                      item.inputSnapshot.vehicle_type ??
                      'cars') === 'motorcycles';
                  return (
                    <th key={item.id} className="min-w-[210px] px-4 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface-bright px-2.5 py-0.5 text-xs font-semibold text-surface-on-variant">
                          {isMoto ? (
                            <Bike className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          ) : (
                            <Car className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          )}
                          <span>{isMoto ? 'Moto' : 'Carro'}</span>
                        </span>
                        {isBest && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-great-deal px-2.5 py-0.5 text-xs font-semibold text-great-deal-on">
                            <Award className="h-3.5 w-3.5" aria-hidden="true" />
                            Melhor oportunidade
                          </span>
                        )}
                        {isLowestCost && (
                          <span className="inline-flex items-center rounded-full bg-primary-95 px-2.5 py-0.5 text-xs font-semibold text-primary-on-container">
                            Menor custo inicial
                          </span>
                        )}
                      </div>
                      <p className="mt-2 font-display text-lg font-semibold leading-snug text-on-background">
                        {item.evaluation.vehicle.brand} {item.evaluation.vehicle.model}
                      </p>
                      <p className="mt-0.5 text-xs font-normal text-surface-on-variant">
                        <span className="font-numeric">{item.evaluation.vehicle.model_year}</span> ·{' '}
                        {item.evaluation.vehicle.fuel} · {item.inputSnapshot.uf}
                      </p>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/80">
              <tr>
                <th className="px-4 py-3.5 font-medium text-surface-on-variant">Veredito</th>
                {items.map((item) => (
                  <td key={item.id} className="px-4 py-3.5 font-semibold text-on-background">
                    {item.evaluation.opportunity ? (
                      <div>
                        <p>
                          {item.evaluation.opportunity.label ||
                            VERDICT_LABELS[item.evaluation.opportunity.verdict]}
                        </p>
                        <p className="font-numeric text-xs font-medium text-surface-on-variant">
                          {formatPercent(item.evaluation.opportunity.delta_vs_ideal_percent)} vs.
                          ideal
                        </p>
                      </div>
                    ) : (
                      <span className="text-surface-on-variant">Sem preço pedido</span>
                    )}
                  </td>
                ))}
              </tr>

              <tr>
                <th className="px-4 py-3.5 font-medium text-surface-on-variant">Preço pedido</th>
                {items.map((item) => (
                  <td key={item.id} className="font-numeric px-4 py-3.5 font-semibold text-on-background">
                    {item.evaluation.opportunity
                      ? formatCurrency(item.evaluation.opportunity.asking_price_brl)
                      : '—'}
                  </td>
                ))}
              </tr>

              <tr className="bg-primary-95/30">
                <th className="px-4 py-3.5 font-semibold text-primary-on-container">
                  Valor ideal estimado
                </th>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="font-numeric px-4 py-3.5 text-base font-semibold text-primary-on-container"
                  >
                    {formatCurrency(item.evaluation.fair_price.ideal_brl)}
                  </td>
                ))}
              </tr>

              <tr>
                <th className="px-4 py-3.5 font-medium text-surface-on-variant">Faixa justa</th>
                {items.map((item) => (
                  <td key={item.id} className="font-numeric px-4 py-3.5 text-xs text-on-background">
                    {formatCurrency(item.evaluation.fair_price.min_brl)} –{' '}
                    {formatCurrency(item.evaluation.fair_price.max_brl)}
                  </td>
                ))}
              </tr>

              <tr>
                <th className="px-4 py-3.5 font-medium text-surface-on-variant">Tabela FIPE</th>
                {items.map((item) => (
                  <td key={item.id} className="font-numeric px-4 py-3.5 text-on-background">
                    {formatCurrency(item.evaluation.fipe.price_brl)}
                  </td>
                ))}
              </tr>

              <tr>
                <th className="px-4 py-3.5 font-medium text-surface-on-variant">Quilometragem</th>
                {items.map((item) => (
                  <td key={item.id} className="font-numeric px-4 py-3.5 text-on-background">
                    {formatMileage(item.inputSnapshot.mileage_km)}
                  </td>
                ))}
              </tr>

              <tr>
                <th className="px-4 py-3.5 font-medium text-surface-on-variant">
                  Custos iniciais ({items[0]?.inputSnapshot.uf ? 'UF' : ''})
                </th>
                {items.map((item) => (
                  <td key={item.id} className="font-numeric px-4 py-3.5 text-on-background">
                    {formatCurrency(item.evaluation.initial_costs.total_estimated_brl)}
                  </td>
                ))}
              </tr>

              <tr>
                <th className="px-4 py-3.5 font-medium text-surface-on-variant">Alertas de risco</th>
                {items.map((item) => {
                  const count = item.evaluation.risk_alerts.length;
                  const critical = item.evaluation.risk_alerts.filter(
                    (a) => a.severity === 'critical',
                  ).length;
                  return (
                    <td key={item.id} className="px-4 py-3.5 text-xs">
                      {count === 0 ? (
                        <span className="font-medium text-success">Nenhum alerta</span>
                      ) : (
                        <span className={critical > 0 ? 'font-semibold text-error' : 'text-warning'}>
                          {count} {count === 1 ? 'alerta' : 'alertas'}
                          {critical > 0 ? ` (${critical} crítico)` : ''}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>

              <tr>
                <th className="px-4 py-4 font-medium text-surface-on-variant">Ações</th>
                {items.map((item) => (
                  <td key={item.id} className="px-4 py-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenEvaluation(item)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-on hover:bg-primary-on-container"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Ver laudo
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded border border-outline-variant bg-surface-low px-2.5 py-1.5 text-xs font-semibold text-error hover:bg-error-container"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remover
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
