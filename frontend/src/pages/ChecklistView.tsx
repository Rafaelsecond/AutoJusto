import { useMemo, useState } from 'react';
import {
  Bike,
  Car,
  Check,
  ExternalLink,
  Image,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  getChecklistItemsForVehicle,
  getChronicItemId,
  getTotalChecklistCount,
  getValidChecklistIds,
  sortChronicIssues,
} from '../data/checklistItems';
import type { ChronicIssue, ChronicSeverity, EvaluationResponse } from '../types/api';
import { formatCurrency } from '../utils/format';
import { isSafeVisualReferenceUrl } from '../utils/marketLinks';
import {
  clearChecklistProgress,
  loadChecklistProgress,
  toggleChecklistItem,
} from '../utils/storage';

interface ChecklistViewProps {
  evaluation: EvaluationResponse;
  chronicIssues: ChronicIssue[];
  onProgressChange?: (checkedCount: number) => void;
}

const CHRONIC_SEVERITY_STYLES: Record<ChronicSeverity, { label: string; classes: string }> = {
  alta: {
    label: 'Severidade alta',
    classes: 'border-error/30 bg-error-container text-error-on-container',
  },
  media: {
    label: 'Severidade média',
    classes: 'border-warning/30 bg-warning-container text-warning-on-container',
  },
  baixa: {
    label: 'Severidade baixa',
    classes: 'border-primary/25 bg-primary-95 text-primary-on-container',
  },
};

export function ChecklistView({
  evaluation,
  chronicIssues,
  onProgressChange,
}: ChecklistViewProps) {
  const [checkedIds, setCheckedIds] = useState<string[]>(
    () => loadChecklistProgress(evaluation.evaluation_id).checkedIds,
  );

  const vehicleType = evaluation.vehicle.vehicle_type ?? 'cars';
  const isMotorcycle = vehicleType === 'motorcycles';
  const categories = useMemo(() => getChecklistItemsForVehicle(vehicleType), [vehicleType]);
  const sortedChronicIssues = useMemo(() => sortChronicIssues(chronicIssues), [chronicIssues]);

  const validItemIds = useMemo(
    () => getValidChecklistIds(sortedChronicIssues, vehicleType),
    [sortedChronicIssues, vehicleType],
  );

  const checkedCount = useMemo(
    () => checkedIds.filter((id) => validItemIds.has(id)).length,
    [checkedIds, validItemIds],
  );
  const totalCount = getTotalChecklistCount(sortedChronicIssues, vehicleType);
  const progressPercent = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

  function handleToggle(itemId: string) {
    const updated = toggleChecklistItem(evaluation.evaluation_id, itemId);
    setCheckedIds(updated.checkedIds);
    const validChecked = updated.checkedIds.filter((id) => validItemIds.has(id)).length;
    onProgressChange?.(validChecked);
  }

  function handleReset() {
    const cleared = clearChecklistProgress(evaluation.evaluation_id);
    setCheckedIds(cleared.checkedIds);
    onProgressChange?.(0);
  }

  return (
    <div className="panel-enter space-y-5">
      {/* Resumo compacto do veículo + progresso */}
      <section className="rounded-lg border border-outline-variant bg-surface-bright p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Checklist de vistoria presencial
              </p>
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-95 px-2.5 py-0.5 text-[11px] font-semibold text-primary-on-container">
                {isMotorcycle ? (
                  <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Car className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isMotorcycle ? 'Moto' : 'Carro'}</span>
              </span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-semibold leading-tight text-on-background sm:text-3xl">
              {evaluation.vehicle.brand} {evaluation.vehicle.model}
            </h1>
            <p className="mt-1 text-sm text-surface-on-variant">
              Ano <span className="font-numeric">{evaluation.vehicle.model_year}</span> ·{' '}
              {evaluation.vehicle.fuel} · Valor ideal:{' '}
              <span className="font-numeric font-semibold text-on-background">
                {formatCurrency(evaluation.fair_price.ideal_brl)}
              </span>
            </p>
          </div>

          {checkedCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-outline-variant bg-surface-low px-3 py-1.5 text-xs font-semibold text-surface-on-variant hover:bg-surface-container hover:text-on-background"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Limpar marcações
            </button>
          )}
        </div>

        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium text-on-background">
              <span className="font-numeric font-semibold text-primary">{checkedCount}</span> de{' '}
              <span className="font-numeric font-semibold">{totalCount}</span> itens conferidos
            </span>
            <span className="font-numeric text-sm font-semibold text-primary">
              {progressPercent}%
            </span>
          </div>
          <div
            className="mt-2 h-3 w-full overflow-hidden rounded-full bg-surface-container"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso da vistoria presencial"
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-surface-on-variant">
            Seu progresso é salvo automaticamente neste navegador, mesmo se você fechar a aba.
          </p>
        </div>
      </section>

      {/* Pontos Crônicos injetados automaticamente do Dossiê IA */}
      {sortedChronicIssues.length > 0 && (
        <section
          aria-label="Pontos crônicos específicos do modelo"
          className="rounded-lg border border-primary/30 bg-primary-95/35 p-5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-tertiary-container px-2.5 py-0.5 text-xs font-semibold text-tertiary-on-container">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Adicionado pelo Dossiê IA
            </span>
            <h2 className="text-base font-semibold text-on-background">
              Pontos crônicos deste modelo ({sortedChronicIssues.length})
            </h2>
          </div>
          <p className="mt-1 text-xs text-surface-on-variant">
            Itens conhecidos para esta família de veículo — dê atenção extra durante a visita.
          </p>

          <div className="mt-4 space-y-2.5">
            {sortedChronicIssues.map((issue, index) => {
              const itemId = getChronicItemId(issue, index);
              const isChecked = checkedIds.includes(itemId);
              const sev = CHRONIC_SEVERITY_STYLES[issue.severity] ?? CHRONIC_SEVERITY_STYLES.media;
              const hasVideo = isSafeVisualReferenceUrl(issue.video_search_url);
              const hasImage = isSafeVisualReferenceUrl(issue.image_search_url);

              return (
                <div
                  key={itemId}
                  className={`rounded-md border p-3.5 ${
                    isChecked
                      ? 'border-success/40 bg-success-container/50'
                      : 'border-outline-variant bg-surface-bright hover:border-primary/50'
                  }`}
                >
                  <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggle(itemId)}
                      className="sr-only peer"
                    />
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 ${
                        isChecked
                          ? 'border-success bg-success text-success-on'
                          : 'border-outline bg-surface-lowest'
                      }`}
                    >
                      {isChecked && <Check className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                            isChecked ? 'line-through text-surface-on-variant' : 'text-on-background'
                          }`}
                        >
                          <Wrench className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          {issue.component}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${sev.classes}`}
                        >
                          {sev.label}
                        </span>
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-surface-on-variant">
                        {issue.what_to_check}
                      </span>
                    </span>
                  </label>

                  {/* Links posicionados fora do <label> + stopPropagation para nunca marcar/desmarcar o checkbox */}
                  {(hasVideo || hasImage) && (
                    <div className="mt-3 flex flex-wrap gap-2 pl-9">
                      {hasVideo && (
                        <a
                          href={issue.video_search_url!}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-outline-variant bg-surface-low px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary hover:bg-primary-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Ver vídeos no YouTube</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                        </a>
                      )}
                      {hasImage && (
                        <a
                          href={issue.image_search_url!}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-outline-variant bg-surface-low px-3 py-1.5 text-xs font-semibold text-on-background hover:border-primary hover:bg-primary-95 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <Image className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Ver fotos</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5 Categorias Padrão (Carro ou Moto) */}
      <div className="space-y-4">
        {categories.map((category) => {
          const categoryChecked = category.items.filter((item) =>
            checkedIds.includes(item.id),
          ).length;

          return (
            <section
              key={category.id}
              aria-label={category.title}
              className="rounded-lg border border-outline-variant bg-surface-bright p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-on-background">{category.title}</h2>
                  <p className="text-xs text-surface-on-variant">{category.subtitle}</p>
                </div>
                <span className="font-numeric rounded-full bg-surface-low px-2.5 py-0.5 text-xs font-semibold text-surface-on-variant">
                  {categoryChecked}/{category.items.length}
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {category.items.map((item) => {
                  const isChecked = checkedIds.includes(item.id);

                  return (
                    <label
                      key={item.id}
                      className={`flex min-h-[56px] cursor-pointer items-start gap-3 rounded-md border p-3.5 ${
                        isChecked
                          ? 'border-success/40 bg-success-container/45'
                          : 'border-outline-variant bg-surface-low/40 hover:border-primary/50 hover:bg-surface-low'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggle(item.id)}
                        className="sr-only peer"
                      />
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 ${
                          isChecked
                            ? 'border-success bg-success text-success-on'
                            : 'border-outline bg-surface-lowest'
                        }`}
                      >
                        {isChecked && <Check className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm font-medium leading-snug ${
                            isChecked
                              ? 'line-through text-surface-on-variant'
                              : 'text-on-background'
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-surface-on-variant">
                          {item.hint}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
