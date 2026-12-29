import { useEffect, useMemo, useState } from 'react';
import { Check, FileDown, Files, FileText, X } from 'lucide-react';
import type { SavedComparisonItem } from '../types/api';
import type { PrintReportJob } from '../types/budget';
import { formatCurrency } from '../utils/format';
import { buildPrintDocumentTitle } from '../utils/printReport';

interface ExportPdfModalProps {
  isOpen: boolean;
  items: SavedComparisonItem[];
  nicknamesById?: Record<string, string>;
  onClose: () => void;
  onExportUnified: (selectedItems: SavedComparisonItem[]) => void;
  onExportSingle: (item: SavedComparisonItem) => void;
}

type ExportMode = 'unified' | 'separate';

export function ExportPdfModal({
  isOpen,
  items,
  nicknamesById = {},
  onClose,
  onExportUnified,
  onExportSingle,
}: ExportPdfModalProps) {
  const [mode, setMode] = useState<ExportMode>('unified');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => items.map((i) => i.id));
  const [openedIds, setOpenedIds] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setSelectedIds(items.map((i) => i.id));
      setOpenedIds([]);
    }
  }, [isOpen, items]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );

  const unifiedFilenamePreview = useMemo(() => {
    if (selectedItems.length === 0) return '';
    const entries = selectedItems.map((item) => ({
      id: item.id,
      nickname: nicknamesById[item.id] ?? '',
      evaluation: item.evaluation,
      dossier: item.dossier ?? null,
      inputSnapshot: item.inputSnapshot,
      checkedChecklistIds: [],
    }));
    const previewJob: PrintReportJob =
      entries.length === 1
        ? { mode: 'single', item: entries[0], issuedAt: new Date().toISOString() }
        : { mode: 'comparison', items: entries, issuedAt: new Date().toISOString() };
    return `${buildPrintDocumentTitle(previewJob)}.pdf`;
  }, [selectedItems, nicknamesById]);

  if (!isOpen) return null;

  function toggleSelection(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((existing) => existing !== id) : [...prev, id],
    );
  }

  function handleExportIndividual(item: SavedComparisonItem) {
    setOpenedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    onExportSingle(item);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-pdf-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="panel-enter max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-outline-variant pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              Exportação editorial A4
            </p>
            <h2
              id="export-pdf-modal-title"
              className="mt-1 font-display text-2xl font-semibold text-on-background sm:text-3xl"
            >
              Exportar relatório
            </h2>
            <p className="mt-1 text-xs text-surface-on-variant">
              Gera e baixa o arquivo PDF vetorial com links clicáveis direto no seu dispositivo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de exportação"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-lowest text-surface-on-variant hover:bg-surface-low hover:text-on-background focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Seleção de veículos */}
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
            1. Quais veículos incluir? ({selectedItems.length} de {items.length})
          </p>
          <div className="mt-2.5 space-y-2">
            {items.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const isMoto =
                (item.evaluation.vehicle.vehicle_type ??
                  item.inputSnapshot.vehicle_type ??
                  'cars') === 'motorcycles';
              return (
                <label
                  key={item.id}
                  className={`flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-sm ${
                    isSelected
                      ? 'border-primary bg-primary-95/40 text-on-background'
                      : 'border-outline-variant bg-surface-low text-surface-on-variant'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelection(item.id)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-on-background">
                        {item.evaluation.vehicle.brand} {item.evaluation.vehicle.model}{' '}
                        <span className="font-numeric">{item.evaluation.vehicle.model_year}</span>
                      </span>
                      <span className="block text-xs text-surface-on-variant">
                        {isMoto ? 'Moto' : 'Carro'} · Ideal:{' '}
                        <span className="font-numeric">
                          {formatCurrency(item.evaluation.fair_price.ideal_brl)}
                        </span>
                      </span>
                    </span>
                  </span>
                  {item.dossier?.status === 'ready' && (
                    <span className="shrink-0 rounded-full bg-tertiary-container/60 px-2 py-0.5 text-[11px] font-semibold text-tertiary-on-container">
                      Dossiê IA
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>

        {/* Alternância de modo */}
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
            2. Como você quer gerar o PDF?
          </p>
          <div
            role="tablist"
            aria-label="Modo de exportação PDF"
            className="mt-2 grid grid-cols-1 gap-2 rounded-md bg-surface-low p-1.5 sm:grid-cols-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'unified'}
              onClick={() => setMode('unified')}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded px-3 py-2 text-xs font-semibold sm:text-sm ${
                mode === 'unified'
                  ? 'bg-surface-bright text-primary shadow-sm ring-1 ring-outline-variant'
                  : 'text-surface-on-variant hover:text-on-background'
              }`}
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Relatório Unificado (1 documento)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'separate'}
              onClick={() => setMode('separate')}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded px-3 py-2 text-xs font-semibold sm:text-sm ${
                mode === 'separate'
                  ? 'bg-surface-bright text-primary shadow-sm ring-1 ring-outline-variant'
                  : 'text-surface-on-variant hover:text-on-background'
              }`}
            >
              <Files className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Documentos Separados (por veículo)</span>
            </button>
          </div>
        </div>

        {/* Ação conforme modo selecionado */}
        <div className="mt-5 border-t border-outline-variant pt-4">
          {mode === 'unified' ? (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-surface-on-variant">
                Gera um único PDF vetorial com o <strong>Quadro Comparativo</strong> na primeira
                página seguido da ficha completa (FIPE, conta aberta, Avaliação AutoJusto IA com
                links clicáveis, custos e checklist) de cada veículo marcado.
              </p>
              {unifiedFilenamePreview && (
                <p className="rounded border border-outline-variant bg-surface-low px-3 py-2 text-xs text-surface-on-variant">
                  Arquivo:{' '}
                  <strong className="font-numeric break-all text-on-background">
                    {unifiedFilenamePreview}
                  </strong>
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded border border-outline-variant bg-surface-low px-4 py-2 text-sm font-semibold text-surface-on-variant hover:bg-surface-container"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={selectedItems.length === 0}
                  onClick={() => onExportUnified(selectedItems)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded bg-primary px-5 py-2 text-sm font-semibold text-primary-on hover:bg-primary-on-container disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Gerar PDF unificado ({selectedItems.length}{' '}
                    {selectedItems.length === 1 ? 'veículo' : 'veículos'})
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-surface-on-variant">
                Clique em <strong>Gerar PDF</strong> em cada veículo para baixar sua ficha completa
                separadamente com nome de arquivo próprio.
              </p>

              {selectedItems.length === 0 ? (
                <p className="rounded border border-outline-variant bg-surface-low p-3 text-xs text-surface-on-variant">
                  Marque pelo menos um veículo acima para gerar os documentos individuais.
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedItems.map((item) => {
                    const wasOpened = openedIds.includes(item.id);
                    return (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-outline-variant bg-surface-low px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-on-background">
                            {item.evaluation.vehicle.brand} {item.evaluation.vehicle.model}{' '}
                            <span className="font-numeric">
                              {item.evaluation.vehicle.model_year}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {wasOpened && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-0.5 text-xs font-semibold text-success-on-container">
                              <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                              Baixado ✓
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleExportIndividual(item)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-on hover:bg-primary-on-container"
                          >
                            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Gerar PDF</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
