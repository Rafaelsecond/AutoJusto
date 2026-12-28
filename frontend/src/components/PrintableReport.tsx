import {
  getChecklistItemsForVehicle,
  getChronicItemId,
  getTotalChecklistCount,
  getValidChecklistIds,
  sortChronicIssues,
} from '../data/checklistItems';
import type { ChronicSeverity, SavedComparisonItem } from '../types/api';
import type { PrintReportJob, ReportVehicleEntry } from '../types/budget';
import { findBestOpportunityId, findLowestInitialCostsId } from '../utils/comparator';
import {
  formatCurrency,
  formatMileage,
  formatPercent,
  formatSignedCurrency,
  UF_NAMES,
  VERDICT_LABELS,
} from '../utils/format';
import { estimateAnnualInsuranceRange } from '../utils/insuranceEstimate';
import { isSafeMarketUrl, isSafeVisualReferenceUrl } from '../utils/marketLinks';

interface PrintableReportProps {
  job: PrintReportJob | null;
}

const CHRONIC_SEVERITY_LABEL: Record<ChronicSeverity, string> = {
  alta: 'Severidade alta',
  media: 'Severidade média',
  baixa: 'Severidade baixa',
};

function formatIssuedDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toComparisonShape(entry: ReportVehicleEntry): SavedComparisonItem {
  return {
    id: entry.id,
    savedAt: '',
    inputSnapshot: entry.inputSnapshot,
    evaluation: entry.evaluation,
    dossier: entry.dossier,
  };
}

function PrintCheckbox({ checked, accent = false }: { checked: boolean; accent?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-[2px] inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border text-[9px] font-bold leading-none ${
        checked
          ? 'border-primary bg-primary text-white'
          : accent
            ? 'border-primary/70 bg-white text-transparent'
            : 'border-on-background/45 bg-white text-transparent'
      }`}
    >
      ✓
    </span>
  );
}

function VehicleReportSheet({
  entry,
  issuedAt,
  breakBefore = false,
}: {
  entry: ReportVehicleEntry;
  issuedAt: string;
  breakBefore?: boolean;
}) {
  const { evaluation, dossier, inputSnapshot, nickname, checkedChecklistIds } = entry;
  const { vehicle, fipe, fair_price, opportunity, waterfall, risk_alerts, initial_costs } =
    evaluation;

  const vehicleType = vehicle.vehicle_type ?? inputSnapshot.vehicle_type ?? 'cars';
  const isMoto = vehicleType === 'motorcycles';
  const safeMarketLinks = evaluation.market_links.filter((link) => isSafeMarketUrl(link.url));

  const readyDossier = dossier?.status === 'ready' && dossier.dossier ? dossier.dossier : null;
  const sortedChronic = readyDossier ? sortChronicIssues(readyDossier.chronic_issues) : [];

  const checklistCategories = getChecklistItemsForVehicle(vehicleType);
  const validChecklistIds = getValidChecklistIds(sortedChronic, vehicleType);
  const checkedSet = new Set(checkedChecklistIds.filter((id) => validChecklistIds.has(id)));
  const totalChecklist = getTotalChecklistCount(sortedChronic, vehicleType);

  return (
    <article
      className={`bg-white text-on-background ${breakBefore ? 'print-break-before' : ''}`}
      data-testid={`printable-sheet-${entry.id}`}
    >
      {/* 1. Cabeçalho Institucional + Identificação do Veículo */}
      <header className="border-b-2 border-primary pb-3">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <span className="font-display text-2xl font-semibold tracking-tight text-primary">
              AutoJusto
            </span>
            <span className="ml-2 text-xs text-surface-on-variant">
              Relatório Editorial de Avaliação de Veículo Usado
            </span>
          </div>
          <span className="font-numeric text-xs text-surface-on-variant">
            Emitido em {formatIssuedDateTime(issuedAt)}
          </span>
        </div>

        <div className="mt-3">
          {nickname && (
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              Apelido: {nickname}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-semibold leading-tight text-on-background">
              {vehicle.brand} {vehicle.model}{' '}
              <span className="font-numeric text-primary">{vehicle.model_year}</span>
            </h1>
            <span className="rounded-full border border-primary/40 bg-primary-95 px-2.5 py-0.5 text-xs font-semibold text-primary-on-container">
              {isMoto ? 'Moto' : 'Carro'}
            </span>
          </div>

          <p className="mt-1 text-xs text-surface-on-variant">
            FIPE <strong className="font-numeric text-on-background">{vehicle.fipe_code}</strong> ·{' '}
            {vehicle.fuel} ·{' '}
            <strong className="font-numeric text-on-background">
              {formatMileage(inputSnapshot.mileage_km)}
            </strong>{' '}
            · UF <strong className="text-on-background">{inputSnapshot.uf}</strong> · Ref.{' '}
            {vehicle.reference_month}
          </p>
        </div>
      </header>

      {/* 2. Diagnóstico de Preço */}
      <section className="mt-4 print-avoid-break">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">
          1. Diagnóstico de Preço e Faixa Justa
        </h2>

        <div className="mt-2 grid grid-cols-4 gap-2.5">
          <div className="rounded border border-outline-variant bg-surface-low p-2.5">
            <p className="text-[11px] text-surface-on-variant">Tabela FIPE</p>
            <p className="font-numeric mt-0.5 text-sm font-semibold text-on-background">
              {formatCurrency(fipe.price_brl)}
            </p>
            {fipe.trend_percent !== null && (
              <p className="font-numeric text-[10px] text-surface-on-variant">
                Tendência: {formatPercent(fipe.trend_percent)}
              </p>
            )}
          </div>

          <div className="rounded border border-outline-variant bg-surface-low p-2.5">
            <p className="text-[11px] text-surface-on-variant">Mínimo justo</p>
            <p className="font-numeric mt-0.5 text-sm font-semibold text-on-background">
              {formatCurrency(fair_price.min_brl)}
            </p>
          </div>

          <div className="rounded border-2 border-primary bg-primary-95/60 p-2.5">
            <p className="text-[11px] font-semibold text-primary-on-container">Valor ideal</p>
            <p className="font-numeric mt-0.5 text-base font-semibold text-primary-on-container">
              {formatCurrency(fair_price.ideal_brl)}
            </p>
          </div>

          <div className="rounded border border-outline-variant bg-surface-low p-2.5">
            <p className="text-[11px] text-surface-on-variant">Teto recomendado</p>
            <p className="font-numeric mt-0.5 text-sm font-semibold text-on-background">
              {formatCurrency(fair_price.max_brl)}
            </p>
          </div>
        </div>

        <div className="mt-2.5 rounded border border-outline-variant p-3 text-xs">
          {opportunity ? (
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span className="font-semibold text-on-background">
                  Veredito: {opportunity.label || VERDICT_LABELS[opportunity.verdict]}
                </span>
                <span className="mx-1.5 text-outline" aria-hidden="true">
                  —
                </span>
                <span className="text-surface-on-variant">{opportunity.summary}</span>
              </div>
              <span className="font-numeric whitespace-nowrap font-semibold text-on-background">
                Pedido: {formatCurrency(opportunity.asking_price_brl)} (
                {formatSignedCurrency(opportunity.delta_vs_ideal_brl)} /{' '}
                {formatPercent(opportunity.delta_vs_ideal_percent)})
              </span>
            </div>
          ) : (
            <p className="text-surface-on-variant">
              Preço pedido não informado — utilize a Faixa Justa acima como referência de negociação.
            </p>
          )}
        </div>
      </section>

      {/* 3. Decomposição Transparente + Alertas de Risco */}
      <section className="mt-4 print-avoid-break">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">
          2. Composição do Valor Justo (Conta Aberta)
        </h2>

        <table className="mt-2 w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-low text-left text-[11px] text-surface-on-variant">
              <th className="px-2 py-1.5 font-semibold">Fator</th>
              <th className="px-2 py-1.5 font-semibold">Explicação</th>
              <th className="px-2 py-1.5 text-right font-semibold">%</th>
              <th className="px-2 py-1.5 text-right font-semibold">Impacto (R$)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/70">
            {waterfall.map((item) => {
              const isBase = item.category === 'base' || item.code === 'FIPE_BASE';
              return (
                <tr key={`${item.code}-${item.label}`}>
                  <td className="px-2 py-1.5 font-medium text-on-background">{item.label}</td>
                  <td className="px-2 py-1.5 text-surface-on-variant">{item.explanation}</td>
                  <td className="font-numeric px-2 py-1.5 text-right text-surface-on-variant">
                    {isBase ? 'Base' : formatPercent(item.impact_percent)}
                  </td>
                  <td className="font-numeric px-2 py-1.5 text-right font-semibold text-on-background">
                    {isBase
                      ? formatCurrency(item.impact_brl)
                      : formatSignedCurrency(item.impact_brl)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {risk_alerts.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-warning">
              Alertas de Risco e Laudo Cautelar
            </h3>
            {risk_alerts.map((alert) => (
              <div
                key={`${alert.code}-${alert.title}`}
                className={`rounded border px-3 py-2 text-xs ${
                  alert.severity === 'critical'
                    ? 'border-error/40 bg-error-container text-error-on-container'
                    : alert.severity === 'warning'
                      ? 'border-warning/40 bg-warning-container text-warning-on-container'
                      : 'border-primary/30 bg-primary-95/50 text-primary-on-container'
                }`}
              >
                <strong>{alert.title}:</strong> {alert.message}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Dossiê Inteligente (IA) */}
      {readyDossier && (
        <section className="mt-4 space-y-3">
          <div className="print-avoid-break">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">
              3. Avaliação AutoJusto IA
            </h2>
            <div className="mt-2 space-y-2 rounded border border-outline-variant bg-surface-low p-3 text-xs leading-relaxed">
              <p>
                <strong>Resumo executivo:</strong> {readyDossier.executive_summary}
              </p>
              <p>
                <strong>Histórico e mercado:</strong> {readyDossier.market_history}
              </p>
            </div>
          </div>

          {(readyDossier.quick_specs ||
            (readyDossier.insurance_profile && fipe.price_brl > 0)) && (() => {
            const printInsurance =
              readyDossier.insurance_profile && fipe.price_brl > 0
                ? estimateAnnualInsuranceRange(
                    fipe.price_brl,
                    vehicleType,
                    readyDossier.insurance_profile.risk_level,
                  )
                : null;
            return (
              <div className="space-y-2 rounded border border-outline-variant bg-surface-low p-3 text-xs print-avoid-break">
                <h3 className="font-semibold text-on-background">
                  Ficha rápida, consumo e seguro (referência)
                </h3>
                {readyDossier.quick_specs && (
                  <div className="grid grid-cols-2 gap-2">
                    <p>
                      <strong>Motor:</strong> {readyDossier.quick_specs.engine}
                    </p>
                    <p>
                      <strong>Câmbio:</strong> {readyDossier.quick_specs.transmission}
                    </p>
                    <p>
                      <strong>Consumo médio:</strong> {readyDossier.quick_specs.fuel_consumption}
                    </p>
                    <p>
                      <strong>{readyDossier.quick_specs.capacity_label}:</strong>{' '}
                      {readyDossier.quick_specs.capacity_value}
                    </p>
                  </div>
                )}
                {readyDossier.insurance_profile && printInsurance && (
                  <p className="border-t border-outline-variant/70 pt-2 text-surface-on-variant">
                    <strong className="text-on-background">
                      Seguro estimado ({printInsurance.riskLabel}):
                    </strong>{' '}
                    <span className="font-numeric font-semibold text-on-background">
                      {formatCurrency(printInsurance.minAnnualBrl)} a{' '}
                      {formatCurrency(printInsurance.maxAnnualBrl)} / ano
                    </span>{' '}
                    ({readyDossier.insurance_profile.summary} Referência que varia por idade, CEP e
                    garagem.)
                  </p>
                )}
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-3 print-avoid-break">
            <div className="rounded border border-success/30 bg-success-container/40 p-3 text-xs">
              <h3 className="font-semibold text-success-on-container">Pontos fortes</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-on-background">
                {readyDossier.pros.map((pro) => (
                  <li key={pro}>{pro}</li>
                ))}
              </ul>
            </div>

            <div className="rounded border border-warning/30 bg-warning-container/50 p-3 text-xs">
              <h3 className="font-semibold text-warning-on-container">Pontos de atenção</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-on-background">
                {readyDossier.cons.map((con) => (
                  <li key={con}>{con}</li>
                ))}
              </ul>
            </div>
          </div>

          {sortedChronic.length > 0 && (
            <div className="print-avoid-break">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-surface-on-variant">
                Pontos crônicos conhecidos (ordenados por gravidade)
              </h3>
              <div className="mt-1.5 space-y-2">
                {sortedChronic.map((issue) => {
                  const hasVideo = isSafeVisualReferenceUrl(issue.video_search_url);
                  const hasImage = isSafeVisualReferenceUrl(issue.image_search_url);
                  return (
                    <div
                      key={`${issue.component}-${issue.severity}`}
                      className="rounded border border-outline-variant p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-on-background">{issue.component}</strong>
                        <span className="rounded-full border border-outline-variant bg-surface-low px-2 py-0.5 text-[10px] font-semibold">
                          {CHRONIC_SEVERITY_LABEL[issue.severity] ?? 'Severidade média'}
                        </span>
                      </div>
                      <p className="mt-1 text-surface-on-variant">
                        <strong>O que checar:</strong> {issue.what_to_check}
                      </p>
                      {(hasVideo || hasImage) && (
                        <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-primary">
                          {hasVideo && (
                            <a
                              href={issue.video_search_url!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline"
                            >
                              Ver vídeos no YouTube
                            </a>
                          )}
                          {hasImage && (
                            <a
                              href={issue.image_search_url!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline"
                            >
                              Ver fotos de referência
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {readyDossier.negotiation_tips.length > 0 && (
            <div className="rounded border border-outline-variant bg-surface-low p-3 text-xs print-avoid-break">
              <h3 className="font-semibold text-on-background">Dicas práticas de negociação</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-surface-on-variant">
                {readyDossier.negotiation_tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[10px] text-surface-on-variant">{dossier?.disclaimer}</p>
        </section>
      )}

      {/* 5. Custos Iniciais + Portais */}
      <section className="mt-4 print-avoid-break">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">
          {readyDossier ? '4.' : '3.'} Custos Iniciais Estimados ({initial_costs.uf} —{' '}
          {UF_NAMES[initial_costs.uf]})
        </h2>

        <div className="mt-2 grid grid-cols-4 gap-2.5 text-xs">
          <div className="rounded border border-outline-variant bg-surface-low p-2.5">
            <p className="text-[11px] text-surface-on-variant">
              IPVA ({formatPercent(initial_costs.ipva_rate_percent, false)})
            </p>
            <p className="font-numeric mt-0.5 font-semibold">
              {formatCurrency(initial_costs.estimated_ipva_brl)}
            </p>
          </div>
          <div className="rounded border border-outline-variant bg-surface-low p-2.5">
            <p className="text-[11px] text-surface-on-variant">Transferência</p>
            <p className="font-numeric mt-0.5 font-semibold">
              {formatCurrency(initial_costs.transfer_fee_brl)}
            </p>
          </div>
          <div className="rounded border border-outline-variant bg-surface-low p-2.5">
            <p className="text-[11px] text-surface-on-variant">Reserva preventiva (3%)</p>
            <p className="font-numeric mt-0.5 font-semibold">
              {formatCurrency(initial_costs.preventive_reserve_brl)}
            </p>
          </div>
          <div className="rounded border border-primary/40 bg-primary-95/60 p-2.5">
            <p className="text-[11px] font-semibold text-primary-on-container">Total inicial</p>
            <p className="font-numeric mt-0.5 font-semibold text-primary-on-container">
              {formatCurrency(initial_costs.total_estimated_brl)}
            </p>
          </div>
        </div>
        <p className="mt-1.5 text-[10px] text-surface-on-variant">{initial_costs.disclaimer}</p>

        {safeMarketLinks.length > 0 && (
          <p className="mt-2 text-[11px] text-surface-on-variant">
            <strong>Anúncios de referência:</strong>{' '}
            {safeMarketLinks.map((link, idx) => (
              <span key={link.portal}>
                {idx > 0 ? ' · ' : ''}
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline"
                >
                  {link.portal}
                </a>
              </span>
            ))}
          </p>
        )}
      </section>

      {/* 6. Checklist de Vistoria Presencial (sempre inicia em página própria) */}
      <section className="mt-4 print-break-before">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">
            {readyDossier ? '5.' : '4.'} Checklist de Vistoria Presencial ({isMoto ? 'Moto' : 'Carro'})
          </h2>
          <span className="font-numeric text-xs font-semibold text-on-background">
            {checkedSet.size} de {totalChecklist} conferidos
          </span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-3">
          {sortedChronic.length > 0 && (
            <div className="col-span-2 rounded border border-primary/35 bg-primary-95/35 p-2.5 print-avoid-break">
              <h3 className="text-[11px] font-semibold text-primary-on-container">
                Pontos crônicos do Dossiê IA
              </h3>
              <ul className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] leading-snug">
                {sortedChronic.map((issue, idx) => {
                  const id = getChronicItemId(issue, idx);
                  const checked = checkedSet.has(id);
                  return (
                    <li key={id} className="flex items-start gap-2">
                      <PrintCheckbox checked={checked} accent />
                      <span className="min-w-0 flex-1">
                        <strong className="text-on-background">{issue.component}</strong>{' '}
                        <span className="text-[10px] font-medium text-primary-on-container">
                          ({CHRONIC_SEVERITY_LABEL[issue.severity] ?? 'Severidade média'})
                        </span>{' '}
                        — <span className="text-surface-on-variant">{issue.what_to_check}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {checklistCategories.map((category) => (
            <div
              key={category.id}
              className="rounded border border-outline-variant p-2.5 print-avoid-break"
            >
              <h3 className="text-[11px] font-semibold text-on-background">{category.title}</h3>
              <ul className="mt-1.5 space-y-1.5 text-[11px] leading-snug text-surface-on-variant">
                {category.items.map((item) => {
                  const checked = checkedSet.has(item.id);
                  return (
                    <li key={item.id} className="flex items-start gap-2">
                      <PrintCheckbox checked={checked} />
                      <span className="min-w-0 flex-1">{item.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Rodapé Ético */}
      <footer className="mt-5 border-t border-outline-variant pt-2.5 text-[10px] leading-relaxed text-surface-on-variant print-avoid-break">
        <strong>Aviso ético e de transparência (AutoJusto):</strong> As estimativas deste relatório
        apoiam sua pesquisa e negociação com base na Tabela FIPE e nos dados informados, mas não
        substituem vistoria mecânica profissional, consulta oficial de débitos/gravames no DETRAN
        nem laudo cautelar certificado.
      </footer>
    </article>
  );
}

export function PrintableReport({ job }: PrintableReportProps) {
  if (!job) return null;

  if (job.mode === 'single') {
    return (
      <div className="print-only" data-testid="printable-report">
        <VehicleReportSheet entry={job.item} issuedAt={job.issuedAt} />
      </div>
    );
  }

  const comparisonItems = job.items.map(toComparisonShape);
  const bestOpportunityId = findBestOpportunityId(comparisonItems);
  const lowestCostId = findLowestInitialCostsId(comparisonItems);

  return (
    <div className="print-only" data-testid="printable-report">
      {/* Página 1: Quadro Comparativo Unificado */}
      <section className="bg-white text-on-background" data-testid="printable-comparison-overview">
        <header className="border-b-2 border-primary pb-3">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <span className="font-display text-2xl font-semibold tracking-tight text-primary">
                AutoJusto
              </span>
              <span className="ml-2 text-xs text-surface-on-variant">
                Relatório Comparativo Unificado ({job.items.length} veículos)
              </span>
            </div>
            <span className="font-numeric text-xs text-surface-on-variant">
              Emitido em {formatIssuedDateTime(job.issuedAt)}
            </span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold text-on-background">
            Quadro Comparativo Lado a Lado
          </h1>
          <p className="mt-1 text-xs text-surface-on-variant">
            Resumo consolidado das opções avaliadas. Nas páginas seguintes, confira a ficha técnica
            completa, Dossiê IA e checklist presencial de cada veículo.
          </p>
        </header>

        <table className="mt-4 w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-low align-top">
              <th className="w-32 px-2.5 py-2 font-semibold text-surface-on-variant">Critério</th>
              {job.items.map((entry) => {
                const isBest = entry.id === bestOpportunityId;
                const isLowestCost = entry.id === lowestCostId;
                const isMoto =
                  (entry.evaluation.vehicle.vehicle_type ??
                    entry.inputSnapshot.vehicle_type ??
                    'cars') === 'motorcycles';

                return (
                  <th key={entry.id} className="px-2.5 py-2">
                    <div className="flex flex-wrap gap-1">
                      <span className="rounded-full border border-outline-variant bg-white px-2 py-0.5 text-[10px] font-semibold text-surface-on-variant">
                        {isMoto ? 'Moto' : 'Carro'}
                      </span>
                      {isBest && (
                        <span className="rounded-full bg-great-deal px-2 py-0.5 text-[10px] font-semibold text-white">
                          Melhor oportunidade
                        </span>
                      )}
                      {isLowestCost && (
                        <span className="rounded-full bg-primary-95 px-2 py-0.5 text-[10px] font-semibold text-primary-on-container">
                          Menor custo inicial
                        </span>
                      )}
                    </div>
                    {entry.nickname && (
                      <p className="mt-1 text-[10px] font-semibold text-primary">
                        {entry.nickname}
                      </p>
                    )}
                    <p className="mt-1 font-display text-sm font-semibold text-on-background">
                      {entry.evaluation.vehicle.brand} {entry.evaluation.vehicle.model}
                    </p>
                    <p className="font-numeric text-[10px] font-normal text-surface-on-variant">
                      {entry.evaluation.vehicle.model_year} · {entry.evaluation.vehicle.fuel} ·{' '}
                      {entry.inputSnapshot.uf}
                    </p>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/80">
            <tr>
              <th className="px-2.5 py-2 font-medium text-surface-on-variant">Veredito</th>
              {job.items.map((entry) => (
                <td key={entry.id} className="px-2.5 py-2 font-semibold">
                  {entry.evaluation.opportunity
                    ? `${entry.evaluation.opportunity.label || VERDICT_LABELS[entry.evaluation.opportunity.verdict]} (${formatPercent(entry.evaluation.opportunity.delta_vs_ideal_percent)})`
                    : 'Sem preço pedido'}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-2.5 py-2 font-medium text-surface-on-variant">Preço pedido</th>
              {job.items.map((entry) => (
                <td key={entry.id} className="font-numeric px-2.5 py-2 font-semibold">
                  {entry.evaluation.opportunity
                    ? formatCurrency(entry.evaluation.opportunity.asking_price_brl)
                    : '—'}
                </td>
              ))}
            </tr>
            <tr className="bg-primary-95/40">
              <th className="px-2.5 py-2 font-semibold text-primary-on-container">Valor ideal</th>
              {job.items.map((entry) => (
                <td
                  key={entry.id}
                  className="font-numeric px-2.5 py-2 font-semibold text-primary-on-container"
                >
                  {formatCurrency(entry.evaluation.fair_price.ideal_brl)}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-2.5 py-2 font-medium text-surface-on-variant">Faixa justa</th>
              {job.items.map((entry) => (
                <td key={entry.id} className="font-numeric px-2.5 py-2">
                  {formatCurrency(entry.evaluation.fair_price.min_brl)} –{' '}
                  {formatCurrency(entry.evaluation.fair_price.max_brl)}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-2.5 py-2 font-medium text-surface-on-variant">Tabela FIPE</th>
              {job.items.map((entry) => (
                <td key={entry.id} className="font-numeric px-2.5 py-2">
                  {formatCurrency(entry.evaluation.fipe.price_brl)}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-2.5 py-2 font-medium text-surface-on-variant">Quilometragem</th>
              {job.items.map((entry) => (
                <td key={entry.id} className="font-numeric px-2.5 py-2">
                  {formatMileage(entry.inputSnapshot.mileage_km)}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-2.5 py-2 font-medium text-surface-on-variant">Custos iniciais</th>
              {job.items.map((entry) => (
                <td key={entry.id} className="font-numeric px-2.5 py-2">
                  {formatCurrency(entry.evaluation.initial_costs.total_estimated_brl)}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-2.5 py-2 font-medium text-surface-on-variant">Alertas de risco</th>
              {job.items.map((entry) => {
                const count = entry.evaluation.risk_alerts.length;
                const critical = entry.evaluation.risk_alerts.filter(
                  (a) => a.severity === 'critical',
                ).length;
                const alertWord = count === 1 ? 'alerta' : 'alertas';
                const criticalWord = critical === 1 ? 'crítico' : 'críticos';
                return (
                  <td key={entry.id} className="px-2.5 py-2">
                    {count === 0
                      ? 'Nenhum alerta'
                      : `${count} ${alertWord}${critical > 0 ? ` (${critical} ${criticalWord})` : ''}`}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>

        <footer className="mt-5 border-t border-outline-variant pt-2.5 text-[10px] leading-relaxed text-surface-on-variant">
          <strong>Aviso ético (AutoJusto):</strong> As estimativas deste relatório apoiam sua
          pesquisa e negociação, mas não substituem vistoria mecânica profissional, consulta oficial
          no DETRAN nem laudo cautelar certificado.
        </footer>
      </section>

      {/* 1 Ficha Completa por Veículo (quebra de página antes de cada ficha) */}
      {job.items.map((entry) => (
        <VehicleReportSheet
          key={entry.id}
          entry={entry}
          issuedAt={job.issuedAt}
          breakBefore
        />
      ))}
    </div>
  );
}
